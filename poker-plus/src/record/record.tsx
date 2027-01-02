import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Check, CloudOff, Delete, RefreshCw, Search, SlidersHorizontal, Star, TrendingUp, Undo2, X } from "lucide-react";
import { ask, DEMO } from "../lib/api.ts";
import { isCard, type Card } from "../../shared/cards.ts";
import { STREETS, duel, flopPot, fmt, heroIndex, label, leadOf, legal, mine, myNet, newHand, positions, postflopOrder, round2, settle, skipTo, stateAt, usedCards, type Act, type Ev, type Hand } from "../../shared/hand.ts";
import { parseShorthand } from "../../shared/shorthand.ts";
import { folderOf, getState, handsOf, importedOld, ls, parked, pending, save, sync, uid, useStore, type Rec } from "../lib/store.ts";
import { back, nav, usePath } from "../lib/router.ts";
import { Num, Pc, Pcs, Picker, Sheet, Story, money, toast, tone } from "./ui.tsx";
import { Table } from "./table.tsx";

// preset：开局前就录好的公共牌，走到那条街时自动翻出来
export type Draft = { id: string; hand: Hand; marks: number[]; preset?: (Card | null)[] };
export const getDraft = () => ls.get<Draft | null>("pp_draft", null);
export const okToDrop = () => !getDraft() || ask("有一手没记完的牌，继续会丢弃它。确定吗？");
export const shareNow = (id: string) => { ls.set("pp_share_now", id); nav(`/h/${id}`, true); };
export const link = (to: string, replace = false) => ({ href: to, onClick: (e: React.MouseEvent) => { e.preventDefault(); nav(to, replace); } });

/** 同步状态。calm：一切正常时不出声，只在需要用户做点什么时出现 */
export function SyncChip({ calm }: { calm?: boolean }) {
  const s = useStore(), n = pending(s), ok = calm ? "sync calm" : "sync";
  if (DEMO) return <span className={ok}>体验版，数据只在这个浏览器里</span>;
  if (!s.persistent) return <span className="sync warn">浏览器禁止保存数据，请关闭无痕模式</span>;
  if (!s.user) return calm ? <span className={ok}>仅存在本机</span> : <button className={ok} onClick={() => nav("/login")}>仅存在本机</button>;
  if (s.sync === "expired") return <button className="sync warn" onClick={() => nav("/login")}>登录已过期，重新登录</button>;
  if (s.sync === "offline" || s.sync === "error") return <button className="sync warn" onClick={() => sync()}><CloudOff aria-hidden />{n ? `${n} 条待同步` : "暂时连不上服务器"}</button>;
  if (s.sync === "busy" || n) return <span className={ok}><RefreshCw aria-hidden />正在同步…</span>;
  return <span className={ok}><Check aria-hidden />已同步</span>;
}

/** 牌局常打过零点，凌晨 6 点前的牌算前一天 */
export const dayKey = (t: number) => { const d = new Date(t - 6 * 36e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const dayName = (k: string) => { const now = Date.now(); return k === dayKey(now) ? "今天" : k === dayKey(now - 864e5) ? "昨天" : new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "short", ...(!k.startsWith(String(new Date().getFullYear())) && { year: "numeric" }) }).format(new Date(k + "T12:00")); };
export const netOf = (rs: Rec[]) => round2(rs.reduce((a, r) => a + (settle(r.data).net[heroIndex(r.data)] ?? 0), 0));

/** 列表里右边的数：自己的输赢。没参与的牌什么都不写 */
function Net({ h }: { h: Hand }) { const n = myNet(h), open = !h.brief && !settle(h).done; return n !== null ? <b className={`net ${tone(n)}`}>{money(n)}</b> : open ? <b className="net none">没记完</b> : null; }
/** 这手牌是谁的：自己的写位置，别人的写主角或对阵 */
const whose = (h: Hand) => { const k = leadOf(h); return mine(h) ? h.players[heroIndex(h)].pos : duel(h) || (k >= 0 ? label(h.players[k]) : ""); };
/** 一手牌。picked 有值时是多选状态，点整行就是勾选。 */
export function HandRow({ id, h, onPick, picked, showFolder }: { id: string; h: Hand; onPick?: () => void; picked?: boolean; showFolder?: boolean }) {
  const s = useMemo(() => stateAt(h), [h]), lead = h.players[leadOf(h)], text = [whose(h), h.note || (showFolder && folderOf(h))].filter(Boolean).join("　");
  return <div className={`hrow ${picked ? "picked" : ""}`}>
    <a href={`/h/${id}`} aria-pressed={picked} role={picked === undefined ? undefined : "button"} onClick={(e) => { e.preventDefault(); onPick ? onPick() : nav(`/h/${id}`); }}>
      {picked !== undefined && <i className="tick" aria-hidden>{picked && <Check />}</i>}
      <Pcs cs={lead?.cards ?? [null, null]} size="s" />
      <span className="hrow-m">{s.board.length > 0 && <Pcs cs={s.board} size="xs" />}{(h.star || text) && <small className="one">{h.star && <Star className="fav" fill="currentColor" aria-label="已收藏" />}{text}</small>}</span>
      <Net h={h} />
    </a>
  </div>;
}
/** 按天分组，标题右边是当天输赢 */
export function Days({ rs, skipFirst }: { rs: Rec[]; skipFirst?: boolean }) {
  const m = new Map<string, Rec[]>(); for (const r of rs) { const k = dayKey(r.data.playedAt); m.set(k, [...(m.get(k) ?? []), r]); } let first = skipFirst;
  return <>{[...m].map(([k, all]) => { const list = first ? all.slice(1) : all, n = netOf(all); first = false; return list.length > 0 && <section className="day" key={k}><h2>{dayName(k)}{n !== 0 && <b className={`net ${tone(n)}`}>{money(n)}</b>}</h2>{list.map((r) => <HandRow key={r.id} id={r.id} h={r.data} showFolder />)}</section>; })}</>;
}
/** 最近一手放大当头条 */
function Lead({ id, h }: { id: string; h: Hand }) {
  const s = stateAt(h), lead = h.players[leadOf(h)], text = [whose(h), h.note || folderOf(h)].filter(Boolean).join("　");
  return <div className="hrow lead"><a aria-label={`最近一手 ${text}`} {...link(`/h/${id}`)}><div className="stage"><div className="stage-t">{lead ? <Pcs cs={lead.cards} size="xl" /> : <Pcs cs={s.board} size="l" />}<Net h={h} /></div>{lead && s.board.length > 0 && <Pcs cs={s.board} size="s" />}{(h.star || text) && <div className="stage-m"><span className="one">{h.star && <Star className="fav" fill="currentColor" aria-label="已收藏" />}{text}</span></div>}</div></a></div>;
}

