import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { calculateEquity } from '../utils/equity';
import { ls } from '../lib/store.ts';
import { Bar, Pc, Pcs, Picker, Sheet, toast } from '../record/ui.tsx';

const MAX = 9, KEY = 'pp_equity';
let seq = 0; const blank = () => ({ id: `${Date.now()}-${seq++}`, cards: [null, null] });
const obj = (c) => ({ rank: c[0], suit: c[1] }), ready = (p) => p.cards.every(Boolean);

/** 录够两手牌就自动算，不用按按钮。总会多留一个空位，想加人直接点 */
export default function EquityScreen({ onBack }) {
  const [st, setSt] = useState(() => ls.get(KEY, null) ?? { players: [blank(), blank()], board: [] });
  const [res, setRes] = useState(null), [pick, setPick] = useState(null); // pick: 'board' | 玩家 id
  const { players, board } = st;
  useEffect(() => { ls.set(KEY, st); }, [st]);
  useEffect(() => {
    setRes(null); if (players.filter(ready).length < 2) return;
    const t = setTimeout(() => setRes(calculateEquity(players.map((p) => ({ ...p, name: '', cards: p.cards.map((c) => c && obj(c)) })), board.map(obj), 6000)), 60); return () => clearTimeout(t);
  }, [st]);
  const put = (x) => setSt((o) => ({ ...o, ...x }));
  const used = useMemo(() => new Set([...(pick === 'board' ? [] : board), ...players.filter((p) => p.id !== pick).flatMap((p) => p.cards)].filter(Boolean)), [st, pick]);
  const full = players.filter(ready).length, top = res && Math.max(...res.map((r) => r.equity)), who = players.findIndex((p) => p.id === pick);
  const clear = () => { const old = st; put({ players: [blank(), blank()], board: [] }); toast('已清空', { label: '撤销', run: () => put(old) }); };
  const done = (cs) => {
    if (pick === 'board') { put({ board: cs }); return setPick(null); }
    let ps = players.map((p) => (p.id === pick ? { ...p, cards: cs } : p)); const next = ps.filter(ready).length < 2 && ps.find((p) => !ready(p));
    if (ps.every(ready) && ps.length < MAX) ps = [...ps, blank()]; put({ players: ps }); setPick(next ? next.id : null);
  };
  return (
    <main className="rec page">
      <Bar title="胜率计算" onBack={onBack} right={(board.length > 0 || full > 0) && <button className="link" onClick={clear}>清空</button>} />
      <button className="eq-board" onClick={() => setPick('board')}><span className="sr-only">{board.length ? '修改' : '录'}公共牌</span><span className="pcs">{[0, 1, 2, 3, 4].map((i) => (board[i] ? <Pc key={i} c={board[i]} size="m" /> : <span key={i} className="pc m hole" />))}</span></button>
      <ul className="eqs">
        {players.map((p, i) => {
          const r = res?.find((x) => x.id === p.id), lead = r && r.equity === top;
          return (
            <li key={p.id} className="eq">
              <button className="eq-c" onClick={() => setPick(p.id)}><span className="sr-only">{ready(p) ? '修改' : '录'}第 {i + 1} 手牌</span>{ready(p) ? <Pcs cs={p.cards} size="l" /> : <span className="pcs"><span className="pc l hole" /><span className="pc l hole" /></span>}</button>
              <span>{!full && !i && <span className="mute">点空位录牌，录够两手自动算</span>}{r && r.tiePct > 0 && <small>平分 {r.tiePct}%</small>}</span>
              <span style={{ display: 'flex', alignItems: 'center' }}>{ready(p) && full > 1 && <b className={`eq-w ${lead ? 'lead' : ''}`}>{r ? <>{r.winPct.toFixed(1)}<i>%</i></> : '…'}</b>}{ready(p) && full > 2 && <button className="ib" style={{ marginRight: -10 }} aria-label={`移除第 ${i + 1} 手牌`} onClick={() => put({ players: players.filter((x) => x.id !== p.id) })}><X /></button>}</span>
            </li>
          );
        })}
      </ul>
      {pick && (
        <Sheet title={pick === 'board' ? '公共牌' : `第 ${who + 1} 手牌`} onClose={() => setPick(null)}>
          <Picker key={pick} title="" need={pick === 'board' ? 5 : 2} used={used} partial={pick === 'board'} partText="就这些" onSkip={pick === 'board' && board.length ? () => { put({ board: [] }); setPick(null); } : undefined} skipText="清掉" onDone={done} />
        </Sheet>
      )}
    </main>
  );
}
