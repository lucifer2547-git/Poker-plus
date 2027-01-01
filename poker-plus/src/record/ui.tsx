import { useEffect, useRef, useState, type PointerEvent as PE, type ReactNode } from "react";
import { ChevronLeft, X } from "lucide-react";
import { RANKS, SUIT_CHAR, rankLabel, isCard, type Card } from "../../shared/cards.ts";
import { STREETS, fmt, heroIndex, label, round2, settle, stateAt, type Hand, type State } from "../../shared/hand.ts";
import { back } from "../lib/router.ts";

export const money = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n));
export const tone = (n: number | null | undefined) => (!n ? "" : n > 0 ? "up" : "down");
export const when = (t: number) => {
  const d = Date.now() - t;
  if (d < 60e3) return "刚刚"; if (d < 3600e3) return `${Math.floor(d / 60e3)} 分钟前`; if (d < 86400e3) return `${Math.floor(d / 3600e3)} 小时前`;
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", ...(d > 300 * 864e5 && { year: "numeric" }) }).format(t);
};
const SN: Record<string, string> = { s: "黑桃", h: "红桃", d: "方块", c: "梅花" };
type Size = "xs" | "s" | "m" | "l";
export function Pc({ c, size = "m" }: { c: Card | null; size?: Size }) {
  if (!isCard(c)) return <span className={`pc ${size} back`} aria-label="未知牌" />;
  return <span className={`pc ${size} su-${c[1]}`} aria-label={SN[c[1]] + rankLabel(c)}><b>{rankLabel(c)}</b><i aria-hidden>{SUIT_CHAR[c[1]]}</i></span>;
}
export const Pcs = ({ cs, size }: { cs: (Card | null)[]; size?: Size }) => <span className="pcs">{cs.map((c, i) => <Pc key={i} c={c} size={size} />)}</span>;

export function Bar({ title, right, onBack }: { title: ReactNode; right?: ReactNode; onBack?: () => void }) {
  return <header className="bar"><button className="ib" aria-label="返回" onClick={onBack ?? (() => back())}><ChevronLeft /></button>{title ? <h1>{title}</h1> : <span className="flex-1" />}<div className="bar-r">{right}</div></header>;
}
export function Sheet({ title, onClose, children}: { title: string; onClose: () => void; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { r.current?.showModal(); }, []);
  return <dialog ref={r} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === r.current) onClose(); }}>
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

/** 红绒牌桌。自己永远坐最下面，行动顺时针走。
 *  点牌 = 录这个人的手牌（任何人、任何时候）；点名牌 = 跳到他行动。左滑弃牌、右滑跟注。 */
