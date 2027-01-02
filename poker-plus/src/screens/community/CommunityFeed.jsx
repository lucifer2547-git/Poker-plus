import React, { useEffect, useState } from 'react';
import { Bell, Search } from 'lucide-react';
import { usePosts } from '../../hooks/usePosts';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../hooks/useNotifications';
import { isBack } from '../../lib/router.ts';
import PostList from '../../components/community/PostList';

let last = false;
export default function CommunityFeed({ onNavigate }) {
  const { isLoggedIn } = useAuth(), { unreadCount } = useNotifications();
  const [hot, setHot] = useState(() => isBack() && last); last = hot;
  const { posts, loading, loadingMore, hasMore, loadMore, refresh, error } = usePosts('all', hot ? { sort: 'hot' } : {});
  // 快到底时自动加载下一页
  useEffect(() => {
    const f = () => { if (hasMore && !loadingMore && innerHeight + scrollY > document.body.scrollHeight - 700) loadMore(); };
    addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  });
  return (
    <div className="rec feed-p">
      <header className="feed-h"><div className="ltabs" role="group" aria-label="排序">{[[false, '最新'], [true, '最热']].map(([k, t]) => <button key={t} aria-pressed={hot === k} onClick={() => setHot(k)}>{t}</button>)}</div>
        <button className="ib" aria-label="搜索" onClick={() => onNavigate({ screen: 'search' })}><Search /></button>
        <button className="ib" style={{ position: 'relative' }} aria-label={unreadCount > 0 ? `通知，${unreadCount} 条未读` : '通知'} onClick={() => onNavigate({ screen: isLoggedIn ? 'notifications' : 'login' })}><Bell />{unreadCount > 0 && <span className="dot">{unreadCount}</span>}</button></header>
      <main><h1 className="sr-only">社区</h1>
        {error && !posts.length ? <div className="empty" style={{ padding: '40px 20px' }}><p>{error}</p><button className="link" style={{ marginLeft: -8 }} onClick={refresh}>重新加载</button></div>
          : <PostList posts={posts} loading={loading} onNavigate={onNavigate} empty="还没有人分享" />}
        {!hasMore && posts.some(p => p.user_id.startsWith('sample-user-')) && <p className="mute feed-n">内测中，部分帖子是测试内容</p>}
      </main>
    </div>
  );
}
