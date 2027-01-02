import React from 'react';
import { agree, legal } from '../../lib/legal.ts';
import { nav } from '../../lib/router.ts';
import { Bar } from '../../record/ui.tsx';

export default function LegalPage({ kind, onBack }) {
  const d = legal(kind);
  return <main className="rec page"><Bar title="" onBack={onBack} /><article className="legal"><h1>{d.title}</h1><p className="mute">{d.date}</p>{d.body.map(([h, ps]) => <section key={h}><h2>{h}</h2>{ps.map((p, i) => <p key={i}>{p}</p>)}</section>)}</article></main>;
}
/** 注册前的同意说明 */
export function Agree() {
  const A = ({ to, t }) => <a href={to} onClick={(e) => { e.preventDefault(); nav(to); }}>{t}</a>;
  return <p className="mute agree">{agree.a}<A to="/terms" t={agree.terms} />{agree.and}<A to="/privacy" t={agree.privacy} />{agree.end}</p>;
}
