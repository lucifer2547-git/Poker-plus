import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api.ts';
import { dropAll } from '../../hooks/usePosts';
import UserAvatar from '../../components/community/UserAvatar';
import { Bar, toast } from '../../record/ui.tsx';

export default function BlocksPage({ onBack }) {
  const [users, setUsers] = useState(null), [error, setError] = useState('');
  useEffect(() => { api('GET', '/blocks').then(r => setUsers(r.users ?? [])).catch(e => setError(e.message)); }, []);
  const free = async (u) => { try { await api('POST', '/blocks', { id: u.id, on: false }); dropAll(); setUsers(x => x.filter(y => y.id !== u.id)); toast(`已解除 ${u.nickname}`); } catch (e) { toast(e.message); } };
  return <main className="rec page"><Bar title="黑名单" onBack={onBack} />
    {error ? <p className="empty">{error}</p> : users && !users.length ? <p className="empty">没有拉黑任何人</p>
      : <ul className="rows">{(users ?? []).map(u => <li key={u.id} className="urow"><UserAvatar nickname={u.nickname} avatarUrl={u.avatar_url} size={40} /><span className="one">{u.nickname}</span><button className="link" onClick={() => free(u)}>解除</button></li>)}</ul>}</main>;
}
