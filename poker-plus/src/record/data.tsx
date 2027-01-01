import { useMemo, useState } from "react";
import { heroIndex, round2, settle, stateAt, type Hand } from "../../shared/hand.ts";
import { folderOf, handsOf, useStore } from "../lib/store.ts";
import { Bar, Curve, money, tone } from "./ui.tsx";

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
  const L = d.line;
  const pct = (x: number | null) => (x === null ? "无" : Math.round(x) + "%"); const mx = Math.max(1, ...Object.values(d.by).map((b) => Math.abs(b.bb)));
  return <main className="rec page"><Bar title="分析" />
    {groups.length > 1 && <div className="fil"><select aria-label="文件夹" value={k} onChange={(e) => setK(e.target.value)}><option value="">全部牌谱</option>{groups.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></div>}
    {!d.n ? <p className="empty">还没有数据</p> : <>
      <div className="total"><span className="sr-only">总输赢</span><b className={tone(d.net)}>{money(d.net)}</b></div><dl className="facts"><div><dt>手数</dt><dd>{d.n}</dd></div><div><dt>每百手</dt><dd>{money(Math.round(d.per))} BB</dd></div><div><dt>入池率</dt><dd>{pct(d.vpip)}</dd></div><div><dt>翻前加注率</dt><dd>{pct(d.pfr)}</dd></div></dl>
      {L.length > 2 && <Curve title="累计输赢" line={L} />}
      <section className="sec"><h2>各位置<span className="mute" style={{ fontWeight: 400, marginLeft: 8 }}>BB</span></h2><div className="pos">{ORD.filter((p) => d.by[p]).map((p) => { const b = d.by[p]; return <div key={p}><span>{p}</span><i><em className={b.bb < 0 ? "neg" : ""} style={{ width: `${(Math.abs(b.bb) / mx) * 50}%` }} /></i><b className={tone(b.bb)}>{money(Math.round(b.bb * 10) / 10)}</b><small>{b.n} 手</small></div>; })}</div></section></>}
  </main>;
}
