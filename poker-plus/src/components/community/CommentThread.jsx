import React, { useState } from 'react';
import { Heart } from 'lucide-react';
import { useLike } from '../../hooks/useLike';
import { useAuth } from '../../contexts/AuthContext';
import { when } from '../../record/ui.tsx';
import UserAvatar from './UserAvatar';

function One({ c, onReply, onDelete, onNeedAuth, children }) {
  const { user } = useAuth(), like = useLike('comment', c.id, c.like_count, c.liked);
  return (
    <div className="cm"><UserAvatar nickname={c.profile?.nickname} avatarUrl={c.profile?.avatar_url} size={children ? 32 : 26} />
      <div className="cm-b"><p className="cm-n">{c.profile?.nickname}　{when(new Date(c.created_at).getTime())}</p><p className="cm-t">{c.content}</p>
        <div className="cm-a"><button aria-label="点赞" aria-pressed={like.liked} onClick={() => (user ? like.toggle() : onNeedAuth?.())}><Heart fill={like.liked ? 'currentColor' : 'none'} aria-hidden />{like.count || ''}</button><button onClick={() => onReply?.({ id: c.id, nickname: c.profile?.nickname })}>回复</button>{c.can_delete && <button onClick={() => onDelete?.(c.id)}>删除</button>}</div>
        {children}</div></div>
  );
}
/** 一条评论和它的回复，默认露出 3 条 */
export default function CommentThread({ comment, ...on }) {
  const [all, setAll] = useState(false), rs = comment.replies ?? [];
  return <One c={comment} {...on}>{<>{(all ? rs : rs.slice(0, 3)).map(r => <One key={r.id} c={r} {...on} />)}{rs.length > 3 && !all && <button className="link" style={{ marginLeft: -8 }} onClick={() => setAll(true)}>还有 {rs.length - 3} 条回复</button>}</>}</One>;
}
