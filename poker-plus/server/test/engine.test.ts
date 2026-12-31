import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, equity, handName } from "../../shared/cards.ts";
import { cutHand, flopPot, isHand, legal, positions, settle, stateAt, streetEnd, type Act, type Hand } from "../../shared/hand.ts";
import { fromLegacy } from "../../shared/legacy.ts";

const mk = (n: number, stacks: (number | null)[] = [], over: Partial<Hand> = {}): Hand => ({
  v: 2, session: "", sessionId: "", playedAt: 0, sb: 1, bb: 2, ante: 0, blinds: true, startStreet: 0, startEach: 0, startDead: 0,
  heroId: 0, players: positions(n).map((pos, i) => ({ id: i, pos, name: "", stack: stacks[i] ?? null, cards: [null, null] })),
  firstPre: 0, firstPost: n === 2 ? 1 : n - 2, events: [], winners: null, note: "", star: false, ...over,
});
const a = (h: Hand, k: Act, to?: number) => { const s = stateAt(h); assert.notEqual(s.toAct, null, "nobody to act"); h.events.push({ t: "act", p: h.players[s.toAct!].id, k, to }); return stateAt(h); };
const b = (h: Hand, ...cards: string[]) => { h.events.push({ t: "board", cards }); return stateAt(h); };
const c = (s: string) => s.split(" ");

