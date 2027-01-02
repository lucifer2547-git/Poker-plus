import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, MessageSquareText, Plus, Spade, SquarePen, User, X } from 'lucide-react';
import { nav, usePath } from '../lib/router.ts';
import { handsOf, ls, useStore } from '../lib/store.ts';
import { PickHand } from '../record/hand.tsx';
import { currentFolder, getDraft, lastMode } from '../record/record.tsx';
import { toast } from '../record/ui.tsx';

const TABS = [['/', '牌谱', Spade, ['/', '/folders', '/folder/star']], ['/feed', '社区', MessageCircle, ['/feed']], ['/me', '我的', User, ['/me']]];
const tabOf = (path) => TABS.findIndex(([, , , all]) => all.includes(path));
export const isTab = (path) => tabOf(path) >= 0;

/** 三个栏目，名字和位置永远不变。金线滑到当前栏目 */
export default function BottomTabBar() {
  const path = usePath(), at = tabOf(path);
  return (
    <>
      <MainKey at={at} />
      <nav aria-label="主导航" className="tabbar"><div style={{ '--at': at }}>
        {TABS.map(([to, name, Icon], i) => { const on = i === at; return (
          <a key={to} href={to} aria-current={on ? 'page' : undefined} onClick={(e) => { e.preventDefault(); if (path === to) scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); else nav(to); }}>
            <Icon aria-hidden fill={on ? 'currentColor' : 'none'} />{name}</a>); })}
      </div></nav>
    </>
  );
}

/** 右下角唯一的主按钮，像备忘录的“新建”。牌谱页是纸和笔，直接开始记；社区原地换成“＋”；到“我的”沉到底栏后面。
 *  还没记过牌时带着“记一手”三个字；有没记完的牌时向左展开成两格：接着记 | 新的 */
function MainKey({ at }) {
  const s = useStore(), { user } = s, [, bump] = useState(0), [open, setOpen] = useState(false), [away, setAway] = useState(false), [pick, setPick] = useState(false), key = useRef(null), first = useRef(null), last = useRef(0);
  const feed = at === 1, draft = at === 0 && !!getDraft(), into = at === 0 ? currentFolder() : '';
  if (at < 2) last.current = feed ? 'post' : draft ? 'draft' : s.ready && !handsOf(s).length ? 'new' : 'rec'; // 沉下去的时候保持原来的形状
  useEffect(() => {
    setOpen(false); setAway(false); if (!feed) return;
    let y = scrollY, byHand = false; const touch = () => { byHand = true; }, EV = ['touchmove', 'wheel', 'keydown', 'pointerdown'];
    // 社区以看帖为主：往下看时让开，往回滑再出来。返回时页面会自己滚回原处，那不算；攒够一小段距离才算换方向，手指轻微抖动不会让它闪
    const f = () => { const d = scrollY - y; if (!byHand) { y = scrollY; } else if (scrollY < 40) { setAway(false); y = scrollY; } else if (Math.abs(d) > 12) { setAway(d > 0); if (d > 0) setOpen(false); y = scrollY; } };
    addEventListener('scroll', f, { passive: true }); EV.forEach((e) => addEventListener(e, touch, { passive: true }));
    return () => { removeEventListener('scroll', f); EV.forEach((e) => removeEventListener(e, touch)); };
  }, [feed]);
  const toggle = (e) => { const go = !open; setOpen(go); if (go && e.detail === 0) setTimeout(() => first.current?.focus(), 30); }; // 键盘打开时焦点跟进去
  const main = (e) => (feed ? toggle(e) : nav(draft ? '/play' : lastMode()));
  const talk = () => { setOpen(false); if (user) return nav('/talk'); ls.set('pp_after', '/talk'); nav('/login'); toast('登录后才能发帖'); };
  const show = at < 2 && !away, mode = last.current;
  return (
    <div className="mkey" data-open={open} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); key.current?.focus(); } }}>
      <div className="veil" aria-hidden onClick={() => setOpen(false)} />
      <div className="mkey-w">
        <div className="key-m" id="key-menu" inert={open ? undefined : ''}>
          <button ref={first} onClick={() => { setOpen(false); setPick(true); }}><Spade aria-hidden />分享一手牌</button>
          <button onClick={talk}><MessageSquareText aria-hidden />发起讨论</button>
        </div>
        {into && <span className="into" role="status"><span className="one">记到“{into}”</span><button className="ib" aria-label="不放进这个文件夹" onClick={() => { ls.set('pp_folder', null); bump((n) => n + 1); }}><X /></button></span>}
        <div className="key" data-mode={mode} data-show={show} inert={show ? undefined : ''}>
          <button ref={key} className="key-a" aria-label={feed ? (open ? '收起' : '发布') : draft ? '接着记' : '记一手'} aria-expanded={feed ? open : undefined} aria-controls={feed ? 'key-menu' : undefined} onClick={main}><span aria-hidden>{mode === 'draft' ? '接着记' : '记一手'}</span></button>
          {draft && <button className="key-b" aria-label="记新的" onClick={() => nav(lastMode())} />}
          <SquarePen className="i-pen" aria-hidden /><Plus className="i-add" aria-hidden />
        </div>
      </div>
      {pick && <PickHand onClose={() => setPick(false)} />}
    </div>
  );
}
