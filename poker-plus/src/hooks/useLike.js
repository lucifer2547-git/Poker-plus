import { useEffect, useState } from 'react';
import { toast } from '../record/ui.tsx';
import { api } from '../lib/api.ts';

/** 点赞：先更新界面，失败再退回 */
export function useLike(targetType, targetId, initialCount = 0, initialLiked = false) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);
  useEffect(() => { setLiked(initialLiked); setCount(initialCount); }, [targetId, initialLiked, initialCount]);
  const toggle = async () => {
    if (pending) return; const was = { liked, count }, on = !liked;
    setPending(true); setLiked(on); setCount(count + (on ? 1 : -1));
    try { const r = await api('POST', '/likes', { type: targetType, id: targetId, on }); setLiked(r.liked); setCount(r.count); }
    catch (e) { setLiked(was.liked); setCount(was.count); toast(e.message); } finally { setPending(false); }
  };
  return { liked, count, toggle, pending };
}
