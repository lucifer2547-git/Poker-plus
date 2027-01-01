import React from 'react';
import { usePosts } from '../../hooks/usePosts';
import PostList from '../../components/community/PostList';
import { Bar } from '../../record/ui.tsx';

export default function MyLikesPage({ onBack, onNavigate }) {
  const { posts, loading } = usePosts('all', { liked: 1 });
  return <div className="rec" style={{ paddingBottom: 48 }}><Bar title="我的点赞" onBack={onBack} /><main style={{ paddingTop: 12 }}><PostList posts={posts} loading={loading} onNavigate={onNavigate} empty="还没有点赞过帖子。" /></main></div>;
}