/** 牌谱页的页头：三个分类就是三个地址 */
export function LibHead() {
  const path = usePath();
  return <><header className="mast"><span className="logo" translate="no">Poker+</span><div><a className="ib" aria-label="输赢分析" {...link("/data")}><TrendingUp /></a><a className="ib" aria-label="搜索手牌" {...link("/find")}><Search /></a></div></header>
    <h1 className="sr-only">牌谱</h1><nav className="ltabs" aria-label="牌谱分类">{[["/", "最近"], ["/folder/star", "收藏"], ["/folders", "文件夹"]].map(([to, t]) => <a key={to} {...link(to, true)} aria-current={path === to ? "page" : undefined}>{t}</a>)}</nav></>;
}
/** 唯一的主操作。有没记完的牌时，接着记优先 */
export function RecordCta() {
  const d = getDraft(), [, bump] = useState(0), into = currentFolder(), to = lastMode();
  return <div className="foot cta">{into && <span className="into">记到“{into}”<button className="ib" aria-label="不放进这个文件夹" onClick={() => { ls.set("pp_folder", null); bump((n) => n + 1); }}><X /></button></span>}
    {d ? <div className="two"><button className="btn pri" onClick={() => nav("/play")}>接着记</button><button className="btn" onClick={() => nav(to)}>记新的</button></div> : <button className="btn pri" onClick={() => nav(to)}>记一手</button>}</div>;
}
const RECENT = 20;
export function Home() {
  const s = useStore(), hands = handsOf(s), park = parked(s);
  useEffect(() => { if (importedOld && !ls.get("pp_old_told", false)) { ls.set("pp_old_told", true); toast(`已导入旧版的 ${importedOld} 条记录`); } }, [s.ready]);
  return <main className="rec page tabbed"><LibHead /><SyncChip calm />
    {park > 0 && <button className="notice" onClick={() => nav("/login")}>登录后可看到另外 {park} 手牌</button>}
    {s.ready && !hands.length && <p className="empty">还没有牌谱</p>}
    {hands[0] && <Lead id={hands[0].id} h={hands[0].data} />}
    <Days rs={hands.slice(0, RECENT)} skipFirst />
    {hands.length > RECENT && <a className="link c" {...link("/folders")}>全部 {hands.length} 手</a>}
    <RecordCta /></main>;
}

// ---- 记牌的四种方式，在同一个页头里切换，记住上次用的 ----
const MODES = [["/flash", "极速"], ["/quick", "从翻牌"], ["/new", "全程"], ["/text", "文字"]];
const isMode = (p: unknown) => MODES.some(([to]) => to === p);
/** 上次用的记牌方式。存的值不认识就用极速，否则“记一手”会跳回首页，看起来像没反应 */
const lastMode = () => { const p = ls.get("pp_mode", "/flash"); return isMode(p) ? p : "/flash"; };
function ModeBar({ onClose }: { onClose?: () => void }) {
  const path = usePath(); useEffect(() => { if (isMode(path)) ls.set("pp_mode", path); }, [path]);
  return <header className="bar"><button className="ib" aria-label="返回" onClick={onClose ?? (() => back("/"))}><X /></button><h1 className="sr-only">记一手</h1><nav className="mtabs" aria-label="记录方式">{MODES.map(([to, t]) => <a key={to} {...link(to, true)} aria-current={path === to ? "page" : undefined}>{t}</a>)}</nav><span className="w-11" /></header>;
}

