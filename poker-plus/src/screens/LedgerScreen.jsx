import React, { useMemo, useState } from 'react';
import { useLedger } from '../hooks/useLedger';
import SessionSheet from '../components/ledger/SessionSheet';
import { Bar, Curve, Sheet, money, toast, tone } from '../record/ui.tsx';

const r2 = (n) => Math.round(n * 100) / 100;
const sum = (rs) => r2(rs.reduce((a, r) => a + r.profit, 0));
const blinds = (r) => `${r.sb}/${r.bb}${r.anteType && r.anteAmount ? `，前注 ${r.anteAmount}` : ''}${r.straddleType && r.straddleAmount ? `，Straddle ${r.straddleAmount}` : ''}`;
const day = (d = '') => { const [y, m, n] = d.split('-').map(Number); return y === new Date().getFullYear() ? `${m} 月 ${n} 日` : `${y} 年 ${m} 月 ${n} 日`; };

export default function LedgerScreen({ onBack }) {
  const { records, addRecord, updateRecord, deleteRecord, savedLocations, loading } = useLedger();
  const [sheet, setSheet] = useState(null); // 'add' | 'loc' | 某一场
  const [year, setYear] = useState(''), [loc, setLoc] = useState('');
  const years = useMemo(() => [...new Set(records.map((r) => r.date?.slice(0, 4)).filter(Boolean))].sort().reverse(), [records]);
  const rs = useMemo(() => records.filter((r) => (!year || r.date?.startsWith(year)) && (!loc || r.location === loc)), [records, year, loc]);
  const line = useMemo(() => { let n = 0; return [0, ...[...rs].reverse().map((r) => (n = r2(n + r.profit)))]; }, [rs]);
  const total = sum(rs), hours = rs.reduce((a, r) => a + (r.duration || 0), 0), timed = sum(rs.filter((r) => r.duration));
  const places = savedLocations.map((l) => { const x = records.filter((r) => r.location === l && (!year || r.date?.startsWith(year))); return { l, n: x.length, p: sum(x) }; }).filter((x) => x.n).sort((a, b) => b.p - a.p);
  const close = () => setSheet(null);
  const save = (x) => { sheet === 'add' ? addRecord(x) : updateRecord(sheet.id, x); close(); toast('已保存'); };
  const del = () => { const { id, ...old } = sheet; deleteRecord(id); close(); toast('已删除这一场', { label: '撤销', run: () => addRecord(old) }); };

  return (
    <main className="rec page has-foot">
      <Bar title="资金记录" onBack={onBack} right={savedLocations.length > 1 && <button className="link" onClick={() => setSheet('loc')}>按地点看</button>} />
      {loading ? null : !records.length ? (
        <p className="empty">每场填买入和离桌两个数，这里会画出长期走势。</p>
      ) : <>
        {(years.length > 1 || savedLocations.length > 1) && <div className="fil">
          {years.length > 1 && <select aria-label="年份" value={year} onChange={(e) => setYear(e.target.value)}><option value="">全部年份</option>{years.map((y) => <option key={y} value={y}>{y} 年</option>)}</select>}
          {savedLocations.length > 1 && <select aria-label="地点" value={loc} onChange={(e) => setLoc(e.target.value)}><option value="">全部地点</option>{savedLocations.map((l) => <option key={l} value={l}>{l}</option>)}</select>}
        </div>}
        {!rs.length ? <p className="empty">这个条件下没有记录。</p> : <>
          <div className="total"><span>总输赢</span><b className={tone(total)}>{money(total)}</b></div><dl className="facts"><div><dt>场次</dt><dd>{rs.length}</dd></div><div><dt>场均</dt><dd>{money(Math.round(total / rs.length))}</dd></div>{hours > 0 && <div><dt>每小时</dt><dd>{money(Math.round(timed / hours))}</dd></div>}</dl>
          {line.length > 2 && <Curve title="累计输赢" line={line} />}
          <section className="sec"><ul className="rows lrows" aria-label="每一场">{rs.map((r) => <li key={r.id}><button onClick={() => setSheet(r)}><span>{day(r.date)}<small className="one">{[r.location, blinds(r), r.notes].filter(Boolean).join('　')}</small></span><b className={`net ${tone(r.profit)}`}>{money(r.profit)}</b></button></li>)}</ul></section>
        </>}
      </>}
      <div className="foot"><button className="btn pri" onClick={() => setSheet('add')}>记一场</button></div>
      {sheet === 'loc' ? <Sheet title={year ? `${year} 年各地点` : '各地点'} onClose={close}><ul className="rows">{places.map((x) => <li key={x.l}><button onClick={() => { setLoc(x.l); close(); }}><span>{x.l}<small>{x.n} 场</small></span><b className={`net ${tone(x.p)}`}>{money(x.p)}</b></button></li>)}</ul></Sheet>
        : sheet && <SessionSheet record={sheet === 'add' ? null : sheet} last={records[0]} locations={savedLocations} onSave={save} onDelete={del} onClose={close} />}
    </main>
  );
}
