import React, { useMemo, useState } from 'react';
import { useLedger } from '../hooks/useLedger';
import SessionSheet from '../components/ledger/SessionSheet';
import { parse, sum } from '../lib/ledger.ts';
import { SessionRows } from '../record/data.tsx';
import { link } from '../record/record.tsx';
import { Bar, money, toast, tone } from '../record/ui.tsx';

/** 资金记录：只管记。统计和图表都在输赢分析里 */
export default function LedgerScreen({ onBack }) {
  const { records, addRecord, updateRecord, deleteRecord, savedLocations, savedTrips, loading } = useLedger(), [sheet, setSheet] = useState(null); // 'add' | 某一场
  const months = useMemo(() => { const m = new Map(); for (const r of records) { const k = parse(r.date) ? r.date.slice(0, 7) : ''; m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } return [...m]; }, [records]);
  const name = (k) => { if (!k) return '没写日期'; const [y, n] = k.split('-').map(Number); return y === new Date().getFullYear() ? `${n} 月` : `${y} 年 ${n} 月`; }, close = () => setSheet(null);
  const save = (x) => { sheet === 'add' ? addRecord(x) : updateRecord(sheet.id, x); close(); toast('已保存'); };
  const del = () => { const { id, ...old } = sheet; deleteRecord(id); close(); toast('已删除这一场', { label: '撤销', run: () => addRecord(old) }); };
  return (
    <main className="rec page has-foot">
      <Bar title="资金记录" onBack={onBack} right={records.length > 0 && <a className="link" {...link('/data')}>分析</a>} />
      {!loading && !records.length && <p className="empty">还没有记录</p>}
      {months.map(([k, rs]) => <section className="day" key={k}><h2>{name(k)}<b className={`net ${tone(sum(rs))}`}>{money(sum(rs))}</b></h2><SessionRows rs={rs} label={name(k)} inMonth={!!k} onPick={setSheet} /></section>)}
      <div className="foot"><button className="btn pri" onClick={() => setSheet('add')}>记一场</button></div>
      {sheet && <SessionSheet record={sheet === 'add' ? null : sheet} last={records[0]} locations={savedLocations} trips={savedTrips} onSave={save} onDelete={del} onClose={close} />}
    </main>
  );
}
