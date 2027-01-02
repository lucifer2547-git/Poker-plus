import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.ts";
import { createApp } from "../app.ts";
import { seedSamples } from "../samples.ts";
import { samples } from "../../shared/samples.ts";
import { isHand, settle, stateAt } from "../../shared/hand.ts";
// @ts-ignore
import { checkContent, checkPost } from "../../src/utils/contentFilter.js";

test("示例牌谱本身没有错，文字能过发帖规则", () => {
  for (const s of samples()) {
    if (s.hand) { assert.ok(isHand(s.hand), s.id); assert.ok(settle(s.hand).done, `${s.id} 没记完`); }
    if (s.ask !== null) assert.equal(stateAt(s.hand!, s.ask).toAct, s.hand!.players.findIndex((p) => p.id === s.hand!.heroId), `${s.id} 投票没停在自己行动前`);
    assert.ok(checkPost({ title: s.title, body: s.body }).isClean, s.id); for (const c of s.comments) assert.ok(checkContent(c.text).isClean, c.text);
  }
});
test("示例帖子只放一次，能整批清掉，真实用户不受影响", async () => {
  const db = openDb(":memory:"), { app } = createApp(db), H = { "x-poker-plus": "1", "content-type": "application/json" };
  const n = (t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as any).n;
  seedSamples(db, true); assert.equal(n("posts"), samples().length);
  const list = async () => (await (await app.request("/api/posts")).json()).posts;
  const feed = await list(); assert.ok(feed.every((p: any) => p.user_id.startsWith("sample-user-")));
  assert.equal(feed.find((p: any) => p.id === "sample-river-shove").hand.players.filter((p: any) => p.cards[0]).length, 1, "没公布的底牌不能发出去");
  assert.match((await (await app.request("/api/users/sample-user-A")).json()).profile.bio, /测试内容/, "主页要说明是测试账号");
  const r = await app.request("/api/register", { method: "POST", headers: H, body: JSON.stringify({ email: "a@x.co", password: "password1", nick: "真人" }) }), cookie = r.headers.getSetCookie()[0].split(";")[0], me = { ...H, cookie };
  await app.request("/api/posts", { method: "POST", headers: me, body: JSON.stringify({ id: "real-post-1", title: "真人发的帖子", body: "这是真人写的正文内容" }) });
  await app.request("/api/posts/sample-river-shove/comments", { method: "POST", headers: me, body: JSON.stringify({ content: "真人评论" }) });
  await app.request("/api/likes", { method: "POST", headers: me, body: JSON.stringify({ type: "post", id: "sample-river-shove", on: true }) });
  db.prepare("DELETE FROM posts WHERE id='sample-quick-qq'").run(); seedSamples(db, true); assert.equal(n("posts"), samples().length, "重启不重复，删掉的不回来");
  assert.equal((await app.request("/api/login", { method: "POST", headers: H, body: JSON.stringify({ email: "sample-a@example.invalid", password: "0" }) })).status, 401);
  seedSamples(db, false); assert.deepEqual((await list()).map((p: any) => p.id), ["real-post-1"]);
  assert.deepEqual([n("users"), n("likes"), n("votes"), n("comments")], [1, 0, 0, 0]);
});
