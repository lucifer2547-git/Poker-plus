import { useMemo, useState } from "react";
import { heroIndex, round2, settle, stateAt, type Hand } from "../../shared/hand.ts";
import { folderOf, handsOf, useStore } from "../lib/store.ts";
import { money, tone } from "./ui.tsx";

function stats(hs: Hand[]) {
  let net = 0, bb = 0, n = 0, vp = 0, pf = 0, pre = 0, won = 0; const line = [0]; const by: Record<string, { n: number; bb: number }> = {};
  for (const h of [...hs].reverse()) {
    const hi = heroIndex(h), r = settle(h); if (!r.done || hi < 0) continue; const x = r.net[hi]!; n++; net = round2(net + x); if (x > 0) won++;
    const b = h.bb ? x / h.bb : 0; bb += b; line.push(net); const k = h.players[hi].pos; (by[k] ??= { n: 0, bb: 0 }).n++; by[k].bb += b;
    if (h.startStreet === 0 && h.blinds) {
      pre++; const end = h.events.findIndex((e) => e.t === "board"); const mineActs = h.events.slice(0, end < 0 ? undefined : end).filter((e) => e.t === "act" && e.p === h.heroId) as any[];
      if (mineActs.some((e) => e.k !== "fold" && e.k !== "check")) vp++; 
      let hi2 = h.bb, raised = false; h.events.slice(0, end < 0 ? undefined : end).forEach((e, i) => { const s = stateAt(h, i + 1); if (s.high > hi2) { if (e.t === "act" && e.p === h.heroId) raised = true; hi2 = s.high; } }); if (raised) pf++;
    }
  }
  return { net, n, per: n ? (bb / n) * 100 : 0, vpip: pre ? (vp / pre) * 100 : null, pfr: pre ? (pf / pre) * 100 : null, win: n ? (won / n) * 100 : 0, line, by };
}
const ORD = ["UTG", "UTG+1", "UTG+2", "UTG+3", "LJ", "HJ", "CO", "BTN", "SB", "BB"];
export function Data() {
  const s = useStore(), hs = handsOf(s).map((r) => r.data as Hand), [k, setK] = useState("");
  const groups = [...new Map(hs.map((h) => [folderOf(h) || "未归类", folderOf(h) || "未归类"])).entries()];
  const d = useMemo(() => stats(k ? hs.filter((h) => (folderOf(h) || "未归类") === k) : hs), [s.recs, s.user, k]);
  const L = d.line, lo = Math.min(...L), hi = Math.max(...L), sp = hi - lo || 1, X = (i: number) => (i / Math.max(1, L.length - 1)) * 320, Y = (v: number) => 8 + (1 - (v - lo) / sp) * 104;
  const pct = (x: number | null) => (x === null ? "无" : Math.round(x) + "%"); const mx = Math.max(1, ...Object.values(d.by).map((b) => Math.abs(b.bb)));
  return <main className="rec page"><h1 className="ttl">分析</h1>
    {groups.length > 1 && <label className="field inl"><span>文件夹</span><select value={k} onChange={(e) => setK(e.target.value)}><option value="">全部</option>{groups.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>}
    {!d.n ? <p className="mute pad">记完一手有结果的牌，这里就会开始统计。</p> : <>
      <div className="sum"><div><span>总输赢</span><b className={d.net > 0 ? "up" : d.net < 0 ? "down" : ""}>{money(d.net)}</b></div><dl><div><dt>手数</dt><dd>{d.n}</dd></div><div><dt>每百手（大盲）</dt><dd>{money(Math.round(d.per * 10) / 10)}</dd></div><div><dt>入池率</dt><dd>{pct(d.vpip)}</dd></div><div><dt>翻前加注率</dt><dd>{pct(d.pfr)}</dd></div></dl></div>
      {L.length > 2 && <figure className="curve"><figcaption>累计输赢</figcaption><svg viewBox="0 0 320 120" preserveAspectRatio="none" role="img" aria-label={`从 0 到 ${money(d.net)}，最高 ${money(hi)}，最低 ${money(lo)}`}><line x1="0" x2="320" y1={Y(0)} y2={Y(0)} className="zero" /><polyline points={L.map((v, i) => `${X(i)},${Y(v)}`).join(" ")} /></svg><p><span>最高 {money(hi)}</span><span>最低 {money(lo)}</span></p></figure>}
      <h2 className="h">各位置（大盲）</h2><div className="pos">{ORD.filter((p) => d.by[p]).map((p) => { const b = d.by[p]; return <div key={p}><span>{p}</span><i><em className={b.bb < 0 ? "neg" : ""} style={{ width: `${(Math.abs(b.bb) / mx) * 50}%` }} /></i><b className={b.bb > 0 ? "up" : b.bb < 0 ? "down" : ""}>{money(Math.round(b.bb * 10) / 10)}</b><small>{b.n} 手</small></div>; })}</div>
      {d.n < 200 && <p className="mute">手数还少，输赢主要是运气。先看入池率和加注率有没有跑偏。</p>}</>}
  </main>;
}