type Setup = { n: number; sb: string; bb: string; ante: string; stack: string; hero: number; each: string };
export const getSetup = (): Setup => ({ n: 6, sb: "1", bb: "2", ante: "", stack: "", hero: 3, each: "", ...ls.get<Partial<Setup>>("pp_setup", {}) });
const today = () => new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", weekday: "short" }).format(Date.now()) + "牌局";
/** 从某个文件夹里点“记一手”后，18 小时内新记的牌都放进去 */
export const currentFolder = () => { const f = ls.get<{ name: string; at: number } | null>("pp_folder", null); return f && Date.now() - f.at < 18 * 36e5 ? f.name : ""; };
/** 同一晚、同名同盲注的牌归到同一场 */
function sess(name: string, bb: number) { const session = name.trim().slice(0, 40) || currentFolder() || today(); const a = handsOf(getState()).find((r) => r.data.session === session && r.data.bb === bb && Date.now() - r.data.playedAt < 18 * 36e5); return { session, sessionId: (a?.data.sessionId as string) ?? uid() }; }
const Blinds = ({ f, set }: { f: Setup; set: (p: Partial<Setup>) => void }) => <><Num label="小盲" value={f.sb} onChange={(sb) => set({ sb })} /><Num label="大盲" value={f.bb} onChange={(bb) => set({ bb })} /></>;
const badBlind = (f: Setup) => (!(+f.bb > 0) || +f.sb > +f.bb ? "大盲要大于 0，且不小于小盲" : "");

/** 第一下点的是自己，之后点的是对手 */
function Seats({ all, v, set }: { all: string[]; v: string[]; set: (v: string[]) => void }) {
  return <div className="seats" role="group" aria-label="位置">{all.map((p) => { const i = v.indexOf(p); return <button key={p} className={i === 0 ? "me" : i > 0 ? "vs" : ""} aria-pressed={i >= 0} onClick={() => set(i >= 0 ? v.filter((x) => x !== p) : [...v, p])}>{p}{i === 0 && <small>我</small>}</button>; })}</div>;
}
const RING = positions(9);

/** 全程：在桌上点自己的座位就开始。人数、盲注沿用上次，要改再打开设置 */
export function New() {
  const [f, setF] = useState(getSetup), [open, setOpen] = useState(false), [name, setName] = useState(""), [who, setWho] = useState<Record<string, { name: string; stack: string }>>({});
  const set = (p: Partial<Setup>) => { const x = { ...f, ...p }; setF(x); ls.set("pp_setup", x); }, pos = positions(f.n), hi = Math.min(f.hero, f.n - 1), err = badBlind(f);
  const make = (hero: number) => newHand({ ...sess(name, +f.bb), sb: +f.sb, bb: +f.bb, ante: +f.ante || 0, heroId: hero, players: pos.map((p, id) => { const st = who[p]?.stack || f.stack; return { id, pos: p, name: (who[p]?.name ?? "").trim().slice(0, 12), stack: +st > 0 ? +st : null, cards: [null, null] }; }) });
  const go = (i: number) => { if (err) return setOpen(true); if (!okToDrop()) return; ls.set("pp_setup", { ...f, hero: i }); ls.set("pp_draft", { id: uid(), hand: make(i), marks: [] }); nav("/play", true); };
  const h = make(hi), s = { ...stateAt(h), toAct: null };
  return <main className="rec pickseat"><ModeBar /><Table h={h} s={s} onSeat={go} seatLabel={(i) => `我坐 ${pos[i]}`} center={<p className="q">我坐哪？</p>} />
    <button className="sumline" onClick={() => setOpen(true)}>{f.n} 人<span>{f.sb || 0}/{f.bb || 0}</span>{f.stack && <span>筹码 {f.stack}</span>}<SlidersHorizontal aria-label="改牌局设置" /></button>
    {open && <Sheet title="牌局" onClose={() => setOpen(false)}>
      <div className="field"><span>几个人</span><div className="ns" role="group" aria-label="人数">{[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <button key={n} aria-pressed={f.n === n} onClick={() => set({ n, hero: n === 2 ? 0 : n - 3 })}>{n}</button>)}</div></div>
      <div className="two"><Blinds f={f} set={set} /><Num label="每人筹码" value={f.stack} placeholder="不记" onChange={(stack) => set({ stack })} /><Num label="前注" value={f.ante} placeholder="没有" onChange={(ante) => set({ ante })} /></div>{err && <p className="err" role="alert">{err}</p>}
      <details className="more"><summary>文件夹和牌友<ChevronDown aria-hidden /></summary><label className="field"><span>放进文件夹</span><input value={name} maxLength={40} autoComplete="off" placeholder={currentFolder() || today()} onChange={(e) => setName(e.target.value)} /></label>
        {pos.map((p) => <div className="who" key={p}><span>{p}</span><input aria-label={`${p} 的名字`} placeholder="名字" maxLength={12} autoComplete="off" value={who[p]?.name ?? ""} onChange={(e) => setWho({ ...who, [p]: { stack: who[p]?.stack ?? "", name: e.target.value } })} /><input aria-label={`${p} 的筹码`} placeholder={f.stack || "筹码"} inputMode="decimal" autoComplete="off" value={who[p]?.stack ?? ""} onChange={(e) => setWho({ ...who, [p]: { name: who[p]?.name ?? "", stack: e.target.value.replace(/[^\d.]/g, "") } })} /></div>)}</details>
      <button className="btn pri" disabled={!!err} onClick={() => setOpen(false)}>好</button></Sheet>}</main>;
}

