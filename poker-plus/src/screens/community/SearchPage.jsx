import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { toast } from '../../record/ui.tsx';
import PostCard from '../../components/community/PostCard';

const TYPE_TABS = [
  { id: 'all',        label: '全部' },
  { id: 'replay',     label: '复盘' },
  { id: 'discussion', label: '讨论' },
];

export default function SearchPage({ onBack, onNavigate }) {
  const [query, setQuery]   = useState('');
  const [tab, setTab]       = useState('all');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!query.trim()) { setResults([]); setSearched(false); return; }

    setLoading(true);
    setSearched(true);

    let live = true;
    const t = setTimeout(() => api('GET', `/posts?q=${encodeURIComponent(query.trim())}${tab !== 'all' ? `&type=${tab}` : ''}`)
      .then(r => live && setResults(r.posts)).catch(e => live && (setResults([]), toast(e.message))).finally(() => live && setLoading(false)), 300);
    return () => { live = false; clearTimeout(t); };
  }, [query, tab]);

  return (
    <div className="flex flex-col min-h-screen bg-felt-700 pb-24">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 pt-[calc(2rem+env(safe-area-inset-top))] pb-3">
        <button
          onClick={onBack}
          className="w-9 h-9 flex items-center justify-center rounded-full active:scale-90 transition-transform flex-shrink-0"
        >
          <ArrowLeft size={20} color="#9CA3AF" />
        </button>

        <div className="flex-1 flex items-center bg-gray-800 rounded-full px-4 h-10">
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="搜索帖子、标签..."
            className="flex-1 bg-transparent text-white text-sm placeholder-gray-500 outline-none"
          />
          {query.length > 0 && (
            <button onClick={() => setQuery('')} className="ml-2">
              <X size={15} color="#6B7280" />
            </button>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 px-4 mb-4">
        {TYPE_TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${
              tab === t.id
                ? 'bg-blue-600 text-white'
                : 'bg-gray-800 text-gray-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Results */}
      <main className="flex flex-col gap-3 px-4">
        {!searched ? (
          <div className="text-center py-20">
            <p className="text-gray-600 text-sm">输入关键词开始搜索</p>
          </div>
        ) : loading ? (
          <div className="text-center py-16">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : results.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-gray-500 text-sm">没有找到「{query}」相关的帖子</p>
          </div>
        ) : (
          results.map(post => (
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
