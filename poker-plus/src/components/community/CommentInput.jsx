import React, { useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, X } from 'lucide-react';
import { useLike } from '../../hooks/useLike';
import { ls } from '../../lib/store.ts';
import { useAuth } from '../../contexts/AuthContext';

/** 底部条：平时是输入框 + 点赞 + 评论数，开始输入后变成发送 */
export default function CommentInput({ post, count, onSubmit, replyTo, onCancelReply, disabled, onNeedAuth }) {
  const { user } = useAuth();
  const [text, setText] = useState(() => { const d = ls.get('pp_cm', null); return d?.id === post.id ? d.text : ''; });
  // 刷新、去登录、发送失败，写的字都不丢
  useEffect(() => { if (text) ls.set('pp_cm', { id: post.id, text, replyTo }); else if (ls.get('pp_cm', null)?.id === post.id) ls.set('pp_cm', null); }, [text, replyTo]);
  const ref = useRef(null);
  const like = useLike('post', post.id, post.like_count, post.liked);
  const seen = useRef(replyTo);
  useEffect(() => { if (replyTo && replyTo !== seen.current) ref.current?.focus(); seen.current = replyTo; }, [replyTo]);
  const send = async () => { const t = text.trim(); if (t && !disabled && await onSubmit(t)) { setText(''); if (ref.current) ref.current.style.height = 'auto'; } };
  return (
    <div className="fixed left-0 right-0 bottom-0 max-w-md mx-auto z-30 bg-white border-t border-gray-700 px-3 pt-2" style={{ paddingBottom: 'calc(8px + env(safe-area-inset-bottom))' }}>
      {replyTo && <div className="flex items-center justify-between px-1 pb-1.5 text-[13px] text-gray-400"><span>回复 {replyTo.nickname}</span><button aria-label="取消回复" className="w-10 h-10 -my-2 grid place-items-center" onClick={onCancelReply}><X size={15} /></button></div>}
      <div className="flex items-end gap-1">
        <textarea ref={ref} value={text} rows={1} maxLength={500} aria-label="写评论" placeholder={replyTo ? `回复 ${replyTo.nickname}…` : '说说你会怎么打…'}
          onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
          onInput={e => { e.target.style.height = 'auto'; e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`; }}
          className="flex-1 min-w-0 bg-gray-800 rounded-[21px] px-4 py-[9px] text-[16px] leading-6 resize-none outline-none focus:ring-[1.5px] focus:ring-ink placeholder-gray-600" />
        {text.trim() ? <button onClick={send} disabled={disabled} className="h-[42px] px-5 ml-1.5 rounded-full bg-blue-600 text-white font-bold text-[15px] disabled:opacity-50">发送</button> : <>
          <button aria-label={`点赞${like.count ? `，${like.count}` : ''}`} aria-pressed={like.liked} onClick={() => (user ? like.toggle() : onNeedAuth())} className={`h-[42px] px-2.5 flex items-center gap-1.5 text-[15px] ${like.liked ? 'text-brand' : ''}`}><Heart size={24} fill={like.liked ? 'currentColor' : 'none'} />{like.count || <span className="max-[350px]:hidden">赞</span>}</button>
          <span className="h-[42px] px-1.5 flex items-center gap-1.5 text-[15px]" aria-label={`${count} 条评论`} role="img"><MessageCircle size={24} aria-hidden />{count || <span className="max-[350px]:hidden">评论</span>}</span></>}
      </div>
    </div>
  );
}
