import React from 'react';
import UserAvatar from '../../components/community/UserAvatar';
import { useNotifications } from '../../hooks/useNotifications';
import { tr } from '../../lib/i18n.ts';
import { Bar, when } from '../../record/ui.tsx';

export default function NotificationsPage({ onBack, onNavigate }) {
  const { notifications, loading, unreadCount, markAllRead } = useNotifications();
  return (
    <main className="rec page">
      <Bar title="通知" onBack={onBack} right={unreadCount > 0 && <button className="link" onClick={markAllRead}>全部已读</button>} />
      {loading ? <div role="status" aria-label="加载中">{[0, 1, 2].map(i => <div key={i} className="skel" style={{ height: 56, marginBottom: 12 }} />)}</div>
        : !notifications.length ? <p className="empty">还没有通知</p>
        : <ul className="rows">{notifications.map(n => <li key={n.id}><button onClick={() => n.target?.id && onNavigate({ screen: 'post', params: { postId: n.target.id } })} style={{ alignItems: 'flex-start', padding: '14px 8px' }}><UserAvatar nickname={n.actor?.nickname} avatarUrl={n.actor?.avatar_url} size={36} /><span style={{ color: n.is_read ? 'var(--ink2)' : undefined }}>{n.actor?.nickname} {tr(n.message)}<small className="one">{[n.target?.title, when(new Date(n.created_at).getTime())].filter(Boolean).join('　')}</small></span>{!n.is_read && <i className="dot" style={{ position: 'static', minWidth: 8, width: 8, height: 8, padding: 0, marginTop: 8 }} role="img" aria-label="未读" />}</button></li>)}</ul>}
    </main>
  );
}
