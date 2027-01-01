import React from 'react';
import Waterfall from './Waterfall';

/** 双列帖子：加载时先画出卡片的形状 */
export default function PostList({ posts, loading, empty, onNavigate }) {
  if (loading && !posts.length) return <div className="grid grid-cols-2 gap-1.5" role="status" aria-label="加载中">{[232, 200, 200, 232].map((h, i) => <div key={i} className="skel" style={{ height: h + 76 }} />)}</div>;
  if (!posts.length) return <div className="text-center py-16 px-6 text-gray-500 text-[15px]">{empty}</div>;
  return <Waterfall posts={posts} onNavigate={onNavigate} />;
}
