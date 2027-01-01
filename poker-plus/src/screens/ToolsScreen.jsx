import React, { useMemo } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { useLedger } from '../hooks/useLedger';
import { ls } from '../lib/store.ts';
import { Pcs, money, tone } from '../record/ui.tsx';
import { isFilled, TABLE_KEY } from './TableLedgerScreen';

/** 每个工具直接露出自己的状态；还没用过时放一个标明“例”的样子 */
function Tool({ to, title, text, onNavigate, children }) {
  return (
    <a className="tool" href={`/tools/${to}`} onClick={(e) => { e.preventDefault(); onNavigate?.(to); }}>
      <span className="tool-h"><b>{title}</b><ChevronRight aria-hidden /></span>
      <span className="mute">{text}</span>
      <span className="tool-b">{children}</span>
    </a>
  );
}

export default function ToolsScreen({ onNavigate }) {
  const { summary } = useLedger();
  const table = useMemo(() => {
    const t = ls.get(TABLE_KEY, null); if (!t?.players) return null;
    const ps = t.players.slice(0, t.settings.playerCount), done = ps.filter(isFilled).length;
    return done ? { n: ps.length, done } : null;
  }, []);
  return (
    <main className="rec page">
      <h1 className="ttl">工具</h1>
      <Tool to="tableLedger" title="牌桌记账" text="散局时算清谁该给谁多少" onNavigate={onNavigate}>
        {table ? <span className="tool-s">{table.done === table.n ? `${table.n} 人都填好了，看结果` : `上次填到 ${table.done}/${table.n} 人，接着填`}</span>
          : <><em>例</em><span className="tool-x">小王<ArrowRight aria-label="给" />老李<b>200</b></span></>}
      </Tool>
      <Tool to="ledger" title="资金记录" text="每场输赢记一笔，看长期走势" onNavigate={onNavigate}>
        {summary ? <><b className={`net ${tone(summary.totalProfit)}`}>{money(summary.totalProfit)}</b><span className="mute">共 {summary.totalSessions} 场</span></> : <span className="tool-s">还没有记录，从上一场开始</span>}
      </Tool>
      <Tool to="equity" title="胜率计算" text="几手牌对上，谁领先多少" onNavigate={onNavigate}>
        <em>例</em><Pcs cs={['Ah', 'Kh']} size="s" /><span className="mute">对</span><Pcs cs={['Qs', 'Qd']} size="s" />
      </Tool>
    </main>
  );
}
