import React, { useEffect } from 'react';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import UserAvatar from '../../components/community/UserAvatar';
import { useLedger } from '../../hooks/useLedger';
import { handsOf, refreshMe, useStore } from '../../lib/store.ts';
import { link, netOf, SyncChip } from '../../record/record.tsx';
import { money, tone } from '../../record/ui.tsx';

/** 我的：常用的放上面，工具只留名字，其余收进“账号与备份” */
export default function MePage({ onNavigate }) {
  const { user, profile, isLoggedIn } = useAuth(), hands = handsOf(useStore()), { summary } = useLedger(), net = netOf(hands);
  useEffect(() => { if (user) refreshMe(); }, [user?.id]);
  const Row = ({ to, t, children }) => <li><a {...link(to)}><span>{t}</span>{children}<ChevronRight aria-hidden /></a></li>, num = (n) => <em className={`net ${tone(n)}`}>{money(n)}</em>;
  return (
    <main className="rec page tabbed"><h1 className="sr-only">我的</h1>
      {isLoggedIn ? <><a className="me-h" {...link('/account')}><UserAvatar nickname={profile?.nickname} avatarUrl={profile?.avatar_url} size={60} /><span><b>{profile?.nickname}</b><small>{profile?.bio || `${hands.length} 手牌`}</small></span></a><SyncChip calm /></>
        : <div style={{ margin: '24px 0 8px' }}><p className="q" style={{ margin: '0 0 20px' }}>登录后自动备份<small>换手机也能找回牌谱</small></p><button className="btn pri" onClick={() => onNavigate({ screen: 'login' })}>登录 / 注册</button></div>}
      <section className="sec" style={{ marginTop: 32 }}><ul className="rows"><Row to="/data" t="输赢分析">{hands.length > 0 && num(net)}</Row><Row to="/tools/ledger" t="资金记录">{summary && num(summary.totalProfit)}</Row>
        {isLoggedIn && <><Row to={`/u/${user.id}`} t="我的帖子">{profile?.post_count > 0 && <em>{profile.post_count}</em>}</Row><Row to="/likes" t="我的点赞">{profile?.like_count > 0 && <em>{profile.like_count}</em>}</Row></>}</ul></section>
      <section className="sec" style={{ marginTop: 28 }}><ul className="rows"><Row to="/tools/tableLedger" t="牌桌记账" /><Row to="/tools/equity" t="胜率计算" /></ul></section>
      <section className="sec" style={{ marginTop: 28 }}><ul className="rows"><Row to="/account" t="账号与备份" /><Row to="/about" t="关于" /></ul></section>
    </main>
  );
}
