import React from 'react';
import { usePosts } from '../../hooks/usePosts';
import PostList from '../../components/community/PostList';
import { Bar } from '../../record/ui.tsx';

export default function MyLikesPage({ onBack, onNavigate }) {
  const { posts, loading } = usePosts('all', { liked: 1 });
  return (
    <div className="flex flex-col min-h-screen bg-gray-800 pb-24">
      <Bar title="我的点赞" onBack={onBack} />
      <main className="p-1.5"><PostList posts={posts} loading={loading} onNavigate={onNavigate} empty="还没有点赞过帖子，去社区看到好牌点个赞，会收在这里。" /></main>
    </div>
  );
}
