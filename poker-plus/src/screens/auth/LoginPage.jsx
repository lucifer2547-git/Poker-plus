import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import PwInput from '../../components/community/PwInput';
import { Bar } from '../../record/ui.tsx';

export default function LoginPage({ onBack, onSuccess, onGoRegister }) {
  const { signInWithEmail } = useAuth();
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false), [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); const f = e.currentTarget;
    if (!email || !password) { setError('请填写邮箱和密码'); return f.elements[email ? 'password' : 'email'].focus(); }
    setLoading(true); setError('');
    const { error: err } = await signInWithEmail(email, password);
    setLoading(false);
    if (err) { setError(err.message || '登录失败，请检查邮箱和密码'); return; }
    onSuccess?.();
  };
  return (
    <main className="rec page">
      <Bar title="" onBack={onBack} />
      <h1 className="q">登录</h1>
      <form onSubmit={submit} className="form" style={{ gap: 12 }} noValidate>
        <input className="inp" type="email" name="email" autoComplete="email" spellCheck={false} aria-label="邮箱" placeholder="邮箱" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PwInput name="password" autoComplete="current-password" placeholder="密码" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="err" role="alert">{error}</p>}
        <button type="submit" disabled={loading} className="btn pri">{loading ? '登录中…' : '登录'}</button>
        
      </form>
      <button onClick={onGoRegister} className="link c" style={{ marginTop: 20 }}>还没有账号，去注册</button><p className="mute" style={{ textAlign: 'center', marginTop: 8 }}>忘记密码请联系管理员重置</p>
    </main>
  );
}
