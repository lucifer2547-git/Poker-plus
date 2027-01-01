import { useEffect, useRef, useState, type PointerEvent as PE, type ReactNode } from "react";
import { ChevronLeft, X } from "lucide-react";
import { RANKS, rankLabel, isCard, type Card } from "../../shared/cards.ts";
import { STREETS, fmt, heroIndex, label, round2, settle, stateAt, type Hand, type State } from "../../shared/hand.ts";
import { back } from "../lib/router.ts";
import { SUIT_PATH } from "./suits.ts";
import { chipSrc } from "./art.ts";

export const money = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n));
/** 标题在逗号处断行，不从词中间断 */
export const Phrases = ({ t }: { t: string }) => <>{t.split(/(?<=[，。；！？、])/).map((x, i) => <span key={i} className={x.length < 15 ? "ph-s" : undefined}>{x}</span>)}</>;
export const tone = (n: number | null | undefined) => (!n ? "" : n > 0 ? "up" : "down");
export const when = (t: number) => {
  const d = Date.now() - t;
  if (d < 60e3) return "刚刚"; if (d < 3600e3) return `${Math.floor(d / 60e3)} 分钟前`; if (d < 86400e3) return `${Math.floor(d / 3600e3)} 小时前`;
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", ...(d > 300 * 864e5 && { year: "numeric" }) }).format(t);
};
const SN: Record<string, string> = { s: "黑桃", h: "红桃", d: "方块", c: "梅花" };
const Suit = ({ s }: { s: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={SUIT_PATH[s]} /></svg>;
type Size = "xs" | "s" | "m" | "l" | "xl";
export function Pc({ c, size = "m" }: { c: Card | null; size?: Size }) {
  if (!isCard(c)) return <span className={`pc ${size} back`} role="img" aria-label="未知牌" />;
  return <span className={`pc ${size} su-${c[1]}`} role="img" aria-label={SN[c[1]] + rankLabel(c)}><b>{rankLabel(c)}</b><Suit s={c[1]} /></span>;
}
export const Pcs = ({ cs, size }: { cs: (Card | null)[]; size?: Size }) => <span className="pcs">{cs.map((c, i) => <Pc key={i} c={c} size={size} />)}</span>;

export function Bar({ title, right, onBack }: { title: ReactNode; right?: ReactNode; onBack?: () => void }) {
  return <header className="bar"><button className="ib" aria-label="返回" onClick={onBack ?? (() => back())}><ChevronLeft /></button>{title ? <h1>{title}</h1> : <span className="flex-1" />}<div className="bar-r">{right}</div></header>;
}
export function Sheet({ title, onClose, children}: { title: string; onClose: () => void; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { r.current?.showModal(); r.current?.focus(); }, []);
  return <dialog ref={r} tabIndex={-1} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === r.current) onClose(); }}>
    <div className="sheet-in"><div className="sheet-h"><h2>{title}</h2><button className="ib" aria-label="关闭" onClick={onClose}><X /></button></div>{children}</div>
  </dialog>;
}
type T = { id: number; text: string; act?: { label: string; run: () => void } };
let push: (t: Omit<T, "id">) => void = () => {};
export const toast = (text: string, act?: T["act"]) => push({ text, act });
export function Toasts() {
  const [t, setT] = useState<T | null>(null);
  useEffect(() => { push = (x) => setT({ ...x, id: Date.now() }); }, []);
  useEffect(() => { if (!t) return; const h = setTimeout(() => setT(null), t.act ? 6000 : t.text.length < 9 ? 1500 : 2600); return () => clearTimeout(h); }, [t]);
  return <div className="toasts" aria-live="polite">{t && <div className="toast" key={t.id}><span>{t.text}</span>{t.act && <button onClick={() => { t.act!.run(); setT(null); }}>{t.act.label}</button>}</div>}</div>;
}

