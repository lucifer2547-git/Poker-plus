// 新引擎只存行动事件；这里推导出原有界面（动画回放、气泡复盘）使用的 game 结构。
import { fmt, heroIndex, label, settle, stateAt, type Hand } from "../../shared/hand.ts";
import { isCard, type Card } from "../../shared/cards.ts";

const ROUND = ["翻前 (Pre-flop)", "翻牌 (Flop)", "转牌 (Turn)", "河牌 (River)"];
const old = (c: Card | null) => (isCard(c) ? { rank: c[0], suit: c[1] } : null);

export function toGame(h: Hand, upto = h.events.length) {
  const full = upto >= h.events.length, hi = heroIndex(h), end = stateAt(h, upto), start = stateAt(h, 0);
  const seen = new Set<string>();
  const names = h.players.map((p, i) => { let n = i === hi ? "Hero" : label(p); while (seen.has(n)) n += "'"; seen.add(n); return n; });
  const history: any[] = [], say = (i: number, action: string, street: number, pot: number) => history.push({ player: names[i], isHero: i === hi, action, round: ROUND[street], pot });
  const div = (k: number, cards: any[] = []) => history.push({ isDivider: true, text: `--- 进入 ${ROUND[k]} ---`, cards });
  if (h.startStreet === 1) { div(0); let pot = h.startDead; h.players.forEach((_, i) => { pot += h.startEach; say(i, `Call ${fmt(h.startEach)}`, 0, pot); }); }
  else {
    if (h.blinds) { const n = h.players.length, sb = n === 2 ? 0 : n - 2, base = start.pot - start.ps[sb].bet - start.ps[n - 1].bet; say(sb, `小盲 $${fmt(start.ps[sb].bet)}`, 0, base + start.ps[sb].bet); say(n - 1, `大盲 $${fmt(start.ps[n - 1].bet)}`, 0, start.pot); }
    div(0);
  }
  h.events.slice(0, upto).forEach((e, k) => {
    const a = stateAt(h, k), b = stateAt(h, k + 1);
    if (e.t === "board") return div(b.street, e.cards.map(old).filter(Boolean));
    const i = h.players.findIndex((p) => p.id === e.p); if (i < 0) return; const q = b.ps[i], add = q.bet - a.ps[i].bet;
    say(i, e.k === "fold" ? "Fold" : e.k === "check" ? "Check" : q.allIn ? `All-in ${fmt(q.bet)}` : e.k === "call" ? `Call ${fmt(add)}` : a.high === 0 ? `Bet ${fmt(q.bet)}` : `Raise to ${fmt(q.bet)}`, b.street, b.pot);
  });
  const r = settle(h);
  if (full && r.done && !h.brief) { history.push({ isDivider: true, text: "--- 结算 (Showdown / Fold) ---", cards: [] }); for (const p of r.pots.filter((x) => !x.refund)) history.push({ player: "👑", action: `${p.winners!.map((i) => names[i]).join(" & ")} 赢下底池: ${fmt(p.amount)}`, pot: end.pot, isWinLog: true }); }
  const cards = h.players[hi].cards.map(old);
  return {
    history, potSize: end.pot, startPot: h.startStreet === 1 ? h.startDead : start.pot, sbAmount: h.sb, bbAmount: h.bb, playerCount: h.players.length, heroIndex: hi, heroCards: cards, communityCards: end.board.map(old).filter(Boolean),
    players: h.players.map((p, i) => ({ id: p.id, name: names[i], isHero: i === hi, folded: end.ps[i].folded, allIn: end.ps[i].allIn, totalInvested: end.ps[i].invested, stackSize: p.stack ?? 0, knownCards: i === hi || full ? p.cards.map(old) : [null, null] })),
    playerNames: Object.fromEntries(h.players.map((p, i) => [p.id, names[i]])), playerStacks: Object.fromEntries(h.players.map((p) => [p.id, p.stack ?? 0])),
  };
}
