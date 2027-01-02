import { Hono, type Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { bodyLimit } from "hono/body-limit";
import { createHash, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from "obscenity";
import { cutHand, isHand } from "../shared/hand.ts";
// @ts-ignore 前后端共用同一份关键词过滤
import { checkPost, checkContent } from "../src/utils/contentFilter.js";

// 英文脏话和仇恨词用现成词库，中文词表在 contentFilter.js
const foul = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const dirty = (...t: string[]) => t.some((x) => foul.hasMatch(x));
const DAY = 864e5;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const derive = (pw: string, salt: string) => new Promise<Buffer>((ok, no) => scrypt(pw, salt, 64, (e, k) => (e ? no(e) : ok(k))));
export async function hashPw(pw: string) { const salt = randomBytes(16).toString("hex"); return `${salt}:${(await derive(pw, salt)).toString("hex")}`; }
async function checkPw(pw: string, stored: string) {
  const [salt, k] = stored.split(":");
  return timingSafeEqual(await derive(pw, salt), Buffer.from(k, "hex"));
}
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const idOk = (v: unknown): v is string => typeof v === "string" && /^[\w-]{6,64}$/.test(v);

type User = { id: string; email: string; nick: string; nick_changed: number | null; bio: string; avatar_v: number | null; created: number; pw: string };
const iso = (t: number | null) => (t ? new Date(t).toISOString() : null);
const avatarUrl = (id: string, v: number | null) => (v ? `/api/avatar/${id}?v=${v}` : null);
export type Opts = { trustProxy?: boolean; admins?: string[]; persistent?: () => boolean; now?: () => number; contact?: string; mail?: (to: string, subject: string, text: string) => Promise<unknown> };
/** 手机 App 里网页的来源。App 用令牌登录，不带 Cookie */
const APP_ORIGINS = new Set(["capacitor://localhost", "https://localhost", "http://localhost"]);

export function createApp(db: DatabaseSync, opts: Opts = {}) {
  const now = opts.now ?? Date.now;
  const admins = new Set((opts.admins ?? []).map((x) => x.toLowerCase()));
  const app = new Hono();
  const get = (sql: string, ...a: any[]) => db.prepare(sql).get(...a) as any;
  const all = (sql: string, ...a: any[]) => db.prepare(sql).all(...a) as any[];
  const run = (sql: string, ...a: any[]) => db.prepare(sql).run(...a);
  const tx = <T>(f: () => T): T => { db.exec("BEGIN IMMEDIATE"); try { const r = f(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } };
  const fail = (c: Context, status: 400 | 401 | 403 | 404 | 409 | 429, error: string) => c.json({ error }, status);

  // 简单的内存限流：key 在 win 毫秒内最多 max 次
  const hits = new Map<string, number[]>();
  const limited = (key: string, max: number, win: number) => {
    const t = now(); const a = (hits.get(key) ?? []).filter((x) => t - x < win);
    if (a.length >= max) return true;
    a.push(t); hits.set(key, a);
    if (hits.size > 20000) hits.clear();
    return false;
  };
  const ip = (c: Context) => (opts.trustProxy && c.req.header("x-real-ip")) || (c.env as any)?.incoming?.socket?.remoteAddress || "local";
  const secure = (c: Context) => c.req.header("x-forwarded-proto") === "https" || new URL(c.req.url).protocol === "https:";
  const cookie = (c: Context, name: string, v: string, days: number) =>
    setCookie(c, name, v, { httpOnly: true, sameSite: "Lax", secure: secure(c), path: "/", maxAge: days * 86400 });

  const isApp = (c: Context) => c.req.header("x-poker-plus") === "app";
  const tok = (c: Context) => (isApp(c) ? c.req.header("authorization")?.replace(/^Bearer /, "") : getCookie(c, "pp")) || undefined;
  const user = (c: Context): User | null => {
    const t = tok(c);
    if (!t) return null;
    const row = get("SELECT u.id, u.email, u.pw, u.nick, u.nick_changed, u.bio, u.avatar_v, u.created, t.expires FROM tokens t JOIN users u ON u.id = t.user_id WHERE t.hash = ? AND t.expires > ?", sha(t), now());
    if (!row) return null;
    if (row.expires - now() < 90 * DAY) { run("UPDATE tokens SET expires = ? WHERE hash = ?", now() + 180 * DAY, sha(t)); if (!isApp(c)) cookie(c, "pp", t, 180); }
    return row;
  };
  /** 没登录时的投票身份：网页用 Cookie，App 用本机编号 */
  const guest = (c: Context) => { if (!isApp(c)) return getCookie(c, "ppv"); const d = c.req.header("x-device"); return d && /^[\w-]{16,64}$/.test(d) ? "a-" + d : undefined; };
  const login = (c: Context, id: string) => {
    const t = randomBytes(32).toString("base64url");
    run("DELETE FROM tokens WHERE expires < ?", now());
    run("INSERT INTO tokens VALUES(?,?,?)", sha(t), id, now() + 180 * DAY);
    if (!isApp(c)) cookie(c, "pp", t, 180);
    // 登录前以游客身份投的票归到账号，不能再投一次
    const v = guest(c); if (v?.startsWith("a-")) { run("UPDATE OR IGNORE votes SET voter=? WHERE voter=?", id, v); run("DELETE FROM votes WHERE voter=?", v); }
    return isApp(c) ? { token: t } : {};
  };
  const isAdmin = (u: User | null) => !!u && admins.has(u.email.toLowerCase());
  const byId = (id: string): User => get("SELECT id, email, pw, nick, nick_changed, bio, avatar_v, created FROM users WHERE id = ?", id);
  const postCount = (id: string) => get("SELECT COUNT(*) n FROM posts WHERE user_id = ? AND hidden = 0 AND listed = 1", id).n;
  const pub = (u: User) => ({ id: u.id, email: u.email, nick: u.nick, bio: u.bio, created: u.created, admin: isAdmin(u), avatar_url: avatarUrl(u.id, u.avatar_v), nickname_changed_at: iso(u.nick_changed), post_count: postCount(u.id), like_count: get("SELECT COUNT(*) n FROM likes WHERE user_id = ? AND type = 'post'", u.id).n });
  const nickTaken = (n: string, me = "") => !!get("SELECT 1 FROM users WHERE nick = ? AND id <> ?", n, me);

  app.onError((e, c) => { console.error(e); return c.json({ error: "服务器出错了，请稍后再试" }, 500); });
  app.use("/api/*", async (c, next) => {
    const o = c.req.header("origin"), ok = !!o && APP_ORIGINS.has(o);
    if (ok && c.req.method === "OPTIONS") return c.body(null, 204, { "access-control-allow-origin": o, "access-control-allow-methods": "GET,POST,PATCH,DELETE", "access-control-allow-headers": "content-type,x-poker-plus,authorization,x-device", "access-control-max-age": "86400", vary: "Origin" });
    await next(); if (ok) { c.header("access-control-allow-origin", o); c.header("vary", "Origin"); }
  });
  app.use("/api/*", bodyLimit({ maxSize: 4 << 20 }));
  app.use("/api/*", async (c, next) => {
    // 跨站页面带不上自定义头，用它挡住 CSRF
    if (c.req.method !== "GET" && !["1", "app"].includes(c.req.header("x-poker-plus") ?? "")) return fail(c, 403, "请求来源不正确");
    c.header("cache-control", "no-store");
    await next();
  });
  const body = async (c: Context): Promise<any> => { try { return (await c.req.json()) ?? {}; } catch { return {}; } };

  app.get("/api/health", (c) => { get("SELECT 1"); return c.json({ ok: true, persistent: opts.persistent?.() ?? true }); });

  app.get("/api/config", (c) => c.json({ reset: !!opts.mail, contact: opts.contact ?? "" }));

  // ---- 账号 ----
  const banned = (email: string) => !!get("SELECT 1 FROM bans WHERE email=?", email);
  app.post("/api/register", async (c) => {
    const b = await body(c);
    const email = text(b.email, 120).toLowerCase(), pw = String(b.password ?? ""), nick = text(b.nick, 20);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(c, 400, "邮箱格式不对");
    if (pw.length < 8 || pw.length > 200) return fail(c, 400, "密码至少 8 位");
    if (!nick) return fail(c, 400, "给自己起个昵称");
    if (limited(`reg:${ip(c)}`, 100, 3600e3)) return fail(c, 429, "注册太频繁，请一小时后再试"); // 同一桌人常共用一个 WiFi，不能太紧
    if (!checkContent(nick).isClean || dirty(nick)) return fail(c, 400, "这个昵称不能用，换一个");
    if (nickTaken(nick)) return fail(c, 409, "这个昵称已经有人用了，换一个");
    if (banned(email)) return fail(c, 403, "这个账号因违反社区规则已停用");
    if (get("SELECT 1 FROM users WHERE email = ?", email)) return fail(c, 409, "这个邮箱已经注册，请直接登录");
    const id = randomUUID(), hash = await hashPw(pw);
    try { run("INSERT INTO users(id,email,pw,nick,created) VALUES(?,?,?,?,?)", id, email, hash, nick, now()); }
    catch { return fail(c, 409, "这个邮箱已经注册，请直接登录"); }
    return c.json({ ...login(c, id), user: pub(byId(id)) });
  });
  app.post("/api/login", async (c) => {
    const b = await body(c); const email = text(b.email, 120).toLowerCase();
    if (limited(`in:${ip(c)}`, 200, 600e3) || limited(`in:${email}`, 10, 600e3)) return fail(c, 429, "尝试次数太多，请 10 分钟后再试");
    const u = get("SELECT * FROM users WHERE email = ?", email);
    const ok = await checkPw(String(b.password ?? "").slice(0, 200), u?.pw ?? `${"0".repeat(32)}:${"0".repeat(128)}`);
    if (!u || !ok) return fail(c, 401, "邮箱或密码不对");
    if (banned(email)) return fail(c, 403, "这个账号因违反社区规则已停用");
    return c.json({ ...login(c, u.id), user: pub(byId(u.id)) });
  });
  // 找回密码：往邮箱发 6 位验证码，15 分钟内有效，最多试 5 次。邮箱有没有注册过都回同样的话
  app.post("/api/reset", async (c) => {
    if (!opts.mail) return fail(c, 404, "暂时不能自助找回，请联系我们");
    const b = await body(c), email = text(b.email, 120).toLowerCase(), en = b.lang === "en";
    if (limited(`rs:${ip(c)}`, 20, 3600e3) || limited(`rs:${email}`, 4, 3600e3)) return fail(c, 429, "请求太频繁，请稍后再试");
    const u = get("SELECT id FROM users WHERE email=?", email);
    if (u && !banned(email)) {
      const code = String(randomInt(1e6)).padStart(6, "0");
      run("INSERT OR REPLACE INTO resets VALUES(?,?,?,0)", u.id, sha(u.id + code), now() + 15 * 6e4);
      opts.mail(email, en ? `${code} is your Poker+ code` : `Poker+ 验证码 ${code}`, en ? `Your code to reset your Poker+ password is ${code}. It works for 15 minutes.\n\nIf you didn't ask for this, ignore this email.` : `你正在重设 Poker+ 的密码，验证码是 ${code}，15 分钟内有效。\n\n不是你本人操作的话，忽略这封邮件就好。`).catch((e) => console.error("邮件没发出去", e));
    }
    return c.json({ ok: true });
  });
  app.post("/api/reset/confirm", async (c) => {
    const b = await body(c), email = text(b.email, 120).toLowerCase(), pw = String(b.password ?? "");
    if (limited(`rc:${ip(c)}`, 40, 3600e3)) return fail(c, 429, "尝试次数太多，请稍后再试");
    if (pw.length < 8 || pw.length > 200) return fail(c, 400, "密码至少 8 位");
    const u = get("SELECT id FROM users WHERE email=?", email), r = u && get("SELECT * FROM resets WHERE user_id=?", u.id);
    if (!r || banned(email) || r.expires < now() || r.tries >= 5) return fail(c, 400, "验证码不对或已过期，请重新获取");
    if (r.hash !== sha(u.id + text(b.code, 6))) { run("UPDATE resets SET tries=tries+1 WHERE user_id=?", u.id); return fail(c, 400, "验证码不对或已过期，请重新获取"); }
    run("DELETE FROM resets WHERE user_id=?", u.id); run("UPDATE users SET pw=? WHERE id=?", await hashPw(pw), u.id); run("DELETE FROM tokens WHERE user_id=?", u.id);
    return c.json({ ...login(c, u.id), user: pub(byId(u.id)) });
  });
  app.post("/api/logout", (c) => { const t = tok(c); if (t) run("DELETE FROM tokens WHERE hash = ?", sha(t)); deleteCookie(c, "pp", { path: "/" }); return c.json({ ok: true }); });
  app.get("/api/me", (c) => { const u = user(c); return c.json({ user: u ? pub(u) : null }); });
  app.patch("/api/me", async (c) => {
    const u = user(c); if (!u) return fail(c, 401, "请先登录");
    const b = await body(c);
    if (b.nick !== undefined && text(b.nick, 20) !== u.nick) {
      const n = text(b.nick, 20); if (!n || !checkContent(n).isClean || dirty(n)) return fail(c, 400, "这个昵称不能用，换一个");
      if (u.nick_changed && now() - u.nick_changed < 30 * DAY) return fail(c, 400, `昵称 30 天只能改一次，还要等 ${Math.ceil((30 * DAY - (now() - u.nick_changed)) / DAY)} 天`);
      if (nickTaken(n, u.id)) return fail(c, 409, "这个昵称已经有人用了，换一个");
      run("UPDATE users SET nick = ?, nick_changed = ? WHERE id = ?", n, now(), u.id);
    }
    if (b.bio !== undefined) run("UPDATE users SET bio = ? WHERE id = ?", text(b.bio, 100), u.id);
    if (b.avatar !== undefined) {
      const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.avatar)); if (!m || m[2].length > 400_000) return fail(c, 400, "头像图片太大或格式不支持");
      run("UPDATE users SET avatar = ?, avatar_type = ?, avatar_v = ? WHERE id = ?", Buffer.from(m[2], "base64"), m[1], now(), u.id);
    }
    if (b.password !== undefined) {
      if (limited(`pw:${u.id}`, 10, 600e3)) return fail(c, 429, "尝试次数太多，请 10 分钟后再试");
      if (!(await checkPw(String(b.oldPassword ?? "").slice(0, 200), u.pw))) return fail(c, 401, "原密码不对");
      if (String(b.password).length < 8 || String(b.password).length > 200) return fail(c, 400, "新密码至少 8 位");
      run("UPDATE users SET pw = ? WHERE id = ?", await hashPw(String(b.password)), u.id);
      run("DELETE FROM tokens WHERE user_id = ? AND hash <> ?", u.id, sha(tok(c)!));
    }
    return c.json({ user: pub(byId(u.id)) });
  });
  app.delete("/api/me", async (c) => {
    const u = user(c); if (!u) return fail(c, 401, "请先登录");
    if (limited(`pw:${u.id}`, 10, 600e3)) return fail(c, 429, "尝试次数太多，请 10 分钟后再试");
    if (!(await checkPw(String((await body(c)).password ?? "").slice(0, 200), u.pw))) return fail(c, 401, "密码不对");
    run("DELETE FROM users WHERE id = ?", u.id); deleteCookie(c, "pp", { path: "/" });
    return c.json({ ok: true });
  });

  // ---- 同步：客户端推改动，服务器回传 since 之后的变化；同一条以最后修改时间为准 ----
  app.post("/api/sync", async (c) => {
    const u = user(c); if (!u) return fail(c, 401, "登录已过期，请重新登录");
    const b = await body(c);
    const changes: any[] = Array.isArray(b.changes) ? b.changes.slice(0, 200) : [];
    const since = Number.isSafeInteger(b.since) && b.since >= 0 ? b.since : 0;
    const invalid: string[] = [], stale: any[] = [], accepted: string[] = [];
    const out = (r: any) => ({ id: r.id, kind: r.kind, data: JSON.parse(r.data), updated: r.updated, deleted: !!r.deleted });
    const res = tx(() => {
      let rev = get("SELECT COALESCE(MAX(rev),0) r FROM records WHERE user_id = ?", u.id).r as number;
      for (const x of changes) {
        const good = x && idOk(x.id) && (x.kind === "hand" || x.kind === "ledger") && Number.isFinite(x.updated)
          && (x.deleted || (x.kind === "hand" ? isHand(x.data) : x.data && typeof x.data === "object" && JSON.stringify(x.data).length < 8000));
        if (!good) { if (typeof x?.id === "string") invalid.push(x.id); continue; }
        const updated = Math.min(x.updated, now() + 5 * 60e3);
        const old = get("SELECT * FROM records WHERE user_id = ? AND id = ?", u.id, x.id);
        if (old && old.updated > updated) { stale.push(out(old)); continue; }
        accepted.push(x.id);
        const data = x.deleted ? "null" : JSON.stringify(x.data);
        if (old && old.updated === updated && old.data === data) continue;
        run(`INSERT INTO records VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id,id) DO UPDATE SET data=excluded.data, updated=excluded.updated, deleted=excluded.deleted, rev=excluded.rev`,
          u.id, x.id, x.kind, data, updated, x.deleted ? 1 : 0, ++rev);
      }
      // 客户端游标比服务器还新，说明服务器从备份恢复过：从头全量给
      const from = since > rev ? 0 : since;
      const rows = all("SELECT * FROM records WHERE user_id = ? AND rev > ? ORDER BY rev LIMIT 501", u.id, from);
      const page = rows.slice(0, 500);
      return { cursor: page.length ? page[page.length - 1].rev : rev, more: rows.length > 500, reset: since > rev, changes: page.map(out) };
    });
    return c.json({ ...res, accepted, invalid, stale });
  });

  app.get("/api/avatar/:id", (c) => {
    const r = get("SELECT avatar, avatar_type FROM users WHERE id = ?", c.req.param("id")); if (!r?.avatar) return fail(c, 404, "没有头像");
    return c.body(r.avatar, 200, { "content-type": r.avatar_type, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" });
  });
  // ---- 拉黑：互相看不到对方的帖子、评论和通知 ----
  const blocks = (a: string | undefined, b: string) => !!a && !!get("SELECT 1 FROM blocks WHERE user_id=? AND target=?", a, b);
  app.get("/api/blocks", (c) => { const me = user(c); if (!me) return fail(c, 401, "请先登录"); return c.json({ users: all("SELECT u.id, u.nick, u.avatar_v FROM blocks b JOIN users u ON u.id=b.target WHERE b.user_id=? ORDER BY b.created DESC", me.id).map((u) => ({ id: u.id, nickname: u.nick, avatar_url: avatarUrl(u.id, u.avatar_v) })) }); });
  app.post("/api/blocks", async (c) => {
    const me = user(c); if (!me) return fail(c, 401, "登录后才能拉黑"); const b = await body(c);
    if (!idOk(b.id) || b.id === me.id || !byId(b.id)) return fail(c, 400, "拉黑对象不对");
    if (b.on === false) run("DELETE FROM blocks WHERE user_id=? AND target=?", me.id, b.id); else run("INSERT OR IGNORE INTO blocks VALUES(?,?,?)", me.id, b.id, now());
    return c.json({ blocked: b.on !== false });
  });
  const apart = (col: string) => `NOT EXISTS(SELECT 1 FROM blocks k WHERE (k.user_id=? AND k.target=${col}) OR (k.target=? AND k.user_id=${col}))`;
  app.get("/api/users/:id", (c) => {
    const u = byId(c.req.param("id")), me = user(c); if (!u) return fail(c, 404, "用户不存在");
    return c.json({ profile: { blocked: blocks(me?.id, u.id), id: u.id, nickname: u.nick, bio: u.bio, avatar_url: avatarUrl(u.id, u.avatar_v), post_count: postCount(u.id) } });
  });

  // ---- 社区 ----
  const postSql = `SELECT p.*, u.nick, u.avatar_v, (SELECT COUNT(*) FROM likes l WHERE l.type='post' AND l.target=p.id) like_n, (SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id) comment_n,
    EXISTS(SELECT 1 FROM likes l WHERE l.type='post' AND l.target=p.id AND l.user_id=?) liked, (SELECT COUNT(*) FROM votes v WHERE v.post_id=p.id) vote_n FROM posts p JOIN users u ON u.id=p.user_id`;
  // 没公布后续时，别人只能拿到截断后的牌谱；后面的内容不会离开服务器
  const outPost = (r: any, me: User | null) => { const own = me?.id === r.user_id, full = r.hand ? JSON.parse(r.hand) : null, closed = r.cut !== null && !r.revealed; return {
    cut: r.cut, closed,
    id: r.id, user_id: r.user_id, type: r.hand ? "replay" : "discussion", title: r.title, body: r.body, hand: full && closed && !own ? cutHand(full, r.cut) : full, ask: r.ask, tags: JSON.parse(r.tags), listed: !!r.listed,
    created_at: iso(r.created), created: r.created, profile: { nickname: r.nick, avatar_url: avatarUrl(r.user_id, r.avatar_v) },
    like_count: r.like_n, comment_count: r.comment_n, vote_count: r.vote_n, liked: !!r.liked, can_delete: me?.id === r.user_id || isAdmin(me),
  }; };
  const visible = (id: string, me: User | null) => {
    const r = idOk(id) ? get(`${postSql} WHERE p.id=?`, me?.id ?? "", id) : null;
    if (!r || isAdmin(me)) return r;
    return (!r.hidden || r.user_id === me?.id) && !blocks(me?.id, r.user_id) && !blocks(r.user_id, me?.id ?? "") ? r : null; // 拉黑后，直接打开链接也看不到对方的帖子
  };
  const notify = (to: string, me: User, type: string, post: string, message: string) => {
    if (to === me.id || blocks(to, me.id) || blocks(me.id, to) || (type.startsWith("like") && get("SELECT 1 FROM notifications WHERE user_id=? AND actor_id=? AND type=? AND post_id=?", to, me.id, type, post))) return;
    run("INSERT INTO notifications VALUES(?,?,?,?,?,?,0,?)", randomUUID(), to, me.id, type, post, message, now());
  };
  const voter = (c: Context, me: User | null, create = false) => {
    if (me) return me.id;
    let v = guest(c);
    if (!v && create) { v = "a-" + randomUUID(); if (!isApp(c)) cookie(c, "ppv", v, 365); }
    return v ?? "";
  };
  const tally = (c: Context, me: User | null, id: string, v = voter(c, me)) => ({
    mine: get("SELECT choice FROM votes WHERE post_id=? AND voter=?", id, v)?.choice ?? null,
    counts: Object.fromEntries(all("SELECT choice, COUNT(*) n FROM votes WHERE post_id=? GROUP BY choice", id).map((r) => [r.choice, r.n])),
  });
  const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "…" : s);

  app.get("/api/posts", (c) => {
    const me = user(c), before = Number(c.req.query("before")) || Number.MAX_SAFE_INTEGER, by = c.req.query("user"), hot = c.req.query("sort") === "hot", q = text(c.req.query("q"), 40), type = c.req.query("type");
    const where = ["p.hidden=0"], a: any[] = [me?.id ?? ""];
    if (c.req.query("liked")) { if (!me) return fail(c, 401, "请先登录"); where.push("EXISTS(SELECT 1 FROM likes x WHERE x.type='post' AND x.target=p.id AND x.user_id=?)"); a.push(me.id); }
    if (by) { where.push("p.user_id=?"); a.push(by); if (by !== me?.id) where.push("p.listed=1"); } else where.push("p.listed=1");
    if (me) { where.push(apart("p.user_id"), "NOT EXISTS(SELECT 1 FROM reports r WHERE r.type='post' AND r.target=p.id AND r.user_id=?)"); a.push(me.id, me.id, me.id); } // 拉黑的人、自己举报过的帖子不再出现
    if (q) { where.push("(instr(lower(p.title),lower(?))>0 OR instr(lower(p.body),lower(?))>0 OR instr(lower(p.tags),lower(?))>0)"); a.push(q, q, q); }
    if (type === "replay") where.push("p.hand IS NOT NULL"); if (type === "discussion") where.push("p.hand IS NULL");
    if (hot) { where.push("p.created>?"); a.push(now() - 30 * DAY); } else { where.push("p.created<?"); a.push(before); }
    const rows = all(`${postSql} WHERE ${where.join(" AND ")} ORDER BY ${hot ? "like_n*2+comment_n*3+vote_n DESC," : ""} p.created DESC LIMIT 21`, ...a);
    return c.json({ posts: rows.slice(0, 20).map((r) => outPost(r, me)), more: !hot && rows.length > 20 });
  });
  app.post("/api/posts", async (c) => {
    const me = user(c); if (!me) return fail(c, 401, "登录后才能发到社区");
    const b = await body(c); if (!idOk(b.id)) return fail(c, 400, "帖子编号不对，请重试");
    const had = get("SELECT user_id, hand, ask, cut, revealed, listed FROM posts WHERE id=?", b.id);
    if (had && had.user_id !== me.id) return fail(c, 409, "编号冲突，请重试");
    const title = text(b.title, 100), bd = text(b.body, 5000);
    // 只改文字时不用重传牌谱
    const keep = had && b.hand === undefined, talk = keep ? !had.hand : !b.hand;
    if (!keep && !talk && !isHand(b.hand)) return fail(c, 400, "牌谱数据不完整，无法发布");
    // 牌谱可以没有标题，讨论必须有
    if ((talk || title) && title.length < 3) return fail(c, 400, "标题至少 3 个字");
    if (talk && bd.length < 10) return fail(c, 400, "正文至少 10 个字");
    const ck = checkPost({ title, body: [bd, ...(Array.isArray(b.tags) ? b.tags : [])].join("\n") }); if (!ck.isClean || dirty(title, bd)) return fail(c, 400, ck.message ?? "内容里有不能发布的词");
    if (!had && limited(`post:${me.id}`, 30, 3600e3)) return fail(c, 429, "发得太快了，休息一会儿再发");
    const tags = JSON.stringify((Array.isArray(b.tags) ? b.tags : []).map((t: unknown) => text(t, 20)).filter(Boolean).slice(0, 5));
    // 私人字段不论客户端传没传都清掉
    const hand = keep ? had.hand : talk ? null : JSON.stringify({ ...b.hand, session: "", sessionId: "", note: "", star: false });
    const ask = keep ? had.ask : !talk && Number.isInteger(b.ask) && b.ask >= 0 && b.ask < b.hand.events.length ? b.ask : null;
    const cut = keep ? had.cut : talk || b.hand.brief ? null : ask ?? (Number.isInteger(b.cut) && b.cut >= 0 && b.cut <= b.hand.events.length ? b.cut : null);
    const revealed = had && had.cut === cut ? had.revealed : 0;
    const listed = b.listed === undefined && had ? had.listed : b.listed === false ? 0 : 1;
    // 重复提交同一篇（网络重试）只会更新，不会发两遍
    run(`INSERT INTO posts(id,user_id,title,body,hand,ask,cut,revealed,tags,listed,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET title=excluded.title, body=excluded.body, hand=excluded.hand, ask=excluded.ask, cut=excluded.cut, revealed=excluded.revealed, tags=excluded.tags, listed=excluded.listed`, b.id, me.id, title, bd, hand, ask, cut, revealed, tags, listed, now());
    if (had && had.ask !== ask) run("DELETE FROM votes WHERE post_id=?", b.id); // 问的是另一个决定了，旧票不算
    return c.json({ post: outPost(visible(b.id, me), me) });
  });
  app.get("/api/posts/:id", (c) => {
    const me = user(c), id = c.req.param("id"), r = visible(id, me);
    if (!r) return fail(c, 404, "这篇内容已被删除或链接不完整");
    const comments = all(`SELECT c.*, u.nick, u.avatar_v, (SELECT COUNT(*) FROM likes l WHERE l.type='comment' AND l.target=c.id) like_n, EXISTS(SELECT 1 FROM likes l WHERE l.type='comment' AND l.target=c.id AND l.user_id=?) liked
      FROM comments c JOIN users u ON u.id=c.user_id WHERE c.post_id=? AND ${apart("c.user_id")} AND NOT EXISTS(SELECT 1 FROM reports r WHERE r.type='comment' AND r.target=c.id AND r.user_id=?)
        AND (SELECT COUNT(*) FROM reports r WHERE r.type='comment' AND r.target=c.id) < 3 ORDER BY c.created LIMIT 1000`, me?.id ?? "", id, me?.id ?? "", me?.id ?? "", me?.id ?? "")
      .map((x) => ({ id: x.id, parent_id: x.parent_id, user_id: x.user_id, content: x.body, created_at: iso(x.created), like_count: x.like_n, liked: !!x.liked, can_delete: x.user_id === me?.id || isAdmin(me), profile: { nickname: x.nick, avatar_url: avatarUrl(x.user_id, x.avatar_v) } }));
    return c.json({ post: outPost(r, me), comments, vote: tally(c, me, id) });
  });
  app.delete("/api/posts/:id", (c) => {
    const me = user(c), r = visible(c.req.param("id"), me);
    if (!me || !r || (r.user_id !== me.id && !isAdmin(me))) return fail(c, 403, "只能删除自己的帖子");
    tx(() => wipe(r.id));
    return c.json({ ok: true });
  });
  // 楼主公布后续，并通知参与过投票和评论的人
  app.post("/api/posts/:id/reveal", (c) => {
    const me = user(c), r = visible(c.req.param("id"), me); if (!me || !r || r.user_id !== me.id) return fail(c, 403, "只有楼主能公布后续");
    if (r.cut !== null && !r.revealed) {
      run("UPDATE posts SET revealed=1 WHERE id=?", r.id);
      for (const u of all("SELECT user_id id FROM comments WHERE post_id=? UNION SELECT u.id FROM votes v JOIN users u ON u.id=v.voter WHERE v.post_id=?", r.id, r.id)) notify(u.id, me, "reveal", r.id, "公布了后续，来看看结果");
    }
    return c.json({ post: outPost(visible(r.id, me), me) });
  });
  app.post("/api/posts/:id/vote", async (c) => {
    const me = user(c), r = visible(c.req.param("id"), me), ch = (await body(c)).choice;
    if (!r || r.ask === null) return fail(c, 404, "这手牌没有投票");
    if (!["fold", "check", "call", "raise", "allin"].includes(ch)) return fail(c, 400, "选项不对");
    if (limited(`vote:${ip(c)}`, 600, 3600e3)) return fail(c, 429, "投票太频繁，请稍后再试");
    const v = voter(c, me, true);
    run("INSERT OR IGNORE INTO votes VALUES(?,?,?)", r.id, v, ch); // 看到答案后不能改票
    return c.json({ vote: tally(c, me, r.id, v) });
  });
  app.post("/api/posts/:id/comments", async (c) => {
    const me = user(c); if (!me) return fail(c, 401, "登录后才能评论");
    const b = await body(c), r = visible(c.req.param("id"), me), t = text(b.content, 500);
    if (!r) return fail(c, 404, "这篇内容已被删除"); if (!t) return fail(c, 400, "写点什么再发送");
    const ck = checkContent(t); if (!ck.isClean || dirty(t)) return fail(c, 400, ck.message ?? "内容里有不能发布的词");
    if (limited(`cm:${me.id}`, 60, 3600e3)) return fail(c, 429, "评论太频繁，请稍后再试");
    // 楼中楼只有两层：回复的回复也挂在最上面那条下面
    const to = b.reply_to ? get("SELECT * FROM comments WHERE id=? AND post_id=?", String(b.reply_to), r.id) : null, id = randomUUID();
    run("INSERT INTO comments VALUES(?,?,?,?,?,?)", id, r.id, me.id, to ? to.parent_id ?? to.id : null, t, now());
    if (to) notify(to.user_id, me, "reply", r.id, `回复了你的评论：“${cut(t, 40)}”`);
    if (!to || to.user_id !== r.user_id) notify(r.user_id, me, "comment", r.id, `评论了你的帖子：“${cut(t, 40)}”`);
    return c.json({ id });
  });
  app.delete("/api/comments/:id", (c) => {
    const me = user(c), r = get("SELECT * FROM comments WHERE id=?", c.req.param("id"));
    if (!me || !r || (r.user_id !== me.id && !isAdmin(me))) return fail(c, 403, "只能删除自己的评论");
    run("DELETE FROM comments WHERE id=?", r.id); return c.json({ ok: true });
  });
  app.post("/api/likes", async (c) => {
    const me = user(c); if (!me) return fail(c, 401, "登录后才能点赞");
    const b = await body(c); if (b.type !== "post" && b.type !== "comment") return fail(c, 400, "点赞对象不对");
    const cm = b.type === "comment" ? get("SELECT * FROM comments WHERE id=?", String(b.id)) : null, p = visible(b.type === "post" ? String(b.id) : cm?.post_id, me);
    if (!p || (b.type === "comment" && !cm)) return fail(c, 404, "这条内容已被删除");
    if (b.on) { run("INSERT OR IGNORE INTO likes VALUES(?,?,?,?)", me.id, b.type, b.id, now()); notify(cm ? cm.user_id : p.user_id, me, cm ? "like_comment" : "like_post", p.id, cm ? "赞了你的评论" : "赞了你的帖子"); }
    else run("DELETE FROM likes WHERE type=? AND target=? AND user_id=?", b.type, b.id, me.id);
    return c.json({ liked: !!b.on, count: get("SELECT COUNT(*) n FROM likes WHERE type=? AND target=?", b.type, b.id).n });
  });
  app.get("/api/notifications", (c) => {
    const me = user(c); if (!me) return fail(c, 401, "请先登录");
    return c.json({ notifications: all("SELECT n.*, u.nick, u.avatar_v, p.title FROM notifications n JOIN users u ON u.id=n.actor_id JOIN posts p ON p.id=n.post_id WHERE n.user_id=? AND " + apart("n.actor_id") + " ORDER BY n.created DESC LIMIT 50", me.id, me.id, me.id)
      .map((n) => ({ id: n.id, type: n.type, message: n.message, is_read: !!n.read, created_at: iso(n.created), actor: { nickname: n.nick, avatar_url: avatarUrl(n.actor_id, n.avatar_v) }, target: { id: n.post_id, title: n.title } })) });
  });
  app.post("/api/notifications/read", (c) => { const me = user(c); if (!me) return fail(c, 401, "请先登录"); run("UPDATE notifications SET read=1 WHERE user_id=?", me.id); return c.json({ ok: true }); });
  app.post("/api/reports", async (c) => {
    const me = user(c); if (!me) return fail(c, 401, "登录后才能举报");
    const b = await body(c); if (!["post", "comment", "user"].includes(b.type) || !idOk(b.id)) return fail(c, 400, "举报对象不对");
    run("INSERT OR IGNORE INTO reports VALUES(?,?,?,?,?,?)", b.type, b.id, me.id, text(b.reason, 40) || "other", text(b.detail, 500), now());
    // 三个不同的人举报就先隐藏，等管理员处理
    if (b.type === "post" && get("SELECT COUNT(*) n FROM reports WHERE type='post' AND target=?", b.id).n >= 3) run("UPDATE posts SET hidden=1 WHERE id=?", b.id);
    if (get("SELECT COUNT(*) n FROM reports WHERE type=? AND target=?", b.type, b.id).n === 1) for (const a of admins) opts.mail?.(a, "Poker+ 有新的举报", `类型：${b.type}\n原因：${b.reason}\n${text(b.detail, 500)}\n\n打开“我的 → 处理举报”查看。`).catch((e) => console.error("邮件没发出去", e));
    return c.json({ ok: true });
  });
  app.post("/api/feedback", async (c) => {
    const me = user(c), t = text((await body(c)).content, 2000); if (t.length < 5) return fail(c, 400, "再多写几个字"); if (limited(`fb:${ip(c)}`, 10, 3600e3)) return fail(c, 429, "提交太频繁，请稍后再试");
    run("INSERT INTO feedback(user_id,content,created) VALUES(?,?,?)", me?.id ?? null, t, now()); return c.json({ ok: true });
  });
  // ---- 管理员：看举报，放行、删除或停用账号 ----
  app.get("/api/admin", (c) => {
    if (!isAdmin(user(c))) return fail(c, 403, "需要管理员账号");
    const items = all("SELECT type, target, COUNT(*) n, GROUP_CONCAT(DISTINCT reason) reasons, GROUP_CONCAT(NULLIF(detail,''), ' / ') details, MAX(created) created FROM reports GROUP BY type, target ORDER BY created DESC LIMIT 200").map((r) => {
      const t = r.type === "post" ? get("SELECT p.title, p.body, p.hidden, u.id uid, u.nick FROM posts p JOIN users u ON u.id=p.user_id WHERE p.id=?", r.target) : r.type === "comment" ? get("SELECT c.body, c.post_id, u.id uid, u.nick FROM comments c JOIN users u ON u.id=c.user_id WHERE c.id=?", r.target) : get("SELECT id uid, nick, bio body FROM users WHERE id=?", r.target);
      return t && { type: r.type, id: r.target, count: r.n, reasons: r.reasons.split(","), details: r.details ?? "", created: r.created, title: t.title ?? "", body: t.body ?? "", post: r.type === "post" ? r.target : t.post_id ?? null, user: { id: t.uid, nickname: t.nick }, hidden: !!t.hidden };
    }).filter(Boolean);
    return c.json({ reports: items, feedback: all("SELECT f.id, f.content, f.created, u.email FROM feedback f LEFT JOIN users u ON u.id=f.user_id ORDER BY f.id DESC LIMIT 200") });
  });
  const wipe = (post: string) => { run("DELETE FROM likes WHERE (type='post' AND target=?) OR (type='comment' AND target IN (SELECT id FROM comments WHERE post_id=?))", post, post); run("DELETE FROM posts WHERE id=?", post); };
  app.post("/api/admin", async (c) => {
    const me = user(c); if (!isAdmin(me)) return fail(c, 403, "需要管理员账号");
    const b = await body(c); if (!idOk(b.id) || !["post", "comment", "user"].includes(b.type)) return fail(c, 400, "处理对象不对");
    const uid = b.type === "user" ? b.id : get(`SELECT user_id FROM ${b.type === "post" ? "posts" : "comments"} WHERE id=?`, b.id)?.user_id, u = uid && byId(uid);
    if (b.action === "ban" && (!u || isAdmin(u))) return fail(c, 400, "不能停用这个账号");
    tx(() => {
      if (b.action === "keep" && b.type === "post") run("UPDATE posts SET hidden=0 WHERE id=?", b.id);
      if (b.action === "remove" && b.type === "post") wipe(b.id);
      if (b.action === "remove" && b.type === "comment") run("DELETE FROM comments WHERE id=?", b.id);
      if (b.action === "ban") { for (const p of all("SELECT id FROM posts WHERE user_id=?", u!.id)) wipe(p.id); run("DELETE FROM comments WHERE user_id=?", u!.id); run("DELETE FROM tokens WHERE user_id=?", u!.id); run("INSERT OR IGNORE INTO bans VALUES(?,?)", u!.email, now()); }
      run("DELETE FROM reports WHERE type=? AND target=?", b.type, b.id);
    });
    return c.json({ ok: true });
  });
  app.all("/api/*", (c) => fail(c, 404, "接口不存在"));
  return { app, postMeta: (id: string) => { const r = visible(id, null); return r ? { title: r.title as string, nick: r.nick as string } : null; } };
}
