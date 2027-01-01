import React from 'react';
import { useUserPosts } from '../../hooks/useUserPosts';
import UserAvatar from '../../components/community/UserAvatar';
import PostList from '../../components/community/PostList';
import { Bar } from '../../record/ui.tsx';

export default function UserProfile({ userId, onBack, onNavigate }) {
  const { profile, posts, loading } = useUserPosts(userId);
  return (
    <div className="flex flex-col min-h-screen bg-gray-800 pb-24">
      <Bar title={profile?.nickname || '用户主页'} onBack={onBack} />
      {profile && <section className="bg-white flex items-center gap-4 px-4 pt-2 pb-5">
        <UserAvatar nickname={profile.nickname} avatarUrl={profile.avatar_url} size={64} />
        <div className="min-w-0"><p className="text-[15px] leading-relaxed break-words">{profile.bio || '还没写简介'}</p><p className="text-gray-500 text-[14px]">{profile.post_count ?? posts.length} 篇帖子</p></div>
      </section>}
      <main className="p-1.5"><PostList posts={posts} loading={loading} onNavigate={onNavigate} empty="还没有发过帖子" /></main>
    </div>
  );
}
