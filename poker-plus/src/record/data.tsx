import { useEffect, useMemo, useRef, useState, type KeyboardEvent as KE, type PointerEvent as PE, type ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useLedger } from "../hooks/useLedger";
import SessionSheet from "../components/ledger/SessionSheet";
import { ALL, blind, calendar, dayText, groups, iso, parse, perHour, periods, pick, short, spanText, sum, trend, value, winRate, type Dim, type Filter, type Group, type Metric, type Session, type Step } from "../lib/ledger.ts";
import { nav } from "../lib/router.ts";
import { ls } from "../lib/store.ts";
import { Bar, Sheet, money, toast, tone } from "./ui.tsx";

const DIMS: Record<"loc" | "trip" | "bl", string> = { loc: "地点", trip: "行程", bl: "盲注" };
const NONE: Record<"loc" | "trip" | "bl", string> = { loc: "没填地点", trip: "不在行程里", bl: "没填盲注" };
const VIEWS = [["trend", "趋势"], ["cal", "日历"], ["time", "时间"], ["loc", "地点"], ["trip", "行程"], ["bl", "盲注"], ["len", "时长"]] as const;
type View = (typeof VIEWS)[number][0];
const METRICS: [Metric, string][] = [["sum", "总输赢"], ["avg", "场均"], ["hour", "每小时"]], STEPS: [Step, string][] = [["week", "按周"], ["month", "按月"], ["year", "按年"], ["wday", "按星期几"]];
const whole = (n: number | null) => (n === null ? null : Math.abs(n) < 100 ? Math.round(n * 10) / 10 : Math.round(n)), amt = (n: number | null) => (n === null ? "没填时长" : money(whole(n)!));
const Select = <T extends string>({ label, value: v, list, onChange }: { label: string; value: T; list: readonly (readonly [T, string])[]; onChange: (v: T) => void }) => <label className="sel"><select aria-label={label} value={v} onChange={(e) => onChange(e.target.value as T)}>{list.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><ChevronDown aria-hidden /></label>;

/** 每一场，资金记录和分析共用 */
export function SessionRows({ rs, onPick, label, inMonth }: { rs: Session[]; onPick: (r: Session) => void; label: string; inMonth?: boolean }) {
  const day = (r: Session) => { const d = inMonth && parse(r.date); return d ? `${d.getDate()} 日　周${"日一二三四五六"[d.getDay()]}` : dayText(r.date); };
  return <ul className="rows lrows" aria-label={label}>{rs.map((r) => <li key={r.id}><button onClick={() => onPick(r)}><span>{day(r)}<small className="one">{[r.location, r.trip, blind(r), r.duration ? `${r.duration} 小时` : "", r.notes].filter(Boolean).join("　")}</small></span><b className={`net ${tone(r.profit)}`}>{money(r.profit)}</b></button></li>)}</ul>;
}

/** 刻度取整：1、2、5 乘 10 的幂 */
const nice = (sp: number) => { const p = 10 ** Math.floor(Math.log10(sp / 3 || 1)), k = sp / 3 / p; return (k > 5 ? 10 : k > 2 ? 5 : k > 1 ? 2 : 1) * p; };
function Trend({ rs }: { rs: Session[] }) {
  const { pts, top, dip } = useMemo(() => trend(rs), [rs]), [at, setAt] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), n = pts.length - 1;
  useEffect(() => setAt(null), [rs]);
  const lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v)), sp = hi - lo || 1, X = (i: number) => (i / Math.max(1, n)) * 100, Y = (v: number) => 4 + (1 - (v - lo) / sp) * 92, st = nice(sp), ticks: number[] = [];
  for (let t = Math.ceil(lo / st) * st; t <= hi + 1e-9; t += st) ticks.push(Math.round(t * 100) / 100 || 0);
  const move = (e: PE) => { const b = box.current!.getBoundingClientRect(); setAt(Math.max(1, Math.min(n, Math.round(((e.clientX - b.left) / b.width) * n)))); };
  const key = (e: KE) => { const d = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key]; if (d) { e.preventDefault(); setAt(Math.max(1, Math.min(n, (at ?? n) + d))); } };
  const p = pts[at ?? n], r = at === null ? null : p.r;
  return <figure className="chart"><figcaption className="read">{r ? <><span className="one">{[dayText(r.date), r.location, r.trip].filter(Boolean).join("　")}<i className={`net ${tone(r.profit)}`}>{money(r.profit)}</i></span><span className="cum">累计<b className="net">{money(p.v)}</b></span></> : <><span>最高 {money(top)}</span><span>最大回撤 {dip ? money(-dip) : 0}</span></>}</figcaption>
    <div className="plot" ref={box} role="slider" tabIndex={0} aria-label="累计输赢" aria-valuemin={1} aria-valuemax={n} aria-valuenow={at ?? n} aria-valuetext={`${dayText(p.r?.date)}，累计 ${money(p.v)}`} onPointerDown={move} onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && move(e)} onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)} onKeyDown={key}>
      {ticks.map((t) => <span key={t} className={`grid ${t ? "" : "z"}`} style={{ top: `${Y(t)}%` }}>{t !== 0 && <small>{t}</small>}</span>)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><polygon points={`0,${Y(0)} ${pts.map((q, i) => `${X(i)},${Y(q.v)}`).join(" ")} 100,${Y(0)}`} /><polyline points={pts.map((q, i) => `${X(i)},${Y(q.v)}`).join(" ")} /></svg>
      {at !== null && <i className="hair" style={{ left: `${X(at)}%` }} />}<i className="knob" style={{ left: `${X(at ?? n)}%`, top: `${Y(p.v)}%` }} />
    </div><p className="ends"><span>{dayText(pts[1]?.r?.date)}</span><span>{dayText(pts[n]?.r?.date)}</span></p></figure>;
}

