import React, { useEffect, useRef, useState } from 'react';
import { Heart, X } from 'lucide-react';
import { useLike } from '../../hooks/useLike';
import { ls } from '../../lib/store.ts';
import { useAuth } from '../../contexts/AuthContext';

/** 底部条：平时是输入框和点赞，开始输入后变成发送 */
export default function CommentInput({ post, onSubmit, replyTo, onCancelReply, disabled, onNeedAuth }) {
  const { user } = useAuth();
  const [text, setText] = useState(() => { const d = ls.get('pp_cm', null); return d?.id === post.id ? d.text : ''; });
  // 刷新、去登录、发送失败，写的字都不丢
  useEffect(() => { if (text) ls.set('pp_cm', { id: post.id, text, replyTo }); else if (ls.get('pp_cm', null)?.id === post.id) ls.set('pp_cm', null); }, [text, replyTo]);
  const ref = useRef(null), like = useLike('post', post.id, post.like_count, post.liked), seen = useRef(replyTo);
  useEffect(() => { if (replyTo && replyTo !== seen.current) ref.current?.focus(); seen.current = replyTo; }, [replyTo]);
  const send = async () => { const t = text.trim(); if (t && !disabled && await onSubmit(t)) { setText(''); if (ref.current) ref.current.style.height = 'auto'; } };
  return (
    <div className="cmt rec">
      {replyTo && <div className="re"><span>回复 {replyTo.nickname}</span><button aria-label="取消回复" className="ib" onClick={onCancelReply}><X /></button></div>}
      <div>
        <textarea ref={ref} value={text} rows={1} maxLength={500} aria-label="写评论" placeholder={replyTo ? `回复 ${replyTo.nickname}…` : '说说你的看法'} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} onInput={e => { e.target.style.height = 'auto'; e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`; }} />
        {text.trim() ? <button onClick={send} disabled={disabled} className="btn pri">发送</button> : <button className="lk" aria-label={`点赞${like.count ? `，${like.count}` : ''}`} aria-pressed={like.liked} onClick={() => (user ? like.toggle() : onNeedAuth())}><Heart fill={like.liked ? 'currentColor' : 'none'} aria-hidden />{like.count || ''}</button>}
      </div>
    </div>
  );
}