const seatAt = (i: number, hero: number, n: number) => { const a = Math.PI / 2 + (((i - hero + n) % n) * 2 * Math.PI) / n, sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.78; return { x: 50 + 40 * sq(Math.cos(a)), y: 50 + 41 * sq(Math.sin(a)) }; };
const POT = { x: 50, y: 30 };
/** 第 i 步时桌上的筹码。最后一步 open 时把底池推给赢家 */
export function chipsAt(h: Hand, i: number, open: boolean): Chips[] {
  const s = stateAt(h, i), n = h.players.length, hero = Math.max(0, heroIndex(h)), over = i >= h.events.length;
  const spot = (k: number) => { const p = seatAt(k, hero, n), f = k === hero ? 0.6 : 0.4, x = p.x + (50 - p.x) * f, y = p.y + (45 - p.y) * f; return { p, x, y: k !== hero && y > 35 && y < 57 ? (p.y < 47 ? 34 : 59) : y }; };
  const sweep = (ps: State["ps"], tag: string): Chips[] => ps.flatMap((p, k) => { if (p.bet <= 0) return []; const q = spot(k); return [{ key: `s${tag}-${k}`, x: POT.x, y: POT.y, fx: q.x, fy: q.y, amt: p.bet, kind: "sweep" as const }]; });
  if (over && open) {
    const r = settle(h), to = new Map<number, number>(); r.pots.forEach((p) => p.winners?.forEach((w) => to.set(w, round2((to.get(w) ?? 0) + p.amount / p.winners!.length))));
    return [...sweep(s.ps, "end"), ...(r.done ? [...to] : []).map(([k, amt]) => { const q = spot(k); return { key: `w${k}`, x: q.x, y: q.y, fx: POT.x, fy: POT.y, amt, kind: "win" as const, who: k }; })];
  }
  const prev = i > 0 && h.events[i - 1].t === "board" ? sweep(stateAt(h, i - 1).ps, String(i)) : [];
  return [...prev, ...s.ps.flatMap((p, k): Chips[] => { if (p.bet <= 0) return []; const q = spot(k); return [{ key: `${s.street}-${k}-${p.bet}`, x: q.x, y: q.y, fx: q.p.x, fy: q.p.y, amt: p.bet, kind: "in" }]; })];
}

/** 筹码。bets：每人面前的注；sweep：上一条街收进底池；win：底池推给赢家 */
export type Chips = { key: string; x: number; y: number; fx: number; fy: number; amt: number; kind: "in" | "sweep" | "win"; who?: number };
/** 牌桌。自己永远坐最下面，行动顺时针走。
 *  点牌 = 录这个人的手牌（任何人、任何时候）；点名牌 = 跳到他行动。左滑弃牌、右滑跟注。 */
export function Table({ h, s, onSeat, onCards, onBoard, onSwipe, showAll, swipeText, center, seatLabel, chips }: { h: Hand; s: State; onSeat?: (i: number) => void; onCards?: (i: number) => void; onBoard?: (i: number) => void; onSwipe?: (d: "l" | "r") => void; showAll?: boolean; swipeText?: [string, string]; center?: ReactNode; seatLabel?: (i: number) => string; chips?: Chips[] }) {
  const n = h.players.length, hero = Math.max(0, heroIndex(h)), btn = h.players.findIndex((p) => p.pos === "BTN");
  const [dx, setDx] = useState(0), from = useRef<{ x: number; y: number } | null>(null);
  const end = () => { if (from.current && Math.abs(dx) > 70) onSwipe?.(dx < 0 ? "l" : "r"); from.current = null; setDx(0); };
  const sw = onSwipe && { onPointerDown: (e: PE) => { from.current = { x: e.clientX, y: e.clientY }; }, onPointerMove: (e: PE) => { if (from.current && (Math.abs(dx) > 12 || Math.abs(e.clientX - from.current.x) > 12)) setDx(e.clientX - from.current.x); }, onPointerUp: end, onPointerCancel: () => { from.current = null; setDx(0); }, onPointerLeave: () => { from.current = null; setDx(0); } };
  const winners = chips?.filter((c) => c.kind === "win") ?? [];
  return <div className={`ptable n${n}`} {...sw}>
    <div className="rail"><div className="felt" /></div>
    {center ? <div className="mid">{center}</div> : <div className="mid">
      <div className="pot">{winners.length ? `${winners.map((c) => (c.who === hero ? "我" : label(h.players[c.who!]))).join("、")}${winners.length > 1 ? " 平分" : " 赢下"}` : "底池"} <b>{fmt(s.pot)}</b></div>
      <div className="board">{[0, 1, 2, 3, 4].map((i) => { const c = i < s.board.length ? <Pc c={s.board[i]} size="m" /> : <span className="pc m hole"><Suit s="s" /></span>; return onBoard && i < s.board.length ? <button key={i} onClick={() => onBoard(i)} aria-label={`录入第 ${i + 1} 张公共牌`}>{c}</button> : <span key={i}>{c}</span>; })}</div>
    </div>}
    {h.players.map((p, i) => {
      const at = seatAt(i, hero, n);
      const st = s.ps[i], me = i === hero, known = p.cards.some(isCard), left = p.stack === null ? null : p.stack - st.invested;
      const show = (me || showAll || !!onCards) && known ? p.cards : [null, null];
      const cards = <Pcs cs={show} size={me ? "l" : n > 7 ? "xs" : "s"} />;
      return <div key={p.id} className={`seat ${st.folded ? "folded" : ""} ${known ? "known" : ""} ${s.toAct === i ? "act" : ""} ${me ? "hero" : ""}`} style={{ left: `${at.x}%`, top: `${at.y}%` }}>
        {(!st.folded || known) && (onCards ? <button className="seat-c" onClick={() => onCards(i)} aria-label={`录入${me ? "我" : label(p)}的手牌`}>{cards}</button> : <span className="seat-c">{cards}</span>)}
        <button className="seat-b" disabled={!onSeat} onClick={() => onSeat?.(i)} aria-label={seatLabel ? seatLabel(i) : s.toAct === i ? `轮到${label(p)}` : `跳到${me ? `我 ${p.pos}` : label(p)}${left !== null ? ` ${fmt(left)}` : ""}`}><span className="seat-n">{me && !seatLabel ? `我 ${p.pos}` : label(p)}</span>{left !== null && <span className="seat-s">{fmt(left)}</span>}</button>
        {st.last ? <span className={`tag k-${st.lastK}`}>{chips ? st.last.split(" ")[0].replace("加注到", "加注") : st.last}</span> : st.bet > 0 && !chips ? <span className="tag">{fmt(st.bet)}</span> : null}
        {i === btn && <span className="dealer" aria-label="按钮位">D</span>}
      </div>;
    })}
    {chips?.map((c) => <span key={c.key} className={`bet ${c.kind}`} style={{ "--x": `${c.x}%`, "--y": `${c.y}%`, "--fx": `${c.fx}%`, "--fy": `${c.fy}%` } as any}><img src={chipSrc(c.amt / (h.bb || 1))} alt="" />{c.kind !== "sweep" && <b>{fmt(c.amt)}</b>}</span>)}
    {Math.abs(dx) > 12 && <div className={`swipe ${dx < 0 ? "l" : "r"} ${Math.abs(dx) > 70 ? "on" : ""}`} aria-hidden style={{ transform: `translate(calc(-50% + ${dx * 0.6}px),-50%) rotate(${dx / 14}deg)` }}>{dx < 0 ? swipeText?.[0] : swipeText?.[1]}</div>}
  </div>;
}

