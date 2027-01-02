import { round2 } from "../../shared/hand.ts";
// 输赢分析的全部计算。只看资金记录，不看牌谱。
export type Session = { id: string; date?: string; sb: number; bb: number; buyIn: number; cashOut: number; profit: number; duration?: number; location?: string; trip?: string; notes?: string; anteType?: string | null; anteAmount?: number; straddleType?: string | null; straddleAmount?: number; playerCount?: number };
/** loc、trip、bl 里的空串代表“没填” */
export type Filter = { from: string; to: string; loc: string[]; trip: string[]; bl: string[] };
export const ALL: Filter = { from: "", to: "", loc: [], trip: [], bl: [] };
export type Metric = "sum" | "avg" | "hour";
export type Group = { key: string; name: string; rs: Session[] };

const p2 = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
/** 只认真实存在的 YYYY-MM-DD。旧数据里写坏的日期不进时间类图表 */
export const parse = (s?: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? ""); if (!m) return null; const d = new Date(+m[1], +m[2] - 1, +m[3]); return iso(d) === s ? d : null; };
/** 十个月以内的日子不写年份，不会有歧义 */
const near = (d: Date, now: Date) => Math.abs(+now - +d) < 300 * 864e5;
export const dayText = (s?: string, now = new Date()) => { const d = parse(s); return !d ? "没写日期" : `${near(d, now) ? "" : `${d.getFullYear()} 年 `}${d.getMonth() + 1} 月 ${d.getDate()} 日`; };
/** 一趟行程的起止，例如 12.21–12.23 */
export const spanText = (rs: Session[], now = new Date()) => { const ds = rs.map((r) => r.date).filter((d): d is string => !!parse(d)).sort(); if (!ds.length) return ""; const a = parse(ds[0])!, b = parse(ds[ds.length - 1])!, md = (d: Date) => `${d.getMonth() + 1}.${d.getDate()}`; return `${near(a, now) ? "" : `${a.getFullYear()}.`}${md(a)}${+a === +b ? "" : `–${a.getFullYear() === b.getFullYear() || near(a, now) ? "" : `${b.getFullYear()}.`}${md(b)}`}`; };
export const blind = (r: Session) => (r.sb > 0 && r.bb > 0 ? `${r.sb}/${r.bb}` : "");

export const sum = (rs: Session[]) => round2(rs.reduce((a, r) => a + r.profit, 0));
/** 每小时只算填了时长的场次 */
export const perHour = (rs: Session[]) => { const t = rs.filter((r) => (r.duration ?? 0) > 0), h = t.reduce((a, r) => a + r.duration!, 0); return h ? sum(t) / h : null; };
export const value = (rs: Session[], m: Metric) => (!rs.length ? null : m === "sum" ? sum(rs) : m === "avg" ? sum(rs) / rs.length : perHour(rs));
export const winRate = (rs: Session[]) => (rs.length ? (rs.filter((r) => r.profit > 0).length / rs.length) * 100 : 0);

export function pick(rs: Session[], f: Filter) {
  const has = (l: string[], v: string) => !l.length || l.includes(v);
  return rs.filter((r) => (!f.from || (!!parse(r.date) && r.date! >= f.from)) && (!f.to || (!!parse(r.date) && r.date! <= f.to)) && has(f.loc, r.location ?? "") && has(f.trip, r.trip ?? "") && has(f.bl, blind(r)));
}
/** 旧到新。同一天按记录顺序，传进来的是新到旧 */
const old = (rs: Session[]) => [...rs].reverse().sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
/** 累计曲线，第 0 个点是 0。dip 是从最高点回落最多的一次 */
export function trend(rs: Session[]) {
  const pts: { v: number; r: Session | null }[] = [{ v: 0, r: null }]; let v = 0, top = 0, dip = 0;
  for (const r of old(rs)) { v = round2(v + r.profit); pts.push({ v, r }); top = Math.max(top, v); dip = Math.max(dip, round2(top - v)); }
  return { pts, top, dip };
}

