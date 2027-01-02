import { LANG } from '../lib/i18n.ts';
import { copyText } from '../lib/native.ts';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Minus, Plus, SlidersHorizontal } from 'lucide-react';
import { calcPlayer, calcSummary, calcTransfers } from '../utils/settlement';
import { fmt } from '../../shared/hand.ts';
import { ls } from '../lib/store.ts';
import { Bar, Num, Sheet, toast, tone } from '../record/ui.tsx';

const KEY = 'pp_table', MAX = 10;
const blank = (i) => ({ id: i, name: `玩家${i + 1}`, handsBought: '', cashoutChips: '' });
const fresh = () => ({ settings: { playerCount: 6, chipsPerHand: 100, moneyPerHand: 100, currency: LANG === 'en' ? 'usd' : 'rmb' }, players: Array.from({ length: MAX }, (_, i) => blank(i)) });
const isFilled = (p) => Number(p.handsBought) > 0 && p.cashoutChips !== '';
const digits = (v) => v.replace(/\D/g, '').slice(0, 8);

/** 一人一行：名字、买了几手、剩多少。盈亏算出来后写在名字下面 */
function Player({ p, i, profit, cash, onChange }) {
  const hands = Number(p.handsBought) || 0, step = (d) => onChange({ handsBought: hands + d > 0 ? String(hands + d) : '' }), all = (e) => e.target.select();
  return (
    <li className="tp">
      <div><input className="tp-n" aria-label={`第 ${i + 1} 位的名字`} autoComplete="off" maxLength={10} value={p.name} onFocus={all} onChange={(e) => onChange({ name: e.target.value })} onBlur={() => !p.name.trim() && onChange({ name: `玩家${i + 1}` })} />{isFilled(p) && <b className={`net ${tone(profit)}`}>{cash(profit, true)}</b>}</div>
      <div className="step"><button aria-label={`${p.name}少买一手`} disabled={!hands} onClick={() => step(-1)}><Minus /></button><input aria-label={`${p.name}买了几手`} inputMode="numeric" autoComplete="off" placeholder="0" value={p.handsBought} onFocus={all} onChange={(e) => onChange({ handsBought: digits(e.target.value) })} /><button aria-label={`${p.name}多买一手`} onClick={() => step(1)}><Plus /></button></div>
      <div className="tp-c"><input aria-label={`${p.name}剩余筹码`} inputMode="numeric" autoComplete="off" value={p.cashoutChips} onFocus={all} onChange={(e) => onChange({ cashoutChips: digits(e.target.value) })} /></div>
    </li>
  );
}

export default function TableLedgerScreen({ onBack }) {
  const [t, setT] = useState(() => { const o = ls.get(KEY, null); return o?.players?.length === MAX ? o : fresh(); }), [open, setOpen] = useState(false);
  // 边填边存，刷新或接电话都不丢
  useEffect(() => { ls.set(KEY, t); }, [t]);
  const { settings: s } = t, ps = t.players.slice(0, s.playerCount);
  const set = (x) => setT((o) => ({ ...o, settings: { ...o.settings, ...x } }));
  const edit = (i, x) => setT((o) => ({ ...o, players: o.players.map((p, k) => (k === i ? { ...p, ...x } : p)) }));
  const clear = () => { const old = t; setT((o) => ({ ...o, players: o.players.map((p) => ({ ...p, handsBought: '', cashoutChips: '' })) })); toast('已清空，名字保留', { label: '撤销', run: () => setT(old) }); };

  const sym = s.currency === 'usd' ? '$' : '¥', cash = (n, sign) => `${n < 0 ? '−' : sign && n > 0 ? '+' : ''}${sym}${fmt(Math.abs(n))}`;
  const calc = useMemo(() => ps.map((p) => calcPlayer(p, Number(s.chipsPerHand) || 0, Number(s.moneyPerHand) || 0)), [t]);
  const sum = useMemo(() => calcSummary(calc), [calc]), left = ps.filter((p) => !isFilled(p)).length, ok = !left && sum.isBalanced, pays = useMemo(() => (ok ? calcTransfers(calc) : []), [calc, ok]);
  const copy = async () => {
    const text = ['牌桌结算', ...calc.map((p) => `${p.name} ${cash(p.profit, true)}`), '', ...(pays.length ? pays.map((x) => `${x.from} 给 ${x.to} ${cash(x.amount)}`) : ['所有人持平，不用转账'])].join('\n');
    toast(await copyText(text) ? '已复制，可以发到群里' : '复制失败，请截图发到群里');
  };
  return (
    <main className="rec page has-foot">
      <Bar title="牌桌记账" onBack={onBack} right={ps.some((p) => p.handsBought || p.cashoutChips) && <button className="link" onClick={clear}>清空</button>} />
      <button className="sumline" style={{ justifyContent: 'flex-start' }} onClick={() => setOpen(true)}>{s.playerCount} 人##table<span>一手 {s.chipsPerHand || 0} 码 = {sym}{s.moneyPerHand || 0}</span><SlidersHorizontal aria-label="改设置" /></button>
      <div className="tp-h" aria-hidden><span /><span>买了几手</span><span>剩余筹码</span></div>
      <ul className="tps">{ps.map((p, i) => <Player key={p.id} p={p} i={i} profit={calc[i].profit} cash={cash} onChange={(x) => edit(i, x)} />)}</ul>
      {ok && <section className="pays sec" aria-live="polite"><h2>{pays.length ? '谁给谁' : '所有人持平，不用转账'}</h2>{pays.map((x, i) => <p key={i}>{x.from}<ArrowRight aria-label="给" />{x.to}<b>{cash(x.amount)}</b></p>)}</section>}
      <div className="foot">{ok ? <button className="btn pri" onClick={copy}>复制结果</button>
        : <p className="status" role="status">{left ? (left === ps.length ? '' : `还差 ${left} 人没填`) : <span className="down">{sum.chipsGap > 0 ? `多出 ${fmt(sum.chipsGap)} 码` : `少了 ${fmt(-sum.chipsGap)} 码`}，再数一遍</span>}</p>}</div>
      {open && <Sheet title="设置" onClose={() => setOpen(false)}>
        <div className="field"><span>几个人</span><div className="ns" role="group" aria-label="人数">{[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <button key={n} aria-pressed={s.playerCount === n} onClick={() => set({ playerCount: n })}>{n}</button>)}</div></div>
        <div className="two"><Num label="一手多少码" value={String(s.chipsPerHand)} onChange={(v) => set({ chipsPerHand: digits(v) })} /><Num label="一手多少钱" value={String(s.moneyPerHand)} onChange={(v) => set({ moneyPerHand: digits(v) })} /></div>
        <div className="cuts" role="group" aria-label="货币">{[['rmb', '人民币 ¥'], ['usd', '美元 $']].map(([k, n]) => <button key={k} aria-pressed={s.currency === k} onClick={() => set({ currency: k })}>{n}</button>)}</div>
        <button className="btn pri" onClick={() => setOpen(false)}>好</button></Sheet>}
    </main>
  );
}
