import React, { useState } from 'react';
import { Search, Loader2, Bell, RefreshCw, Share2, MessageSquarePlus } from 'lucide-react';
import { PickHand } from '../../record/hand.tsx';
import { usePosts } from '../../hooks/usePosts';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../hooks/useNotifications';
import PostCard from '../../components/community/PostCard';
import AuthModal from '../../components/community/AuthModal';
import UserAvatar from '../../components/community/UserAvatar';

const TABS = [
  { id: 'all',        label: '全部' },
  { id: 'replay',     label: '复盘' },
  { id: 'discussion', label: '讨论' },
];

export default function CommunityFeed({ onNavigate }) {
  const { isLoggedIn, profile } = useAuth();
  const [tab, setTab]           = useState('all');
  const [showAuth, setShowAuth] = useState(false);
  const [hot, setHot] = useState(false);
  const [pick, setPick] = useState(false);
  const { posts, loading, loadingMore, hasMore, loadMore, refresh, error } = usePosts(tab, hot ? { sort: 'hot' } : {});
  const { unreadCount }         = useNotifications();

  const handleCreate = () => {
    if (!isLoggedIn) { setShowAuth(true); return; }
    onNavigate({ screen: 'create' });
  };

  return (
    <div className="flex flex-col min-h-screen bg-felt-700 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-[calc(2rem+env(safe-area-inset-top))] pb-3">
        <h1 className="text-white text-xl font-black">Poker+ 社区</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate({ screen: 'search' })}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-800 active:scale-95 transition-transform"
          >
            <Search size={16} color="#9CA3AF" />
          </button>
          {isLoggedIn && (
            <button
              onClick={() => onNavigate({ screen: 'notifications' })}
              className="relative w-9 h-9 flex items-center justify-center rounded-full bg-gray-800 active:scale-95 transition-transform"
            >
              <Bell size={16} color="#9CA3AF" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
              )}
            </button>
          )}
          {isLoggedIn && (
            <div onClick={() => onNavigate({ screen: 'settings' })}>
              <UserAvatar nickname={profile?.nickname} avatarUrl={profile?.avatar_url} size={36} />
            </div>
          )}
        </div>
      </div>

      {/* 分享入口：社区最重要的动作放在最上面 */}
      <section className="cast mx-4 mb-4">
        <h2>这手牌，换你会怎么打？</h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button className="cast-w" onClick={() => setPick(true)}><Share2 size={18} />分享一手牌</button>
          <button className="cast-g" onClick={handleCreate}><MessageSquarePlus size={18} />发起讨论</button>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 px-4 mb-3">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${
              tab === t.id
                ? 'bg-blue-600 text-white'
                : 'bg-felt-500 text-gray-400'
            }`}
          >
            {t.label}
          </button>
        ))}
        <button className="ml-auto text-sm text-felt-muted px-2 py-2" onClick={() => setHot(v => !v)}>{hot ? '最热' : '最新'} ⇅</button>
      </div>

      {/* Feed */}
      <main className="flex flex-col gap-3 px-4">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 size={28} className="text-gray-600 animate-spin" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center py-16 gap-3">
            <p className="text-gray-500 text-sm">{error}</p>
            <button
              onClick={refresh}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-gray-800 text-gray-300 text-sm active:scale-95 transition-transform"
            >
              <RefreshCw size={14} />
              重新加载
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-gray-600 text-sm">这里还没有内容，来发第一篇。</p>
          </div>
        ) : (
          posts.map(post => (
            <PostCard
              key={post.id}
              post={post}
              onClick={() => onNavigate({ screen: 'post', params: { postId: post.id } })}
              onAvatarClick={() => onNavigate({ screen: 'userProfile', params: { userId: post.user_id } })}
            />
          ))
        )}
        {hasMore && (
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="w-full py-3 text-sm text-gray-400 flex items-center justify-center gap-2 active:text-white transition-colors"
          >
            {loadingMore ? <Loader2 size={16} className="animate-spin" /> : '加载更多'}
          </button>
        )}
      </main>

      {pick && <PickHand onClose={() => setPick(false)} />}
      <AuthModal open={showAuth} onClose={() => setShowAuth(false)} onNavigate={onNavigate} />
    </div>
  );
}
