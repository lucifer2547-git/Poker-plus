import React from 'react';
import Waterfall from './Waterfall';

/** 双列帖子：加载时先画出卡片的形状 */
export default function PostList({ posts, loading, empty, onNavigate }) {
  if (loading && !posts.length) return <div className="feed" role="status" aria-label="加载中">{[[196, 150], [150, 196]].map((c, i) => <div key={i}>{c.map((h, k) => <div key={k} className="skel" style={{ height: h }} />)}</div>)}</div>;
  if (!posts.length) return <p className="empty" style={{ padding: '40px 20px' }}>{empty}</p>;
  return <Waterfall posts={posts} onNavigate={onNavigate} />;
}
