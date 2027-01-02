import React, { useState } from 'react';
import { api } from '../../lib/api.ts';
import { LANG } from '../../lib/i18n.ts';
import { resetPw } from '../../lib/store.ts';
import { useConfig } from '../../hooks/useContact';
import PwInput from '../../components/community/PwInput';
import { Bar } from '../../record/ui.tsx';

/** 找回密码：填邮箱，收验证码，设新密码，一页走完 */
export default function ResetPage({ onBack, onSuccess }) {
  const conf = useConfig(), [email, setEmail] = useState(''), [sent, setSent] = useState(false), [code, setCode] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const run = async (f) => { setBusy(true); setError(''); try { await f(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const submit = (e) => {
    e.preventDefault();
    if (!sent) { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('邮箱格式不正确'); return run(async () => { await api('POST', '/reset', { email, lang: LANG }); setSent(true); }); }
    if (code.length !== 6) return setError('验证码是 6 位数字');
    if (pw.length < 8 || !/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return setError('密码至少 8 位，需含字母和数字');
    run(async () => { await resetPw(email, code, pw); onSuccess?.(); });
  };
  return <main className="rec page"><Bar title="" onBack={onBack} /><h1 className="q">找回密码{sent && <small>验证码发到了 {email}</small>}</h1>
    {!conf.reset ? <p className="empty">暂时不能自助找回。{conf.contact && `请用注册邮箱写信到 ${conf.contact}。`}</p> : <form onSubmit={submit} className="form" style={{ gap: 12 }} noValidate>
      {!sent ? <input className="inp" type="email" name="email" autoComplete="email" spellCheck={false} aria-label="邮箱" placeholder="邮箱" value={email} onChange={e => setEmail(e.target.value)} />
        : <><input className="inp" inputMode="numeric" autoComplete="one-time-code" aria-label="验证码" placeholder="6 位验证码" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} /><PwInput label="新密码" name="password" autoComplete="new-password" placeholder="新密码，至少 8 位，含字母和数字" value={pw} onChange={e => setPw(e.target.value)} /></>}
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn pri" disabled={busy}>{busy ? '请稍等…' : sent ? '改好并登录' : '发送验证码'}</button>
      {sent && <button type="button" className="link c" onClick={() => { setSent(false); setCode(''); setError(''); }}>没收到，重新发送</button>}</form>}</main>;
}
