import React, { useState } from 'react';
import { MessageSquareText, Plus, Spade } from 'lucide-react';
import { nav, usePath } from '../lib/router.ts';
import { ls, useStore } from '../lib/store.ts';
import { PickHand } from '../record/hand.tsx';
import { Sheet, toast } from '../record/ui.tsx';

const LIB = ['/', '/folders', '/folder/star'];
export const isTab = (path) => [...LIB, '/feed', '/me'].includes(path);

/** 三个入口：自己的牌、社区、我。中间在社区页变成“分享” */
export default function BottomTabBar() {
  const path = usePath(), { user } = useStore(), inFeed = path === '/feed', [open, setOpen] = useState(''); // '' | menu | pick
  const talk = () => { setOpen(''); if (user) return nav('/talk'); ls.set('pp_after', '/talk'); nav('/login'); toast('登录后才能发帖'); };
  const Tab = ({ to, on, children }) => <a href={to} aria-current={on ? 'page' : undefined} onClick={(e) => { e.preventDefault(); nav(to); }}>{children}</a>;
  return (
    <>
      <nav aria-label="主导航" className="tabbar"><div>
        <Tab to="/" on={LIB.includes(path)}>牌谱</Tab>
        <button className={`mid-t ${inFeed ? 'on' : ''}`} onClick={() => (inFeed ? setOpen('menu') : nav('/feed'))}>{inFeed ? <><Plus strokeWidth={2.4} aria-hidden />分享</> : <><Spade fill="currentColor" aria-hidden />社区</>}</button>
        <Tab to="/me" on={path === '/me'}>我的</Tab>
      </div></nav>
      {open === 'menu' && <Sheet title="分享" onClose={() => setOpen('')}><div className="menu"><button onClick={() => setOpen('pick')}><Spade aria-hidden />一手牌</button><button onClick={talk}><MessageSquareText aria-hidden />发起讨论</button></div></Sheet>}
      {open === 'pick' && <PickHand onClose={() => setOpen('')} />}
    </>
  );
}
