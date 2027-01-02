// App Store 要求的东西：拉黑、处理举报、找回密码、App 里的登录
import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.ts";
import { createApp } from "../app.ts";

function client(app: any, native = false) {
  let cookie = "", token = "";
  const f = async (method: string, path: string, body?: any) => {
    const r = await app.request("/api" + path, { method, body: body && JSON.stringify(body), headers: native ? { "x-poker-plus": "app", "x-device": "device-0123456789abcdef", origin: "capacitor://localhost", ...(token && { authorization: `Bearer ${token}` }) } : { "x-poker-plus": "1", cookie } });
    const set = r.headers.getSetCookie(); if (native) assert.equal(set.filter((x: string) => !/Max-Age=0/.test(x)).length, 0, "App 里不该发 Cookie"); else if (set.length) cookie = set.map((x: string) => x.split(";")[0]).join("; ");
    const j = await r.json(); if (j.token) token = j.token; return { s: r.status, cors: r.headers.get("access-control-allow-origin"), ...j };
  };
  return Object.assign(f, { token: () => token });
}
const reg = (c: any, n: string) => c("POST", "/register", { email: `${n}@x.co`, password: "password1", nick: n });
const talk = (c: any, id: string) => c("POST", "/posts", { id, title: "一个讨论标题", body: "正文内容要超过十个字才可以" });