test("牌型大小", () => {
  const order = ["As Kd 9h 7c 3s 2d 4h", "As Ad 9h 7c 3s 2d 4h", "As Ad 9h 9c 3s 2d 4h", "As Ad Ah 9c 3s 2d 4h", "As 2d 3h 4c 5s 9d Kh", "As Ks 9s 7s 3s 2d 4h", "As Ad Ah 9c 9s 2d 4h", "As Ad Ah Ac 9s 2d 4h", "As 2s 3s 4s 5s 9d Kh"];
  const v = order.map((x) => evaluate(c(x)));
  for (let i = 1; i < v.length; i++) assert.ok(v[i] > v[i - 1], handName(v[i]));
  assert.ok(evaluate(c("2d 3h 4c 5s 6d Kh Ks")) > evaluate(c("As 2d 3h 4c 5s Kd Kh")), "6 高顺子大于轮子");
  assert.equal(evaluate(c("As Kd Qh Jc Ts 2d 3h")), evaluate(c("Ad Kh Qs Jd Tc 2s 3c")));
  assert.ok(evaluate(c("As Ad Kh Kc Qs Qd 2h")) === evaluate(c("As Ad Kh Kc Qs 3d 2h")), "三对只取两对加踢脚");
});
test("胜率接近已知值", () => {
  const [aa] = equity([c("As Ah"), c("Kd Kc")], [], 40000);
  assert.ok(Math.abs(aa - 0.82) < 0.015, String(aa));
  assert.deepEqual(equity([c("As Ah"), c("Kd Kc")], c("Ks Kh 2d 3c 4s")), [0, 1]);
});
test("六人桌行动顺序和大盲选择权", () => {
  const h = mk(6);
  assert.equal(stateAt(h).toAct, 0);
  for (let i = 0; i < 4; i++) a(h, "call");
  let s = a(h, "call");
  assert.equal(s.toAct, 5); assert.equal(legal(h, s)!.canCheck, true); assert.equal(legal(h, s)!.canRaise, true);
  s = a(h, "check"); assert.equal(s.phase, "board"); assert.equal(s.pot, 12);
  s = b(h, "2s", "3s", "4s"); assert.equal(s.toAct, 4);
});
test("单挑：按钮翻前先行动，翻后大盲先行动", () => {
  const h = mk(2);
  assert.equal(stateAt(h).toAct, 0);
  a(h, "call"); a(h, "check");
  assert.equal(b(h, "2s", "3s", "4s").toAct, 1);
});
test("最小加注", () => {
  const h = mk(6);
  assert.equal(legal(h, stateAt(h))!.minTo, 4);
  assert.equal(legal(h, a(h, "raise", 7))!.minTo, 12);
  assert.equal(legal(h, a(h, "raise", 20))!.minTo, 33);
});
test("不足额全下不重开加注", () => {
  const h = mk(3, [100, 100, 14]);
  a(h, "raise", 10); a(h, "call");
  const s = a(h, "allin");
  assert.equal(s.high, 14); assert.equal(s.toAct, 0);
  const l = legal(h, s)!; assert.equal(l.canRaise, false); assert.equal(l.toCall, 4);
});
test("三人全下：主池、边池、退回多余筹码", () => {
  const h = mk(3, [100, 40, 20], { sb: 1, bb: 2 });
  h.players[0].cards = c("Ks Kd"); h.players[1].cards = c("Qs Qd"); h.players[2].cards = c("As Ad");
  a(h, "allin"); a(h, "call");
  let s = a(h, "call"); assert.equal(s.phase, "board"); assert.equal(s.pot, 160);
  b(h, "2h", "7c", "9d"); b(h, "3c"); s = b(h, "4h"); assert.equal(s.phase, "showdown");
  const r = settle(h);
  assert.deepEqual(r.pots.map((p) => p.amount), [60, 40, 60]);
  assert.deepEqual(r.pots.map((p) => p.winners), [[2], [0], [0]]);
  assert.equal(r.pots[2].refund, true);
  assert.deepEqual(r.net, [0, -40, 40]);
});
test("平分底池且净值守恒", () => {
  const h = mk(2, [50, 50]);
  h.players[0].cards = c("As Kd"); h.players[1].cards = c("Ad Ks");
  a(h, "allin"); a(h, "call"); b(h, "2h", "7c", "9d"); b(h, "3c"); b(h, "Jh");
  assert.deepEqual(settle(h).net, [0, 0]);
});
test("牌不全时不擅自判输赢，可手动指定", () => {
  const h = mk(2); a(h, "call"); a(h, "check");
  b(h, "2h", "7c", "9d"); a(h, "check"); a(h, "check"); b(h, "3c"); a(h, "check"); a(h, "check"); b(h, "Jh"); a(h, "check"); a(h, "check");
  assert.equal(settle(h).done, false);
  h.winners = [[1]]; assert.deepEqual(settle(h).net, [-2, 2]);
});
test("快捷模式从翻牌开始", () => {
  const h = mk(3, [], { startStreet: 1, startEach: 10, startDead: 3, blinds: false, firstPost: 1 });
  let s = stateAt(h); assert.equal(s.phase, "board"); assert.equal(s.pot, 33);
  s = b(h, "2h", "7c", "9d"); assert.equal(s.street, 1); assert.equal(s.toAct, 1);
  a(h, "raise", 20); a(h, "fold"); a(h, "fold");
  assert.deepEqual(settle(h).net, [-10, 23, -10]);
});
test("随机打 3000 手：永不卡死、筹码守恒", () => {
  const ks: Act[] = ["fold", "call", "check", "raise", "allin"];
  for (let g = 0; g < 3000; g++) {
    const n = 2 + (g % 9);
    const h = mk(n, Array.from({ length: n }, () => 5 + Math.floor(Math.random() * 200)), { ante: g % 3 ? 0 : 1 });
    const deck = [..."23456789TJQKA"].flatMap((r) => [..."shdc"].map((x) => r + x)).sort(() => Math.random() - 0.5);
    h.players.forEach((p) => (p.cards = [deck.pop()!, deck.pop()!]));
    let s = stateAt(h), guard = 0;
    while (s.phase === "action" || s.phase === "board") {
      assert.ok(++guard < 300, "卡死");
      if (s.phase === "board") { s = b(h, ...deck.splice(0, s.street === 0 ? 3 : 1)); continue; }
      const l = legal(h, s)!; const k = ks[Math.floor(Math.random() * 5)];
      if (k === "fold" && !l.canCheck) s = a(h, "fold");
      else if (k === "raise" && l.canRaise) s = a(h, "raise", Math.min(l.maxTo!, l.minTo + Math.floor(Math.random() * 20)));
      else if (k === "allin" && l.canRaise) s = a(h, "allin", l.maxTo!);
      else s = a(h, l.canCheck ? "check" : "call");
    }
    const r = settle(h);
    assert.ok(r.done);
    assert.ok(Math.abs(r.net.reduce((x: number, y) => x + y!, 0)) < 0.1, JSON.stringify(r.net));
    assert.ok(h.players.every((p, i) => s.ps[i].invested <= p.stack!));
    assert.ok(isHand(h));
  }
});

