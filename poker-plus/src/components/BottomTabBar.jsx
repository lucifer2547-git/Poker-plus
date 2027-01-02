import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, MessageSquareText, Plus, Spade, User } from 'lucide-react';
import { nav, usePath } from '../lib/router.ts';
import { ls, useStore } from '../lib/store.ts';
import { PickHand } from '../record/hand.tsx';
import { toast } from '../record/ui.tsx';

const TABS = [['/', '牌谱', Spade, ['/', '/folders', '/folder/star']], ['/feed', '社区', MessageCircle, ['/feed']], ['/me', '我的', User, ['/me']]];
const tabOf = (path) => TABS.findIndex(([, , , all]) => all.includes(path));
export const isTab = (path) => tabOf(path) >= 0;

/** 三个栏目，名字和位置永远不变。金线滑到当前栏目；到了社区，“＋”从栏后面升起来 */
export default function BottomTabBar() {
  const path = usePath(), at = tabOf(path);
  return (
    <>
      <Compose on={path === '/feed'} />
      <nav aria-label="主导航" className="tabbar"><div style={{ '--at': at }}>
        {TABS.map(([to, name, Icon], i) => { const on = i === at; return (
          <a key={to} href={to} aria-current={on ? 'page' : undefined} onClick={(e) => { e.preventDefault(); if (path === to) scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); else nav(to); }}>
            <Icon aria-hidden fill={on ? 'currentColor' : 'none'} />{name}</a>); })}
      </div></nav>
    </>
  );
}

/** 社区的发布入口。往下看帖子时收起，往回滑就出来 */
function Compose({ on }) {
  const { user } = useStore(), [open, setOpen] = useState(false), [away, setAway] = useState(false), [pick, setPick] = useState(false), fab = useRef(null), first = useRef(null);
  useEffect(() => {
    setOpen(false); setAway(false); if (!on) return;
    let y = scrollY, byHand = false; const touch = () => { byHand = true; }, EV = ['touchmove', 'wheel', 'keydown', 'pointerdown'];
    // 返回时页面会自己滚回原处，那不算用户在往下看。攒够一小段距离才算换方向，手指轻微抖动不会让它闪
    const f = () => { const d = scrollY - y; if (!byHand) { y = scrollY; } else if (scrollY < 40) { setAway(false); y = scrollY; } else if (Math.abs(d) > 12) { setAway(d > 0); if (d > 0) setOpen(false); y = scrollY; } };
    addEventListener('scroll', f, { passive: true }); EV.forEach((e) => addEventListener(e, touch, { passive: true }));
    return () => { removeEventListener('scroll', f); EV.forEach((e) => removeEventListener(e, touch)); };
  }, [on]);
  const toggle = (e) => { const go = !open; setOpen(go); if (go && e.detail === 0) setTimeout(() => first.current?.focus(), 30); }; // 键盘打开时焦点跟进去
  const shut = () => { setOpen(false); fab.current?.focus(); };
  const talk = () => { setOpen(false); if (user) return nav('/talk'); ls.set('pp_after', '/talk'); nav('/login'); toast('登录后才能发帖'); };
  const show = on && !away;
  return (
    <div className="compose" data-open={open} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); shut(); } }}>
      <div className="veil" aria-hidden onClick={() => setOpen(false)} />
      <div className="fab-w">
        <div className="fab-m" id="compose-menu" inert={open ? undefined : ''}>
          <button ref={first} onClick={() => { setOpen(false); setPick(true); }}><Spade aria-hidden />分享一手牌</button>
          <button onClick={talk}><MessageSquareText aria-hidden />发起讨论</button>
        </div>
        <button ref={fab} className="fab" data-show={show} inert={show ? undefined : ''} aria-label={open ? '收起' : '发布'} aria-expanded={open} aria-controls="compose-menu" onClick={toggle}><Plus aria-hidden /></button>
      </div>
      {pick && <PickHand onClose={() => setPick(false)} />}
    </div>
  );
}
