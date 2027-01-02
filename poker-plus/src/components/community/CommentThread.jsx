import React, { useState } from 'react';
import { Ban, Flag, Heart, MoreHorizontal } from 'lucide-react';
import { useLike } from '../../hooks/useLike';
import { useAuth } from '../../contexts/AuthContext';
import { Sheet, when } from '../../record/ui.tsx';
import UserAvatar from './UserAvatar';

function One({ c, onReply, onDelete, onNeedAuth, onReport, onBlock, onUser, children }) {
  const [menu, setMenu] = useState(false), own = user => user?.id === c.user_id;
  const { user } = useAuth(), like = useLike('comment', c.id, c.like_count, c.liked);
  return (
    <div className="cm"><UserAvatar nickname={c.profile?.nickname} avatarUrl={c.profile?.avatar_url} size={children ? 32 : 26} />
      <div className="cm-b"><p className="cm-n"><button onClick={() => onUser?.(c.user_id)}>{c.profile?.nickname}</button>　{when(new Date(c.created_at).getTime())}</p><p className="cm-t">{c.content}</p>
        <div className="cm-a"><button aria-label="点赞" aria-pressed={like.liked} onClick={() => (user ? like.toggle() : onNeedAuth?.())}><Heart fill={like.liked ? 'currentColor' : 'none'} aria-hidden />{like.count || ''}</button><button onClick={() => onReply?.({ id: c.id, nickname: c.profile?.nickname })}>回复</button>{c.can_delete && <button onClick={() => onDelete?.(c.id)}>删除</button>}{!own(user) && <button aria-label="更多" onClick={() => setMenu(true)}><MoreHorizontal aria-hidden /></button>}</div>
        {menu && <Sheet title={c.profile?.nickname ?? ''} onClose={() => setMenu(false)}><div className="menu"><button onClick={() => { setMenu(false); onReport?.(c.id); }}><Flag aria-hidden />举报这条评论</button><button onClick={() => { setMenu(false); onBlock?.({ id: c.user_id, nickname: c.profile?.nickname }); }}><Ban aria-hidden />拉黑 {c.profile?.nickname}</button></div></Sheet>}
        {children}</div></div>
  );
}
/** 一条评论和它的回复，默认露出 3 条 */
export default function CommentThread({ comment, ...on }) {
  const [all, setAll] = useState(false), rs = comment.replies ?? [];
  return <One c={comment} {...on}>{<>{(all ? rs : rs.slice(0, 3)).map(r => <One key={r.id} c={r} {...on} />)}{rs.length > 3 && !all && <button className="link" style={{ marginLeft: -8 }} onClick={() => setAll(true)}>还有 {rs.length - 3} 条回复</button>}</>}</One>;
}
