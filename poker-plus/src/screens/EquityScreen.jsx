import React, { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { calculateEquity } from '../utils/equity';
import { ls } from '../lib/store.ts';
import { Bar, Pc, Pcs, Picker, Sheet, toast } from '../record/ui.tsx';

const MAX = 9, KEY = 'pp_equity';
let seq = 0; const blank = () => ({ id: `${Date.now()}-${seq++}`, name: '', cards: [null, null] });
const obj = (c) => ({ rank: c[0], suit: c[1] });
const ready = (p) => p.cards.every(Boolean);

export default function EquityScreen({ onBack }) {
  const [st, setSt] = useState(() => ls.get(KEY, null) ?? { players: [blank(), blank()], board: [] });
  const [res, setRes] = useState(null), [busy, setBusy] = useState(false), [pick, setPick] = useState(null); // pick: 'board' | 玩家 id
  const { players, board } = st;
  useEffect(() => { ls.set(KEY, st); }, [st]);
  const put = (x) => { setSt((o) => ({ ...o, ...x })); setRes(null); };
  const edit = (id, x) => setSt((o) => ({ ...o, players: o.players.map((p) => (p.id === id ? { ...p, ...x } : p)) }));
  const used = useMemo(() => new Set([...(pick === 'board' ? [] : board), ...players.filter((p) => p.id !== pick).flatMap((p) => p.cards)].filter(Boolean)), [st, pick]);
  const can = players.filter(ready).length >= 2, top = res && Math.max(...res.map((r) => r.winPct)), nameOf = (p, i) => p.name || `玩家${i + 1}`;
  const run = () => { setBusy(true); setTimeout(() => { setRes(calculateEquity(players.map((p) => ({ ...p, cards: p.cards.map((c) => c && obj(c)) })), board.map(obj))); setBusy(false); }, 50); };
  const clear = () => { const old = st; put({ players: [blank(), blank()], board: [] }); toast('已清空', { label: '撤销', run: () => put(old) }); };
  const who = players.findIndex((p) => p.id === pick);

  return (
    <main className="rec page has-foot">
      <Bar title="胜率计算" onBack={onBack} right={(board.length > 0 || players.some((p) => p.cards.some(Boolean))) && <button className="link" onClick={clear}>清空</button>} />
      <button className="eq-board" onClick={() => setPick('board')}>
        <span>公共牌{!board.length && <small>不录就按翻牌前算</small>}</span>
        <span className="pcs">{[0, 1, 2, 3, 4].map((i) => (board[i] ? <Pc key={i} c={board[i]} size="m" /> : <span key={i} className="pc m hole" />))}</span>
      </button>
      <ul className="eqs">
        {players.map((p, i) => {
          const r = res?.find((x) => x.id === p.id), lead = r && r.winPct === top;
          return (
            <li key={p.id} className="eq">
              <button className="eq-c" onClick={() => setPick(p.id)}><span className="sr-only">{ready(p) ? '修改' : '录'}{nameOf(p, i)}的手牌</span>{ready(p) ? <Pcs cs={p.cards} size="m" /> : <span className="pcs"><span className="pc m hole" /><span className="pc m hole" /></span>}</button>
              <div className="eq-m">
                <input className="tp-n" aria-label={`第 ${i + 1} 位的名字`} autoComplete="off" maxLength={10} placeholder={`玩家${i + 1}`} value={p.name} onChange={(e) => edit(p.id, { name: e.target.value })} />
                {r ? <small><span className="inline-block">平局 {r.tiePct}%，</span><span className="inline-block">算上平分 {r.equity}%</span></small> : <small>{ready(p) ? '牌已录好' : '点左边录两张牌'}</small>}
              </div>
              {r ? <b className={`eq-w ${lead ? 'up' : ''}`}>{r.winPct.toFixed(1)}<i>%</i></b> : players.length > 2 && <button className="ib" aria-label={`移除${nameOf(p, i)}`} onClick={() => put({ players: players.filter((x) => x.id !== p.id) })}><X /></button>}
              {r && <span className="eq-bar" aria-hidden><i className={lead ? 'on' : ''} style={{ transform: `scaleX(${r.winPct / 100})` }} /></span>}
            </li>
          );
        })}
      </ul>
      {players.length < MAX && <button className="btn" onClick={() => put({ players: [...players, blank()] })}><Plus aria-hidden />加一个人</button>}
      <div className="foot">
        <button className="btn pri" disabled={!can || busy} onClick={run}>{busy ? '计算中…' : res ? '再算一次' : can ? '算胜率' : '先录两个人的手牌'}</button>
        <p className="mute tiny">随机发 10,000 次牌估算，误差约 1 个百分点</p>
      </div>
      {pick && (
        <Sheet title={pick === 'board' ? '公共牌' : `${nameOf(players[who], who)}的手牌`} onClose={() => setPick(null)}>
          <Picker key={pick} title={pick === 'board' ? '依次点翻牌、转牌、河牌' : '点两张牌'} need={pick === 'board' ? 5 : 2} used={used} partial={pick === 'board'} partText="就这些" onSkip={pick === 'board' && board.length ? () => { put({ board: [] }); setPick(null); } : undefined} skipText="清掉"
            onDone={(cs) => { put(pick === 'board' ? { board: cs } : { players: players.map((p) => (p.id === pick ? { ...p, cards: cs } : p)) }); const next = pick !== 'board' && players.slice(who + 1).find((p) => !ready(p)); setPick(next ? next.id : null); }} />
        </Sheet>
      )}
    </main>
  );
}
