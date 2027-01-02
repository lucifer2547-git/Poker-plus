import React, { useState } from 'react';
import { MessageCircle, Spade, User } from 'lucide-react';
import { nav, usePath } from '../lib/router.ts';
import { ls, useStore } from '../lib/store.ts';
import { PickHand } from '../record/hand.tsx';
import { toast } from '../record/ui.tsx';

const TABS = [['/', '牌谱', Spade, ['/', '/folders', '/folder/star']], ['/feed', '社区', MessageCircle, ['/feed']], ['/me', '我的', User, ['/me']]];
export const isTab = (path) => TABS.some(([, , , all]) => all.includes(path));

/** 三个栏目，名字和位置永远不变。选中的图标实心、字变亮、顶上压一段金线 */
export default function BottomTabBar() {
  const path = usePath();
  return (
    <nav aria-label="主导航" className="tabbar"><div>
      {TABS.map(([to, name, Icon, all]) => { const on = all.includes(path); return (
        <a key={to} href={to} aria-current={on ? 'page' : undefined} onClick={(e) => { e.preventDefault(); if (path === to) scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); else nav(to); }}>
          <Icon aria-hidden fill={on ? 'currentColor' : 'none'} />{name}</a>); })}
    </div></nav>
  );
}

/** 社区的主操作，和牌谱页的“记一手”在同一个位置 */
export function ShareCta() {
  const { user } = useStore(), [pick, setPick] = useState(false);
  const talk = () => { if (user) return nav('/talk'); ls.set('pp_after', '/talk'); nav('/login'); toast('登录后才能发帖'); };
  return <div className="foot cta"><div className="two"><button className="btn pri" onClick={() => setPick(true)}>分享一手牌</button><button className="btn" onClick={talk}>发起讨论</button></div>
    {pick && <PickHand onClose={() => setPick(false)} />}</div>;
}
