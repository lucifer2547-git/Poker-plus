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
      <div><h1 className="auth-t">欢迎回来</h1><p className="mute">牌谱会自动备份，换手机也能找回</p></div>
      <form onSubmit={submit} className="lform" noValidate>
        <input className="inp" type="email" name="email" autoComplete="email" spellCheck={false} aria-label="邮箱" placeholder="邮箱" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PwInput name="password" autoComplete="current-password" placeholder="密码" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="err" role="alert">{error}</p>}
        <button type="submit" disabled={loading} className="btn pri">{loading ? '登录中…' : '登录'}</button>
        <p className="mute tiny">忘记密码请联系管理员重置</p>
      </form>
      <button onClick={onGoRegister} className="link c">还没有账号，去注册</button>
    </main>
  );
}
