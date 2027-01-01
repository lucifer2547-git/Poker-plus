import test from "node:test";
import assert from "node:assert/strict";
import { parseShorthand } from "../../shared/shorthand.ts";
import { isHand, newHand, settle, stateAt } from "../../shared/hand.ts";
const D = { sb: 1, bb: 2, n: 6 };
const ok = (t: string) => { const r = parseShorthand(t, D); assert.equal(r.error, null, `${t} -> ${r.error}`); assert.ok(isHand(r.hand)); return r; };
test("中文写法", () => {
  const { hand: h, bad } = ok("6人 1/2 筹码260 我BTN AhKh\nCO加注6，我加18，CO跟\n翻牌 Kd7c2h CO过 我下20 CO跟\n转牌 Ts CO过 我下40 CO跟\n河牌 3h CO全下 我跟\nCO 7d7s");
  const s = stateAt(h!); assert.deepEqual(bad, []); assert.equal(s.pot, 523); assert.deepEqual(s.board, ["Kd", "7c", "2h", "Ts", "3h"]); assert.equal(settle(h!).net[3], -260);
});
test("英文缩写、连写、大盲单位", () => {
  const { hand: h } = ok("hero BTN AhKh CO r3bb BTN r18c Kd7c2h x b20c Ts x x 3h x x");
  assert.equal(stateAt(h!).pot, 79); assert.equal(stateAt(h!).phase, "showdown");
});
test("语音转文字的口语", () => {
  const { hand: h } = ok("六人桌，我在按钮位，红桃A红桃K。关煞加注到六，我加注十八，关煞跟注。翻牌方块K梅花七红桃二，关煞过牌，我下注二十，关煞弃牌");
  assert.deepEqual(h!.players[3].cards, ["Ah", "Kh"]); assert.deepEqual(stateAt(h!).board, ["Kd", "7c", "2h"]); assert.equal(settle(h!).net[3], 21);
  const r = ok("我BTN 10♠10♥ CO加注一百五 我跟"); assert.deepEqual(r.hand!.players[3].cards, ["Ts", "Th"]); assert.equal(stateAt(r.hand!).high, 150);
});
test("没写人数时按位置扩桌；没记公共牌也能继续", () => {
  const { hand: h } = ok("我UTG+1 QsQd 加6 BB跟 翻牌 BB过 我下8 BB弃"); assert.equal(h!.players.length, 7); assert.deepEqual(stateAt(h!).board, [null, null, null]); assert.equal(settle(h!).net[1], 7);
});
test("错误说得清楚", () => {
  const e = (t: string) => parseShorthand(t, D).error;
  assert.match(e("AhKh CO加6")!, /位置/); assert.match(e("我BTN AhAh")!, /两次/); assert.match(e("我BTN CO加6 我过")!, /不能过牌/); assert.match(e("我BTN 全下")!, /金额/);
  assert.match(e("6人 我LJ")!, /没有 LJ/); assert.equal(e(""), ""); assert.deepEqual(parseShorthand("我BTN AhKh 感觉不错", D).bad.join(""), "感觉不错");
});
test("极速记", () => {
  const h = newHand({ players: [{ id: 0, pos: "BTN", name: "", stack: null, cards: ["Ah", "Kh"] }], brief: { net: -120 }, blinds: false, events: [{ t: "board", cards: ["Kd", "7c", "2h"] }] });
  assert.ok(isHand(h)); assert.equal(settle(h).net[0], -120); assert.equal(settle(h).names[0], "一对"); assert.ok(isHand({ ...h, brief: { net: null } })); assert.ok(!isHand({ ...h, brief: { net: "x" } })); assert.ok(!isHand({ ...h, brief: undefined }));
});

test("别人的牌：不显示 0，牌面换成亮牌的人", async () => {
  const { duel, leadOf, mine, myNet } = await import("../../shared/hand.ts"); const p = (t: string) => parseShorthand(t, { sb: 1, bb: 2, n: 6 }).hand!;
  const other = p("6人 1/2 筹码200 我UTG\n我弃 CO加注6 BTN加18 CO跟\n翻牌 Kd7c2h CO过 BTN下20 CO跟\n转牌 Ts CO过 BTN过\n河牌 3h CO过 BTN过\nCO 7d7s BTN AhKh");
  assert.equal(mine(other), false); assert.equal(myNet(other), null); assert.equal(other.players[leadOf(other)].pos, "CO"); assert.equal(leadOf(other, false), -1); assert.equal(duel(other), "CO 对 BTN");
  const fold = p("6人 1/2 筹码200 我UTG\n我弃 CO加注6 BTN加18 CO弃"); assert.equal(myNet(fold), null); assert.equal(duel(fold), "CO 对 BTN");
  const blind = p("6人 1/2 筹码200 我BB\nCO加注6 BTN加18 我弃 CO弃"); assert.equal(myNet(blind), -2);
  const me = p("6人 1/2 筹码200 我BTN AhKh\nCO加注6 我加18 CO弃"); assert.equal(mine(me), true); assert.equal(myNet(me), 9); assert.equal(me.players[leadOf(me)].pos, "BTN");
});
