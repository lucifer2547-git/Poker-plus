import React, { useState } from 'react';
import { ChevronLeft, Flag, Link2, Loader2, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { usePost } from '../../hooks/usePost';
import { useAuth } from '../../contexts/AuthContext';
import UserAvatar from '../../components/community/UserAvatar';
import CommentThread from '../../components/community/CommentThread';
import CommentInput from '../../components/community/CommentInput';
import AuthModal from '../../components/community/AuthModal';
import ReportModal from '../../components/community/ReportModal';
import { PostHand } from '../../record/hand.tsx';
import { Sheet, toast, when } from '../../record/ui.tsx';
import { ls } from '../../lib/store.ts';
import { ask, DEMO } from '../../lib/api.ts';

export default function PostDetail({ postId, onBack, onNavigate }) {
  const { user, isLoggedIn } = useAuth();
  const { post, comments, vote, castVote, reveal, loading, error, addComment, deleteComment, deletePost } = usePost(postId);
  const [replyTo, setReplyTo] = useState(() => { const d = ls.get('pp_cm', null); return d?.id === postId ? d.replyTo ?? null : null; });
  const [open, setOpen] = useState(''); // '' | menu | auth | report
  const [busy, setBusy] = useState(false);
  const needAuth = () => setOpen('auth');

  const comment = async (text) => {
    if (busy) return false; if (!isLoggedIn) { needAuth(); return false; }
    setBusy(true); try { await addComment(text, replyTo?.id || null); setReplyTo(null); return true; } catch (e) { if (e.status === 401) needAuth(); else toast(e.message); return false; } finally { setBusy(false); }
  };
  const remove = async () => {
    setOpen(''); if (!ask('删除这篇帖子？评论和投票会一起删除，自己的牌谱不受影响。')) return;
    try { await deletePost(); toast('帖子已删除'); onBack(); } catch (e) { toast(e.message); }
  };
  const copy = async () => { setOpen(''); try { await navigator.clipboard.writeText(location.href); toast('链接已复制'); } catch { toast('复制失败，请从地址栏复制'); } };

  if (loading || error || !post) return (
    <div className="flex flex-col min-h-screen items-center justify-center gap-4">
      {loading ? <Loader2 size={28} className="text-gray-600 animate-spin" /> : <><p className="text-gray-400 text-sm">{error || '帖子不存在或已被删除'}</p><button onClick={onBack} className="text-brand text-sm font-bold p-2">返回</button></>}
    </div>
  );
  const own = user?.id === post.user_id, total = comments.reduce((n, c) => n + 1 + c.replies.length, 0);
  const text = (
    <div className="px-4 pt-4">
        <h1 className="text-[19px] font-bold leading-snug mb-2" style={{ textWrap: 'pretty' }}>{post.title}</h1>
        {post.body && <p className="text-[16px] leading-relaxed whitespace-pre-wrap break-words">{post.body}</p>}
        {post.tags?.length > 0 && <p className="mt-2 text-tag text-[15px]">{post.tags.map(t => `#${t}`).join('　')}</p>}
        <p className="text-gray-500 text-[13px] mt-3">{when(post.created)}{!post.listed && '，仅链接可见'}</p>
    </div>
  );
  return (
    <main className="flex flex-col min-h-screen bg-white" style={{ paddingBottom: 'calc(84px + env(safe-area-inset-bottom))' }}>
      <div className="sticky top-0 z-20 bg-white flex items-center h-[54px] pr-1.5" style={{ marginTop: 'env(safe-area-inset-top)' }}>
        <button aria-label="返回" onClick={onBack} className="w-11 h-11 flex items-center justify-center"><ChevronLeft size={25} aria-hidden /></button>
        <button className="flex items-center gap-2.5 flex-1 min-w-0 min-h-[44px]" onClick={() => onNavigate({ screen: 'userProfile', params: { userId: post.user_id } })}>
          <UserAvatar nickname={post.profile?.nickname} avatarUrl={post.profile?.avatar_url} size={34} /><span className="font-semibold text-[15px] truncate">{post.profile?.nickname}</span>
        </button>
        <button aria-label="更多" onClick={() => setOpen('menu')} className="w-11 h-11 flex items-center justify-center"><MoreHorizontal size={23} /></button>
      </div>

      {post.hand ? <PostHand post={post} vote={vote} castVote={castVote} reveal={reveal}>{text}</PostHand> : text}

      <div className="px-4">
        <div className="h-px bg-gray-700 my-4" />
        <h2 className="text-[15px] font-semibold mb-1">{total ? `共 ${total} 条评论` : '评论'}</h2>
        {!total ? <p className="text-gray-500 text-sm text-center py-10">还没有人评论，说说你会怎么打</p>
          : comments.map(c => <CommentThread key={c.id} comment={c} onReply={setReplyTo} onDelete={(id) => deleteComment(id).catch(e => toast(e.message))} onNeedAuth={needAuth} />)}
      </div>

      <CommentInput post={post} count={total} onSubmit={comment} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} disabled={busy} onNeedAuth={needAuth} />
      <AuthModal open={open === 'auth'} onClose={() => setOpen('')} onNavigate={onNavigate} />
      <ReportModal open={open === 'report'} onClose={() => setOpen('')} targetType="post" targetId={post.id} />
      {open === 'menu' && <Sheet title="更多" onClose={() => setOpen('')}><div className="menu">
        {!DEMO && <button onClick={copy}><Link2 />复制链接</button>}
        {own && <button onClick={() => { setOpen(''); onNavigate({ screen: 'editPost', params: { post } }); }}><Pencil />编辑文字</button>}
        {post.can_delete && <button className="text-brand" onClick={remove}><Trash2 />删除帖子</button>}
        {!own && <button onClick={() => setOpen(isLoggedIn ? 'report' : 'auth')}><Flag />举报</button>}
      </div></Sheet>}
    </main>
  );
}
