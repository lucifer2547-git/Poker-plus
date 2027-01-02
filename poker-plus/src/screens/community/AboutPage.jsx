import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Bar } from '../../record/ui.tsx';
import { nav } from '../../lib/router.ts';
import { LANG, setLang } from '../../lib/i18n.ts';
import { useContact } from '../../hooks/useContact';

const APP_VERSION = __VERSION__;
export default function AboutPage({ onBack }) {
  const mail = useContact(), Row = ({ t, to, href }) => <li><button onClick={() => (href ? (location.href = href) : nav(to))}><span>{t}</span>{href ? <em>{mail}</em> : <ChevronRight aria-hidden />}</button></li>;
  return <main className="rec page"><Bar title="" onBack={onBack} /><h1 className="logo" style={{ fontSize: 56, margin: '40px 0 16px' }}>Poker+</h1><p className="mute" style={{ marginTop: 40 }}>仅供德州扑克学习与复盘使用，不涉及任何形式的赌博或金钱交易。</p><p className="mute" style={{ marginTop: 12 }}>版本 {APP_VERSION}　© 2026 Poker+</p>
    <ul className="rows" style={{ marginTop: 32 }}><li><button onClick={() => setLang(LANG === 'zh' ? 'en' : 'zh')}><span>语言</span><em className="txt">{LANG === 'zh' ? 'English' : '中文##lang'}</em></button></li><Row t="用户协议" to="/terms" /><Row t="隐私政策" to="/privacy" />{mail && <Row t="联系我们" href={`mailto:${mail}`} />}</ul></main>;
}
