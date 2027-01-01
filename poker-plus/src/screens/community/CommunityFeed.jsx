import React, { useEffect, useState } from 'react';
import { Bell, Loader2, RefreshCw, Search } from 'lucide-react';
import { usePosts } from '../../hooks/usePosts';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../hooks/useNotifications';
import { isBack } from '../../lib/router.ts';
import PostList from '../../components/community/PostList';

const KINDS = [['all', '全部'], ['replay', '牌谱'], ['discussion', '讨论']];

let last = { hot: false, kind: 'all' };
export default function CommunityFeed({ onNavigate }) {
  const { isLoggedIn } = useAuth();
  const [hot, setHot] = useState(() => isBack() && last.hot);
  const [kind, setKind] = useState(() => (isBack() ? last.kind : 'all'));
  last = { hot, kind };
  const { posts, loading, loadingMore, hasMore, loadMore, refresh, error } = usePosts(kind, hot ? { sort: 'hot' } : {});
  const { unreadCount } = useNotifications();
  // 快到底时自动加载下一页
  useEffect(() => {
    const f = () => { if (hasMore && !loadingMore && innerHeight + scrollY > document.body.scrollHeight - 700) loadMore(); };
    addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  });
  return (
    <div className="flex flex-col min-h-screen bg-gray-800 pb-24">
      <header className="sticky top-0 z-20 bg-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="flex items-center h-[50px] px-2">
          <button aria-label={unreadCount > 0 ? `通知，${unreadCount} 条未读` : '通知'} onClick={() => onNavigate({ screen: isLoggedIn ? 'notifications' : 'login' })} className="relative w-11 h-11 flex items-center justify-center">
            <Bell size={22} />{unreadCount > 0 && <span className="absolute top-1.5 right-1 min-w-[17px] h-[17px] px-1 rounded-full text-white text-[11px] leading-[17px] text-center bg-brand">{unreadCount}</span>}
          </button>
          <div className="flex-1 flex justify-center gap-3" role="group" aria-label="排序">
            {[[false, '最新'], [true, '最热']].map(([k, t]) => <button key={t} aria-pressed={hot === k} onClick={() => setHot(k)} className={`utab px-3 ${hot === k ? 'on' : ''}`}>{t}</button>)}
          </div>
          <button aria-label="搜索" onClick={() => onNavigate({ screen: 'search' })} className="w-11 h-11 flex items-center justify-center"><Search size={22} /></button>
        </div>
        <div className="flex gap-2 px-3 pb-2">
          {KINDS.map(([k, t]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={`px-4 h-10 rounded-full text-[15px] ${kind === k ? 'bg-gray-700 text-ink font-bold' : 'bg-gray-800 text-gray-400'}`}>{t}</button>)}
        </div>
      </header>
      <main className="p-1.5">
        <h1 className="sr-only">社区</h1>
        {error && !posts.length ? <div className="flex flex-col items-center py-16 gap-3"><p className="text-gray-500 text-sm">{error}</p><button onClick={refresh} className="flex items-center gap-1.5 px-5 h-11 rounded-full bg-white text-[15px]"><RefreshCw size={14} />重新加载</button></div>
          : <PostList posts={posts} loading={loading} onNavigate={onNavigate} empty="这里还没有内容，点下面的“分享”来发第一篇。" />}
        {loadingMore && <div className="flex justify-center py-4"><Loader2 size={18} className="text-gray-600 animate-spin" /></div>}
      </main>
    </div>
  );
}