// 下面两份样本由旧版线上代码自己的 reducer 生成
const cd = (x: string) => ({ rank: x[0], suit: x[1] });
const act = (player: string, action: string) => ({ player, action });
const div = (...x: string[]) => ({ isDivider: true, text: "", cards: x.map(cd) });
test("导入旧版全量存档", () => {
  const names = ["UTG", "HJ", "CO", "BTN", "SB", "BB"];
  const h = fromLegacy({ id: 1700000000000, date: "2026/4/20 21:03:11", potSize: 289, sbAmount: 1, bbAmount: 2, playerCount: 6, heroIndex: 3, isV2Mode: false, gameNotes: "河牌是不是该弃",
    players: names.map((name, id) => ({ id, name, isHero: id === 3, knownCards: id === 3 ? [cd("Ah"), cd("Kh")] : [null, null] })),
    history: [act("SB", "小盲 $1"), act("BB", "大盲 $2"), div(), act("UTG", "Fold"), act("HJ", "Fold"), act("CO", "Raise to 6"), act("BTN", "Raise to 18"), act("SB", "Fold"), act("BB", "Fold"), act("CO", "Call 12"),
      div("Kd", "7c", "2h"), act("CO", "Bet 20"), act("BTN", "Call 20"), div("Ts"), act("CO", "Check"), act("BTN", "Bet 50"), act("CO", "Call 50"), div("3h"), act("CO", "Check"), act("BTN", "All-in 110"), act("CO", "Fold"),
      div(), { player: "👑", action: "BTN 赢下底池: 289", isWinLog: true }] })!;
  assert.ok(isHand(h));
  assert.equal(stateAt(h).pot, 289);
  assert.deepEqual(stateAt(h).board, ["Kd", "7c", "2h", "Ts", "3h"]);
  assert.equal(settle(h).net[3], 91); assert.equal(h.note, "河牌是不是该弃");
});
test("导入旧版快捷存档", () => {
  const h = fromLegacy({ id: 1, date: "2026/4/20 21:03:11", potSize: 50, sbAmount: 1, bbAmount: 2, isV2Mode: true,
    players: [{ id: 0, name: "BTN", isHero: false, knownCards: [cd("Jh"), cd("Th")] }, { id: 1, name: "Hero", isHero: true, knownCards: [cd("Qs"), cd("Qd")] }],
    history: [div(), act("Hero", "Bet 10"), act("BTN", "Call 10"), div("9h", "8h", "2c"), act("Hero", "Check"), act("BTN", "Bet 15"), act("Hero", "Call 15"), div("4s"), act("Hero", "Check"), act("BTN", "Check"), div("Jd"), act("Hero", "Check"), act("BTN", "Check"), div(), { player: "👑", action: "Hero 赢下底池: 50", isWinLog: true }] })!;
  assert.ok(isHand(h)); assert.equal(stateAt(h).pot, 50); assert.deepEqual(settle(h).net, [-25, 25]);
  assert.equal(fromLegacy({}), null); assert.equal(fromLegacy(null), null);
});
test("快捷模式：默认底池含弃掉的盲注，手改的部分归赢家", () => {
  assert.equal(flopPot(["BTN", "CO"], 6, 1, 2), 15); assert.equal(flopPot(["BTN", "BB"], 6, 1, 2), 13); assert.equal(flopPot(["SB", "BB"], 6, 1, 2), 12);
  const h = mk(2, [], { startStreet: 1, startEach: 50, startDead: 8, blinds: false, firstPost: 0 });
  assert.equal(stateAt(h).pot, 108); b(h, "2h", "7c", "9d"); a(h, "raise", 40); a(h, "fold"); assert.deepEqual(settle(h).net, [58, -50]);
});
test("按街截断", () => {
  const h = mk(2); h.players[1].cards = c("7d 7s"); a(h, "call"); a(h, "check"); b(h, "2h", "7c", "9d"); a(h, "check"); a(h, "check"); b(h, "3c"); a(h, "raise", 4);
  assert.deepEqual([0, 1, 2, 3].map((k) => streetEnd(h, k)), [2, 5, 7, null]);
  const x = cutHand(h, streetEnd(h, 1)!); assert.equal(stateAt(x).board.length, 3); assert.deepEqual(x.players[1].cards, [null, null]); assert.ok(isHand(x));
  const q = mk(2, [], { startStreet: 1, startEach: 5, blinds: false }); b(q, "2h", "7c", "9d"); a(q, "check"); assert.deepEqual([0, 1, 2].map((k) => streetEnd(q, k)), [null, 2, null]);
});
