import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import { useAuth } from '../contexts/AuthContext';

/** 帖子列表。type: all | replay | discussion；extra: 附加查询，如 { sort: 'hot' }、{ user: id }、{ liked: 1 }、{ q: '…' } */
export function usePosts(type = 'all', extra = {}) {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(null);
  const query = new URLSearchParams({ ...(type !== 'all' && { type }), ...extra }).toString();

  const refresh = useCallback(async () => {
    setLoading(true); setError(null);
    try { const r = await api('GET', `/posts?${query}`); setPosts(r.posts); setHasMore(r.more); }
    catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [query, user?.id]);
  useEffect(() => { refresh(); }, [refresh]);

  const loadMore = async () => {
    if (!hasMore || loadingMore) return; setLoadingMore(true);
    try { const r = await api('GET', `/posts?${query}&before=${posts[posts.length - 1].created}`); setPosts(p => [...p, ...r.posts]); setHasMore(r.more); }
    catch (e) { setError(e.message); } finally { setLoadingMore(false); }
  };
  return { posts, loading, loadingMore, hasMore, loadMore, refresh, error };
}
