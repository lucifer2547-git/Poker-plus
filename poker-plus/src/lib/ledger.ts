import { LANG, MON } from "./i18n.ts";
import { round2 } from "../../shared/hand.ts";
// 输赢分析的全部计算。只看资金记录，不看牌谱。
export type Session = { id: string; date?: string; sb: number; bb: number; buyIn: number; cashOut: number; profit: number; duration?: number; location?: string; notes?: string; anteType?: string | null; anteAmount?: number; straddleType?: string | null; straddleAmount?: number; playerCount?: number };
/** loc、bl 里的空串代表“没填” */
export type Filter = { from: string; to: string; loc: string[]; bl: string[] };
export const ALL: Filter = { from: "", to: "", loc: [], bl: [] };
export const WEEK = ["一", "二", "三", "四", "五", "六", "日"];
export type Metric = "sum" | "avg" | "hour";
export type Group = { key: string; name: string; rs: Session[] };

const p2 = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
/** 只认真实存在的 YYYY-MM-DD。旧数据里写坏的日期不进时间类图表 */
export const parse = (s?: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? ""); if (!m) return null; const d = new Date(+m[1], +m[2] - 1, +m[3]); return iso(d) === s ? d : null; };
/** 十个月以内的日子不写年份，不会有歧义 */
const near = (d: Date, now: Date) => Math.abs(+now - +d) < 300 * 864e5;
export const dayText = (s?: string, now = new Date()) => { const d = parse(s); return !d ? "没写日期" : `${near(d, now) ? "" : `${d.getFullYear()} 年 `}${d.getMonth() + 1} 月 ${d.getDate()} 日`; };
export const blind = (r: Session) => (r.sb > 0 && r.bb > 0 ? `${r.sb}/${r.bb}` : "");

export const sum = (rs: Session[]) => round2(rs.reduce((a, r) => a + r.profit, 0));
/** 每小时只算填了时长的场次 */
export const perHour = (rs: Session[]) => { const t = rs.filter((r) => (r.duration ?? 0) > 0), h = t.reduce((a, r) => a + r.duration!, 0); return h ? sum(t) / h : null; };
export const value = (rs: Session[], m: Metric) => (!rs.length ? null : m === "sum" ? sum(rs) : m === "avg" ? sum(rs) / rs.length : perHour(rs));
export const winRate = (rs: Session[]) => (rs.length ? (rs.filter((r) => r.profit > 0).length / rs.length) * 100 : 0);

export function pick(rs: Session[], f: Filter) {
  const has = (l: string[], v: string) => !l.length || l.includes(v);
  return rs.filter((r) => (!f.from || (!!parse(r.date) && r.date! >= f.from)) && (!f.to || (!!parse(r.date) && r.date! <= f.to)) && has(f.loc, r.location ?? "") && has(f.bl, blind(r)));
}
/** 旧到新。同一天按记录顺序，传进来的是新到旧 */
const old = (rs: Session[]) => [...rs].reverse().sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
/** 累计曲线，第 0 个点是 0。回撤是从某个高点往下掉得最多的一段，from、to 是它在曲线上的起止 */
export function trend(rs: Session[]) {
  const pts: { v: number; r: Session | null }[] = [{ v: 0, r: null }]; let v = 0, top = 0, peak = 0, low = 0, dip = 0, from = 0, to = 0;
  for (const r of old(rs)) { v = round2(v + r.profit); pts.push({ v, r }); if (v > top) { top = v; peak = pts.length - 1; } low = Math.min(low, v); if (top - v > dip) { dip = round2(top - v); from = peak; to = pts.length - 1; } }
  return { pts, top, peak, low, dip, from, to };
}
/** 标尺：刻度取 1、2、5 的整数倍，两头一定包住最低和最高，0 一定在里面 */
export function scale(a: number, b: number) {
  const lo = Math.min(0, a), hi = Math.max(0, b), raw = (hi - lo || 1) / 4, p = 10 ** Math.floor(Math.log10(raw)), k = raw / p, step = (k > 5 ? 10 : k > 2 ? 5 : k > 1 ? 2 : 1) * p, n0 = Math.floor(lo / step + 1e-9), n1 = Math.max(n0 + 1, Math.ceil(hi / step - 1e-9));
  const ticks = Array.from({ length: n1 - n0 + 1 }, (_, i) => Number(((n0 + i) * step).toPrecision(12)) || 0), big = Math.max(Math.abs(ticks[0]), Math.abs(ticks[ticks.length - 1]));
  const name = (t: number) => { const [d, u] = big >= 1e6 ? [1e6, "M"] : big >= 1e4 ? [1e3, "k"] : [1, ""], x = Math.abs(t) / d; return `${t < 0 ? "−" : ""}${Number(x.toPrecision(6))}${t ? u : ""}`; };
  return { from: ticks[0], to: ticks[ticks.length - 1], ticks: ticks.map((t) => ({ t, name: name(t) })) };
}

