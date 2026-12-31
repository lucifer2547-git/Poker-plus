import React from 'react';
import { Heart, MessageCircle, Vote } from 'lucide-react';
import UserAvatar from './UserAvatar';
import { HandStrip } from '../../record/hand.tsx';
import { when } from '../../record/ui.tsx';

export default function PostCard({ post, onClick, onAvatarClick }) {
  const { profile, type, title, body, hand, ask, tags, like_count, comment_count, vote_count, liked, listed, created } = post;
  return (
    <a href={`/p/${post.id}`} onClick={(e) => { e.preventDefault(); onClick?.(); }}
      className="block bg-felt-500 rounded-2xl overflow-hidden active:bg-felt-400 transition-colors">
      <div className="px-4 pt-3.5 pb-3">
        <div className="flex items-center gap-2.5 mb-2.5">
          <span onClick={onAvatarClick ? (e) => { e.preventDefault(); e.stopPropagation(); onAvatarClick(); } : undefined}>
            <UserAvatar nickname={profile?.nickname} avatarUrl={profile?.avatar_url} size={30} />
          </span>
          <span className="text-gray-200 text-sm font-bold truncate">{profile?.nickname || '匿名用户'}</span>
          <span className="text-xs text-felt-muted shrink-0">{when(created)}{!listed && '，仅链接可见'}</span>
          <span className="flex-1" />
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${type === 'replay' ? 'bg-blue-500/15 text-blue-300' : 'bg-emerald-500/15 text-emerald-300'}`}>{type === 'replay' ? '复盘' : '讨论'}</span>
        </div>
        <h3 className="text-white font-black text-[17px] leading-snug line-clamp-2">{title}</h3>
        {body && <p className="text-gray-400 text-sm leading-relaxed line-clamp-2 mt-1">{body}</p>}
      </div>
      {hand && <HandStrip h={hand} ask={ask} />}
      <div className="flex items-center gap-4 px-4 py-3 text-felt-muted text-[13px]">
        {ask !== null && <span className="flex items-center gap-1.5 text-chip-gold font-bold"><Vote size={15} />{vote_count ? `${vote_count} 人投票，你怎么打？` : '来投第一票'}</span>}
        {ask === null && (tags || []).slice(0, 2).map(t => <span key={t}>#{t}</span>)}
        <span className="flex-1" />
        <span className="flex items-center gap-1"><MessageCircle size={15} />{comment_count}</span>
        <span className={`flex items-center gap-1 ${liked ? 'text-red-400' : ''}`}><Heart size={15} fill={liked ? 'currentColor' : 'none'} />{like_count}</span>
      </div>
    </a>
  );
}
