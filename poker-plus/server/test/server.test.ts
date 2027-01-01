import test from "node:test";
import assert from "node:assert/strict";
import { isPersistent, openDb } from "../db.ts";
import { createApp } from "../app.ts";
import { positions, type Hand } from "../../shared/hand.ts";

const hand = (note = ""): Hand => ({ v: 2, session: "周五局", sessionId: "s1", playedAt: Date.now(), sb: 1, bb: 2, ante: 0, blinds: true, startStreet: 0, startEach: 0, startDead: 0, heroId: 0,
  players: positions(2).map((pos, id) => ({ id, pos, name: "", stack: null, cards: [null, null] })), firstPre: 0, firstPost: 1, events: [{ t: "act", p: 0, k: "fold" }], winners: null, note, star: false });
function client(app: any) {
  const jar = new Map<string, string>();
  return async (method: string, path: string, body?: any, headers: any = { "x-poker-plus": "1" }) => {
    const r = await app.request(path, { method, body: body && JSON.stringify(body), headers: { ...headers, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") } });
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(";")[0].split("="); v ? jar.set(k, v) : jar.delete(k); }
    return { s: r.status, ...(await r.json()) };
  };
}
const setup = () => createApp(openDb(":memory:"), { admins: ["boss@x.co"] }).app;
const reg = (c: any, email: string) => c("POST", "/api/register", { email, password: "password1", nick: email.split("@")[0] });

test("注册、登录、错误密码、退出", async () => {
  const app = setup(), c = client(app), d = client(app);
  assert.equal((await reg(c, "a@x.co")).user.nick, "a");
  assert.equal((await reg(d, "A@x.co")).s, 409);
  assert.equal((await d("POST", "/api/login", { email: "a@x.co", password: "wrong" })).s, 401);
  assert.equal((await d("POST", "/api/login", { email: "A@X.co", password: "password1" })).s, 200);
  assert.equal((await c("GET", "/api/me")).user.email, "a@x.co");
  await c("POST", "/api/logout"); assert.equal((await c("GET", "/api/me")).user, null);
  assert.equal((await d("GET", "/api/me")).user.email, "a@x.co");
  assert.equal((await d("POST", "/api/logout", undefined, {})).s, 403, "缺少自定义头要拒绝");
});
test("两台设备同步、冲突以新的为准、删除能传播", async () => {
  const app = setup(), a = client(app), b = client(app); await reg(a, "a@x.co"); await b("POST", "/api/login", { email: "a@x.co", password: "password1" });
  const t = Date.now() - 1000;
  let r = await a("POST", "/api/sync", { since: 0, changes: [{ id: "hand-0001", kind: "hand", data: hand("第一版"), updated: t }] });
  assert.deepEqual(r.accepted, ["hand-0001"]);
  r = await b("POST", "/api/sync", { since: 0, changes: [] }); assert.equal(r.changes[0].data.note, "第一版"); const cur = r.cursor;
  await b("POST", "/api/sync", { since: cur, changes: [{ id: "hand-0001", kind: "hand", data: hand("新版"), updated: t + 100 }] });
  r = await a("POST", "/api/sync", { since: 99, changes: [{ id: "hand-0001", kind: "hand", data: hand("旧改动"), updated: t + 50 }] });
  assert.equal(r.stale[0].data.note, "新版"); assert.equal(r.reset, true);
  await a("POST", "/api/sync", { since: 0, changes: [{ id: "hand-0001", kind: "hand", data: null, deleted: true, updated: t + 200 }] });
  r = await b("POST", "/api/sync", { since: cur, changes: [] }); assert.equal(r.changes[0].deleted, true);
});
test("一条坏数据不拖累同批其他记录；重复推送不产生新版本", async () => {
  const app = setup(), a = client(app); await reg(a, "a@x.co");
  const good = { id: "hand-good", kind: "hand", data: hand(), updated: 5 };
  let r = await a("POST", "/api/sync", { since: 0, changes: [{ id: "hand-bad1", kind: "hand", data: { v: 2 }, updated: 5 }, good] });
  assert.deepEqual([r.accepted, r.invalid], [["hand-good"], ["hand-bad1"]]);
  const c = r.cursor; r = await a("POST", "/api/sync", { since: c, changes: [good] }); assert.equal(r.cursor, c); assert.equal(r.changes.length, 0);
});
test("用户之间互相看不到牌谱", async () => {
  const app = setup(), a = client(app), b = client(app); await reg(a, "a@x.co"); await reg(b, "b@x.co");
  await a("POST", "/api/sync", { since: 0, changes: [{ id: "hand-0001", kind: "hand", data: hand("秘密"), updated: 5 }] });
  assert.equal((await b("POST", "/api/sync", { since: 0, changes: [] })).changes.length, 0);
  assert.equal((await client(app)("POST", "/api/sync", { since: 0 })).s, 401);
});
const P = { id: "post-0001", title: "河牌怎么打", body: "", hand: hand("私人备注"), ask: 0, tags: ["深筹", "河牌"] };
test("发布幂等、去除私人字段、仅链接可见、改文字不丢牌谱", async () => {
  const app = setup(), a = client(app), g = client(app), b = client(app); await reg(a, "a@x.co"); await reg(b, "b@x.co");
  assert.equal((await g("POST", "/api/posts", P)).s, 401); await a("POST", "/api/posts", P); await a("POST", "/api/posts", P);
  const f = await g("GET", "/api/posts"); assert.equal(f.posts.length, 1); assert.ok(!JSON.stringify(f).includes("私人备注") && !JSON.stringify(f).includes("周五局")); assert.deepEqual(f.posts[0].tags, ["深筹", "河牌"]);
  assert.equal((await b("POST", "/api/posts", P)).s, 409);
  const e = (await a("POST", "/api/posts", { id: "post-0001", title: "改个标题", body: "x" })).post; assert.equal(e.title, "改个标题"); assert.ok(e.hand); assert.equal(e.ask, 0);
  await a("POST", "/api/posts", { ...P, id: "post-0002", listed: false }); assert.equal((await g("GET", "/api/posts")).posts.length, 1); assert.equal((await g("GET", "/api/posts/post-0002")).s, 200);
  assert.equal((await b("DELETE", "/api/posts/post-0001")).s, 403); assert.equal((await a("DELETE", "/api/posts/post-0001")).s, 200);
});
test("讨论帖、类型筛选、搜标签、关键词拦截", async () => {
  const app = setup(), a = client(app); await reg(a, "a@x.co");
  assert.equal((await a("POST", "/api/posts", { ...P, id: "post-bare", title: "" })).post.title, "", "牌谱可以没有标题"); assert.equal((await a("POST", "/api/posts", { ...P, id: "post-bare", title: "短" })).s, 400); await a("DELETE", "/api/posts/post-bare");
  assert.equal((await a("POST", "/api/posts", { id: "talk-0002", title: "", body: "讨论没有标题不让发，要提示" })).s, 400);
  assert.equal((await a("POST", "/api/posts", { id: "talk-0001", title: "短码怎么打", body: "嗯" })).s, 400);
  assert.equal((await a("POST", "/api/posts", { id: "talk-0001", title: "周末组局缺人", body: "想来的加我微信，稳赢不亏" })).s, 400);
  assert.equal((await a("POST", "/api/posts", { id: "talk-0001", title: "短码怎么打", body: "二十个大盲以下大家怎么调整？", ask: 3 })).post.type, "discussion"); await a("POST", "/api/posts", P);
  const ids = async (q: string) => (await a("GET", "/api/posts?" + q)).posts.map((p: any) => p.id); assert.deepEqual(await ids("type=discussion"), ["talk-0001"]); assert.deepEqual(await ids("type=replay"), ["post-0001"]); assert.deepEqual(await ids("q=" + encodeURIComponent("深筹")), ["post-0001"]);
});
test("投票一次为准、点赞、楼中楼、通知、我的点赞", async () => {
  const app = setup(), a = client(app), g = client(app), b = client(app); await reg(a, "a@x.co"); await reg(b, "b@x.co"); await a("POST", "/api/posts", P);
  assert.deepEqual((await g("POST", "/api/posts/post-0001/vote", { choice: "call" })).vote, { mine: "call", counts: { call: 1 } }); assert.deepEqual((await g("POST", "/api/posts/post-0001/vote", { choice: "fold" })).vote.counts, { call: 1 });
  assert.equal((await b("POST", "/api/likes", { type: "post", id: "post-0001", on: true })).count, 1); await b("POST", "/api/likes", { type: "post", id: "post-0001", on: false }); await b("POST", "/api/likes", { type: "post", id: "post-0001", on: true });
  assert.equal((await b("GET", "/api/posts?liked=1")).posts.length, 1);
  const c1 = (await b("POST", "/api/posts/post-0001/comments", { content: "我会弃" })).id; const c2 = (await a("POST", "/api/posts/post-0001/comments", { content: "为什么", reply_to: c1 })).id; await b("POST", "/api/posts/post-0001/comments", { content: "赔率不够", reply_to: c2 });
  const cs = (await g("GET", "/api/posts/post-0001")).comments; assert.deepEqual(cs.map((x: any) => x.parent_id), [null, c1, c1]);
  await a("POST", "/api/likes", { type: "comment", id: c1, on: true });
  assert.deepEqual((await a("GET", "/api/notifications")).notifications.map((n: any) => n.type).sort(), ["comment", "like_post", "reply"]); assert.deepEqual((await b("GET", "/api/notifications")).notifications.map((n: any) => n.type).sort(), ["like_comment", "reply"]);
  await a("POST", "/api/notifications/read"); assert.ok((await a("GET", "/api/notifications")).notifications.every((n: any) => n.is_read));
});
test("举报三次隐藏、昵称唯一且 30 天一改、头像、注销", async () => {
  const app = setup(), a = client(app), g = client(app); await reg(a, "a@x.co"); await a("POST", "/api/posts", P);
  for (const e of ["c", "d", "e"]) { const x = client(app); await reg(x, `${e}@x.co`); await x("POST", "/api/reports", { type: "post", id: "post-0001", reason: "spam" }); }
  assert.equal((await g("GET", "/api/posts/post-0001")).s, 404); assert.equal((await a("GET", "/api/posts/post-0001")).s, 200);
  assert.equal((await a("PATCH", "/api/me", { nick: "C" })).s, 409); assert.equal((await a("PATCH", "/api/me", { nick: "新名字", bio: "你好" })).user.nick, "新名字"); assert.equal((await a("PATCH", "/api/me", { nick: "再改" })).s, 400);
  const png = "data:image/png;base64,iVBORw0KGgo="; const u = (await a("PATCH", "/api/me", { avatar: png })).user; const r = await app.request(u.avatar_url); assert.equal(r.headers.get("content-type"), "image/png"); assert.equal((await a("PATCH", "/api/me", { avatar: "data:text/html;base64,AAAA" })).s, 400);
  assert.equal((await a("DELETE", "/api/me", { password: "nope" })).s, 401); assert.equal((await a("DELETE", "/api/me", { password: "password1" })).s, 200); assert.equal((await a("GET", "/api/me")).user, null);
});
test("分享到某条街：后续不出服务器，公布后才可见并通知参与者", async () => {
  const app = setup(), a = client(app), g = client(app), b = client(app); await reg(a, "a@x.co"); await reg(b, "b@x.co");
  const h: Hand = { ...hand(), players: hand().players.map((p, i) => ({ ...p, cards: i ? ["7d", "7s"] : ["Ah", "Kh"] })), events: [{ t: "act", p: 0, k: "call" }, { t: "act", p: 1, k: "check" }, { t: "board", cards: ["Kd", "7c", "2h"] }, { t: "act", p: 1, k: "check" }, { t: "act", p: 0, k: "raise", to: 4 }, { t: "act", p: 1, k: "fold" }], winners: [[0]] };
  await a("POST", "/api/posts", { id: "post-cut1", title: "打到翻牌", hand: h, cut: 2 });
  const see = async (c: any) => (await c("GET", "/api/posts/post-cut1")).post; let p = await see(g);
  assert.equal(p.hand.events.length, 2); assert.equal(p.closed, true); assert.ok(!/7d|Kd|raise/.test(JSON.stringify(p.hand))); assert.ok(!/7d|Kd/.test(JSON.stringify((await g("GET", "/api/posts")).posts[0].hand))); assert.equal((await see(a)).hand.events.length, 6);
  await b("POST", "/api/posts/post-cut1/comments", { content: "我猜会下注" }); assert.equal((await b("POST", "/api/posts/post-cut1/reveal")).s, 403); assert.equal((await a("POST", "/api/posts/post-cut1/reveal")).post.closed, false);
  p = await see(g); assert.equal(p.hand.events.length, 6); assert.deepEqual(p.hand.players[1].cards, ["7d", "7s"]); assert.equal((await b("GET", "/api/notifications")).notifications[0].type, "reveal");
  await a("POST", "/api/posts", { id: "post-cut1", title: "只改标题", body: "" }); assert.equal((await see(g)).closed, false);
  await a("POST", "/api/posts", { id: "post-ask1", title: "带投票", hand: h, ask: 4, cut: 6 }); assert.equal((await g("GET", "/api/posts/post-ask1")).post.hand.events.length, 4, "有提问时停在提问点");
});
test("游客投票后注册，票归到账号；换了提问点旧票作废", async () => {
  const app = setup(), a = client(app), g = client(app); await reg(a, "a@x.co"); await a("POST", "/api/posts", { ...P, id: "post-vote" });
  const ask = (await a("GET", "/api/posts/post-vote")).post.ask; assert.notEqual(ask, null);
  await g("POST", "/api/posts/post-vote/vote", { choice: "call" }); await reg(g, "g@x.co");
  let v = (await g("GET", "/api/posts/post-vote")).vote; assert.equal(v.mine, "call"); assert.deepEqual(v.counts, { call: 1 });
  v = (await g("POST", "/api/posts/post-vote/vote", { choice: "fold" })).vote; assert.deepEqual(v.counts, { call: 1 }, "不能换身份再投一次");
  await a("POST", "/api/posts", { ...P, id: "post-vote", title: "只改标题不影响投票" }); assert.deepEqual((await g("GET", "/api/posts/post-vote")).vote.counts, { call: 1 });
  await a("POST", "/api/posts", { ...P, id: "post-vote", ask: null }); assert.deepEqual((await g("GET", "/api/posts/post-vote")).vote.counts, {});
});
test("匿名卷不算持久化", () => {
  const l = (root: string) => `36 35 8:1 ${root} /data rw,relatime - ext4 /dev/sda1 rw`;
  assert.equal(isPersistent(l("/var/lib/docker/volumes/poker-data/_data"), "/data"), true); assert.equal(isPersistent(l("/srv/poker"), "/data"), true);
  assert.equal(isPersistent(l(`/var/lib/docker/volumes/${"a1".repeat(32)}/_data`), "/data"), false); assert.equal(isPersistent("", "/data"), false);
});
