import React from 'react';
import PostCard, { coverHeight } from './PostCard';

/** 双列瀑布流：每张卡片放进当前较矮的一列 */
export default function Waterfall({ posts, onNavigate }) {
  const cols = [[], []], h = [0, 0];
  for (const p of posts) { const i = h[0] <= h[1] ? 0 : 1; cols[i].push(p); h[i] += coverHeight(p) + (p.title.length > 12 ? 98 : 76); }
  return (
    <div className="grid grid-cols-2 gap-1.5 items-start">
      {cols.map((c, i) => <div key={i} className="flex flex-col gap-1.5 min-w-0">{c.map(p => <PostCard key={p.id} post={p} onClick={() => onNavigate({ screen: 'post', params: { postId: p.id } })} onAvatarClick={() => onNavigate({ screen: 'userProfile', params: { userId: p.user_id } })} />)}</div>)}
    </div>
  );
}
