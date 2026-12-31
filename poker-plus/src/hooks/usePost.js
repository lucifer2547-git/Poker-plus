import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import { dropPost } from './usePosts';
import { useAuth } from '../contexts/AuthContext';

const thread = (list) => list.filter(c => !c.parent_id).map(c => ({ ...c, replies: list.filter(r => r.parent_id === c.id) }));

/** 单篇帖子：正文、楼中楼评论、投票 */
export function usePost(postId) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const load = useCallback(async () => {
    try { setData(await api('GET', `/posts/${postId}`)); setError(null); } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [postId, user?.id]);
  useEffect(() => { setLoading(true); load(); }, [load]);
  return {
    post: data?.post ?? null, comments: data ? thread(data.comments) : [], vote: data?.vote ?? { mine: null, counts: {} }, loading, error, refresh: load,
    castVote: async (choice) => { const r = await api('POST', `/posts/${postId}/vote`, { choice }); setData(d => ({ ...d, vote: r.vote })); },
    reveal: async () => { const r = await api('POST', `/posts/${postId}/reveal`); setData(d => ({ ...d, post: r.post })); },
    addComment: async (content, replyTo) => { await api('POST', `/posts/${postId}/comments`, { content, reply_to: replyTo }); await load(); },
    deleteComment: async (id) => { await api('DELETE', `/comments/${id}`); await load(); },
    deletePost: async () => { await api('DELETE', `/posts/${postId}`); dropPost(postId); },
  };
}
