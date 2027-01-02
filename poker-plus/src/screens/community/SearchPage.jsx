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
    <div className="rec">
      <header className="bar"><button aria-label="返回" onClick={onBack} className="ib"><ChevronLeft /></button>
        <label className="search" style={{ marginRight: 12 }}><input ref={inputRef} type="search" autoCapitalize="none" autoCorrect="off" enterKeyHint="search" autoComplete="off" aria-label="搜索帖子或标签" value={query} onChange={e => setQuery(e.target.value)} placeholder="搜索帖子" />{query && <button aria-label="清空" onClick={() => { setQuery(''); inputRef.current?.focus(); }} className="ib" style={{ marginRight: -14 }}><X /></button>}</label></header>
      <main><h1 className="sr-only">搜索</h1>
        {searched && <div className="sub" style={{ margin: '0 20px 8px' }}>{TYPE_TABS.map(t => <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>}
        {!searched && <div className="picks" style={{ padding: '20px' }}>{['短码', '河牌', '全下', '诈唬'].map(t => <button key={t} onClick={() => setQuery(t)}>{t}</button>)}</div>}
        {searched && <PostList posts={results} loading={loading} onNavigate={onNavigate} empty={"没有找到"} />}</main>
    </div>
  );
}
