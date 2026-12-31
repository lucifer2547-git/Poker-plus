import React, { useState } from 'react';
import { MessageSquareText, Plus, Spade } from 'lucide-react';
import { nav, usePath } from '../lib/router.ts';
import { ls, useStore } from '../lib/store.ts';
import { PickHand } from '../record/hand.tsx';
import { Sheet, toast } from '../record/ui.tsx';

const TABS = [{ to: '/', label: '记录' }, { to: '/tools', label: '工具' }, { to: '/feed', label: '社区', center: true }, { to: '/data', label: '分析' }, { to: '/me', label: '我的' }];
export const isTab = (path) => TABS.some(t => t.to === path);

export default function BottomTabBar() {
  const path = usePath(), { user } = useStore(), inFeed = path === '/feed';
  const [open, setOpen] = useState(''); // '' | menu | pick
  const talk = () => { setOpen(''); if (user) return nav('/talk'); ls.set('pp_after', '/talk'); nav('/login'); toast('登录后才能发帖'); };
  return (
    <>
      <nav aria-label="主导航" className="fixed bottom-0 left-0 right-0 z-40 max-w-md mx-auto bg-white border-t border-gray-700" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-center h-[54px]">
          {TABS.map(({ to, label, center }) => {
            const on = path === to;
            if (center) return (
              <button key={to} onClick={() => (inFeed ? setOpen('menu') : nav(to))} aria-label={inFeed ? '发布' : '社区'} className="flex-1 flex justify-center">
                <span className="h-[40px] min-w-[64px] px-3 whitespace-nowrap shrink-0 rounded-[13px] bg-red-500 text-white font-bold text-[15px] flex items-center justify-center gap-1 active:scale-95 transition-transform" style={{ background: '#ff2442' }}>
                  {inFeed ? <><Plus size={20} strokeWidth={3} />分享</> : <><Spade size={16} fill="currentColor" />社区</>}
                </span>
              </button>
            );
            return <a key={to} href={to} aria-current={on ? 'page' : undefined} onClick={(e) => { e.preventDefault(); if (!on) nav(to); }} className={`flex-1 h-full flex items-center justify-center text-[16px] ${on ? 'text-ink font-bold' : 'text-gray-500'}`}>{label}</a>;
          })}
        </div>
      </nav>
      {open === 'menu' && (
        <Sheet title="发布" onClose={() => setOpen('')}>
          <div className="pub">
            <button onClick={() => setOpen('pick')}><Spade fill="currentColor" /><span><b>分享一手牌</b><small>选到哪条街，后面让大家讨论</small></span></button>
            <button onClick={talk}><MessageSquareText /><span><b>发起讨论</b><small>不带牌谱，聊策略聊心态</small></span></button>
          </div>
        </Sheet>
      )}
      {open === 'pick' && <PickHand onClose={() => setOpen('')} />}
    </>
  );
}