type Open = (title: string, rs: Session[], trip?: string) => void;
function Columns({ rs, step, m, open }: { rs: Session[]; step: Step; m: Metric; open: Open }) {
  const ps = useMemo(() => periods(rs, step), [rs, step]), vs = ps.map((p) => value(p.rs, m)), nums = vs.map((v) => v ?? 0), hi = Math.max(0, ...nums), lo = Math.min(0, ...nums), sp = hi - lo || 1, zero = (hi / sp) * 100, box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<string | null>(null), latest = [...ps].reverse().find((p) => p.rs.length)?.key, k = ps.some((p) => p.key === at) ? at : step === "wday" ? null : latest, i = ps.findIndex((p) => p.key === k), cur = ps[i];
  useEffect(() => { const e = box.current; if (e) e.scrollLeft = e.scrollWidth; }, [ps]);
  const few = ps.length < 8;
  return <div className="chart"><div className="read">{cur ? <button disabled={!cur.rs.length} onClick={() => open(cur.name, cur.rs)}><span>{cur.name}{cur.rs.length ? `　${cur.rs.length} 场` : "　没打"}</span>{cur.rs.length > 0 && <><b className={`net ${tone(vs[i])}`}>{amt(vs[i])}</b><ChevronRight aria-hidden /></>}</button> : <span>点柱子看是哪几场</span>}</div>
    <div className="cols" ref={box}><div style={{ "--z": `${zero}%` } as any}>{ps.map((p, j) => { const v = nums[j], show = p.rs.length > 0 && vs[j] !== null && (few || p.key === k || (v && (v === hi || v === lo))); return <button key={p.key} aria-pressed={p.key === k} aria-label={`${p.name}，${p.rs.length ? `${p.rs.length} 场，${amt(vs[j])}` : "没打"}`} onClick={() => setAt(p.key)}>
      <span className="cv"><i className={v < 0 ? "neg" : ""} style={{ height: `${(Math.abs(v) / sp) * 100}%` }}>{show && <small>{short(v)}</small>}</i></span><span className="ct">{p.tick}<small>{p.sub}</small></span></button>; })}</div></div></div>;
}

