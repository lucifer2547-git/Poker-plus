import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.ts';
import { isBack } from '../lib/router.ts';
import { useAuth } from '../contexts/AuthContext';

const cache = new Map();
/** 删帖后从缓存里去掉 */
export const dropPost = (id) => cache.forEach(c => { c.posts = c.posts.filter(p => p.id !== id); });

/** 拉黑或举报后，缓存的列表全部作废 */
export const dropAll = () => cache.clear();

/** 帖子列表。type: all | replay | discussion；extra: 附加查询，如 { sort: 'hot' }、{ user: id }、{ liked: 1 }、{ q: '…' } */
export function usePosts(type = 'all', extra = {}) {
  const { user } = useAuth();
  const query = new URLSearchParams({ ...(type !== 'all' && { type }), ...extra }).toString(), key = `${user?.id}|${query}`;
  const [old] = useState(() => (isBack() ? cache.get(key) : null)); // 从帖子返回：直接用刚才的列表，位置不变
  const [posts, setPosts] = useState(old?.posts ?? []);
  const [loading, setLoading] = useState(!old);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(old?.more ?? false);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError(null);
    try { const r = await api('GET', `/posts?${query}`); setPosts(r.posts); setHasMore(r.more); }
    catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [query, user?.id]);
  const first = useRef(!!old);
  useEffect(() => {
    if (!first.current) { refresh(); return; }
    first.current = false; // 只更新点赞数等，不插入新帖，避免列表跳动
    api('GET', `/posts?${query}`).then(r => { const m = new Map(r.posts.map(p => [p.id, p])); setPosts(ps => ps.map(p => m.get(p.id) ?? p)); }).catch(() => {});
  }, [refresh]);
  useEffect(() => { if (!loading && !error) cache.set(key, { posts, more: hasMore }); }, [posts, hasMore, loading]);

  const loadMore = async () => {
    if (!hasMore || loadingMore) return; setLoadingMore(true);
    try { const r = await api('GET', `/posts?${query}&before=${posts[posts.length - 1].created}`); setPosts(p => [...p, ...r.posts]); setHasMore(r.more); }
    catch (e) { setError(e.message); } finally { setLoadingMore(false); }
  };
  return { posts, loading, loadingMore, hasMore, loadMore, refresh, error };
}
