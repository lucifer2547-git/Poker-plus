import React, { useState } from 'react';
import { Shuffle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import PwInput from '../../components/community/PwInput';
import { Bar } from '../../record/ui.tsx';

const TERMS = ['River', 'Flop', 'Turn', 'Bluff', 'Check', 'Fold', 'Raise', 'Call', 'Bet', 'Pot', 'Equity', 'GTO', 'Nuts', 'Button', 'Stack', 'Range'];
const randomNickname = () => `${TERMS[Math.floor(Math.random() * TERMS.length)]}_${Math.floor(Math.random() * 9000) + 1000}`;

export default function RegisterPage({ onBack, onSuccess, onGoLogin }) {
  const { signUpWithEmail } = useAuth();
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [nickname, setNickname] = useState(randomNickname);
  const [loading, setLoading] = useState(false), [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); const f = e.currentTarget, bad = (n, t) => { setError(t); f.elements[n].focus(); };
    if (!nickname.trim()) return bad('nickname', '请填写昵称');
    if (!email) return bad('email', '请填写邮箱');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('email', '邮箱格式不正确');
    if (password.length < 8) return bad('password', '密码至少 8 位');
    if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) return bad('password', '密码需包含字母和数字');
    setLoading(true); setError('');
    const { error: err } = await signUpWithEmail(email, password, nickname);
    setLoading(false);
    if (err) { setError(err.message || '注册失败，请稍后重试'); return; }
    onSuccess?.();
  };
  return (
    <main className="rec page">
      <Bar title="" onBack={onBack} />
      <div><h1 className="auth-t">创建账号</h1><p className="mute">牌谱自动备份，还能发帖和评论</p></div>
      <form onSubmit={submit} className="lform" noValidate>
        <div className="relative">
          <input className="inp pr-12" name="nickname" autoComplete="nickname" spellCheck={false} aria-label="昵称" placeholder="昵称" maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} />
          <button type="button" aria-label="换一个随机昵称" onClick={() => setNickname(randomNickname())} className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 grid place-items-center text-gray-500"><Shuffle aria-hidden /></button>
        </div>
        <input className="inp" type="email" name="email" autoComplete="email" spellCheck={false} aria-label="邮箱" placeholder="邮箱" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PwInput name="password" autoComplete="new-password" placeholder="密码，至少 8 位，要有字母和数字" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="err" role="alert">{error}</p>}
        <button type="submit" disabled={loading} className="btn pri">{loading ? '注册中…' : '注册'}</button>
      </form>
      <button onClick={onGoLogin} className="link c">已有账号，去登录</button>
    </main>
  );
}