function Rows({ gs, m, open, trip }: { gs: Group[]; m: Metric; open: Open; trip?: boolean }) {
  const [all, setAll] = useState(false), vs = gs.map((g) => value(g.rs, m)), hi = Math.max(0, ...vs.map((v) => v ?? 0)), lo = Math.min(0, ...vs.map((v) => v ?? 0)), sp = hi - lo || 1, z = (-lo / sp) * 100;
  return <div className="hb">{(all ? gs : gs.slice(0, 8)).map((g, i) => { const v = vs[i] ?? 0, w = (Math.abs(v) / sp) * 100; return <button key={g.key} className={g.key ? "" : "etc"} onClick={() => open(g.name, g.rs, trip ? g.key : undefined)}>
    <span className="hb-t"><span className="one">{g.name}</span><small className="one">{trip && g.key ? `${spanText(g.rs)}　` : ""}{g.rs.length} 场</small></span><b className={`net ${tone(vs[i])}`}>{amt(vs[i])}</b>
    <span className="hb-b" aria-hidden><i className={v < 0 ? "neg" : ""} style={{ left: `${v < 0 ? z - w : z}%`, width: `${w}%` }} />{lo < 0 && <em style={{ left: `${z}%` }} />}</span></button>; })}
    {gs.length > 8 && !all && <button className="link" onClick={() => setAll(true)}>全部 {gs.length} 个</button>}</div>;
}

function Calendar({ rs, open }: { rs: Session[]; open: Open }) {
  const ds = useMemo(() => rs.map((r) => r.date).filter((d): d is string => !!parse(d)).sort(), [rs]), first = ds[0]?.slice(0, 7), last = ds[ds.length - 1]?.slice(0, 7), [ym, setYm] = useState<string | null>(null), cur = ym && ym >= first && ym <= last ? ym : last;
  if (!cur) return <p className="empty">没有日期</p>;
  const [y, mo] = cur.split("-").map(Number), cells = calendar(rs, y, mo - 1), days = cells.flatMap((c) => (c?.rs.length ? [c] : [])), mx = Math.max(1, ...days.map((c) => Math.abs(sum(c.rs)))), all = days.flatMap((c) => c.rs), go = (d: number) => setYm(iso(new Date(y, mo - 1 + d, 1)).slice(0, 7));
  return <div className="cal"><div className="cal-h"><button className="ib" aria-label="上个月" disabled={cur <= first} onClick={() => go(-1)}><ChevronLeft /></button><span aria-live="polite">{y} 年 {mo} 月{all.length > 0 && <b className={`net ${tone(sum(all))}`}>{money(sum(all))}</b>}</span><button className="ib" aria-label="下个月" disabled={cur >= last} onClick={() => go(1)}><ChevronRight /></button></div>
    <div className="cal-g">{[..."一二三四五六日"].map((d) => <small key={d} aria-hidden>{d}</small>)}{cells.map((c, i) => { if (!c) return <span key={`x${i}`} />; if (!c.rs.length) return <span key={c.key} className="cd">{c.day}</span>; const v = sum(c.rs); return <button key={c.key} className={`cd ${v < 0 ? "neg" : "pos"}`} style={{ "--a": `${Math.round(18 + 42 * Math.sqrt(Math.abs(v) / mx))}%` } as any} aria-label={`${mo} 月 ${c.day} 日，${c.rs.length} 场，${money(v)}`} onClick={() => open(dayText(c.key), c.rs)}>{c.day}<b>{short(v)}</b></button>; })}</div></div>;
}

