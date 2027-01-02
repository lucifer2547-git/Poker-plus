import React, { useEffect, useState } from 'react';
import { api, ask } from '../../lib/api.ts';
import { dropAll } from '../../hooks/usePosts';
import { Bar, toast, when } from '../../record/ui.tsx';

const KIND = { post: '帖子', comment: '评论', user: '用户' };
const WHY = { gambling_recruitment: '赌博招募', spam: '垃圾广告', harassment: '骚扰攻击', inappropriate: '不当内容', other: '其他' };

/** 管理员看举报。放行、删除、停用账号，处理完这一条就消失 */
export default function AdminPage({ onBack, onNavigate }) {
  const [d, setD] = useState(null), [error, setError] = useState(''), [tab, setTab] = useState('reports');
  const load = () => api('GET', '/admin').then(setD).catch(e => setError(e.message));
  useEffect(() => { load(); }, []);
  const act = async (r, action, q) => {
    if (q && !ask(q)) return;
    try { await api('POST', '/admin', { type: r.type, id: r.id, action }); dropAll(); toast('已处理'); load(); } catch (e) { toast(e.message); }
  };
  return <main className="rec page"><Bar title="处理举报" onBack={onBack} />
    {error ? <p className="empty">{error}</p> : d && <>
      <div className="sub" style={{ margin: '0 0 8px' }}>{[['reports', `举报 ${d.reports.length}`], ['feedback', `反馈 ${d.feedback.length}`]].map(([k, t]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === 'reports' ? (!d.reports.length ? <p className="empty">没有待处理的举报</p> : d.reports.map(r => <section key={r.type + r.id} className="adm">
        <p className="mute">{KIND[r.type]}　{r.user.nickname}　{r.count} 人举报　{when(r.created)}{r.hidden && '　已自动隐藏'}</p>
        {r.title && <h2>{r.title}</h2>}{r.body && <p>{r.body}</p>}
        <p className="mute">{r.reasons.map(x => WHY[x] ?? x).join('、')}{r.details && `：${r.details}`}</p>
        <div className="adm-a"><button onClick={() => act(r, 'keep')}>没问题</button>{r.type !== 'user' && <button onClick={() => act(r, 'remove', '删除这条内容？')}>删除</button>}<button className="down" onClick={() => act(r, 'ban', `停用 ${r.user.nickname}？他的帖子和评论会全部删除，不能再登录。`)}>停用账号</button>{r.post && <button onClick={() => onNavigate({ screen: 'post', params: { postId: r.post } })}>查看</button>}</div></section>))
        : !d.feedback.length ? <p className="empty">还没有反馈</p> : d.feedback.map(f => <section key={f.id} className="adm"><p>{f.content}</p><p className="mute">{f.email ?? '未登录'}　{when(f.created)}</p></section>)}</>}
  </main>;
}
