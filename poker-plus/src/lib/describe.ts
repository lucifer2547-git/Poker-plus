import { cardText, isCard } from "../../shared/cards.ts";
import { STREETS, fmt, heroIndex, label, legal, stateAt, type Act, type Hand } from "../../shared/hand.ts";
/** 我做过决定的每个点（events 下标） */
export const decisions = (h: Hand) => h.events.flatMap((e, i) => {
  if (e.t !== "act" || e.p !== h.heroId) return [];
  const s = stateAt(h, i), l = legal(h, s); const hi = heroIndex(h);
  if (s.toAct !== hi || !l) return [];
  const foe = s.ps.map((p, k) => ({ p, k })).filter((x) => x.k !== hi && !x.p.folded && x.p.bet === s.high && x.p.last).pop();
  const what = l.toCall > 0 ? (foe ? `${label(h.players[foe.k])}${foe.p.last}` : `要跟 ${fmt(l.toCall)}`) : s.ps.some((p, k) => k !== hi && !p.folded && p.last === "过牌") ? "前面过牌" : "我先行动";
  return [{ i, street: s.street, toCall: l.toCall, what, choices: choices(h, i) }];
});
export function choices(h: Hand, i: number): { k: Act; t: string }[] {
  const s = stateAt(h, i), l = legal(h, s); if (!l) return [];
  return [...(l.canCheck ? [{ k: "check" as Act, t: "过牌" }] : [{ k: "fold" as Act, t: "弃牌" }, { k: "call" as Act, t: `跟注 ${fmt(l.toCall)}` }]),
    ...(l.canRaise ? [{ k: "raise" as Act, t: l.isBet ? "下注" : "加注" }, { k: "allin" as Act, t: "全下" }] : [])];
}
export const bestAsk = (h: Hand) => { const d = decisions(h); return (d.filter((x) => x.toCall > 0 && x.street > 0).pop() ?? d[d.length - 1])?.i ?? null; };
export const heroText = (h: Hand) => { const p = h.players[heroIndex(h)]; return `${p.pos}${p.cards.some(isCard) ? " " + p.cards.map(cardText).join("") : ""}`.trim() || "这手牌"; };
export function autoTitle(h: Hand, ask: number | null) {
  if (h.brief) { const v = h.players.slice(1).filter((p) => p.cards.every(isCard)).map((p) => p.cards.map(cardText).join("")), n = h.brief.net; return `${heroText(h)}${v.length ? ` 对 ${v.join("、")}` : ""}${n ? `，${n > 0 ? "赢" : "输"}了 ${fmt(Math.abs(n))}` : "，大家怎么看？"}`; }
  const d = decisions(h).find((x) => x.i === ask);
  if (!d) return `${heroText(h)}，底池 ${fmt(stateAt(h).pot)}`;
  return `${heroText(h)}，${STREETS[d.street]}${d.toCall > 0 ? `面对${d.what.replace(/^\S*?(下注|加注到|全下)/, "$1")}` : "轮到我"}，怎么打？`;
}
