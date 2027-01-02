import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Num, Sheet, money, tone } from '../../record/ui.tsx';

const ANTES = [['', '无'], ['standard', '标准前注'], ['big_blind', '大盲前注'], ['button', 'BTN 前注']];
const STRADDLES = [['', '无'], ['utg', 'UTG'], ['button', 'BTN'], ['mississippi', 'Mississippi']];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const str = (v) => (v == null ? '' : String(v)), num = (v) => (v === '' ? undefined : Number(v));

/** 三天内接着打，多半还在同一趟行程里 */
const sameTrip = (l) => l?.trip && Math.abs(new Date(today()) - new Date(l.date)) < 3.5 * 864e5 ? l.trip : undefined;
/** 记一场。盲注和地点沿用上一场，通常只填买入和离桌两个数 */
export default function SessionSheet({ record, last, locations, trips = /** @type {string[]} */ ([]), onSave, onDelete, onClose }) {
  const [f, setF] = useState(() => {
    const r = record ?? { sb: last?.sb, bb: last?.bb, location: last?.location, trip: sameTrip(last) };
    return { date: r.date ?? today(), sb: str(r.sb), bb: str(r.bb), anteType: r.anteType ?? '', anteAmount: str(r.anteAmount), straddleType: r.straddleType ?? '', straddleAmount: str(r.straddleAmount), buyIn: str(r.buyIn), cashOut: str(r.cashOut), duration: str(r.duration), playerCount: str(r.playerCount), location: str(r.location), trip: str(r.trip), notes: str(r.notes) };
  });
  const [err, setErr] = useState('');
  const set = (k) => (v) => { setErr(''); setF((o) => ({ ...o, [k]: v })); }, ev = (k) => (e) => set(k)(e.target.value);
  const profit = f.buyIn !== '' && f.cashOut !== '' ? Math.round((Number(f.cashOut) - Number(f.buyIn)) * 100) / 100 : null;
  const submit = (e) => {
    e.preventDefault(); const form = e.currentTarget;
    const bad = (i, t) => { setErr(t); form.querySelectorAll('input')[i]?.focus(); };
    if (!(Number(f.buyIn) > 0)) return bad(0, '填一下买入金额');
    if (f.cashOut === '') return bad(1, '填一下离桌金额，输光了填 0');
    if (!(Number(f.sb) > 0)) return bad(2, '填一下小盲');
    if (!(Number(f.bb) >= Number(f.sb))) return bad(3, '大盲不能小于小盲');
    if (!f.date) return bad(4, '选一下日期');
    onSave({
      date: f.date, sb: Number(f.sb), bb: Number(f.bb), buyIn: Number(f.buyIn), cashOut: Number(f.cashOut),
      anteType: f.anteType || null, anteAmount: f.anteType ? num(f.anteAmount) : undefined,
      straddleType: f.straddleType || null, straddleAmount: f.straddleType ? num(f.straddleAmount) : undefined,
      duration: num(f.duration), playerCount: num(f.playerCount), location: f.location.trim() || undefined, trip: f.trip.trim() || undefined, notes: f.notes.trim() || undefined,
    });
  };
  return (
    <Sheet title={record ? '编辑这一场' : '记一场'} onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        <div className="two bigf"><Num label="买入" value={f.buyIn} onChange={set('buyIn')} /><Num label="离桌" value={f.cashOut} onChange={set('cashOut')} /></div>
        {profit !== null && <p className="lres" role="status">这一场 <b className={`net ${tone(profit)}`}>{money(profit)}</b></p>}
        <div className="two"><Num label="小盲" value={f.sb} onChange={set('sb')} /><Num label="大盲" value={f.bb} onChange={set('bb')} /></div>
        <label className="field"><span>日期</span><input type="date" value={f.date} max={today()} onChange={ev('date')} /></label>
        <div className="two"><label className="field"><span>地点</span><input autoComplete="off" maxLength={30} list="ledger-loc" placeholder="选填" value={f.location} onChange={ev('location')} /></label>
          <label className="field"><span>行程</span><input autoComplete="off" maxLength={30} list="ledger-trip" placeholder="选填" value={f.trip} onChange={ev('trip')} /></label></div>
        <datalist id="ledger-trip">{trips.map((l) => <option key={l} value={l} />)}</datalist>
        <datalist id="ledger-loc">{locations.map((l) => <option key={l} value={l} />)}</datalist>
        <details className="more" open={!!record && !!(f.duration || f.playerCount || f.notes || f.anteType || f.straddleType)}>
          <summary>更多<ChevronDown aria-hidden /></summary>
          <div className="form">
            <div className="two"><Num label="时长（小时）" value={f.duration} onChange={set('duration')} /><Num label="几个人打" value={f.playerCount} onChange={set('playerCount')} /></div>
            <div className="two"><label className="field"><span>前注</span><select value={f.anteType} onChange={ev('anteType')}>{ANTES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>{f.anteType && <Num label="前注金额" value={f.anteAmount} onChange={set('anteAmount')} />}</div>
            <div className="two"><label className="field"><span>Straddle</span><select value={f.straddleType} onChange={ev('straddleType')}>{STRADDLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>{f.straddleType && <Num label="Straddle 金额" value={f.straddleAmount} onChange={set('straddleAmount')} />}</div>
            <label className="field"><span>备注</span><textarea rows={3} maxLength={500} value={f.notes} onChange={ev('notes')} /></label>
          </div>
        </details>
        <div className="form" style={{ gap: 10 }}>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn pri" type="submit">保存</button>
          {record && <button className="btn danger" type="button" onClick={onDelete}>删除这一场</button>}
        </div>
      </form>
    </Sheet>
  );
}