test("拉黑后互相看不到帖子、评论和通知，可以解除", async () => {
  const { app } = createApp(openDb(":memory:")), a = client(app), b = client(app), g = client(app); const A = (await reg(a, "aa")).user.id, B = (await reg(b, "bb")).user.id;
  await talk(a, "post-aaaa"); await talk(b, "post-bbbb"); await b("POST", "/posts/post-aaaa/comments", { content: "拉黑前的评论" });
  const ids = async (c: any) => (await c("GET", "/posts")).posts.map((p: any) => p.id).sort();
  assert.equal((await a("POST", "/blocks", { id: A })).s, 400); assert.equal((await g("POST", "/blocks", { id: A })).s, 401);
  assert.equal((await a("POST", "/blocks", { id: B })).blocked, true);
  assert.deepEqual(await ids(a), ["post-aaaa"]); assert.deepEqual(await ids(b), ["post-bbbb"]); assert.equal((await ids(g)).length, 2);
  assert.equal((await a("GET", "/posts/post-aaaa")).comments.length, 0); assert.equal((await g("GET", "/posts/post-aaaa")).comments.length, 1); assert.equal((await a("GET", "/notifications")).notifications.length, 0);
  assert.equal((await b("POST", "/posts/post-aaaa/comments", { content: "还想评论" })).s, 404); assert.equal((await a("GET", "/posts/post-bbbb")).s, 404); assert.equal((await b("GET", "/posts/post-aaaa")).s, 404); // 直接打开链接也看不到
  assert.equal((await a("GET", `/users/${B}`)).profile.blocked, true); assert.equal((await a("GET", "/blocks")).users[0].nickname, "bb");
  await a("POST", "/blocks", { id: B, on: false }); assert.equal((await ids(a)).length, 2); assert.equal((await a("GET", "/posts/post-aaaa")).comments.length, 1);
});
test("举报过的马上从自己这里消失；管理员能放行、删除、停用账号", async () => {
  const sent: string[] = [], { app } = createApp(openDb(":memory:"), { admins: ["boss@x.co"], mail: async (to, sub) => sent.push(`${to}|${sub}`) });
  const boss = client(app), a = client(app), b = client(app); await reg(boss, "boss"); await reg(a, "aa"); const B = (await reg(b, "bb")).user.id;
  await talk(b, "post-bad1"); await talk(b, "post-bad2"); const cm = (await b("POST", "/posts/post-bad1/comments", { content: "不好的评论" })).id;
  await a("POST", "/reports", { type: "post", id: "post-bad1", reason: "spam", detail: "广告" }); await a("POST", "/reports", { type: "comment", id: cm, reason: "harassment" });
  assert.deepEqual((await a("GET", "/posts")).posts.map((p: any) => p.id), ["post-bad2"]); assert.equal((await a("GET", "/posts/post-bad1")).comments.length, 0); assert.equal(sent.length, 2);
  assert.equal((await a("GET", "/admin")).s, 403); assert.equal((await a("POST", "/admin", { type: "post", id: "post-bad1", action: "remove" })).s, 403);
  let r = (await boss("GET", "/admin")).reports; assert.equal(r.length, 2); assert.equal(r.find((x: any) => x.type === "post").details, "广告");
  await boss("POST", "/admin", { type: "post", id: "post-bad1", action: "keep" }); assert.equal((await a("GET", "/posts")).posts.length, 2);
  await boss("POST", "/admin", { type: "comment", id: cm, action: "remove" }); assert.equal((await boss("GET", "/posts/post-bad1")).comments.length, 0); assert.equal((await boss("GET", "/admin")).reports.length, 0);
  await a("POST", "/reports", { type: "user", id: B, reason: "spam" }); await boss("POST", "/admin", { type: "user", id: B, action: "ban" });
  assert.equal((await a("GET", "/posts")).posts.length, 0); assert.equal((await b("GET", "/me")).user, null); assert.equal((await b("POST", "/login", { email: "bb@x.co", password: "password1" })).s, 403);
  assert.equal((await boss("POST", "/admin", { type: "user", id: (await boss("GET", "/me")).user.id, action: "ban" })).s, 400);
});
test("找回密码：验证码有次数和时间限制，改完旧登录失效", async () => {
  let t = Date.now(); const box: string[] = [], { app } = createApp(openDb(":memory:"), { now: () => t, mail: async (_to, _s, x) => box.push(x) }), a = client(app), n = client(app); await reg(a, "aa");
  assert.equal((await n("GET", "/config")).reset, true); assert.equal((await n("POST", "/reset", { email: "nobody@x.co" })).ok, true); assert.equal(box.length, 0);
  await n("POST", "/reset", { email: "AA@x.co" }); const code = () => box.at(-1)!.match(/\d{6}/)![0], go = (c: string) => n("POST", "/reset/confirm", { email: "aa@x.co", code: c, password: "newpass99" });
  const bad = code() === "000000" ? "000001" : "000000"; for (let i = 0; i < 5; i++) assert.equal((await go(bad)).s, 400); assert.equal((await go(code())).s, 400, "试错 5 次后正确的也不能用");
  await n("POST", "/reset", { email: "aa@x.co" }); t += 16 * 6e4; assert.equal((await go(code())).s, 400, "过期"); await n("POST", "/reset", { email: "aa@x.co", lang: "en" }); assert.match(box.at(-1)!, /Your code/);
  assert.equal((await go(code())).user.nick, "aa"); assert.equal((await a("GET", "/me")).user, null); assert.equal((await a("POST", "/login", { email: "aa@x.co", password: "newpass99" })).s, 200); assert.equal((await go(code())).s, 400, "不能重复用");
  const off = client(createApp(openDb(":memory:")).app); assert.equal((await off("GET", "/config")).reset, false); assert.equal((await off("POST", "/reset", { email: "a@x.co" })).s, 404);
});
test("App 用令牌登录，跨域只放行 App，网页不受影响", async () => {
  const { app } = createApp(openDb(":memory:")), a = client(app, true), w = client(app); const r = await reg(a, "aa"); assert.ok(r.token); assert.equal(r.cors, "capacitor://localhost"); assert.equal((await a("GET", "/me")).user.nick, "aa");
  assert.equal((await reg(w, "ww")).token, undefined); assert.equal((await w("GET", "/me")).user.nick, "ww");
  const pre = (o: string) => app.request("/api/sync", { method: "OPTIONS", headers: { origin: o, "access-control-request-method": "POST" } }); assert.equal((await pre("capacitor://localhost")).status, 204); assert.equal((await pre("https://evil.example")).headers.get("access-control-allow-origin"), null);
  await w("POST", "/posts", { id: "post-vote", title: "投票贴", hand: { v: 2, session: "", sessionId: "s", playedAt: 1, sb: 1, bb: 2, ante: 0, blinds: true, startStreet: 0, startEach: 0, startDead: 0, heroId: 0, players: [{ id: 0, pos: "SB", name: "", stack: null, cards: [null, null] }, { id: 1, pos: "BB", name: "", stack: null, cards: [null, null] }], firstPre: 0, firstPost: 1, events: [{ t: "act", p: 0, k: "fold" }], winners: null, note: "", star: false }, ask: 0 });
  await a("POST", "/logout"); assert.equal((await a("GET", "/me")).user, null, "退出后令牌失效"); const g = client(app, true); await g("POST", "/posts/post-vote/vote", { choice: "call" }); assert.equal((await g("GET", "/posts/post-vote")).vote.mine, "call");
  await g("POST", "/login", { email: "aa@x.co", password: "password1" }); assert.equal((await g("GET", "/posts/post-vote")).vote.mine, "call", "登录后票归到账号"); assert.deepEqual((await g("GET", "/posts/post-vote")).vote.counts, { call: 1 });
});
