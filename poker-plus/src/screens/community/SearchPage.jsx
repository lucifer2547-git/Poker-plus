import React, { useState, useRef, useEffect } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { toast } from '../../record/ui.tsx';
import PostList from '../../components/community/PostList';

const TYPE_TABS = [
  { id: 'all',        label: '全部' },
  { id: 'replay',     label: '牌谱' },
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
    <div className="flex flex-col min-h-screen bg-gray-800 pb-24">
      <header className="sticky top-0 z-20 bg-white px-1.5 pb-2.5" style={{ paddingTop: 'calc(6px + env(safe-area-inset-top))' }}>
        <div className="flex items-center gap-1 pr-2">
          <button aria-label="返回" onClick={onBack} className="ib"><ChevronLeft /></button>
          <div className="search flex-1 min-w-0">
            <input ref={inputRef} type="search" enterKeyHint="search" autoComplete="off" aria-label="搜索帖子或标签" value={query} onChange={e => setQuery(e.target.value)} placeholder="搜索帖子、标签…" />
            {query && <button aria-label="清空" onClick={() => { setQuery(''); inputRef.current?.focus(); }} className="w-10 h-10 -mr-3 grid place-items-center"><X size={17} aria-hidden /></button>}
          </div>
        </div>
        {searched && <div className="flex gap-2 px-2 pt-2.5">{TYPE_TABS.map(t => <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)} className={`px-4 h-10 rounded-full text-[15px] ${tab === t.id ? 'bg-gray-700 text-ink font-bold' : 'bg-gray-800 text-gray-400'}`}>{t.label}</button>)}</div>}
      </header>
      <main className="p-1.5">
        <h1 className="sr-only">搜索</h1>
        {!searched ? <p className="text-center py-16 text-gray-500 text-[15px]">输入标题、正文或标签里的字</p>
          : <PostList posts={results} loading={loading} onNavigate={onNavigate} empty={`没有找到“${query}”相关的帖子，换个词试试。`} />}
      </main>
    </div>
  );
}
