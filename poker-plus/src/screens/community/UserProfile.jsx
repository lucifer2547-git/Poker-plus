import React, { useState } from 'react';
import { Ban, Flag, MoreHorizontal } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import AuthModal from '../../components/community/AuthModal';
import ReportModal from '../../components/community/ReportModal';
import { block } from '../../hooks/useBlock';
import { useUserPosts } from '../../hooks/useUserPosts';
import UserAvatar from '../../components/community/UserAvatar';
import PostList from '../../components/community/PostList';
import { Bar, Sheet } from '../../record/ui.tsx';

export default function UserProfile({ userId, onBack, onNavigate }) {
  const { profile, posts, loading } = useUserPosts(userId), { user } = useAuth(), [open, setOpen] = useState(''), own = user?.id === userId;
  const act = (f) => (user ? f() : setOpen('auth'));
  return (
    <div className="rec" style={{ paddingBottom: 48 }}><Bar title="" onBack={onBack} right={!own && profile && <button className="ib" aria-label="更多" onClick={() => setOpen('menu')}><MoreHorizontal /></button>} />
      <main>{profile && <section style={{ padding: '4px 20px 32px' }}><div className="me-h" style={{ margin: 0 }}><UserAvatar nickname={profile.nickname} avatarUrl={profile.avatar_url} size={60} /><span><h1><b>{profile.nickname}</b></h1><small>{profile.post_count ?? posts.length} 篇帖子</small></span></div>{profile.bio && <p style={{ marginTop: 20, lineHeight: 1.75 }}>{profile.bio}</p>}</section>}
        <PostList posts={posts} loading={loading} onNavigate={onNavigate} empty="还没有帖子" /></main>
      {open === 'menu' && <Sheet title={profile.nickname} onClose={() => setOpen('')}><div className="menu"><button onClick={() => act(() => setOpen('report'))}><Flag aria-hidden />举报这个用户</button><button onClick={() => act(async () => { setOpen(''); if (await block({ id: userId, nickname: profile.nickname })) onBack(); })}><Ban aria-hidden />拉黑</button></div></Sheet>}
      <AuthModal open={open === 'auth'} onClose={() => setOpen('')} onNavigate={onNavigate} />
      <ReportModal open={open === 'report'} onClose={() => setOpen('')} targetType="user" targetId={userId} /></div>
  );
}
