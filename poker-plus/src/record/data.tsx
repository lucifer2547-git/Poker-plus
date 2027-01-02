import { useEffect, useMemo, useRef, useState, type KeyboardEvent as KE, type PointerEvent as PE, type ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useLedger } from "../hooks/useLedger";
import SessionSheet from "../components/ledger/SessionSheet";
import { ALL, WEEK, blind, calendar, dayText, groups, iso, parse, perHour, periods, pick, scale, short, sum, trend, value, winRate, type Dim, type Filter, type Group, type Metric, type Session, type Step } from "../lib/ledger.ts";
import { nav } from "../lib/router.ts";
import { ls } from "../lib/store.ts";
import { Bar, Sheet, money, toast, tone } from "./ui.tsx";

const DIMS: Record<Dim, string> = { loc: "地点", bl: "盲注" }, EVERY: Record<Dim, string> = { loc: "全部地点", bl: "全部盲注" }, NONE: Record<Dim, string> = { loc: "没填地点", bl: "没填盲注" };
const VIEWS = [["time", "时间"], ["loc", "地点"], ["bl", "盲注"]] as const, WAYS = [["trend", "趋势"], ["cal", "日历"], ["week", "按周"], ["month", "按月"], ["year", "按年"], ["wday", "星期"]] as const;
type View = (typeof VIEWS)[number][0]; type Way = (typeof WAYS)[number][0];
const METRICS: [Metric, string][] = [["sum", "总输赢"], ["avg", "场均"], ["hour", "每小时"]];
/** 记住上次的看法。存的值不认识就用第一个 */
const last = <T extends string>(k: string, list: readonly (readonly [T, string])[]) => { const v = ls.get<T>(k, list[0][0]); return list.some(([x]) => x === v) ? v : list[0][0]; };
const whole = (n: number | null) => (n === null ? null : Math.abs(n) < 100 ? Math.round(n * 10) / 10 : Math.round(n)), amt = (n: number | null) => (n === null ? "没填时长" : money(whole(n)!));
const Select = <T extends string>({ label, value: v, list, onChange }: { label: string; value: T; list: readonly (readonly [T, string])[]; onChange: (v: T) => void }) => <label className="sel"><select aria-label={label} value={v} onChange={(e) => onChange(e.target.value as T)}>{list.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><ChevronDown aria-hidden /></label>;

/** 每一场，资金记录和分析共用 */
export function SessionRows({ rs, onPick, label, inMonth }: { rs: Session[]; onPick: (r: Session) => void; label: string; inMonth?: boolean }) {
  const day = (r: Session) => { const d = inMonth && parse(r.date); return d ? `${d.getDate()} 日　周${WEEK[(d.getDay() + 6) % 7]}` : dayText(r.date); };
  return <ul className="rows lrows" aria-label={label}>{rs.map((r) => <li key={r.id}><button onClick={() => onPick(r)}><span>{day(r)}<small className="one">{[r.location, blind(r), r.duration ? `${r.duration} 小时` : "", r.notes].filter(Boolean).join("　")}</small></span><b className={`net ${tone(r.profit)}`}>{money(r.profit)}</b></button></li>)}</ul>;
}

function Trend({ rs }: { rs: Session[] }) {
  const t = useMemo(() => trend(rs), [rs]), { pts } = t, [at, setAt] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), n = pts.length - 1;
  useEffect(() => setAt(null), [rs]);
  const sc = useMemo(() => scale(t.low, t.top), [t]), X = (i: number) => (i / Math.max(1, n)) * 100, Y = (v: number) => ((sc.to - v) / (sc.to - sc.from)) * 100, xy = (a: number, b: number) => pts.slice(a, b + 1).map((q, i) => `${X(a + i)},${Y(q.v)}`).join(" ");
  const move = (e: PE) => { const b = box.current!.getBoundingClientRect(); setAt(Math.max(1, Math.min(n, Math.round(((e.clientX - b.left) / b.width) * n)))); };
  const key = (e: KE) => { const d = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key]; if (d) { e.preventDefault(); setAt(Math.max(1, Math.min(n, (at ?? n) + d))); } };
  const p = pts[at ?? n], r = at === null ? null : p.r, num = (v: number) => <b className={`net ${tone(v)}`}>{money(v)}</b>;
  return <figure className="chart"><figcaption className="read">{r ? <><span className="pt"><span className="one">{[dayText(r.date), r.location].filter(Boolean).join("　")}</span>{num(r.profit)}</span><span className="cum">累计<b className="net">{money(p.v)}</b></span></> : <>{t.top > 0 ? <span>最高{num(t.top)}</span> : t.low < 0 && -t.low !== t.dip ? <span>最低{num(t.low)}</span> : null}{t.dip > 0 && <span>最大回撤{num(-t.dip)}</span>}</>}</figcaption>
    <div className="tr"><div className="ax" aria-hidden style={{ width: `${Math.max(...sc.ticks.map((x) => x.name.length))}ch` }}>{sc.ticks.map((x) => <small key={x.t} style={{ top: `${Y(x.t)}%` }}>{x.name}</small>)}</div>
    <div className="plot" ref={box} role="slider" tabIndex={0} aria-label="累计输赢" aria-valuemin={1} aria-valuemax={n} aria-valuenow={at ?? n} aria-valuetext={`${dayText(p.r?.date)}，累计 ${money(p.v)}`} onPointerDown={move} onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && move(e)} onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)} onKeyDown={key}>
      {sc.ticks.map((x) => <i key={x.t} className={`grid ${x.t ? "" : "z"}`} style={{ top: `${Y(x.t)}%` }} />)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><defs><linearGradient id="tr-a" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="100"><stop offset={`${Y(0)}%`} className="a-up" /><stop offset={`${Y(0)}%`} className="a-dn" /></linearGradient></defs><polygon fill="url(#tr-a)" points={`0,${Y(0)} ${xy(0, n)} 100,${Y(0)}`} /><polyline points={xy(0, n)} />{t.dip > 0 && <polyline className="dip" points={xy(t.from, t.to)} />}</svg>
      {at !== null && <i className="hair" style={{ left: `${X(at)}%` }} />}<i className="knob" style={{ left: `${X(at ?? n)}%`, top: `${Y(p.v)}%` }} />
    </div><p className="ends"><span>{dayText(pts[1]?.r?.date)}</span>{n > 1 && <span>{dayText(pts[n]?.r?.date)}</span>}</p></div></figure>;
}