export function Quick() {
  const [f, setF] = useState(getSetup), [v, setV] = useState<string[]>([]), [potIn, setPot] = useState<string | null>(null), [err, setErr] = useState(""), [open, setOpen] = useState(false);
  const set = (p: Partial<Setup>) => { setF({ ...f, ...p }); setPot(null); setErr(""); }, each = f.each || String(round2(+f.bb * 3) || ""), sum = round2(v.length * +each);
  const pot = potIn ?? (v.length ? String(flopPot(v, +each || 0, +f.sb || 0, +f.bb || 0)) : ""), dead = round2(+pot - sum);
  const go = () => {
    const e = badBlind(f) || (v.length < 2 ? "先点自己的位置，再点至少一个对手" : !(+each > 0) ? "填一下每人投入多少" : dead < 0 ? `${v.length} 人每人 ${fmt(+each)} 已经有 ${fmt(sum)}，底池不能比这还少` : ""); if (e) return setErr(e); if (!okToDrop()) return;
    const seats = postflopOrder(RING).filter((p) => v.includes(p));
    const hand = newHand({ ...sess("", +f.bb), sb: +f.sb, bb: +f.bb, blinds: false, startStreet: 1, startEach: +each, startDead: dead, heroId: seats.indexOf(v[0]), firstPost: 0, players: seats.map((p, id) => ({ id, pos: p, name: "", stack: null, cards: [null, null] })) });
    ls.set("pp_setup", { ...f, each: "" }); ls.set("pp_draft", { id: uid(), hand, marks: [] }); nav("/play", true);
  };
  return <main className="rec page has-foot"><ModeBar />
    <h2 className="q">谁进了翻牌？{v.length < 2 && <small>{v.length ? "再点对手" : "先点自己"}</small>}</h2><Seats all={RING} v={v} set={(x) => { setV(x); setPot(null); setErr(""); }} />
    <div className="two bigf sec"><Num label="每人投入" value={each} onChange={(each) => set({ each })} /><Num label="翻牌底池" value={pot} placeholder="自动" onChange={(x) => { setPot(x); setErr(""); }} /></div>
    {potIn !== null && <button className="link c" onClick={() => setPot(null)}>恢复自动</button>}
    {open ? <div className="two" style={{ marginTop: 20 }}><Blinds f={f} set={set} /></div> : <button className="sumline" style={{ marginTop: 12 }} onClick={() => setOpen(true)}>盲注 {f.sb || "0"}/{f.bb || "0"}<SlidersHorizontal aria-label="改盲注" /></button>}
    <div className="foot">{err && <p className="err" role="alert">{err}</p>}<button className="btn pri" onClick={go}>开始</button></div></main>;
}

