import React from 'react';
import { useUserPosts } from '../../hooks/useUserPosts';
import UserAvatar from '../../components/community/UserAvatar';
import PostList from '../../components/community/PostList';
import { Bar } from '../../record/ui.tsx';

export default function UserProfile({ userId, onBack, onNavigate }) {
  const { profile, posts, loading } = useUserPosts(userId);
  return (
    <div className="rec" style={{ paddingBottom: 48 }}><Bar title="" onBack={onBack} />
      <main>{profile && <section style={{ padding: '4px 20px 32px' }}><div className="me-h" style={{ margin: 0 }}><UserAvatar nickname={profile.nickname} avatarUrl={profile.avatar_url} size={60} /><span><h1><b>{profile.nickname}</b></h1><small>{profile.post_count ?? posts.length} 篇帖子</small></span></div>{profile.bio && <p style={{ marginTop: 20, lineHeight: 1.75 }}>{profile.bio}</p>}</section>}
        <PostList posts={posts} loading={loading} onNavigate={onNavigate} empty="还没有发过帖子。" /></main></div>
  );
}