const by = (rs: Session[], f: (r: Session) => string) => { const m = new Map<string, Session[]>(); for (const r of rs) { const k = f(r); m.get(k)?.push(r) ?? m.set(k, [r]); } return m; };
export type Dim = "loc" | "trip" | "bl" | "len";
const LEN = ["3 小时内", "3 到 6 小时", "6 到 9 小时", "9 小时以上"];
/** 按地点、行程、盲注、时长分组。没填的放最后，行程新的在前，地点赢得多的在前 */
export function groups(rs: Session[], d: Dim): Group[] {
  if (d === "len") { const m = by(rs.filter((r) => (r.duration ?? 0) > 0), (r) => String(Math.min(3, Math.ceil(r.duration! / 3) - 1))); return LEN.flatMap((name, i) => (m.has(String(i)) ? [{ key: String(i), name, rs: m.get(String(i))! }] : [])); }
  const gs = [...by(rs, (r) => (d === "loc" ? r.location : d === "trip" ? r.trip : blind(r)) ?? "")].map(([key, x]) => ({ key, name: key || { loc: "没填地点", trip: "不在行程里", bl: "没填盲注" }[d], rs: x }));
  const last = (x: Session[]) => x.reduce((a, r) => (parse(r.date) && r.date! > a ? r.date! : a), "");
  return gs.sort((a, b) => Number(!a.key) - Number(!b.key) || (d === "loc" ? sum(b.rs) - sum(a.rs) : d === "trip" ? last(b.rs).localeCompare(last(a.rs)) : b.rs[0].bb - a.rs[0].bb || b.rs[0].sb - a.rs[0].sb));
}

export type Step = "week" | "month" | "year" | "wday";
const monday = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
/** 按周、月、年、星期几。中间没打的时段也留出空位，时间轴才是真的 */
export function periods(rs: Session[], step: Step): (Group & { tick: string; sub: string })[] {
  const ok = old(rs).filter((r) => parse(r.date)); if (!ok.length) return [];
  if (step === "wday") { const m = by(ok, (r) => String((parse(r.date)!.getDay() + 6) % 7)); return [..."一二三四五六日"].map((c, i) => ({ key: String(i), name: `周${c}`, tick: c, sub: "", rs: m.get(String(i)) ?? [] })); }
  const at = (d: Date) => (step === "week" ? monday(d) : step === "month" ? new Date(d.getFullYear(), d.getMonth(), 1) : new Date(d.getFullYear(), 0, 1));
  const m = by(ok, (r) => iso(at(parse(r.date)!))), end = iso(at(parse(ok[ok.length - 1].date)!)), out: (Group & { tick: string; sub: string })[] = [];
  for (let d = at(parse(ok[0].date)!); iso(d) <= end && out.length < 1200; d = step === "week" ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7) : step === "month" ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : new Date(d.getFullYear() + 1, 0, 1)) {
    const y = d.getFullYear(), mo = d.getMonth() + 1, newY = !out.length || Number(out[out.length - 1].key.slice(0, 4)) !== y;
    out.push({ key: iso(d), rs: m.get(iso(d)) ?? [], name: step === "year" ? `${y} 年` : step === "month" ? `${y} 年 ${mo} 月` : `${dayText(iso(d))}那周`, tick: step === "year" ? String(y) : step === "month" ? String(mo) : `${mo}/${d.getDate()}`, sub: newY && step !== "year" ? String(y) : "" });
  }
  return out;
}
/** 一个月的日历格子，周一开头，空格是 null */
export function calendar(rs: Session[], y: number, m: number) {
  const g = by(rs.filter((r) => parse(r.date)), (r) => r.date!), n = new Date(y, m + 1, 0).getDate(), lead = (new Date(y, m, 1).getDay() + 6) % 7;
  return [...Array<null>(lead).fill(null), ...Array.from({ length: n }, (_, i) => { const key = iso(new Date(y, m, i + 1)); return { key, day: i + 1, rs: g.get(key) ?? [] }; })];
}
/** 格子里放得下的短数字：+320、−1.2k */
export const short = (n: number) => { const a = Math.abs(n), s = n > 0 ? "+" : n < 0 ? "−" : ""; return s + (a < 1000 ? String(Math.round(a)) : a < 99950 ? `${Math.round(a / 100) / 10}k` : `${Math.round(a / 1000)}k`); };