type Preset = { k: string; name: string; from: string; to: string };
function presets(rs: Session[]): Preset[] {
  const n = new Date(), y = n.getFullYear(), years = [...new Set(rs.map((r) => (parse(r.date) ? r.date!.slice(0, 4) : "")).filter(Boolean))].sort().reverse();
  return [{ k: "", name: "全部时间", from: "", to: "" }, { k: "m", name: "本月", from: iso(new Date(y, n.getMonth(), 1)), to: iso(new Date(y, n.getMonth() + 1, 0)) }, { k: "90", name: "近 90 天", from: iso(new Date(y, n.getMonth(), n.getDate() - 89)), to: iso(n) }, ...years.map((x) => ({ k: x, name: `${x} 年`, from: `${x}-01-01`, to: `${x}-12-31` }))];
}
const Pick = ({ on, onClick, children, sub }: { on: boolean; onClick: () => void; children: ReactNode; sub?: ReactNode }) => <li><button className={on ? "picked" : ""} aria-pressed={on} onClick={onClick}><span>{children}</span>{sub && <em>{sub}</em>}<i className="tick">{on && <Check aria-hidden />}</i></button></li>;

/** 把一段日期里的场次归成一次行程。默认选中最近一段连着打的 */
function NewTrip({ rs, onSave, onClose }: { rs: Session[]; onSave: (name: string, ids: string[]) => void; onClose: () => void }) {
  const free = rs.filter((r) => !r.trip && parse(r.date)), near = useMemo(() => { const ds = [...new Set(free.map((r) => r.date!))].sort().reverse(); let a = ds[0] ?? ""; for (const d of ds.slice(1)) { if (+parse(a)! - +parse(d)! > 3.5 * 864e5) break; a = d; } return [a, ds[0] ?? ""]; }, []);
  const [name, setName] = useState(""), [from, setFrom] = useState(near[0]), [to, setTo] = useState(near[1]), hit = free.filter((r) => (!from || r.date! >= from) && (!to || r.date! <= to));
  return <Sheet title="新行程" onClose={onClose}><form className="form" onSubmit={(e) => { e.preventDefault(); if (name.trim() && hit.length) onSave(name.trim(), hit.map((r) => r.id)); }}>
    <label className="field"><span>名字</span><input value={name} maxLength={30} autoComplete="off" placeholder="例如：澳门跨年" onChange={(e) => setName(e.target.value)} /></label>
    <div className="two"><label className="field"><span>从</span><input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></label><label className="field"><span>到</span><input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label></div>
    <button className="btn pri" type="submit" disabled={!name.trim() || !hit.length}>{hit.length ? `归入这 ${hit.length} 场` : "这段时间没有可归入的场次"}</button></form></Sheet>;
}
function EditTrip({ name: old, onSave, onClose }: { name: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(old);
  return <Sheet title="编辑行程" onClose={onClose}><form className="form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(name.trim()); }}><label className="field"><span>名字</span><input value={name} maxLength={30} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label><div className="form" style={{ gap: 10 }}><button className="btn pri" type="submit" disabled={!name.trim()}>保存</button><button className="btn danger" type="button" onClick={() => onSave("")}>解散行程，记录保留</button></div></form></Sheet>;
}

type Pop = { t: "time" } | { t: "dim"; d: "loc" | "trip" | "bl" } | { t: "list"; title: string; ids: string[]; trip?: string } | { t: "one"; id: string } | { t: "new" } | { t: "trip"; name: string };
/** 输赢分析：只看资金记录。上面选范围，下面换着角度看，点任何一块都能看到是哪几场 */
export function Data() {
  const { records, loading, addRecord, updateRecord, deleteRecord, savedLocations, savedTrips } = useLedger() as { records: Session[]; loading: boolean; addRecord: (r: any) => void; updateRecord: (id: string, d: any) => void; deleteRecord: (id: string) => void; savedLocations: string[]; savedTrips: string[] };
  const [f, setF] = useState<Filter>(ALL), [view, setView] = useState<View>(() => ls.get<View>("pp_an", "trend")), [m, setM] = useState<Metric>("sum"), [step, setStep] = useState<Step>("month"), [pops, setPops] = useState<Pop[]>([]);
  const rs = useMemo(() => pick(records, f), [records, f]), ps = useMemo(() => presets(records), [records]), pop = pops[pops.length - 1], push = (p: Pop) => setPops((o) => [...o, p]), close = () => setPops((o) => o.slice(0, -1));
  const open: Open = (title, x, trip) => push({ t: "list", title, ids: x.map((r) => r.id), trip });
  const vals = { loc: groups(records, "loc"), trip: groups(records, "trip"), bl: groups(records, "bl") }, total = sum(rs), hour = perHour(rs), timed = records.some((r) => r.duration), dated = records.some((r) => parse(r.date));
  const can: Record<View, boolean> = { trend: true, cal: dated, time: dated, loc: savedLocations.length > 0, trip: true, bl: vals.bl.length > 1, len: timed }, v: View = can[view] ? view : "trend", metric: Metric = m === "hour" && !timed ? "sum" : m;
  const time = ps.find((p) => p.from === f.from && p.to === f.to), timeName = !f.from && !f.to ? "全部时间" : time?.name ?? `${f.from ? dayText(f.from) : "最早"} 至 ${f.to ? dayText(f.to) : "今天"}`, on = f.from || f.to || f.loc.length || f.trip.length || f.bl.length;
  const show = (x: View) => { setView(x); ls.set("pp_an", x); }, toggle = (d: "loc" | "trip" | "bl", k: string) => setF((o) => ({ ...o, [d]: o[d].includes(k) ? o[d].filter((x) => x !== k) : [...o[d], k] }));
  const chip = (d: "loc" | "trip" | "bl") => (!f[d].length ? `全部${DIMS[d]}` : f[d].length === 1 ? f[d][0] || NONE[d] : `${f[d][0] || NONE[d]}等 ${f[d].length} 个`);
  const tabs = useRef<HTMLDivElement>(null); useEffect(() => { const e = tabs.current?.querySelector<HTMLElement>("[aria-pressed=true]"); if (e) tabs.current!.scrollLeft = e.offsetLeft - tabs.current!.clientWidth / 2 + e.offsetWidth / 2; }, [v, loading]);
  const one = pop?.t === "one" && records.find((r) => r.id === pop.id);
  return <main className="rec page"><Bar title="输赢分析" />
    {loading ? null : !records.length ? <><p className="empty">先记一场买入和离桌，这里就有图表</p><button className="btn pri" onClick={() => nav("/tools/ledger")}>去记一场</button></> : <>
      <div className="flt" role="group" aria-label="筛选"><button className={f.from || f.to ? "on" : ""} onClick={() => push({ t: "time" })}>{timeName}<ChevronDown aria-hidden /></button>{(["loc", "trip", "bl"] as const).filter((d) => vals[d].length > 1).map((d) => <button key={d} className={f[d].length ? "on" : ""} onClick={() => push({ t: "dim", d })}><span className="one">{chip(d)}</span><ChevronDown aria-hidden /></button>)}{on ? <button className="clr" aria-label="清除筛选" onClick={() => setF(ALL)}><X aria-hidden /></button> : null}</div>
      {!rs.length ? <p className="empty">没有符合的记录</p> : <>
        <div className="total"><span className="sr-only">总输赢</span><b className={tone(total)}>{money(total)}</b></div>
        <dl className="facts"><div><dt>场次</dt><dd>{rs.length}</dd></div><div><dt>赢的场次</dt><dd>{Math.round(winRate(rs))}%</dd></div><div><dt>场均</dt><dd>{money(Math.round(total / rs.length))}</dd></div>{hour !== null && <div><dt>每小时</dt><dd>{money(whole(hour)!)}</dd></div>}</dl>
        <div className="vtabs" ref={tabs} role="group" aria-label="怎么看">{VIEWS.filter(([k]) => can[k]).map(([k, t]) => <button key={k} aria-pressed={v === k} onClick={() => show(k)}>{t}</button>)}</div>
        {v !== "trend" && v !== "cal" && !(v === "trip" && !savedTrips.length) && <div className="opts">{v === "time" && <Select label="时间单位" value={step} list={STEPS} onChange={setStep} />}<Select label="统计什么" value={metric} list={METRICS.filter(([k]) => k !== "hour" || timed)} onChange={setM} />{v === "trip" && records.some((r) => !r.trip) && <button className="link" onClick={() => push({ t: "new" })}>新行程</button>}</div>}
        {v === "trend" ? <Trend rs={rs} /> : v === "cal" ? <Calendar rs={rs} open={open} /> : v === "time" ? <Columns key={step} rs={rs} step={step} m={metric} open={open} />
          : v === "trip" && !savedTrips.length ? <div className="none"><p className="mute">把连着的几场归成一次行程，看整趟的输赢</p><button className="btn" onClick={() => push({ t: "new" })}>新行程</button></div>
          : <Rows key={v} gs={groups(rs, v as Dim)} m={metric} open={open} trip={v === "trip"} />}
        <button className="link all" onClick={() => open("每一场", rs)}>看这 {rs.length} 场<ChevronRight aria-hidden /></button>
      </>}
    </>}
    {pop?.t === "time" && <Sheet title="时间" onClose={close}><ul className="rows">{ps.map((p) => <Pick key={p.k} on={f.from === p.from && f.to === p.to} onClick={() => { setF((o) => ({ ...o, from: p.from, to: p.to })); close(); }}>{p.name}</Pick>)}</ul><div className="two"><label className="field"><span>从</span><input type="date" value={f.from} max={f.to || undefined} onChange={(e) => setF((o) => ({ ...o, from: e.target.value }))} /></label><label className="field"><span>到</span><input type="date" value={f.to} min={f.from || undefined} onChange={(e) => setF((o) => ({ ...o, to: e.target.value }))} /></label></div><button className="btn pri" onClick={close}>好</button></Sheet>}
    {pop?.t === "dim" && <Sheet title={DIMS[pop.d]} onClose={close}><ul className="rows pickl">{vals[pop.d].map((g) => <Pick key={g.key} on={f[pop.d].includes(g.key)} sub={`${g.rs.length} 场`} onClick={() => toggle(pop.d, g.key)}>{g.name}</Pick>)}</ul><button className="btn pri" onClick={close}>好</button></Sheet>}
    {pop?.t === "list" && (() => { const x = records.filter((r) => pop.ids.includes(r.id)); return <Sheet title={pop.title} onClose={close}><p className="fstat" style={{ margin: 0 }}><b className={`net ${tone(sum(x))}`}>{money(sum(x))}</b>{x.length} 场{pop.trip && <button className="link" style={{ marginLeft: "auto" }} onClick={() => push({ t: "trip", name: pop.trip! })}>编辑行程</button>}</p><div className="pickl"><SessionRows rs={x} label={pop.title} onPick={(r) => push({ t: "one", id: r.id })} /></div></Sheet>; })()}
    {one && <SessionSheet record={one} last={records[0]} locations={savedLocations} trips={savedTrips} onClose={close} onSave={(x: any) => { updateRecord(one.id, x); close(); toast("已保存"); }} onDelete={() => { const { id, ...keep } = one; deleteRecord(id); close(); toast("已删除这一场", { label: "撤销", run: () => addRecord(keep) }); }} />}
    {pop?.t === "new" && <NewTrip rs={records} onClose={close} onSave={(name, ids) => { ids.forEach((id) => updateRecord(id, { trip: name })); close(); show("trip"); toast(`${ids.length} 场归入“${name}”`); }} />}
    {pop?.t === "trip" && <EditTrip name={pop.name} onClose={close} onSave={(name) => { records.filter((r) => r.trip === pop.name).forEach((r) => updateRecord(r.id, { trip: name || undefined })); setF((o) => ({ ...o, trip: o.trip.filter((x) => x !== pop.name) })); setPops([]); toast(name ? "已保存" : "已解散，记录还在"); }} />}
  </main>;
}
