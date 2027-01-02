import React from 'react';
import { AuthProvider } from './contexts/AuthContext';
import BottomTabBar, { isTab } from './components/BottomTabBar';
import { back, editingPost, go, nav, usePath } from './lib/router.ts';
import { api } from './lib/api.ts';
import { getState, ls } from './lib/store.ts';
import { Toasts, toast } from './record/ui.tsx';

import { Flash, Home, New, Play, Quick, Text } from './record/record.tsx';
import { HandPage } from './record/hand.tsx';
import { Find, FolderPage, Folders, Starred } from './record/folders.tsx';
import { Data } from './record/data.tsx';
import LedgerScreen from './screens/LedgerScreen';
import TableLedgerScreen from './screens/TableLedgerScreen';
import EquityScreen from './screens/EquityScreen';
import CommunityFeed from './screens/community/CommunityFeed';
import PostDetail from './screens/community/PostDetail';
import CreatePost from './screens/community/CreatePost';
import SearchPage from './screens/community/SearchPage';
import MePage from './screens/community/MePage';
import AccountPage from './screens/community/AccountPage';
import UserProfile from './screens/community/UserProfile';
import NotificationsPage from './screens/community/NotificationsPage';
import MyLikesPage from './screens/community/MyLikesPage';
import AboutPage from './screens/community/AboutPage';
import FeedbackPage from './screens/community/FeedbackPage';
import LegalPage from './screens/community/LegalPage';
import BlocksPage from './screens/community/BlocksPage';
import AdminPage from './screens/community/AdminPage';
import ResetPage from './screens/auth/ResetPage';
import LoginPage from './screens/auth/LoginPage';
import RegisterPage from './screens/auth/RegisterPage';

const toFeed = () => back('/feed'), toMe = () => back('/me'), toTools = () => back('/me');
/** 登录后回到原来要做的事，例如继续分享 */
const leaveLogin = () => { ls.set('pp_after', null); back('/'); };
const afterLogin = () => { const to = ls.get('pp_after', ''); ls.set('pp_after', null); to ? nav(to, true) : back('/'); toast('已登录，本机牌谱会自动备份'); };
/** 编辑帖子。刷新后从服务器重新取原文 */
function EditPost({ id }) {
  const [post, setPost] = React.useState(() => (editingPost()?.id === id ? editingPost() : null));
  React.useEffect(() => { if (!post) api('GET', `/posts/${id}`).then(r => (r.post.user_id === getState().user?.id ? setPost(r.post) : nav(`/p/${id}`, true))).catch(e => { toast(e.message); nav(`/p/${id}`, true); }); }, [id]);
  return post ? <CreatePost onBack={() => back(`/p/${id}`)} initialData={{ editPost: post }} onSuccess={() => { back(`/p/${id}`); toast('已保存'); }} /> : null;
}
const published = (id) => { nav(`/p/${id}`, true); toast('已发布'); };

// 每个页面都有真实地址：手机返回键可用，链接能直接发出去
function Page({ path }) {
  const [, a, b] = path.split('/');
  switch (a) {
    case 'new': return <New />;
    case 'quick': return <Quick />;
    case 'flash': return <Flash />;
    case 'text': return <Text />;
    case 'play': return <Play />;
    case 'folders': return <Folders />;
    case 'find': return <Find />;
    case 'folder': return b === 'star' ? <Starred /> : <FolderPage key={path} dim={b} id={decodeURIComponent(path.split('/')[3] ?? '')} />;
    case 'h': return <HandPage key={b} id={b} />;
    case 'data': return <Data />;
    case 'tools':
      if (b === 'ledger') return <LedgerScreen onBack={toTools} />;
      if (b === 'tableLedger') return <TableLedgerScreen onBack={toTools} />;
      if (b === 'equity') return <EquityScreen onBack={toTools} />;
      return <MePage onNavigate={go} />;
    case 'feed': return <CommunityFeed onNavigate={go} />;
    case 'p': return <PostDetail key={b} postId={b} onBack={toFeed} onNavigate={go} />;
    case 'talk': return <CreatePost onBack={toFeed} onSuccess={published} />;
    case 'edit': return <EditPost key={b} id={b} />;
    case 'search': return <SearchPage onBack={toFeed} onNavigate={go} />;
    case 'notifications': return <NotificationsPage onBack={toFeed} onNavigate={go} />;
    case 'u': return <UserProfile key={b} userId={b} onBack={toFeed} onNavigate={go} />;
    case 'me': return <MePage onNavigate={go} />;
    case 'account': return <AccountPage onBack={toMe} onNavigate={go} />;
    case 'likes': return <MyLikesPage onBack={toMe} onNavigate={go} />;
    case 'about': return <AboutPage onBack={toMe} />;
    case 'privacy': case 'terms': return <LegalPage key={a} kind={a} onBack={() => back('/about')} />;
    case 'blocks': return <BlocksPage onBack={() => back('/account')} onNavigate={go} />;
    case 'admin': return <AdminPage onBack={() => back('/account')} onNavigate={go} />;
    case 'reset': return <ResetPage onBack={() => back('/login')} onSuccess={afterLogin} />;
    case 'feedback': return <FeedbackPage onBack={toMe} />;
    case 'login': return <LoginPage onBack={leaveLogin} onSuccess={afterLogin} onGoRegister={() => nav('/register', true)} onForgot={() => nav('/reset')} />;
    case 'register': return <RegisterPage onBack={leaveLogin} onSuccess={afterLogin} onGoLogin={() => nav('/login', true)} />;
    default: return <Home />;
  }
}

export default function App() {
  const path = usePath();
  React.useEffect(() => { const f = () => document.documentElement.toggleAttribute('data-scrolled', scrollY > 6); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, [path]);
  return (
    <AuthProvider>
      <div className="font-sans max-w-md mx-auto relative min-h-screen">
        <div className="glow" aria-hidden />
        <Page path={path} />
        {isTab(path) && <BottomTabBar />}
        <Toasts />
      </div>
    </AuthProvider>
  );
}
