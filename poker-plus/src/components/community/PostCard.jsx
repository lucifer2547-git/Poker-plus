import React from 'react';
import { Heart } from 'lucide-react';
import { useLike } from '../../hooks/useLike';
import { useAuth } from '../../contexts/AuthContext';
import { HandCover } from '../../record/hand.tsx';
import { Phrases, toast } from '../../record/ui.tsx';

const boardLen = (p) => p.hand.events.slice(0, p.cut ?? undefined).filter((e) => e.t === 'board').length;
export const coverHeight = (p) => (p.hand ? (boardLen(p) ? 196 : 150) + (!p.closed ? 44 : 0) : 190);

/** 双列里的一张卡。牌谱：牌面 + 标题；讨论：标题自己就是封面 */
export default function PostCard({ post, onClick, onAvatarClick }) {
  const { user } = useAuth(), { profile, title, hand, listed } = post;
  const { liked, count, toggle } = useLike('post', post.id, post.like_count, post.liked);
  const open = { href: `/p/${post.id}`, onClick: (e) => { e.preventDefault(); onClick?.(); } };
  return (
    <article>
      {hand ? <a {...open}><HandCover post={post} height={coverHeight(post)} /><h2 className={title ? 'pc-t' : 'sr-only'}><Phrases t={title || '一手牌'} /></h2></a>
        : <a {...open} className="say"><h2><Phrases t={title} /></h2><p>{post.body}</p></a>}
      <div className="pc-m">
        <button className="nm" onClick={onAvatarClick}><span className="one">{profile?.nickname || '匿名用户'}{!listed && '（仅链接）'}</span></button>
        <button className="lk" aria-label={`点赞${count ? `，${count}` : ''}`} aria-pressed={liked} onClick={() => (user ? toggle() : toast('登录后才能点赞'))}><Heart fill={liked ? 'currentColor' : 'none'} aria-hidden />{count || ''}</button>
      </div>
    </article>
  );
}