// ---- 极速 ----
type At = { t: "me" | "b" | string; i: number } | null;
export function Flash() {
  const f = getSetup(), [d0] = useState(() => ls.get<any>("pp_flash", null)); const [me, setMe] = useState<(Card | null)[]>(d0?.me ?? [null, null]), [b, setB] = useState<(Card | null)[]>(d0?.b ?? [null, null, null, null, null]), [v, setV] = useState<string[]>(d0?.v ?? []), [vc, setVc] = useState<Record<string, (Card | null)[]>>(d0?.vc ?? {});
  const [at, setAt] = useState<At>(d0 ? null : { t: "me", i: 0 }), [sign, setSign] = useState<1 | -1 | 0 | null>(d0?.sign ?? null), [amt, setAmt] = useState(d0?.amt ?? ""), [note, setNote] = useState(d0?.note ?? ""), [pos, setPos] = useState(!!d0?.v?.length), busy = useRef(false), amtRef = useRef<HTMLInputElement>(null);
  const used = new Set([...me, ...b, ...v.slice(1).flatMap((p) => vc[p] ?? [])].filter(isCard));
  const put = (c: Card) => { if (!at) return; const { t, i } = at; const upd = (a: (Card | null)[]) => a.map((x, k) => (k === i ? c : x));
    if (t === "me") { setMe(upd(me)); setAt(i ? { t: "b", i: 0 } : { t, i: 1 }); } else if (t === "b") { setB(upd(b)); setAt(i < 4 ? { t, i: i + 1 } : null); } else { setVc({ ...vc, [t]: upd(vc[t] ?? [null, null]) }); setAt(i ? null : { t, i: 1 }); } };
  const slot = (t: string, i: number, c: Card | null, size: "l" | "m" | "s", name: string) => { const on = at?.t === t && at.i === i; return <button key={i} className={`slot ${on ? "on" : ""}`} aria-label={`${name}第 ${i + 1} 张`} onClick={() => { const clr = (a: (Card | null)[]) => a.map((x, k) => (k === i ? null : x)); if (t === "me") setMe(clr(me)); else if (t === "b") setB(clr(b)); else setVc({ ...vc, [t]: clr(vc[t] ?? [null, null]) }); setAt({ t, i }); }}>{c ? <Pc c={c} size={size} /> : <span className={`pc ${size} hole ${on ? "next" : ""}`} />}</button>; };
  const name = !at ? "" : at.t === "me" ? "我的手牌" : at.t === "b" ? ["翻牌", "翻牌", "翻牌", "转牌", "河牌"][at.i] : `${at.t} 的手牌`;
  const empty = !used.size && sign === null && !note.trim();
  const clear = () => { setMe([null, null]); setB([null, null, null, null, null]); setV([]); setVc({}); setSign(null); setAmt(""); setNote(""); setPos(false); setAt({ t: "me", i: 0 }); };
  // 填到一半刷新或来电话都不丢
  useEffect(() => { ls.set("pp_flash", empty && !v.length ? null : { me, b, v, vc, sign, amt, note }); }, [me, b, v, vc, sign, amt, note]);
  useEffect(() => { if (d0) toast("接着上次没存的这手", { label: "清空", run: clear }); }, []);
  const store = async (share: boolean) => {
    if (busy.current) return; if (empty) return toast("至少记一张牌、一个输赢，或者一句话"); if (sign && !(+amt > 0)) { amtRef.current?.focus(); return toast(`填一下${sign > 0 ? "赢" : "输"}了多少`); } busy.current = true;
    const n = b.reduce((a, c, i) => (c ? i + 1 : a), 0); const ev: Ev[] = []; if (n) ev.push({ t: "board", cards: b.slice(0, 3) }); if (n > 3) ev.push({ t: "board", cards: [b[3]] }); if (n > 4) ev.push({ t: "board", cards: [b[4]] });
    const hand = newHand({ ...sess("", +f.bb || 2), sb: +f.sb || 0, bb: +f.bb || 0, blinds: false, heroId: 0, players: (v.length ? v : [""]).map((p, id) => ({ id, pos: p, name: "", stack: null, cards: id ? vc[p] ?? [null, null] : me })), events: ev, brief: { net: sign === null ? null : round2(sign * +amt || 0) }, note: note.trim(), firstPost: 0 });
    const id = uid(); try { await save("hand", hand, id); } catch { busy.current = false; return toast("没存下来：本机空间不足或浏览器不允许"); }
    ls.set("pp_flash", null); busy.current = false; if (share) return shareNow(id);
    nav(`/h/${id}`, true); toast("已保存", { label: "再记一手", run: () => nav("/flash") });
  };
  return <main className={`rec page flash ${at ? "picking" : "has-foot"}`}><ModeBar />
    <div className="fl"><div className="pcs" role="group" aria-label="我的手牌">{me.map((c, i) => slot("me", i, c, "l", "我的"))}</div><div className="pcs" role="group" aria-label="公共牌">{b.map((c, i) => slot("b", i, c, "m", "公共牌"))}</div></div>
    {!at && <><div className="wl" role="group" aria-label="输赢">{([[1, "赢"], [-1, "输"], [0, "平"]] as const).map(([k, t]) => <button key={t} className={k > 0 ? "is-win" : k < 0 ? "is-lose" : "is-even"} aria-pressed={sign === k} onClick={() => { const n = sign === k ? null : k; setSign(n); if (n) setTimeout(() => amtRef.current?.focus(), 30); }}>{t}</button>)}<input ref={amtRef} inputMode="decimal" aria-label="输赢多少" placeholder="金额" autoComplete="off" disabled={!sign} value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, "").slice(0, 9))} /></div>
    <div className="adds"><textarea className="line" rows={2} maxLength={500} aria-label="一句话" value={note} placeholder="一句话" onChange={(e) => setNote(e.target.value)} />
      {pos ? <div>{v.length < 2 && <p className="lab" style={{ marginBottom: 12 }}>{v.length ? "再点对手" : "先点自己"}</p>}<Seats all={RING} v={v} set={setV} />{v.slice(1).map((p) => <div className="vs-row" key={p}><b>{p}</b><div className="pcs">{(vc[p] ?? [null, null]).map((c, i) => slot(p, i, c, "s", p))}</div></div>)}</div> : <button className="link" style={{ marginLeft: -8, alignSelf: "flex-start" }} onClick={() => setPos(true)}>位置和对手</button>}</div></>}
    {at ? <div className="dock"><Picker key={at.t + at.i} need={1} title={name} used={used} onDone={(c) => put(c[0])} onSkip={() => setAt(null)} skipText="跳过" /></div>
      : <div className="foot"><div className="two"><button className="btn" onClick={() => store(false)}>保存</button><button className="btn pri" onClick={() => store(true)}>保存并分享</button></div></div>}
  </main>;
}

// ---- 文字 / 语音 ----
const EX = "6人 1/2 筹码200 我BTN AhKh\nCO加注6 我加18 CO跟\n翻牌 Kd7c2h CO过 我下20 CO跟\n转牌 Ts CO过 我下40 CO跟\n河牌 3h CO过 我过\nCO 7d7s";
export function Text() {
  const f = getSetup(), [t, setT] = useState(() => ls.get("pp_text", "")), busy = useRef(false); const p = useMemo(() => parseShorthand(t, { sb: +f.sb || 1, bb: +f.bb || 2, n: f.n }), [t]); useEffect(() => { ls.set("pp_text", t); }, [t]);
  const h = p.hand, hi = h ? heroIndex(h) : 0, net = h ? myNet(h) : null, lead = h?.players[leadOf(h)], full = () => ({ ...h!, ...sess("", h!.bb), playedAt: Date.now() });
  const store = async (share: boolean) => { if (!h || busy.current) return; busy.current = true; const id = uid(); try { await save("hand", full(), id); ls.set("pp_text", ""); share ? shareNow(id) : nav(`/h/${id}`, true); } catch { toast("没存下来：本机空间不足"); } finally { busy.current = false; } };
  const table = () => { if (!h || !okToDrop()) return; ls.set("pp_draft", { id: uid(), hand: full(), marks: [] }); ls.set("pp_text", ""); nav("/play", true); };
  return <main className="rec page has-foot"><ModeBar />
    <textarea className="line code" style={{ marginTop: 16 }} rows={7} value={t} spellCheck={false} aria-label="用文字记牌" placeholder={EX} onChange={(e) => setT(e.target.value)} />
    {t ? <button className="link" style={{ alignSelf: "flex-end" }} onClick={() => setT("")}>清空</button> : <>
      <details className="more"><summary>怎么写<ChevronDown aria-hidden /></summary><div className="mute form"><p>花色：s 黑桃，h 红桃，d 方块，c 梅花</p><p>行动：加注6、下20、跟、过、弃、全下</p><p>没提到的人自动弃牌或过牌</p><button className="link" style={{ margin: "-12px 0 0 -8px", alignSelf: "flex-start" }} onClick={() => setT(EX)}>填入示例</button></div></details></>}
    {t && p.error && <p className="err" role="alert">{p.error}</p>}{p.bad.length > 0 && <p className="mute">没看懂：{p.bad.join("、")}</p>}
    {h && <section className="sec"><div className="stage" style={{ marginBottom: 32 }}><div className="stage-t">{lead && <Pcs cs={lead.cards} size="l" />}{net !== null && <b className={`net ${tone(net)}`}>{money(net)}</b>}</div><div className="stage-m"><span>{mine(h) ? h.players[hi].pos : lead ? label(lead) : duel(h)}　{h.players.length} 人　{fmt(h.sb)}/{fmt(h.bb)}</span></div></div><Story h={h} /></section>}
    {h && <div className="foot"><div className="two"><button className="btn" onClick={() => store(false)}>保存</button><button className="btn pri" onClick={() => store(true)}>保存并分享</button></div><button className="link c" onClick={table}>到牌桌继续</button></div>}</main>;
}

