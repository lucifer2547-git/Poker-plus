import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Copy, Minus, Plus } from 'lucide-react';
import { calcPlayer, calcSummary, calcTransfers } from '../utils/settlement';
import { fmt } from '../../shared/hand.ts';
import { ls } from '../lib/store.ts';
import { Bar, toast, tone } from '../record/ui.tsx';

export const TABLE_KEY = 'pp_table';
const MAX = 10;
const blank = (i) => ({ id: i, name: `玩家${i + 1}`, handsBought: '', cashoutChips: '' });
const fresh = () => ({ settings: { playerCount: 6, chipsPerHand: 100, moneyPerHand: 100, currency: 'rmb' }, players: Array.from({ length: MAX }, (_, i) => blank(i)) });
/** 买入和剩余筹码都填了才算数 */
export const isFilled = (p) => Number(p.handsBought) > 0 && p.cashoutChips !== '';
const digits = (v) => v.replace(/\D/g, '').slice(0, 8);

function Player({ p, i, profit, cash, onChange }) {
  const hands = Number(p.handsBought) || 0, step = (d) => onChange({ handsBought: hands + d > 0 ? String(hands + d) : '' });
  return (
    <li className="tp">
      <div className="tp-h">
        <input className="tp-n" aria-label={`第 ${i + 1} 位的名字`} autoComplete="off" maxLength={10} value={p.name} onFocus={(e) => e.target.select()} onChange={(e) => onChange({ name: e.target.value })} onBlur={() => !p.name.trim() && onChange({ name: `玩家${i + 1}` })} />
        {isFilled(p) && <b className={`net ${tone(profit)}`}>{cash(profit, true)}</b>}
      </div>
      <div className="tp-b">
        <div className="step">
          <button aria-label={`${p.name}少买一手`} disabled={!hands} onClick={() => step(-1)}><Minus /></button>
          <label><input aria-label={`${p.name}买了几手`} inputMode="numeric" autoComplete="off" placeholder="0" value={p.handsBought} onFocus={(e) => e.target.select()} onChange={(e) => onChange({ handsBought: digits(e.target.value) })} /><span>手</span></label>
          <button aria-label={`${p.name}多买一手`} onClick={() => step(1)}><Plus /></button>
        </div>
        <label className="tp-c"><input aria-label={`${p.name}剩余筹码`} inputMode="numeric" autoComplete="off" placeholder="剩余筹码" value={p.cashoutChips} onFocus={(e) => e.target.select()} onChange={(e) => onChange({ cashoutChips: digits(e.target.value) })} /><span>码</span></label>
      </div>
    </li>
  );
}

export default function TableLedgerScreen({ onBack }) {
  const [t, setT] = useState(() => { const o = ls.get(TABLE_KEY, null); return o?.players?.length === MAX ? o : fresh(); });
  // 边填边存，刷新或接电话都不丢
  useEffect(() => { ls.set(TABLE_KEY, t); }, [t]);
  const { settings: s } = t, ps = t.players.slice(0, s.playerCount);
  const set = (x) => setT((o) => ({ ...o, settings: { ...o.settings, ...x } }));
  const edit = (i, x) => setT((o) => ({ ...o, players: o.players.map((p, k) => (k === i ? { ...p, ...x } : p)) }));
  const clear = () => { const old = t; setT((o) => ({ ...o, players: o.players.map((p) => ({ ...p, handsBought: '', cashoutChips: '' })) })); toast('已清空买入和筹码，名字保留', { label: '撤销', run: () => setT(old) }); };

  const sym = s.currency === 'usd' ? '$' : '¥', cash = (n, sign) => `${n < 0 ? '−' : sign && n > 0 ? '+' : ''}${sym}${fmt(Math.abs(n))}`;
  const calc = useMemo(() => ps.map((p) => calcPlayer(p, Number(s.chipsPerHand) || 0, Number(s.moneyPerHand) || 0)), [t]);
  const sum = useMemo(() => calcSummary(calc), [calc]), left = ps.filter((p) => !isFilled(p)).length, ok = !left && sum.isBalanced, pays = useMemo(() => (ok ? calcTransfers(calc) : []), [calc, ok]);
  const copy = async () => {
    const text = ['牌桌结算', ...calc.map((p) => `${p.name} ${cash(p.profit, true)}`), '', ...(pays.length ? pays.map((x) => `${x.from} 给 ${x.to} ${cash(x.amount)}`) : ['所有人持平，不用转账'])].join('\n');
    try { await navigator.clipboard.writeText(text); toast('已复制，可以发到群里'); } catch { toast('复制失败，请截图发到群里'); }
  };

  return (
    <main className="rec page has-foot">
      <Bar title="牌桌记账" onBack={onBack} right={ps.some((p) => p.handsBought || p.cashoutChips) && <button className="link" onClick={clear}>清空</button>} />
      <section className="tset">
        <div className="field"><span id="tl-n">几个人</span><div className="ns" role="group" aria-labelledby="tl-n">{[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <button key={n} aria-pressed={s.playerCount === n} onClick={() => set({ playerCount: n })}>{n}</button>)}</div></div>
        <div className="tset-r">
          <label className="field"><span>一手多少码</span><input inputMode="numeric" autoComplete="off" value={s.chipsPerHand} onFocus={(e) => e.target.select()} onChange={(e) => set({ chipsPerHand: digits(e.target.value) })} /></label>
          <label className="field"><span>一手多少钱</span><input inputMode="numeric" autoComplete="off" value={s.moneyPerHand} onFocus={(e) => e.target.select()} onChange={(e) => set({ moneyPerHand: digits(e.target.value) })} /></label>
          <div className="seg" role="group" aria-label="货币">{[['rmb', '¥', '人民币'], ['usd', '$', '美元']].map(([k, c, n]) => <button key={k} aria-label={n} aria-pressed={s.currency === k} onClick={() => set({ currency: k })}>{c}</button>)}</div>
        </div>
      </section>
      <ul className="tps">{ps.map((p, i) => <Player key={p.id} p={p} i={i} profit={calc[i].profit} cash={cash} onChange={(x) => edit(i, x)} />)}</ul>
      {ok && (
        <section className="pays" aria-live="polite">
          <h2>{pays.length ? '谁给谁' : '所有人持平，不用转账'}</h2>
          {pays.map((x, i) => <p key={i}><span>{x.from}</span><ArrowRight aria-label="给" /><span>{x.to}</span><b>{cash(x.amount)}</b></p>)}
        </section>
      )}
      <div className="foot tl-foot">
        <p role="status">{left ? <><b>{left === ps.length ? '填上每个人的买入和剩余筹码' : `还差 ${left} 人没填`}</b></> : ok ? <><b>筹码对上了</b><small>总买入 {cash(sum.totalBuyInMoney)}</small></> : <><b className="down">{sum.chipsGap > 0 ? `多出 ${fmt(sum.chipsGap)} 码` : `少了 ${fmt(-sum.chipsGap)} 码`}</b><small>买入 {fmt(sum.totalBuyInChips)}，剩余 {fmt(sum.totalCashoutChips)}，再数一遍</small></>}</p>
        <button className="btn pri" disabled={!ok} onClick={copy}><Copy aria-hidden />复制结果</button>
      </div>
    </main>
  );
}
