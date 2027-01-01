import { STREETS, fmt, heroIndex, label, legal, settle, stateAt, streetEnd, type Act, type Hand } from "../../shared/hand.ts";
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
/** 打到过的街，以及每条街里“停在我做决定前”的位置 */
export const streetCuts = (h: Hand) => (h.brief ? [] : [0, 1, 2, 3].flatMap((k) => { const end = streetEnd(h, k); if (end === null) return []; const d = decisions(h).filter((x) => x.street === k); return [{ k, end, ask: (d.filter((x) => x.toCall > 0).pop() ?? d[d.length - 1])?.i ?? null }]; }));
/** 标题只说牌面看不出来的事：停在哪、对手做了什么。牌本身在图上 */
export function autoTitle(h: Hand, ask: number | null, cut: number | null = null) {
  const d = decisions(h).find((x) => x.i === ask), won = (n: number | null) => (n ? (n > 0 ? `赢了 ${fmt(n)}，打得对吗？` : `输了 ${fmt(-n)}，问题在哪？`) : "这手牌，大家怎么看？");
  if (h.brief) return won(h.brief.net);
  if (!d) return cut !== null ? `打到${STREETS[stateAt(h, cut).street]}，后面怎么走？` : won(settle(h).net[heroIndex(h)]);
  const did = d.what.match(/(下注|加注到|全下) [\d.]+/)?.[0];
  return `${STREETS[d.street]}${d.toCall > 0 ? (did ? `他${did}，${d.street ? "跟吗" : "怎么打"}？` : "怎么打？") : d.what === "前面过牌" ? "他过牌，下不下？" : "轮到我，下不下？"}`;
}