/** 一张牌点一下。partial：允许只录看到的那一张。 */
export function Picker({ need, used, onDone, onSkip, title, skipText, partial, partText }: { need: number; used: Set<Card>; onDone: (c: Card[]) => void; onSkip?: () => void; title: ReactNode; skipText?: string; partial?: boolean; partText?: string }) {
  const [cs, set] = useState<Card[]>([]);
  const pick = (c: Card) => { if (cs.includes(c)) return set(cs.filter((x) => x !== c)); const n = [...cs, c]; if (n.length === need) { set([]); onDone(n); } else set(n); };
  const rs = [...RANKS].reverse(); const part = partial && cs.length > 0;
  return <div className="picker">
    <div className="picker-h"><b>{title}</b><span className="pcs">{Array.from({ length: need }, (_, i) => cs[i] ? <Pc key={i} c={cs[i]} size="s" /> : <span key={i} className={`pc s hole ${i === cs.length ? "next" : ""}`} />)}</span>{(onSkip || part) && <button className="link" onClick={() => (part ? onDone(cs) : onSkip!())}>{part ? partText ?? "只录这张" : skipText ?? "跳过"}</button>}</div>
    <div className="grid52">{["s", "h", "d", "c"].map((su) => <div key={su} className={`suit su-${su}`}>{rs.map((r) => { const c = r + su; return <button key={c} className={cs.includes(c) ? "on" : ""} disabled={used.has(c)} onClick={() => pick(c)} aria-label={SN[su] + rankLabel(c)} aria-pressed={cs.includes(c)}>{rankLabel(c)}<Suit s={su} /></button>; })}</div>)}</div>
  </div>;
}

