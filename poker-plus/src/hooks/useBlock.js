import { api, ask } from '../lib/api.ts';
import { toast } from '../record/ui.tsx';
import { dropAll } from './usePosts';

/** 拉黑。成功返回 true；在“黑名单”里解除 */
export async function block(u) {
  if (!ask(`拉黑 ${u.nickname}？你们互相看不到对方的帖子和评论。`)) return false;
  try { await api('POST', '/blocks', { id: u.id, on: true }); dropAll(); toast(`已拉黑 ${u.nickname}`); return true; } catch (e) { toast(e.message); return false; }
}
