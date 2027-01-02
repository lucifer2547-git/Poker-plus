import test from "node:test";
import assert from "node:assert/strict";
import { ALL, calendar, groups, parse, perHour, periods, pick, short, spanText, trend, value, winRate, type Session } from "../../src/lib/ledger.ts";

let k = 0; const S = (date: string | undefined, profit: number, x: Partial<Session> = {}): Session => ({ id: String(k++), date, sb: 1, bb: 2, buyIn: 100, cashOut: 100 + profit, profit, ...x });
// 和页面一样，新的在前
const rs = [S("2026-12-30", 300, { location: "澳门", trip: "跨年", sb: 5, bb: 10, duration: 6 }), S("2026-12-29", -500, { location: "澳门", trip: "跨年", sb: 5, bb: 10, duration: 4 }), S("2026-10-05", 50, { location: "家" }), S("2025-12-31", 200, { location: "家", duration: 2 }), S("2026-02-30", 10)];

test("筛选：时间、地点、行程、盲注可以叠加，没填的也能选", () => {
  assert.equal(pick(rs, ALL).length, 5); assert.deepEqual(pick(rs, { ...ALL, from: "2026-01-01", to: "2026-12-31" }).map((r) => r.profit), [300, -500, 50]);
  assert.equal(pick(rs, { ...ALL, loc: ["澳门", "家"] }).length, 4); assert.equal(pick(rs, { ...ALL, loc: ["家"], from: "2026-01-01" }).length, 1);
  assert.equal(pick(rs, { ...ALL, trip: [""] }).length, 3); assert.equal(pick(rs, { ...ALL, bl: ["5/10"] }).length, 2); assert.equal(pick(rs, { ...ALL, loc: [""] })[0].profit, 10);
});
test("统计：每小时只算填了时长的场次", () => { assert.equal(perHour(rs), 0); assert.equal(perHour(rs.slice(2, 3)), null); assert.equal(value(rs.slice(0, 2), "avg"), -100); assert.equal(value([], "sum"), null); assert.equal(winRate(rs), 80); });
test("趋势：旧到新累计，最大回撤从最高点算", () => { const t = trend(rs.slice(0, 4)); assert.deepEqual(t.pts.map((p) => p.v), [0, 200, 250, -250, 50]); assert.equal(t.top, 250); assert.equal(t.dip, 500); assert.equal(trend([S("2026-01-01", -80)]).dip, 80); });
test("按月：中间没打的月份留空，写坏的日期不进时间轴", () => {
  assert.equal(parse("2026-02-30"), null); const m = periods(rs, "month"); assert.equal(m.length, 13); assert.equal(m[0].name, "2025 年 12 月"); assert.equal(m[0].sub, "2025"); assert.equal(m[1].sub, "2026"); assert.equal(m[2].sub, ""); assert.equal(m.flatMap((x) => x.rs).length, 4);
  const w = periods(rs.slice(0, 2), "week"); assert.equal(w.length, 1); assert.equal(w[0].key, "2026-12-28"); assert.deepEqual(periods(rs, "year").map((y) => y.rs.length), [1, 3]); assert.equal(periods(rs, "wday")[2].rs.length, 2); assert.deepEqual(periods([], "month"), []);
});
test("分组：地点按输赢排，行程新的在前，没填的放最后", () => {
  assert.deepEqual(groups(rs, "loc").map((g) => g.name), ["家", "澳门", "没填地点"]); assert.deepEqual(groups(rs, "trip").map((g) => g.name), ["跨年", "不在行程里"]); assert.deepEqual(groups(rs, "bl").map((g) => g.name), ["5/10", "1/2"]); assert.deepEqual(groups(rs, "len").map((g) => [g.name, g.rs.length]), [["3 小时内", 1], ["3 到 6 小时", 2]]);
  const now = new Date(2027, 0, 1); assert.equal(spanText(rs.slice(0, 2), now), "12.29–12.30"); assert.equal(spanText(rs.slice(0, 1), now), "12.30"); assert.equal(spanText(rs.slice(0, 2), new Date(2028, 5, 1)), "2026.12.29–12.30");
});
test("日历：周一开头，空格补齐", () => { const c = calendar(rs, 2026, 11); assert.equal(c.filter((x) => !x).length, 1); assert.equal(c.length, 32); assert.equal(c[30]?.rs[0].profit, 300); });
test("短数字", () => { assert.deepEqual([320, -1234, 9999, 120000, 0].map(short), ["+320", "−1.2k", "+10k", "+120k", "0"]); });