export type Line = { street: number; board: (Card | null)[]; pot: number; acts: { i: number; who: string; hero: boolean; text: string; k: string }[] };
export function lines(h: Hand, upto = h.events.length): Line[] {
  const out: Line[] = [{ street: 0, board: [], pot: stateAt(h, 0).pot, acts: [] }];
  h.events.slice(0, upto).forEach((e, i) => {
    const s = stateAt(h, i + 1);
    if (e.t === "board") out.push({ street: s.street, board: e.cards, pot: s.pot, acts: [] });
    else { const p = h.players.findIndex((x) => x.id === e.p); if (p >= 0) out[out.length - 1].acts.push({ i: i + 1, who: p === heroIndex(h) ? "我" : label(h.players[p]), hero: p === heroIndex(h), text: s.ps[p].last, k: s.ps[p].lastK ?? "" }); }
  });
  if (h.startStreet === 1) {
    // 没有逐步记翻前，就写清每个人留了多少在底池
    const hi = heroIndex(h), acts = [...h.players.map((p, i) => ({ who: i === hi ? "我" : label(p), hero: i === hi, text: `投入 ${fmt(h.startEach)}`, k: "call" })), ...(h.startDead > 0 ? [{ who: "其他", hero: false, text: `留下 ${fmt(h.startDead)}`, k: "dead" }] : [])];
    out[0] = { ...out[0], pot: round2(h.sb + h.bb), acts: acts.map((a, k) => ({ ...a, i: -1 - k })) };
  }
  return out;
}
/** 行动经过。一条街一行：自己亮，别人暗，连续弃牌合成一句。 */
export function Story({ h, upto, end }: { h: Hand; upto?: number; end?: ReactNode }) {
  return <div className="story">{lines(h, upto).map((l, k) => {
    const out: { key: number; me?: boolean; k: string; who?: string; verb: string; amt?: string }[] = []; let folds: string[] = [];
    const flush = (key: number) => { if (folds.length) out.push({ key, k: "fold", verb: folds.length > 2 ? `${folds.length} 人弃牌` : `${folds.join("、")} 弃牌` }); folds = []; };
    l.acts.forEach((a) => { if (a.k === "fold" && !a.hero) return folds.push(a.who); flush(a.i + 0.5); const [verb, amt] = a.text.split(" "); out.push({ key: a.i, me: a.hero, k: a.k, who: a.who, verb: verb.replace("加注到", "加注"), amt }); }); flush(1e4);
    return <section className="st" key={k}><h2>{STREETS[l.street]}</h2>{l.board.length > 0 && <div className="st-b"><Pcs cs={l.board} size="xs" /></div>}<span className="st-p" aria-label={`底池 ${fmt(l.pot)}`}>{fmt(l.pot)}</span>
      <p className={`st-a ${l.board.length ? "" : "only"}`}>{out.length ? out.map((a) => <span key={a.key} className={`${a.me ? "me" : a.who ? "" : "folds"} k-${a.k}`}>{a.who && <i>{a.who}</i>}{a.verb}{a.amt && <b>{a.amt}</b>}</span>) : <span className="folds">没有行动</span>}</p></section>;
  })}{end}</div>;
}
export function ResultText({ h }: { h: Hand }) {
  const r = settle(h), hi = heroIndex(h); if (h.brief || !r.done) return null; const main = r.pots.filter((p) => !p.refund);
  return <div className="res">{main.map((p, k) => <p key={k}>{main.length > 1 ? (k ? `边池 ${k}：` : "主池：") : ""}{p.winners!.map((i) => (i === hi ? "我" : label(h.players[i])) + (r.names[i] && p.eligible.length > 1 ? `（${r.names[i]}）` : "")).join("、")}{p.winners!.length > 1 ? " 平分 " : " 赢下 "}<b>{fmt(p.amount)}</b></p>)}</div>;
}

/** 从 0 开始的累计曲线 */
export function Curve({ title, line: L }: { title: string; line: number[] }) {
  const lo = Math.min(...L), hi = Math.max(...L), sp = hi - lo || 1, X = (i: number) => (i / Math.max(1, L.length - 1)) * 320, Y = (v: number) => 8 + (1 - (v - lo) / sp) * 104;
  return <figure className="curve"><figcaption className="sr-only">{title}</figcaption><svg viewBox="0 0 320 120" preserveAspectRatio="none" role="img" aria-label={`从 0 到 ${money(L[L.length - 1])}，最高 ${money(hi)}，最低 ${money(lo)}`}><line x1="0" x2="320" y1={Y(0)} y2={Y(0)} className="zero" /><polyline points={L.map((v, i) => `${X(i)},${Y(v)}`).join(" ")} /></svg><p><span>最高 {money(hi)}</span><span>最低 {money(lo)}</span></p></figure>;
}

export function Num({ label: l, value, onChange, hint, ...p }: { label: string; value: string; onChange: (v: string) => void; hint?: string; placeholder?: string }) {
  return <label className="field"><span>{l}</span><input inputMode="decimal" autoComplete="off" value={value} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ""); if ((v.match(/\./g) ?? []).length < 2 && v.length < 12) onChange(v); }} {...p} />{hint && <small>{hint}</small>}</label>;
}