const by = (rs: Session[], f: (r: Session) => string) => { const m = new Map<string, Session[]>(); for (const r of rs) { const k = f(r); m.get(k)?.push(r) ?? m.set(k, [r]); } return m; };
export type Dim = "loc" | "bl";
/** 按地点、盲注分组。没填的放最后，地点赢得多的在前，盲注大的在前 */
export function groups(rs: Session[], d: Dim): Group[] {
  return [...by(rs, (r) => (d === "loc" ? r.location : blind(r)) ?? "")].map(([key, x]) => ({ key, name: key || (d === "loc" ? "没填地点" : "没填盲注"), rs: x }))
    .sort((a, b) => Number(!a.key) - Number(!b.key) || (d === "loc" ? sum(b.rs) - sum(a.rs) : b.rs[0].bb - a.rs[0].bb || b.rs[0].sb - a.rs[0].sb));
}

export type Step = "week" | "month" | "year" | "wday";
const monday = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
/** 按周、月、年、星期几。中间没打的时段也留出空位，时间轴才是真的 */
export function periods(rs: Session[], step: Step): (Group & { tick: string; sub: string })[] {
  const ok = old(rs).filter((r) => parse(r.date)); if (!ok.length) return [];
  if (step === "wday") { const m = by(ok, (r) => String((parse(r.date)!.getDay() + 6) % 7)); return WEEK.map((c, i) => ({ key: String(i), name: `周${c}`, tick: c, sub: "", rs: m.get(String(i)) ?? [] })); }
  const at = (d: Date) => (step === "week" ? monday(d) : step === "month" ? new Date(d.getFullYear(), d.getMonth(), 1) : new Date(d.getFullYear(), 0, 1));
  const m = by(ok, (r) => iso(at(parse(r.date)!))), end = iso(at(parse(ok[ok.length - 1].date)!)), out: (Group & { tick: string; sub: string })[] = [];
  for (let d = at(parse(ok[0].date)!); iso(d) <= end && out.length < 1200; d = step === "week" ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7) : step === "month" ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : new Date(d.getFullYear() + 1, 0, 1)) {
    const y = d.getFullYear(), mo = d.getMonth() + 1, newY = !out.length || Number(out[out.length - 1].key.slice(0, 4)) !== y;
    out.push({ key: iso(d), rs: m.get(iso(d)) ?? [], name: step === "year" ? `${y} 年` : step === "month" ? `${y} 年 ${mo} 月` : `${dayText(iso(d))}那周`, tick: step === "year" ? String(y) : step === "month" ? (LANG === "en" ? MON[mo - 1] : String(mo)) : `${mo}/${d.getDate()}`, sub: newY && step !== "year" ? String(y) : "" });
  }
  return out;
}
/** 一个月的日历格子，周一开头，空格是 null */
export function calendar(rs: Session[], y: number, m: number) {
  const g = by(rs.filter((r) => parse(r.date)), (r) => r.date!), n = new Date(y, m + 1, 0).getDate(), lead = (new Date(y, m, 1).getDay() + 6) % 7;
  return [...Array<null>(lead).fill(null), ...Array.from({ length: n }, (_, i) => { const key = iso(new Date(y, m, i + 1)); return { key, day: i + 1, rs: g.get(key) ?? [] }; })];
}
/** 格子里放得下的短数字：+320、−1.2k */
export const short = (n: number) => { const a = Math.abs(n), s = n > 0 ? "+" : n < 0 ? "−" : ""; return s + (a < 999.5 ? String(Math.round(a)) : a < 99950 ? `${Math.round(a / 100) / 10}k` : a < 999500 ? `${Math.round(a / 1000)}k` : `${Math.round(a / 1e5) / 10}M`); };