type Open = (title: string, rs: Session[]) => void;
function Columns({ rs, step, m, open }: { rs: Session[]; step: Step; m: Metric; open: Open }) {
  const ps = useMemo(() => periods(rs, step), [rs, step]), vs = ps.map((p) => value(p.rs, m)), nums = vs.map((v) => v ?? 0), hi = Math.max(0, ...nums), lo = Math.min(0, ...nums), sp = hi - lo || 1, zero = (hi / sp) * 100, box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<string | null>(null), latest = [...ps].reverse().find((p) => p.rs.length)?.key, k = ps.some((p) => p.key === at) ? at : step === "wday" ? null : latest, i = ps.findIndex((p) => p.key === k), cur = ps[i];
  useEffect(() => { const e = box.current; if (e) e.scrollLeft = e.scrollWidth; }, [ps]);
  const few = ps.length < 8;
  return <div className="chart"><div className="read">{cur ? <button disabled={!cur.rs.length} onClick={() => open(cur.name, cur.rs)}><span>{cur.name}{cur.rs.length ? `　${cur.rs.length} 场` : "　没打"}</span>{cur.rs.length > 0 && <><b className={`net ${tone(vs[i])}`}>{amt(vs[i])}</b><ChevronRight aria-hidden /></>}</button> : <span>点柱子看是哪几场</span>}</div>
    <div className="cols" ref={box}><div style={{ "--z": `${zero}%` } as any}>{ps.map((p, j) => { const v = nums[j], show = p.rs.length > 0 && vs[j] !== null && (few || p.key === k || (v && (v === hi || v === lo))); return <button key={p.key} aria-pressed={p.key === k} aria-label={`${p.name}，${p.rs.length ? `${p.rs.length} 场，${amt(vs[j])}` : "没打"}`} onClick={() => setAt(p.key)}>
      <span className="cv"><i className={v < 0 ? "neg" : ""} style={{ height: `${(Math.abs(v) / sp) * 100}%` }}>{show && <small>{short(v)}</small>}</i></span><span className="ct">{p.tick}<small>{p.sub}</small></span></button>; })}</div></div></div>;
}

