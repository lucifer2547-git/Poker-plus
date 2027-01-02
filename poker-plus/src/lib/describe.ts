import { evaluate, isCard, rankLabel, type Card } from "../../shared/cards.ts";
import { LANG } from "./i18n.ts";
import { STREETS, duel, fmt, heroIndex, label, leadOf, legal, mine, myNet, stateAt, streetEnd, type Act, type Hand } from "../../shared/hand.ts";
/** 我做过决定的每个点（events 下标）。记别人的牌时没有 */
export const decisions = (h: Hand) => (mine(h) ? h.events : []).flatMap((e, i) => {
  if (e.t !== "act" || e.p !== h.heroId) return [];
  const s = stateAt(h, i), l = legal(h, s); const hi = heroIndex(h);
  if (s.toAct !== hi || !l) return [];
  const foe = s.ps.map((p, k) => ({ p, k })).filter((x) => x.k !== hi && !x.p.folded && x.p.bet === s.high && x.p.last).pop();
  const what = l.toCall > 0 ? (foe ? `${label(h.players[foe.k])}${foe.p.last}` : `要跟 ${fmt(l.toCall)}`) : s.ps.some((p, k) => k !== hi && !p.folded && p.last === "过牌") ? "前面过牌" : "我先行动";
  return [{ i, street: s.street, toCall: l.toCall, what, did: l.toCall > 0 && foe && (foe.p.lastK === "raise" || foe.p.lastK === "allin") ? foe.p.last : "", allin: !!foe?.p.allIn, checked: !l.toCall && s.ps.some((p, k) => k !== hi && !p.folded && p.lastK === "check"), bet: s.high, choices: choices(h, i) }];
});
export function choices(h: Hand, i: number): { k: Act; t: string }[] {
  const s = stateAt(h, i), l = legal(h, s); if (!l) return [];
  return [...(l.canCheck ? [{ k: "check" as Act, t: "过牌" }] : [{ k: "fold" as Act, t: "弃牌" }, { k: "call" as Act, t: `跟注 ${fmt(l.toCall)}` }]),
    ...(l.canRaise ? [{ k: "raise" as Act, t: l.isBet ? "下注" : "加注" }, { k: "allin" as Act, t: "全下" }] : [])];
}
export const bestAsk = (h: Hand) => { const d = decisions(h); return (d.filter((x) => x.toCall > 0 && x.street > 0).pop() ?? d[d.length - 1])?.i ?? null; };
/** 打到过的街，以及每条街里“停在我做决定前”的位置 */
export const streetCuts = (h: Hand) => (h.brief ? [] : [0, 1, 2, 3].flatMap((k) => { const end = streetEnd(h, k); if (end === null) return []; const d = decisions(h).filter((x) => x.street === k); return [{ k, end, ask: (d.filter((x) => x.toCall > 0).pop() ?? d[d.length - 1])?.i ?? null }]; }));
const R = "23456789TJQKA";
/** 我这时的牌力，用牌桌上的说法：超对、顶对、暗三条、同花听牌… */
export function madeOf(cards: (Card | null)[], board: (Card | null)[]): string {
  const me = cards.filter(isCard), b = board.filter(isCard); if (me.length < 2 || b.length < 3) return "";
  const r = (c: Card) => R.indexOf(c[0]), cat = Math.floor(evaluate([...me, ...b]) / 13 ** 5), on = Math.floor((b.length === 5 ? evaluate(b) : 0) / 13 ** 5), bs = b.map(r).sort((x, y) => y - x), pair = me[0][0] === me[1][0];
  if (b.length === 5 && evaluate([...me, ...b]) === evaluate(b)) return "打公牌";
  if (cat >= 4) return ["", "", "", "", "顺子", "同花", "葫芦", "四条", "同花顺"][cat];
  if (cat === 3 && on < 3) return pair ? "暗三条" : "三条##trips";
  if (cat === 2 && !pair && me.every((c) => bs.includes(r(c)))) return "两对";
  const hit = me.map(r).filter((x) => bs.includes(x)).sort((x, y) => y - x)[0]; let t = "";
  if (pair) t = r(me[0]) > bs[0] ? "超对" : r(me[0]) < bs[bs.length - 1] ? "小口袋对" : "中口袋对"; else if (hit !== undefined) { const u = [...new Set(bs)]; t = hit === u[0] ? "顶对" : hit === u[u.length - 1] ? "底对" : "中对"; }
  if (b.length < 5) {
    const all = [...me, ...b], fl = ["s", "h", "d", "c"].some((x) => all.filter((c) => c[1] === x).length === 4 && me.some((c) => c[1] === x)), has = new Set(all.flatMap((c) => (r(c) === 12 ? [12, -1] : [r(c)])));
    const outs = R.split("").filter((_, x) => { const y = new Set(has); y.add(x); if (x === 12) y.add(-1); for (let lo = -1; lo <= 8; lo++) { const five = [0, 1, 2, 3, 4].map((k) => lo + k); if (five.every((k) => y.has(k)) && five.includes(x === 12 && lo === -1 ? -1 : x)) return true; } return false; }).length;
    const draw = fl && outs > 1 ? "两头顺加同花听" : fl ? "同花听" : outs > 1 ? "两头顺听" : !t && outs === 1 ? "卡顺听" : ""; if (draw) return t && !fl ? t : t ? `${t}带${draw}` : draw;
  }
  return t || "高张";
}
const handText = (cs: Card[]) => (cs.length !== 2 ? "" : cs[0][0] === cs[1][0] ? rankLabel(cs[0]) + rankLabel(cs[1]) : `${rankLabel(cs[0])}${rankLabel(cs[1])}${cs[0][1] === cs[1][1] ? "同花" : ""}`);
/** 自动写的标题：先说局面（几次加注的底池、我中了什么），再问一句。用户可以改，也可以不要 */
export function autoTitle(h: Hand, ask: number | null, cut: number | null = null) {
  if (LANG === "en") return titleEn(h, ask, cut);
  if (!mine(h)) { // 别人的牌：说谁对谁，没公开的手牌不提
    const k = cut === null ? leadOf(h) : -1, cards = k >= 0 ? handText(h.players[k].cards.filter(isCard)) : "", who = cards ? `${label(h.players[k])} 拿 ${cards}` : duel(h, cut ?? undefined) || "这手牌";
    return cut === null ? `${who}，大家怎么看？` : `${who}，打到${STREETS[stateAt(h, cut).street]}，后面怎么走？`;
  }
  const d = decisions(h).find((x) => x.i === ask), at = stateAt(h, ask ?? cut ?? undefined), me = h.players[heroIndex(h)], cs = me.cards.filter(isCard), won = (n: number | null) => (n ? (n > 0 ? `赢了 ${fmt(n)}，打得对吗？` : `输了 ${fmt(-n)}，问题在哪？`) : "大家怎么看？");
  const pre = h.events.slice(0, h.events.findIndex((e) => e.t === "board") < 0 ? undefined : h.events.findIndex((e) => e.t === "board")).filter((e) => e.t === "act" && (e.k === "raise" || e.k === "allin")).length;
  const hand = handText(cs), made = madeOf(me.cards, at.board);
  const where = h.startStreet || h.brief || at.street === 0 ? me.pos : pre > 2 ? "4bet 底池" : pre === 2 ? "3bet 底池" : me.pos, lead = made ? `${where}${where !== me.pos || !where ? "" : " "}${made}，` : hand ? `${where}${where ? " " : ""}拿 ${hand}，` : where ? `我在 ${where}，` : "";
  if (h.brief) return lead + won(h.brief.net);
  if (!d) return lead + (cut !== null ? `打到${STREETS[at.street]}，后面怎么走？` : won(myNet(h)));
  const did = d.did;
  return `${lead}${STREETS[d.street]}${d.toCall > 0 ? (did ? `他${did}，${d.street ? "跟吗" : "怎么打"}？` : "怎么打？") : d.checked ? "他过牌，下不下？" : "轮到我，下不下？"}`;
}
/** 英文标题单独写：语序和中文不一样，逐句翻译会很别扭 */
function titleEn(h: Hand, ask: number | null, cut: number | null): string {
  const st = (k: number) => STREETS[k].toLowerCase(), cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const txt = (cs: Card[]) => (cs.length !== 2 ? "" : rankLabel(cs[0]) + rankLabel(cs[1]) + (cs[0][0] === cs[1][0] ? "" : cs[0][1] === cs[1][1] ? "s" : "o"));
  if (!mine(h)) { const k = cut === null ? leadOf(h) : -1, cs = k >= 0 ? txt(h.players[k].cards.filter(isCard)) : "", who = cs ? `${label(h.players[k])} with ${cs}` : duel(h, cut ?? undefined) || "This hand"; return cut === null ? `${who}. What do you think?` : `${who}, up to the ${st(stateAt(h, cut).street)}. What next?`; }
  const d = decisions(h).find((x) => x.i === ask), at = stateAt(h, ask ?? cut ?? undefined), me = h.players[heroIndex(h)], won = (n: number | null) => (n ? (n > 0 ? `Won ${fmt(n)}. Did I play it right?` : `Lost ${fmt(-n)}. Where did I go wrong?`) : "What do you think?");
  const b = h.events.findIndex((e) => e.t === "board"), pre = h.events.slice(0, b < 0 ? undefined : b).filter((e) => e.t === "act" && (e.k === "raise" || e.k === "allin")).length, hand = txt(me.cards.filter(isCard)), made = madeOf(me.cards, at.board).toLowerCase().replace(/^(straight|flush|full house|set|pocket pair|gutshot|combo draw)/, "a $1").replace(/^(overpair|underpair|open-ender)/, "an $1");
  const pot = h.startStreet || h.brief || at.street === 0 || pre < 2 ? "" : pre > 2 ? "4-bet pot" : "3-bet pot", have = made || hand, lead = have ? (pot ? `${cap(have)} in a ${pot}` : me.pos ? `${me.pos} with ${have}` : cap(have)) : me.pos ? `I'm ${me.pos}` : "";
  const on = (x: string) => (lead ? `${lead}. ${x}` : x);
  if (h.brief) return on(won(h.brief.net)); if (!d) return cut !== null ? `${lead || "This hand"}, up to the ${st(at.street)}. What next?` : on(won(myNet(h)));
  const where = d.street ? ` on the ${st(d.street)}` : " preflop";
  if (d.toCall > 0) return on(!d.did ? "Your move?" : `${d.allin ? `${fmt(d.bet)} jam` : /raise/i.test(d.did) ? `Raised to ${fmt(d.bet)}` : `${fmt(d.bet)} bet`}${where}. ${d.street ? "Call?" : "Your move?"}`);
  return on(`${d.checked ? "Checked to me" : "First to act"}${where}. Bet?`);
}
