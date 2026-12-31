import React from 'react';
import { BookOpen, Calculator, Spade, BarChart2, User } from 'lucide-react';
import { nav, usePath } from '../lib/router.ts';

const TABS = [
  { to: '/',       label: '记录', Icon: BookOpen },
  { to: '/tools',  label: '工具', Icon: Calculator },
  { to: '/feed',   label: '社区', Icon: Spade, center: true },
  { to: '/data',   label: '分析', Icon: BarChart2 },
  { to: '/me',     label: '我的', Icon: User },
];
export const isTab = (path) => TABS.some(t => t.to === path);

export default function BottomTabBar() {
  const path = usePath();
  return (
    <nav aria-label="主导航" className="fixed bottom-0 left-0 right-0 z-40 max-w-md mx-auto bg-[#15171a] border-t border-white/5" style={{ height: 'calc(64px + env(safe-area-inset-bottom))' }}>
      <div className="flex items-center justify-around h-16 px-1">
        {TABS.map(({ to, label, Icon, center }) => {
          const on = path === to;
          return (
            <a key={to} href={to} aria-current={on ? 'page' : undefined} onClick={(e) => { e.preventDefault(); if (!on) nav(to); }}
              className={`flex flex-col items-center justify-end gap-1 flex-1 h-full pb-2 text-[11px] leading-none active:scale-95 transition-transform ${on ? 'text-white font-bold' : center ? 'text-gray-200 font-bold' : 'text-gray-500'}`}>
              {center
                ? <span className={`w-[58px] h-[58px] -mt-8 rounded-full flex items-center justify-center border-4 border-[#15171a] text-white bg-gradient-to-b ${on ? 'from-[#ff5a4d] to-[#c81e1e]' : 'from-[#ef4444] to-[#b91c1c]'}`} style={{ boxShadow: '0 6px 22px rgba(239,68,68,.45)' }}><Icon size={26} fill="currentColor" strokeWidth={2} /></span>
                : <Icon size={23} strokeWidth={on ? 2.4 : 1.8} color={on ? '#60a5fa' : '#8b929c'} />}
              <span>{label}</span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