// ---- 牌桌 ----
function sizes(h: Hand, s: ReturnType<typeof stateAt>, minTo: number, maxTo: number | null) {
  const unit = Number.isInteger(h.sb) && Number.isInteger(h.bb) ? 1 : 0.5, r = (x: number) => round2(Math.round(x / unit) * unit), call = s.high - s.ps[s.toAct!].bet;
  const raw: [string, number][] = s.street === 0 && s.high <= h.bb ? [["2.5倍", h.bb * 2.5], ["3倍", h.bb * 3], ["4倍", h.bb * 4], ["5倍", h.bb * 5]] : s.high === 0 ? [["1/3 池", s.pot / 3], ["1/2 池", s.pot / 2], ["3/4 池", s.pot * 0.75], ["满池", s.pot]] : [["2.5倍", s.high * 2.5], ["3倍", s.high * 3], ["4倍", s.high * 4], ["满池", s.high + s.pot + call]];
  const seen = new Set<number>(); return raw.map(([l, x]) => ({ l, to: r(x) })).filter((x) => x.to >= minTo && (maxTo === null || x.to < maxTo) && !seen.has(x.to) && seen.add(x.to)).slice(0, 4).sort((a, b) => a.to - b.to);
}
function deal(d: Draft): Draft {
  let h = d.hand; for (let g = 0; g < 3; g++) { const s = stateAt(h); if (s.phase !== "board" || !d.preset) break; const c = s.street === 0 ? d.preset.slice(0, 3) : [d.preset[s.street + 2]]; if (!c.length || !c.every(isCard)) break; h = { ...h, events: [...h.events, { t: "board", cards: c }] }; }
  return h === d.hand ? d : { ...d, hand: h };
}
export function Play() {
  const [d, setD] = useState<Draft | null>(() => { const x = getDraft(); return x && deal(x); }), [pick, setPick] = useState<number | null>(null), [bd, setBd] = useState<number | null>(null), [pad, setPad] = useState<Pad>(null), busy = useRef(false);
  useEffect(() => { if (!d) nav("/", true); }, []); if (!d) return null;
  const h = d.hand, s = stateAt(h), l = legal(h, s), hi = heroIndex(h);
  // 每一步都立刻写进本机，刷新或来电话都不丢
  const up = (x: Draft) => { if (!ls.set("pp_draft", x)) toast("本机空间不足，这一步没存下来"); setD(x); };
  const add = (evs: Ev[]) => { setPad(null); setPick(null); setBd(null); up(deal({ ...d, hand: { ...h, events: [...h.events, ...evs], winners: null }, marks: [...d.marks, h.events.length] })); };
  const act = (k: Act, to?: number) => add([{ t: "act", p: h.players[s.toAct!].id, k, ...(to !== undefined && { to }) }]);
  const cut = (n: number) => { const old = d; up({ ...d, preset: undefined, hand: { ...h, events: h.events.slice(0, Math.max(0, n)), winners: null }, marks: d.marks.filter((m) => m < n) }); setPad(null); setPick(null); setBd(null); return old; };
  const undo = () => cut(d.marks[d.marks.length - 1] ?? h.events.length - 1);
  const starts = [0, ...h.events.flatMap((e, i) => (e.t === "board" ? [i + 1] : []))];
  const goStreet = (k: number) => { const n = starts[k - h.startStreet + (h.startStreet ? 1 : 0)]; if (n === undefined || n >= h.events.length) return; const old = cut(n); toast(`回到${STREETS[k]}开头`, { label: "恢复", run: () => up(old) }); };
  const jump = (i: number) => { if (!l || i === s.toAct || s.ps[i].folded || s.ps[i].allIn) return setPick(i); const e = skipTo(h, i); if (!e?.length) return toast(`${label(h.players[i])} 这一轮已经行动过了`); add(e); ls.set("pp_tip", true); toast(`${e.length} 人自动${e.some((x) => x.t === "act" && x.k === "fold") ? "弃牌" : "过牌"}`); };
  const setP = (i: number, p: Partial<Hand["players"][0]>, close = true) => { up({ ...d, hand: { ...h, players: h.players.map((x, k) => (k === i ? { ...x, ...p } : x)) } }); if (close) setPick(null); };
  // 已发出的公共牌随时能补录或改
  const bi = bd === null ? null : (() => { let k = 0; for (let e = 0; e < h.events.length; e++) { const x = h.events[e]; if (x.t === "board") { if (bd < k + x.cards.length) return { e, cards: x.cards, st: k === 0 ? 1 : k - 1 }; k += x.cards.length; } } return null; })();
  const finish = async (then: "next" | "view" | "share") => {
    if (busy.current) return; busy.current = true; try { await save("hand", h, d.id); } catch { busy.current = false; return toast("保存失败：本机空间不足或浏览器不允许。这手牌还在草稿里"); }
    if (then !== "next") { ls.set("pp_draft", null); return then === "share" ? shareNow(d.id) : nav(`/h/${d.id}`, true); }
    const r = settle(h), n = h.players.length, quick = h.startStreet === 1; if (quick) { ls.set("pp_draft", null); nav("/quick", true); toast("已保存，记下一手"); return; }
    const nh: Hand = { ...h, playedAt: Date.now(), events: [], winners: null, note: "", star: false, players: h.players.map((seat, i) => { const k = (i + 1) % n, p = h.players[k], st = p.stack === null ? null : round2(p.stack + (r.net[k] ?? 0)); return { ...p, pos: seat.pos, stack: st === 0 ? null : st, cards: [null, null] }; }) };
    busy.current = false; up({ id: uid(), hand: nh, marks: [] }); setPick(null); toast("已保存，按钮顺移一位");
  };
  const who = (i: number) => (i === hi ? "我" : label(h.players[i])), need = s.street === 0 ? 3 : 1, ended = s.phase === "showdown" || s.phase === "folded"; const edit = d.hand.players[pick ?? 0];
  return <main className="rec play"><h1 className="sr-only">记牌</h1><header className="ph"><button className="ib" aria-label="先退出，这手会留着" onClick={() => back("/")}><X /></button>
      <ol className="steps">{STREETS.map((t, k) => <li key={t} aria-current={k === s.street ? "step" : undefined} className={k === s.street ? "now" : k < s.street ? "done" : ""}><button disabled={k > s.street || k < h.startStreet || !h.events.length} onClick={() => goStreet(k)}>{t}</button></li>)}</ol>
      <button className="ib" aria-label="撤销一步" disabled={!h.events.length} onClick={undo}><Undo2 /></button></header>
    <Table h={h} s={s} onSeat={jump} onCards={(i) => { setBd(null); setPick(i); }} onBoard={(i) => { setPick(null); setBd(i); }} showAll onSwipe={l && !pad && pick === null && bd === null ? (x) => (x === "r" ? act(l.canCheck ? "check" : "call") : l.canCheck ? toast("可以过牌，不用弃") : act("fold")) : undefined} swipeText={["弃牌", l?.canCheck ? "过牌" : "跟注"]} />
    <div className="panel">
      {pick !== null ? <><Picker key={`p${pick}`} partial title={`${who(pick)}的手牌`} need={2} used={new Set([...usedCards(h)].filter((c) => !edit.cards.includes(c)))} onDone={(c) => setP(pick, { cards: [c[0], c[1] ?? null] })} onSkip={() => (edit.cards.some(isCard) ? setP(pick, { cards: [null, null] }) : setPick(null))} skipText={edit.cards.some(isCard) ? "清除" : "不录"} />
          {pick !== hi && <input className="inp" style={{ marginTop: 10, background: "var(--s2)" }} aria-label="给他起个名字" placeholder="名字" maxLength={12} autoComplete="off" value={edit.name} onChange={(e) => setP(pick, { name: e.target.value }, false)} />}</>
        : bi ? <Picker key={`e${bi.e}`} title={`${STREETS[bi.st]}的牌`} need={bi.cards.length} used={new Set([...usedCards(h)].filter((c) => !bi.cards.includes(c)))} onDone={(c) => { up({ ...d, hand: { ...h, events: h.events.map((x, k) => (k === bi.e ? { t: "board", cards: c } : x)) } }); setBd(null); }} onSkip={() => setBd(null)} skipText="返回" />
        : s.phase === "board" ? <Picker key={`b${s.board.length}`} title={STREETS[s.street + 1]} need={need} used={usedCards(h)} onDone={(c) => add([{ t: "board", cards: c }])} onSkip={() => add([{ t: "board", cards: Array(need).fill(null) }])} skipText="跳过" />
        : l ? <Actions key={h.events.length} {...{ h, s, l, act, pad, setPad }} actor={who(s.toAct!)} heroAsk={!h.players[hi].cards.some(isCard) ? () => setPick(hi) : undefined} />
        : ended ? <End h={h} onWin={(w) => up({ ...d, hand: { ...h, winners: w } })} onCards={setPick} onSave={finish} /> : null}
    </div></main>;
}
type Pad = null | { mode: "raise" | "allin"; v: string };
function Actions({ h, s, l, actor, act, pad, setPad, heroAsk }: { h: Hand; s: ReturnType<typeof stateAt>; l: NonNullable<ReturnType<typeof legal>>; actor: string; act: (k: Act, to?: number) => void; pad: Pad; setPad: (p: Pad) => void; heroAsk?: () => void }) {
  const me = s.ps[s.toAct!], z = l.canRaise ? sizes(h, s, l.minTo, l.maxTo) : [], verb = l.isBet ? "下注" : "加注到"; const allin = () => (l.maxTo === null ? setPad({ mode: "allin", v: "" }) : act("allin", l.maxTo));
  if (pad) {
    const v = +pad.v, low = pad.mode === "raise" && v < l.minTo && v !== l.maxTo, high = l.maxTo !== null && v > l.maxTo, ok = v > me.bet && !low && !high; const key = (k: string) => setPad({ ...pad, v: k === "x" ? pad.v.slice(0, -1) : (pad.v + k).replace(/^0(?=\d)/, "").slice(0, 9) });
    return <div className="pad"><div className="pad-h"><span>{actor}{pad.mode === "allin" ? "全下，总共" : verb}</span><output>{pad.v || "0"}</output></div><div className="keys">{["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "x"].map((k) => <button key={k} disabled={k === "." && pad.v.includes(".")} aria-label={k === "x" ? "删除一位" : k} onClick={() => key(k)}>{k === "x" ? <Delete /> : k}</button>)}</div>
      <p className={`pad-t ${pad.v && !ok ? "err" : ""}`}>{high ? `筹码不够，最多 ${fmt(l.maxTo!)}` : pad.mode === "allin" ? "这一轮总共" : `最少 ${fmt(l.minTo)}`}</p><div className="two"><button className="btn" onClick={() => setPad(null)}>返回</button><button className="btn pri" disabled={!ok} onClick={() => act(pad.mode === "allin" || v === l.maxTo ? "allin" : "raise", v)}>确定</button></div></div>;
  }
  return <div className="acts"><div className="acts-h"><b>{actor}</b>{heroAsk && <button className="link" onClick={heroAsk}>录我的手牌</button>}</div>
    {l.canRaise ? <div className="chips" role="group" aria-label={verb}>{z.map((x) => <button key={x.to} className="chip" onClick={() => act("raise", x.to)} aria-label={`${verb} ${fmt(x.to)} ${x.l}`}><b>{fmt(x.to)}</b><small>{x.l}</small></button>)}<button className="chip ghost" onClick={() => setPad({ mode: "raise", v: "" })}><b>…</b><small>其他</small></button><button className="chip red" onClick={allin}>{l.maxTo !== null && <b>{fmt(l.maxTo)}</b>}<small style={l.maxTo === null ? { fontSize: 16, color: "#f0c4bf" } : undefined}>全下</small></button></div> : null}
    <div className="two">{!l.canCheck && <button className="btn fold" onClick={() => act("fold")}>弃牌</button>}<button className="btn call pri" onClick={() => act(l.canCheck ? "check" : "call")}>{l.canCheck ? "过牌" : `跟注 ${fmt(l.toCall)}`}</button></div>
    {h.events.length < 2 && !ls.get("pp_tip", false) && <p className="tip">点谁的名字，就跳到谁</p>}</div>;
}
function End({ h, onWin, onCards, onSave }: { h: Hand; onWin: (w: number[][]) => void; onCards: (i: number) => void; onSave: (t: "next" | "view" | "share") => void }) {
  const r = settle(h), s = stateAt(h), hi = heroIndex(h), net = myNet(h), alive = s.ps.flatMap((p, i) => (p.folded ? [] : [i])), nm = (i: number) => (i === hi ? "我" : label(h.players[i]));
  const toggle = (k: number, i: number) => { const w = r.pots.map((_, j) => h.winners?.[j] ?? []); w[k] = w[k].includes(i) ? w[k].filter((x) => x !== i) : [...w[k], i]; onWin(w); }; const open = r.pots.map((p, k) => ({ p, k })).filter(({ p }) => p.eligible.length > 1 && alive.length > 1);
  return <div className="end">{r.done && (net !== null || alive.length < 2) && <p className="end-n"><span>{alive.length > 1 ? "我" : `${nm(alive[0])} 赢下 ${fmt(s.pot)}`}</span>{net !== null && <b className={tone(net)}>{money(net)}</b>}</p>}
    {alive.length > 1 && <><div className="show">{alive.map((i) => <button key={i} onClick={() => onCards(i)} aria-label={`录入${nm(i)}的手牌`}><span>{nm(i)}</span><Pcs cs={h.players[i].cards} size="s" />{r.names[i] && <small>{r.names[i]}</small>}</button>)}</div>
      {open.map(({ p, k }) => <div className="who-won" key={k}><span>{open.length > 1 ? (k ? `边池 ${fmt(p.amount)} ` : `主池 ${fmt(p.amount)} `) : ""}谁赢了</span><div className="seats">{p.eligible.map((i) => <button key={i} className={p.winners?.includes(i) ? "me" : ""} style={{ background: p.winners?.includes(i) ? undefined : "var(--s2)" }} aria-pressed={!!p.winners?.includes(i)} onClick={() => toggle(k, i)}>{nm(i)}</button>)}</div></div>)}</>}
    <div className="two"><button className="btn" onClick={() => onSave("next")}>保存，下一手</button><button className="btn pri" onClick={() => onSave("share")}>保存并分享</button></div><button className="link c" style={{ margin: "-12px 0 -8px" }} onClick={() => onSave("view")}>只保存</button></div>;
}
