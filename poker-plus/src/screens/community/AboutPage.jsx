import React from 'react';
import { Bar } from '../../record/ui.tsx';

const APP_VERSION = '3.0.0';
export default function AboutPage({ onBack }) {
  return <main className="rec page"><Bar title="" onBack={onBack} /><h1 className="logo" style={{ fontSize: 56, margin: '40px 0 16px' }}>Poker+</h1><p>记下每一手牌，分享出来一起讨论。</p><p className="mute" style={{ marginTop: 40 }}>仅供德州扑克学习与复盘使用，不涉及任何形式的赌博或金钱交易。</p><p className="mute" style={{ marginTop: 12 }}>版本 {APP_VERSION}　© 2026 Poker+</p></main>;
}
