import React from 'react';
import { Heart, MessageCircle, MessageSquare, Eye } from 'lucide-react';
import { useNotifications } from '../../hooks/useNotifications';
import UserAvatar from '../../components/community/UserAvatar';
import { Bar } from '../../record/ui.tsx';

function relativeTime(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return '刚刚';
  if (m < 60) return `${m}分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}小时前`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}天前`;
  return new Date(iso).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
}

const TYPE_ICON = {
  like_post:    <Heart size={14} className="text-red-400" fill="currentColor" />,
  like_comment: <Heart size={14} className="text-red-400" fill="currentColor" />,
  comment:      <MessageCircle size={14} className="text-blue-400" />,
  reveal:       <Eye size={14} className="text-brand" />,
  reply:        <MessageSquare size={14} className="text-emerald-400" />,
};

export default function NotificationsPage({ onBack, onNavigate }) {
  const { notifications, loading, unreadCount, markAllRead } = useNotifications();

  return (
    <main className="rec flex flex-col min-h-screen pb-24">
      <Bar title="通知" onBack={onBack} right={unreadCount > 0 && <button className="link" onClick={markAllRead}>全部已读</button>} />
      <div className="flex flex-col">
        {loading ? <div className="px-4" role="status" aria-label="加载中">{[0, 1, 2].map(i => <div key={i} className="skel h-16 mb-3" style={{ backgroundColor: '#f5f5f7' }} />)}</div>
        : notifications.length === 0 ? <p className="text-center py-20 px-6 text-gray-500 text-[15px]">还没有通知。有人点赞、评论你的帖子，会出现在这里。</p>
        : (
          notifications.map(n => (
            <button
              key={n.id}
              onClick={() => n.target?.id && onNavigate({ screen: 'post', params: { postId: n.target.id } })}
              className={`flex items-start gap-3 px-4 py-4 border-b border-gray-800 active:bg-gray-800 transition-colors text-left ${
                !n.is_read ? 'bg-gray-800/40' : ''
              }`}
            >
              {/* Avatar + type icon */}
              <div className="relative flex-shrink-0">
                <UserAvatar nickname={n.actor?.nickname} avatarUrl={n.actor?.avatar_url} size={40} />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-gray-900 rounded-full flex items-center justify-center">
                  {TYPE_ICON[n.type] || <MessageCircle size={12} className="text-gray-400" />}
                </span>
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className="text-ink text-[15px] leading-snug">
                  <span className="font-bold">{n.actor?.nickname}</span>
                  {' '}
                  <span className="text-gray-300">{n.message}</span>
                </p>
                {n.target?.title && (
                  <p className="text-gray-500 text-[13px] mt-0.5 truncate">{n.target.title}</p>
                )}
                <p className="text-gray-500 text-xs mt-1">{relativeTime(n.created_at)}</p>
              </div>

              {/* Unread dot */}
              {!n.is_read && (
                <span className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0 mt-1.5" role="img" aria-label="未读" />
              )}
            </button>
          ))
        )}
      </div>
    </main>
  );
}