export function Table({ h, s, onSeat, onCards, onBoard, onSwipe, showAll, swipeText }: { h: Hand; s: State; onSeat?: (i: number) => void; onCards?: (i: number) => void; onBoard?: (i: number) => void; onSwipe?: (d: "l" | "r") => void; showAll?: boolean; swipeText?: [string, string] }) {
  const n = h.players.length, hero = Math.max(0, heroIndex(h)), btn = h.players.findIndex((p) => p.pos === "BTN");
  const [dx, setDx] = useState(0), from = useRef<{ x: number; y: number } | null>(null);
  const end = () => { if (from.current && Math.abs(dx) > 70) onSwipe?.(dx < 0 ? "l" : "r"); from.current = null; setDx(0); };
  const sw = onSwipe && { onPointerDown: (e: PE) => { from.current = { x: e.clientX, y: e.clientY }; }, onPointerMove: (e: PE) => { if (from.current && (Math.abs(dx) > 12 || Math.abs(e.clientX - from.current.x) > 12)) setDx(e.clientX - from.current.x); }, onPointerUp: end, onPointerCancel: () => { from.current = null; setDx(0); }, onPointerLeave: () => { from.current = null; setDx(0); } };
  return <div className={`ptable n${n}`} {...sw}>
    <div className="rail"><div className="felt" /></div>
    <div className="mid">
      <div className="pot">底池 <b>{fmt(s.pot)}</b></div>
      <div className="board">{[0, 1, 2, 3, 4].map((i) => { const c = i < s.board.length ? <Pc c={s.board[i]} size="m" /> : <span className="pc m hole" />; return onBoard && i < s.board.length ? <button key={i} onClick={() => onBoard(i)} aria-label={`录入第 ${i + 1} 张公共牌`}>{c}</button> : <span key={i}>{c}</span>; })}</div>
    </div>
    {h.players.map((p, i) => {
      const a = Math.PI / 2 + (((i - hero + n) % n) * 2 * Math.PI) / n, sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.78;
      const st = s.ps[i], me = i === hero, known = p.cards.some(isCard), left = p.stack === null ? null : p.stack - st.invested;
      const show = (me || showAll || !!onCards) && known ? p.cards : [null, null];
      const cards = <Pcs cs={show} size={me ? "m" : n > 7 ? "xs" : "s"} />;
      return <div key={p.id} className={`seat ${st.folded ? "folded" : ""} ${known ? "known" : ""} ${s.toAct === i ? "act" : ""} ${me ? "hero" : ""}`} style={{ left: `${50 + 40 * sq(Math.cos(a))}%`, top: `${50 + 41 * sq(Math.sin(a))}%` }}>
        {(!st.folded || known) && (onCards ? <button className="seat-c" onClick={() => onCards(i)} aria-label={`录入${me ? "我" : label(p)}的手牌`}>{cards}</button> : <span className="seat-c">{cards}</span>)}
        <button className="seat-b" disabled={!onSeat} onClick={() => onSeat?.(i)} aria-label={s.toAct === i ? `轮到${label(p)}` : `跳到${me ? `我 ${p.pos}` : label(p)}${left !== null ? ` ${fmt(left)}` : ""}`}><span className="seat-n">{me ? `我 ${p.pos}` : label(p)}</span>{left !== null && <span className="seat-s">{fmt(left)}</span>}</button>
        {st.last ? <span className={`tag k-${st.lastK}`}>{st.last}</span> : st.bet > 0 ? <span className="tag">{fmt(st.bet)}</span> : null}
        {i === btn && <span className="dealer" aria-label="按钮位">D</span>}
      </div>;
    })}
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
    <div className="grid52">{["s", "h", "d", "c"].map((su) => <div key={su} className={`suit su-${su}`}>{rs.map((r) => { const c = r + su; return <button key={c} className={cs.includes(c) ? "on" : ""} disabled={used.has(c)} onClick={() => pick(c)} aria-label={SN[su] + rankLabel(c)} aria-pressed={cs.includes(c)}><b>{rankLabel(c)}</b><i aria-hidden>{SUIT_CHAR[su]}</i></button>; })}</div>)}</div>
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
/** 按街分列的气泡牌谱：左边对手，右边是我。连续弃牌合成一行。 */
export function Columns({ h, upto, step, onStep, end }: { h: Hand; upto?: number; step?: number; onStep?: (i: number) => void; end?: ReactNode }) {
  const ls = lines(h, upto), last = ls.length - 1;
  return <div className="cols" tabIndex={onStep ? undefined : 0} role="region" aria-label="每条街的行动">{ls.map((l, k) => {
    type G = { folds?: string[]; i: number; a?: Line["acts"][0] }; const gs: G[] = [];
    for (const a of l.acts) { const last = gs[gs.length - 1]; if (a.k === "fold" && !a.hero) last?.folds ? (last.folds.push(a.who), (last.i = a.i)) : gs.push({ folds: [a.who], i: a.i }); else gs.push({ i: a.i, a }); }
    return <section className="col" aria-label={STREETS[l.street]} key={k}><header><h2>{STREETS[l.street]}</h2><b>{fmt(l.pot)}</b>{l.board.length > 0 && <Pcs cs={l.board} size="xs" />}</header>
      {gs.map((g) => { const on = step === g.i ? "on" : ""; const P = onStep ? "button" : "div"; const cl = onStep && { onClick: () => onStep(g.i) };
        if (g.folds) return <P key={g.i} className={`folds ${on}`} {...cl}>{g.folds.length > 2 ? `${g.folds.length} 人` : g.folds.join(" ")} 弃牌</P>;
        const a = g.a!; const [verb, amt] = a.text.split(" ");
        return <P key={g.i} className={`say ${a.hero ? "me" : ""} ${on}`} {...cl}><span className="who-c">{a.who.slice(0, 5)}</span><span className={`bub k-${a.k}`}>{verb.replace("加注到", "加注")}{amt && <b>{amt}</b>}</span></P>; })}
      {!gs.length && !end && <p className="none">没有行动</p>}
      {end && l.street === 3 && k === last && <div className="shut in">{end}</div>}
    </section>; })}{end && ls[last].street < 3 && <div className="col shut">{end}</div>}</div>;
}
export function ResultText({ h }: { h: Hand }) {
  const r = settle(h), hi = heroIndex(h); if (h.brief || !r.done) return null; const main = r.pots.filter((p) => !p.refund);
  return <div className="res">{main.map((p, k) => <p key={k}>{main.length > 1 ? (k ? `边池 ${k}：` : "主池：") : ""}{p.winners!.map((i) => (i === hi ? "我" : label(h.players[i])) + (r.names[i] && p.eligible.length > 1 ? `（${r.names[i]}）` : "")).join("、")}{p.winners!.length > 1 ? " 平分 " : " 赢下 "}<b>{fmt(p.amount)}</b></p>)}</div>;
}

/** 从 0 开始的累计曲线 */
export function Curve({ title, line: L }: { title: string; line: number[] }) {
  const lo = Math.min(...L), hi = Math.max(...L), sp = hi - lo || 1, X = (i: number) => (i / Math.max(1, L.length - 1)) * 320, Y = (v: number) => 8 + (1 - (v - lo) / sp) * 104;
  return <figure className="curve"><figcaption>{title}</figcaption><svg viewBox="0 0 320 120" preserveAspectRatio="none" role="img" aria-label={`从 0 到 ${money(L[L.length - 1])}，最高 ${money(hi)}，最低 ${money(lo)}`}><line x1="0" x2="320" y1={Y(0)} y2={Y(0)} className="zero" /><polyline points={L.map((v, i) => `${X(i)},${Y(v)}`).join(" ")} /></svg><p><span>最高 {money(hi)}</span><span>最低 {money(lo)}</span></p></figure>;
}

export function Num({ label: l, value, onChange, hint, ...p }: { label: string; value: string; onChange: (v: string) => void; hint?: string; placeholder?: string }) {
  return <label className="field"><span>{l}</span><input inputMode="decimal" autoComplete="off" value={value} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ""); if ((v.match(/\./g) ?? []).length < 2 && v.length < 12) onChange(v); }} {...p} />{hint && <small>{hint}</small>}</label>;
}
