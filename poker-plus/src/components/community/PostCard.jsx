import React from 'react';
import { Heart } from 'lucide-react';
import UserAvatar from './UserAvatar';
import { useLike } from '../../hooks/useLike';
import { useAuth } from '../../contexts/AuthContext';
import { HandCover } from '../../record/hand.tsx';
import { toast } from '../../record/ui.tsx';

const TINTS = [['#ffe9d6', '#7a3b0c'], ['#dff1ff', '#0d4a78'], ['#e6f6e3', '#1e5a23'], ['#fde4ee', '#8a1f4c'], ['#efe8ff', '#47308f']];
const tint = (id) => TINTS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];
export const coverHeight = (p) => (p.hand ? (p.ask !== null || p.closed ? 232 : 200) : 150);

/** 双列里的一张卡：先看牌，再看标题 */
export default function PostCard({ post, onClick, onAvatarClick }) {
  const { user } = useAuth();
  const { profile, title, hand, listed, vote_count } = post;
  const { liked, count, toggle } = useLike('post', post.id, post.like_count, post.liked);
  const [bg, fg] = tint(post.id);
  return (
    <article className="bg-white rounded-[10px] overflow-hidden">
      <a href={`/p/${post.id}`} onClick={(e) => { e.preventDefault(); onClick?.(); }} className="block active:opacity-80">
        {hand ? <HandCover post={post} height={coverHeight(post)} />
          : <div className="flex items-center px-4 font-bold text-[19px] leading-snug" style={{ background: bg, color: fg, height: coverHeight(post) }}><span className="line-clamp-4">{title}</span></div>}
        <h2 className="px-2.5 pt-2 text-[15px] leading-[1.4] font-semibold line-clamp-2">{hand ? title : post.body}</h2>
      </a>
      <div className="flex items-center gap-1.5 pl-2.5 pr-0.5 pb-0.5 text-xs text-gray-500">
        <button onClick={onAvatarClick} className="flex items-center gap-1.5 min-w-0 flex-1 min-h-[40px]"><UserAvatar nickname={profile?.nickname} avatarUrl={profile?.avatar_url} size={20} /><span className="truncate">{profile?.nickname || '匿名用户'}{!listed && '（仅链接）'}</span></button>
        {vote_count > 0 && <span className="shrink-0">{vote_count} 票</span>}
        <button aria-label="点赞" aria-pressed={liked} onClick={() => (user ? toggle() : toast('登录后才能点赞'))} className={`flex items-center gap-1 shrink-0 min-h-[40px] min-w-[40px] justify-center px-1 tabular-nums ${liked ? 'text-brand' : ''}`}><Heart size={17} aria-hidden fill={liked ? 'currentColor' : 'none'} />{count || ''}</button>
      </div>
    </article>
  );
}