function Rows({ gs, m, open }: { gs: Group[]; m: Metric; open: Open }) {
  const [all, setAll] = useState(false), vs = gs.map((g) => value(g.rs, m)), hi = Math.max(0, ...vs.map((v) => v ?? 0)), lo = Math.min(0, ...vs.map((v) => v ?? 0)), sp = hi - lo || 1, z = (-lo / sp) * 100;
  return <div className="hb">{(all ? gs : gs.slice(0, 8)).map((g, i) => { const v = vs[i] ?? 0, w = (Math.abs(v) / sp) * 100; return <button key={g.key} className={g.key ? "" : "etc"} onClick={() => open(g.name, g.rs)}>
    <span className="hb-t"><span className="one">{g.name}</span><small>{g.rs.length} 场</small></span><b className={`net ${tone(vs[i])}`}>{amt(vs[i])}</b>
    <span className="hb-b" aria-hidden><i className={v < 0 ? "neg" : ""} style={{ left: `${v < 0 ? z - w : z}%`, width: `${w}%` }} />{lo < 0 && <em style={{ left: `${z}%` }} />}</span></button>; })}
    {gs.length > 8 && !all && <button className="link" onClick={() => setAll(true)}>全部 {gs.length} 个</button>}</div>;
}

function Calendar({ rs, open }: { rs: Session[]; open: Open }) {
  const ds = useMemo(() => rs.map((r) => r.date).filter((d): d is string => !!parse(d)).sort(), [rs]), first = ds[0]?.slice(0, 7), last = ds[ds.length - 1]?.slice(0, 7), [ym, setYm] = useState<string | null>(null), cur = ym && ym >= first && ym <= last ? ym : last;
  if (!cur) return <p className="empty">没有日期</p>;
  const [y, mo] = cur.split("-").map(Number), cells = calendar(rs, y, mo - 1), days = cells.flatMap((c) => (c?.rs.length ? [c] : [])), mx = Math.max(1, ...days.map((c) => Math.abs(sum(c.rs)))), all = days.flatMap((c) => c.rs), go = (d: number) => setYm(iso(new Date(y, mo - 1 + d, 1)).slice(0, 7));
  return <div className="cal"><div className="cal-h"><button className="ib" aria-label="上个月" disabled={cur <= first} onClick={() => go(-1)}><ChevronLeft /></button><span aria-live="polite">{y} 年 {mo} 月{all.length > 0 && <b className={`net ${tone(sum(all))}`}>{money(sum(all))}</b>}</span><button className="ib" aria-label="下个月" disabled={cur >= last} onClick={() => go(1)}><ChevronRight /></button></div>
    <div className="cal-g">{WEEK.map((d) => <small key={d} aria-hidden>{d}</small>)}{cells.map((c, i) => { if (!c) return <span key={`x${i}`} />; if (!c.rs.length) return <span key={c.key} className="cd">{c.day}</span>; const v = sum(c.rs); return <button key={c.key} className={`cd ${v < 0 ? "neg" : "pos"}`} style={{ "--a": `${Math.round(18 + 42 * Math.sqrt(Math.abs(v) / mx))}%` } as any} aria-label={`${mo} 月 ${c.day} 日，${c.rs.length} 场，${money(v)}`} onClick={() => open(dayText(c.key), c.rs)}>{c.day}<b>{short(v)}</b></button>; })}</div></div>;
}

