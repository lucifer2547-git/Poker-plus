import React, { useState } from 'react';
import { api } from '../../lib/api.ts';
import { Bar } from '../../record/ui.tsx';

const CATEGORIES = [['bug', '功能异常'], ['suggestion', '功能建议'], ['content', '内容举报'], ['other', '其他']];

export default function FeedbackPage({ onBack }) {
  const [category, setCategory] = useState('suggestion'), [content, setContent] = useState('');
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [error, setError] = useState('');
  const submit = async () => {
    setBusy(true); setError('');
    try { await api('POST', '/feedback', { content: `[${category}] ${content.trim()}` }); setDone(true); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  if (done) return <main className="rec page"><Bar title="意见反馈" onBack={onBack} /><p className="q">收到了，谢谢</p><button className="btn" onClick={onBack}>返回</button></main>;
  return (
    <main className="rec page">
      <Bar title="意见反馈" onBack={onBack} />
      <div className="picks" role="group" aria-label="反馈类型">{CATEGORIES.map(([v, t]) => <button key={v} aria-pressed={category === v} onClick={() => setCategory(v)}>{t}</button>)}</div>
      <label className="field" style={{ margin: "24px 0" }}><span className="sr-only">详细描述</span><textarea rows={7} maxLength={500} placeholder="问题或想法" value={content} onChange={(e) => setContent(e.target.value)} />{content && content.trim().length < 10 ? <small>至少 10 个字</small> : content.length > 400 && <small>{content.length}/500</small>}</label>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn pri" disabled={busy || content.trim().length < 10} onClick={submit}>{busy ? '提交中…' : '提交'}</button>
    </main>
  );
}
