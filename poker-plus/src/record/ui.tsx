import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, X } from "lucide-react";
import { RANKS, rankLabel, isCard, type Card } from "../../shared/cards.ts";
import { STREETS, fmt, heroIndex, label, round2, settle, stateAt, type Hand } from "../../shared/hand.ts";
import { back } from "../lib/router.ts";
import { SUIT_PATH } from "./suits.ts";
import "./art.ts";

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
export const Suit = ({ s }: { s: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={SUIT_PATH[s]} /></svg>;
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

/** 一张牌点一下。partial：允许只录看到的那一张。 */
export function Picker({ need, used, onDone, onSkip, title, skipText, partial, partText }: { need: number; used: Set<Card>; onDone: (c: Card[]) => void; onSkip?: () => void; title: ReactNode; skipText?: string; partial?: boolean; partText?: string }) {
  const [cs, set] = useState<Card[]>([]);
  const pick = (c: Card) => { if (cs.includes(c)) return set(cs.filter((x) => x !== c)); const n = [...cs, c]; if (n.length === need) { set([]); onDone(n); } else set(n); };
  const rs = [...RANKS].reverse(); const part = partial && cs.length > 0;
  return <div className="picker">
    <div className="picker-h"><b>{title}</b>{need > 1 && <span className="pcs">{Array.from({ length: need }, (_, i) => cs[i] ? <Pc key={i} c={cs[i]} size="s" /> : <span key={i} className={`pc s hole ${i === cs.length ? "next" : ""}`} />)}</span>}{(onSkip || part) && <button className="link" onClick={() => (part ? onDone(cs) : onSkip!())}>{part ? partText ?? "只录这张" : skipText ?? "跳过"}</button>}</div>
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
/** 行动经过。一条街一行：自己亮，别人暗。翻前没投过钱就弃牌的人不写。 */
export function Story({ h, upto, end }: { h: Hand; upto?: number; end?: ReactNode }) {
  return <div className="story">{lines(h, upto).map((l, k) => {
    const acts = l.acts.filter((a, j) => a.hero || a.k !== "fold" || l.street > 0 || l.acts.slice(0, j).some((x) => x.who === a.who && x.k !== "check")).map((a) => { const [verb, amt] = a.text.split(" "); return { ...a, verb: verb.replace("加注到", "加注"), amt }; });
    return <section className="st" key={k}><h2>{STREETS[l.street]}</h2>{l.board.length > 0 && <div className="st-b"><Pcs cs={l.board} size="xs" /></div>}{l.street > 0 && <span className="st-p" aria-label={`底池 ${fmt(l.pot)}`}>{fmt(l.pot)}</span>}
      <p className={`st-a ${l.board.length ? "" : "only"}`}>{acts.length ? acts.map((a) => <span key={a.i} className={`${a.hero ? "me" : ""} k-${a.k}`}><i>{a.who}</i>{a.verb}{a.amt && <b>{a.amt}</b>}</span>) : <span className="folds">{l.acts.length ? "其他人弃牌" : "没有行动"}</span>}</p></section>;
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