type Preset = { k: string; name: string; from: string; to: string };
function presets(rs: Session[]): Preset[] {
  const n = new Date(), y = n.getFullYear(), years = [...new Set(rs.map((r) => (parse(r.date) ? r.date!.slice(0, 4) : "")).filter(Boolean))].sort().reverse();
  return [{ k: "", name: "全部时间", from: "", to: "" }, { k: "m", name: "本月", from: iso(new Date(y, n.getMonth(), 1)), to: iso(new Date(y, n.getMonth() + 1, 0)) }, { k: "90", name: "近 90 天", from: iso(new Date(y, n.getMonth(), n.getDate() - 89)), to: iso(n) }, ...years.map((x) => ({ k: x, name: `${x} 年`, from: `${x}-01-01`, to: `${x}-12-31` }))];
}
const Pick = ({ on, onClick, children, sub }: { on: boolean; onClick: () => void; children: ReactNode; sub?: ReactNode }) => <li><button className={on ? "picked" : ""} aria-pressed={on} onClick={onClick}><span>{children}</span>{sub && <em>{sub}</em>}<i className="tick">{on && <Check aria-hidden />}</i></button></li>;

type Pop = { t: "time" } | { t: "dim"; d: Dim } | { t: "list"; title: string; ids: string[] } | { t: "one"; id: string };
/** 输赢分析：只看资金记录。上面选范围，下面换着角度看，点任何一块都能看到是哪几场 */
export function Data() {
  const { records, loading, addRecord, updateRecord, deleteRecord, savedLocations } = useLedger() as { records: Session[]; loading: boolean; addRecord: (r: any) => void; updateRecord: (id: string, d: any) => void; deleteRecord: (id: string) => void; savedLocations: string[] };
  const [f, setF] = useState<Filter>(ALL), [view, setView] = useState<View>(() => last("pp_an", VIEWS)), [way, setWay] = useState<Way>(() => last("pp_an_t", WAYS)), [m, setM] = useState<Metric>("sum"), [pops, setPops] = useState<Pop[]>([]);
  const rs = useMemo(() => pick(records, f), [records, f]), ps = useMemo(() => presets(records), [records]), pop = pops[pops.length - 1], push = (p: Pop) => setPops((o) => [...o, p]), close = () => setPops((o) => o.slice(0, -1));
  const open: Open = (title, x) => push({ t: "list", title, ids: x.map((r) => r.id) });
  const vals = { loc: groups(records, "loc"), bl: groups(records, "bl") }, total = sum(rs), hour = perHour(rs), timed = records.some((r) => r.duration);
  const bars = view !== "time" || (way !== "trend" && way !== "cal"), metric: Metric = m === "hour" && !timed ? "sum" : m;
  const time = ps.find((p) => p.from === f.from && p.to === f.to), timeName = !f.from && !f.to ? "全部时间" : time?.name ?? `${f.from ? dayText(f.from) : "最早"} 至 ${f.to ? dayText(f.to) : "今天"}`, on = f.from || f.to || f.loc.length || f.bl.length;
  const show = (x: View) => { setView(x); ls.set("pp_an", x); }, go = (x: Way) => { setWay(x); ls.set("pp_an_t", x); }, toggle = (d: Dim, k: string) => setF((o) => ({ ...o, [d]: o[d].includes(k) ? o[d].filter((x) => x !== k) : [...o[d], k] }));
  const chip = (d: Dim) => (!f[d].length ? EVERY[d] : f[d].length === 1 ? f[d][0] || NONE[d] : `${f[d][0] || NONE[d]}等 ${f[d].length} 个`);
  const one = pop?.t === "one" && records.find((r) => r.id === pop.id);
  return <main className="rec page"><Bar title="输赢分析" right={on ? <button className="link" aria-label="清除筛选" onClick={() => setF(ALL)}>清除</button> : null} />
    {loading ? null : !records.length ? <><p className="empty">先记一场买入和离桌，这里就有图表</p><button className="btn pri" onClick={() => nav("/tools/ledger")}>去记一场</button></> : <>
      <div className="flt" role="group" aria-label="筛选"><button className={f.from || f.to ? "on" : ""} onClick={() => push({ t: "time" })}>{timeName}<ChevronDown aria-hidden /></button>{(["loc", "bl"] as const).filter((d) => vals[d].length > 1).map((d) => <button key={d} className={f[d].length ? "on" : ""} onClick={() => push({ t: "dim", d })}><span className="one">{chip(d)}</span><ChevronDown aria-hidden /></button>)}</div>
      {!rs.length ? <p className="empty">没有符合的记录</p> : <>
        <div className="total"><span className="sr-only">总输赢</span><b className={tone(total)}>{money(total)}</b></div>
        <dl className="facts"><div><dt>场次</dt><dd>{rs.length}</dd></div><div><dt>赢的场次</dt><dd>{Math.round(winRate(rs))}%</dd></div><div><dt>场均</dt><dd>{money(Math.round(total / rs.length))}</dd></div>{hour !== null && <div><dt>每小时</dt><dd>{money(whole(hour)!)}</dd></div>}</dl>
        <div className="vtabs" role="group" aria-label="按什么看">{VIEWS.map(([k, t]) => <button key={k} aria-pressed={view === k} onClick={() => show(k)}>{t}</button>)}{bars && <Select label="统计什么" value={metric} list={METRICS.filter(([k]) => k !== "hour" || timed)} onChange={setM} />}</div>
        {view === "time" && <div className="ways" role="group" aria-label="时间怎么看">{WAYS.map(([k, t]) => <button key={k} aria-pressed={way === k} onClick={() => go(k)}>{t}</button>)}</div>}
        {view !== "time" ? <Rows key={view} gs={groups(rs, view)} m={metric} open={open} /> : way === "trend" ? <Trend rs={rs} /> : way === "cal" ? <Calendar rs={rs} open={open} /> : <Columns key={way} rs={rs} step={way} m={metric} open={open} />}
        <button className="link all" onClick={() => open("每一场", rs)}>看这 {rs.length} 场<ChevronRight aria-hidden /></button>
      </>}
    </>}
    {pop?.t === "time" && <Sheet title="时间" onClose={close}><ul className="rows">{ps.map((p) => <Pick key={p.k} on={f.from === p.from && f.to === p.to} onClick={() => { setF((o) => ({ ...o, from: p.from, to: p.to })); close(); }}>{p.name}</Pick>)}</ul><div className="two"><label className="field"><span>从</span><input type="date" value={f.from} max={f.to || undefined} onChange={(e) => setF((o) => ({ ...o, from: e.target.value }))} /></label><label className="field"><span>到</span><input type="date" value={f.to} min={f.from || undefined} onChange={(e) => setF((o) => ({ ...o, to: e.target.value }))} /></label></div><button className="btn pri" onClick={close}>好</button></Sheet>}
    {pop?.t === "dim" && <Sheet title={DIMS[pop.d]} onClose={close}><ul className="rows pickl">{vals[pop.d].map((g) => <Pick key={g.key} on={f[pop.d].includes(g.key)} sub={`${g.rs.length} 场`} onClick={() => toggle(pop.d, g.key)}>{g.name}</Pick>)}</ul><button className="btn pri" onClick={close}>好</button></Sheet>}
    {pop?.t === "list" && (() => { const x = records.filter((r) => pop.ids.includes(r.id)); return <Sheet title={pop.title} onClose={close}><p className="fstat" style={{ margin: 0 }}><b className={`net ${tone(sum(x))}`}>{money(sum(x))}</b>{x.length} 场</p><div className="pickl"><SessionRows rs={x} label={pop.title} onPick={(r) => push({ t: "one", id: r.id })} /></div></Sheet>; })()}
    {one && <SessionSheet record={one} last={records[0]} locations={savedLocations} onClose={close} onSave={(x: any) => { updateRecord(one.id, x); close(); toast("已保存"); }} onDelete={() => { const { id, ...keep } = one; deleteRecord(id); close(); toast("已删除这一场", { label: "撤销", run: () => addRecord(keep) }); }} />}
  </main>;
}
