import React from 'react';
import { ArrowLeft, Loader2, Heart } from 'lucide-react';
import { usePosts } from '../../hooks/usePosts';
import PostCard from '../../components/community/PostCard';

export default function MyLikesPage({ onBack, onNavigate }) {
  const { posts, loading } = usePosts('all', { liked: 1 });

  return (
    <div className="flex flex-col min-h-screen bg-felt-700 pb-24">
      <div className="flex items-center gap-3 px-3 pt-[calc(2rem+env(safe-area-inset-top))] pb-4">
        <button onClick={onBack} className="w-9 h-9 flex items-center justify-center rounded-full active:scale-90 transition-transform">
          <ArrowLeft size={20} color="#9CA3AF" />
        </button>
        <h1 className="text-white text-lg font-bold">我的点赞</h1>
      </div>

      <main className="flex flex-col gap-3 px-4">
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 size={28} className="text-gray-600 animate-spin" />
          </div>
        ) : posts.length === 0 ? (
          <div className="flex flex-col items-center py-24 gap-3">
            <Heart size={40} color="#374151" />
            <p className="text-gray-600 text-sm">还没有点赞过任何帖子</p>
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
      </main>
    </div>
  );
}
