import React, { useState } from 'react';
import { Ban, ChevronLeft, Flag, Link2, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { usePost } from '../../hooks/usePost';
import { useAuth } from '../../contexts/AuthContext';
import UserAvatar from '../../components/community/UserAvatar';
import CommentThread from '../../components/community/CommentThread';
import CommentInput from '../../components/community/CommentInput';
import AuthModal from '../../components/community/AuthModal';
import ReportModal from '../../components/community/ReportModal';
import { PostHand } from '../../record/hand.tsx';
import { Phrases, Sheet, toast, when } from '../../record/ui.tsx';
import { ls } from '../../lib/store.ts';
import { ask, DEMO } from '../../lib/api.ts';
import { ORIGIN, copyText } from '../../lib/native.ts';
import { block } from '../../hooks/useBlock';

export default function PostDetail({ postId, onBack, onNavigate }) {
  const { user, isLoggedIn } = useAuth();
  const { post, comments, vote, castVote, reveal, loading, error, refresh, addComment, deleteComment, deletePost } = usePost(postId);
  const [replyTo, setReplyTo] = useState(() => { const d = ls.get('pp_cm', null); return d?.id === postId ? d.replyTo ?? null : null; });
  const [open, setOpen] = useState(''); // '' | menu | auth | report
  const [busy, setBusy] = useState(false);
  const needAuth = () => setOpen('auth');
  const [target, setTarget] = useState(null); // 举报的是帖子还是某条评论
  const report = (type, id) => { setTarget({ type, id }); setOpen(isLoggedIn ? 'report' : 'auth'); };
  const shut = async (u) => { setOpen(''); if (!isLoggedIn) return needAuth(); if (await block(u)) onBack(); };

  const comment = async (text) => {
    if (busy) return false; if (!isLoggedIn) { needAuth(); return false; }
    setBusy(true); try { await addComment(text, replyTo?.id || null); setReplyTo(null); return true; } catch (e) { if (e.status === 401) needAuth(); else toast(e.message); return false; } finally { setBusy(false); }
  };
  const remove = async () => {
    setOpen(''); if (!ask('删除这篇帖子？评论和投票会一起删除，自己的牌谱不受影响。')) return;
    try { await deletePost(); toast('帖子已删除'); onBack(); } catch (e) { toast(e.message); }
  };
  const copy = async () => { setOpen(''); toast(await copyText(`${ORIGIN}/p/${postId}`) ? '链接已复制' : '复制失败，请从地址栏复制'); };

  if (loading || error || !post) return <div className="rec"><header className="bar"><button className="ib" aria-label="返回" onClick={onBack}><ChevronLeft /></button></header><div className="art">{loading ? <><div className="skel" style={{ height: 78, marginTop: 20 }} /><div className="skel" style={{ height: 250, marginTop: 28 }} /></> : <p className="empty">{error || '帖子不存在或已被删除'}</p>}</div></div>;
  const own = user?.id === post.user_id, total = comments.reduce((n, c) => n + 1 + c.replies.length, 0);
  return (
    <div className="rec">
      <div className="bar"><button className="ib" aria-label="返回" onClick={onBack}><ChevronLeft /></button>
        <button className="by" onClick={() => onNavigate({ screen: 'userProfile', params: { userId: post.user_id } })}><UserAvatar nickname={post.profile?.nickname} avatarUrl={post.profile?.avatar_url} size={30} /><span className="one">{post.profile?.nickname}</span></button>
        <button className="ib" aria-label="更多" onClick={() => setOpen('menu')}><MoreHorizontal /></button></div>
      <main className="art">
        {post.title ? <h1><Phrases t={post.title} /></h1> : <h1 className="sr-only">{post.profile?.nickname}的一手牌</h1>}
        {post.body && <p className="body">{post.body}</p>}
        <p className="meta">{when(post.created)}{!post.listed && '　仅链接可见'}{post.tags?.length > 0 && `　${post.tags.map(t => `#${t}`).join('　')}`}</p>
        {post.hand && <PostHand post={post} vote={vote} castVote={castVote} reveal={reveal} />}
        {total > 0 && <section className="sec"><h2>{total} 条评论</h2>
          {comments.map(c => <CommentThread key={c.id} comment={c} onReply={setReplyTo} onDelete={(id) => deleteComment(id).catch(e => toast(e.message))} onNeedAuth={needAuth} onReport={(id) => report('comment', id)} onBlock={async (u) => { if (!isLoggedIn) return needAuth(); if (await block(u)) refresh(); }} onUser={(id) => onNavigate({ screen: 'userProfile', params: { userId: id } })} />)}</section>}
      </main>
      <aside aria-label="写评论"><CommentInput post={post} onSubmit={comment} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} disabled={busy} onNeedAuth={needAuth} /></aside>
      <AuthModal open={open === 'auth'} onClose={() => setOpen('')} onNavigate={onNavigate} />
      <ReportModal open={open === 'report'} onClose={() => setOpen('')} targetType={target?.type} targetId={target?.id} onDone={() => (target.type === 'post' ? onBack() : refresh())} />
      {open === 'menu' && <Sheet title="更多" onClose={() => setOpen('')}><div className="menu">
        {!DEMO && <button onClick={copy}><Link2 aria-hidden />复制链接</button>}
        {own && <button onClick={() => { setOpen(''); onNavigate({ screen: 'editPost', params: { post } }); }}><Pencil aria-hidden />编辑文字</button>}
        {post.can_delete && <button className="danger" onClick={remove}><Trash2 aria-hidden />删除帖子</button>}
        {!own && <button onClick={() => report('post', post.id)}><Flag aria-hidden />举报</button>}
        {!own && <button onClick={() => shut({ id: post.user_id, nickname: post.profile?.nickname })}><Ban aria-hidden />拉黑 {post.profile?.nickname}</button>}
      </div></Sheet>}
    </div>
  );
}
