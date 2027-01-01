import React from 'react';
import { ChevronRight } from 'lucide-react';
import { nav } from '../../lib/router.ts';
import { Bar } from '../../record/ui.tsx';

const APP_VERSION = '2.1.0';

export default function AboutPage({ onBack }) {
  return (
    <main className="rec page">
      <Bar title="关于" onBack={onBack} />
      <div className="lempty"><p className="logo">Poker+</p><p>记下每一手牌，分享出来一起讨论。</p></div>
      <ul className="lrows"><li><button onClick={() => nav('/feedback')}><span><b>意见反馈</b><small>遇到问题或有想法，直接写给我们</small></span><ChevronRight aria-hidden /></button></li></ul>
      <p className="mute">本产品仅供德州扑克学习与复盘使用，不涉及任何形式的赌博或金钱交易。</p>
      <p className="mute">版本 {APP_VERSION}　© 2026 Poker+</p>
    </main>
  );
}
