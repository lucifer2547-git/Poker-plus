import React, { useState, useRef, useEffect } from 'react';
import {
  Edit2, Check, X, LogOut, ChevronRight, FileText,
  Camera, Lock, Heart, Info,
  MessageSquare, Trash2, Download, Upload,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import UserAvatar from '../../components/community/UserAvatar';
import { SyncChip } from '../../record/record.tsx';
import { Pcs, Sheet, toast } from '../../record/ui.tsx';
import PwInput from '../../components/community/PwInput';
import { ask, DEMO } from '../../lib/api.ts';
import { exportAll, handsOf, importAll, pending, refreshMe, useStore } from '../../lib/store.ts';

// ── 分组 Row 组件 ──────────────────────────────────────────────
function Row({ icon: Icon, label, value, onClick, danger, rightNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-between w-full px-4 py-4 active:bg-gray-800 transition-colors `}
    >
      <div className="flex items-center gap-3">
        {Icon && <Icon size={18} color={danger ? '#cf2340' : '#66666e'} aria-hidden />}
        <span className={`text-[15px] ${danger ? 'text-red-400' : 'text-ink'}`}>{label}</span>
      </div>
      {rightNode ?? (
        <div className="flex items-center gap-1">
          {value != null && <span className="text-gray-500 text-sm">{value}</span>}
          <ChevronRight size={16} color="#b5b5bc" />
        </div>
      )}
    </button>
  );
}

function SectionHeader({ title }) {
  return <h2 className="text-gray-500 text-[13px] px-4 pt-5 pb-1">{title}</h2>;
}


// ── 主组件 ────────────────────────────────────────────────────
export default function SettingsPage({ onBack, onNavigate }) {
  const { user, profile, signOut, updateProfile, uploadAvatar, changePassword, deleteAccount, isLoggedIn } = useAuth();
  const store = useStore();
  const importRef = useRef(null);

  // 编辑资料
  const [editing, setEditing]           = useState(false);
  const [nickname, setNickname]         = useState('');
  const [bio, setBio]                   = useState('');
  const [saving, setSaving]             = useState(false);
  const [saveError, setSaveError]       = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const fileInputRef = useRef(null);

  // 统计
  const myPostsCount = profile?.post_count ?? 0, myLikesCount = profile?.like_count ?? 0;
  const [oldPw, setOldPw]               = useState('');

  // 密码修改
  const [showPwForm, setShowPwForm]     = useState(false);
  const [newPw, setNewPw]               = useState('');
  const [pwSaving, setPwSaving]         = useState(false);
  const [pwError, setPwError]           = useState('');
  const [pwDone, setPwDone]             = useState(false);


  // 弹窗
  const [showSignOutConfirm, setShowSignOutConfirm]   = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm]     = useState(false);
  const [deleteInput, setDeleteInput]                 = useState('');
  const [deleting, setDeleting]                       = useState(false);

  // 昵称30天限制
  const nicknameChangedAt = profile?.nickname_changed_at ? new Date(profile.nickname_changed_at) : null;
  const canChangeNickname = !nicknameChangedAt || (Date.now() - nicknameChangedAt.getTime()) > 30 * 24 * 60 * 60 * 1000;
  const nicknameCountdown = nicknameChangedAt && !canChangeNickname
    ? Math.ceil((30 * 24 * 60 * 60 * 1000 - (Date.now() - nicknameChangedAt.getTime())) / (24 * 60 * 60 * 1000))
    : 0;

  const isEmailUser = true;

  useEffect(() => { if (user) refreshMe(); }, [user?.id]);

  // 头像上传
  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUploading(true);
    const { error } = await uploadAvatar(file);
    setAvatarUploading(false);
    if (error) setSaveError(error.message);
  };

  // 保存资料
  const handleSave = async () => {
    setSaving(true);
    setSaveError('');
    try {
      const updates = { bio: bio.trim(), nickname: nickname.trim() };
      const { error } = await updateProfile(updates);
      if (error) { setSaveError(error.message); return; }
      setEditing(false);
    } catch (err) {
      console.error('[SettingsPage] handleSave error:', err);
      setSaveError(err.message || '保存失败，请稍后重试');
    } finally {
      setSaving(false);
    }
  };

  // 修改密码
  const handlePasswordChange = async () => {
    if (newPw.length < 8 || !/[a-zA-Z]/.test(newPw) || !/\d/.test(newPw)) {
      setPwError('密码至少 8 位，需含字母和数字'); return;
    }
    setPwSaving(true); setPwError('');
    const { error } = await changePassword(oldPw, newPw);
    setPwSaving(false);
    if (error) { setPwError(error.message); return; }
    setPwDone(true); setNewPw(''); setOldPw('');
    setTimeout(() => { setPwDone(false); setShowPwForm(false); }, 2000);
  };

  // 退出登录
  const handleSignOut = async () => {
    const n = pending(store); if (n && !ask(`还有 ${n} 条没同步到服务器。退出后它们仍留在本机，下次登录会继续同步。确定退出？`)) return;
    await signOut();
    setShowSignOutConfirm(false);
  };

  // 注销账号
  const handleDeleteAccount = async () => {
    setDeleting(true);
    const { error } = await deleteAccount(deleteInput);
    setDeleting(false);
    if (error) { toast(error.message); return; }
    toast('账号已注销，牌谱还留在本机');
    setShowDeleteConfirm(false);
  };

  // 数据备份：登录与否都能用
  const doExport = () => {
    if (DEMO) return toast('体验版不能导出文件，正式版可以');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportAll()], { type: 'application/json' })); a.download = `poker-plus-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
  const doImport = async (f) => { if (!f) return; try { const n = await importAll(await f.text()); toast(n ? `导入了 ${n} 条记录` : '这些记录本机都已经有了'); } catch (e) { toast(e.message); } };
  const backup = (
    <>
      <div className="h-px bg-gray-800 mx-4 mt-2" />
      <SectionHeader title="数据安全" />
      <div className="px-4 py-1"><SyncChip /></div>
      <Row icon={Download} label="导出备份文件" value={`${handsOf(store).length} 手牌`} onClick={doExport} />
      <Row icon={Upload} label="导入备份文件" onClick={() => importRef.current?.click()} />
      <input ref={importRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { doImport(e.target.files?.[0]); e.target.value = ''; }} />
    </>
  );

  // ── 未登录 ────────────────────────────────────────────────────
  if (!isLoggedIn) {
    return (
      <main className="flex flex-col min-h-screen bg-felt-700 pb-24">
        <div className="px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-4">
          <h1 className="ttl !pt-0">我的</h1>
        </div>
        <div className="flex flex-col items-center justify-center py-14 px-8 gap-4">
          <Pcs cs={["As", "Kh"]} size="m" />
          <p className="text-gray-400 text-sm text-center">登录后牌谱自动备份，换手机也能找回</p>
          <button
            onClick={() => onNavigate({ screen: 'login' })}
            className="w-full max-w-xs bg-blue-600 text-white font-bold py-3 rounded-xl mt-2"
          >
            登录 / 注册
          </button>
        </div>
        {backup}
      </main>
    );
  }

  // ── 已登录 ────────────────────────────────────────────────────
  return (
    <main className="flex flex-col min-h-screen bg-felt-700 pb-32">

      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-2">
        <h1 className="ttl !pt-0">我的</h1>
        {!editing ? (
          <button
            onClick={() => { setNickname(profile?.nickname || ''); setBio(profile?.bio || ''); setSaving(false); setSaveError(''); setEditing(true); }}
            className="flex items-center gap-1.5 px-4 min-h-[40px] rounded-full bg-gray-800 active:bg-gray-700"
          >
            <Edit2 size={13} color="#55555c" />
            <span className="text-gray-300 text-sm">编辑资料</span>
          </button>
        ) : (
          <button aria-label="取消编辑" onClick={() => setEditing(false)} className="w-11 h-11 flex items-center justify-center rounded-full bg-gray-800">
            <X size={16} color="#55555c" />
          </button>
        )}
      </div>

      {/* Profile card */}
      <div className="flex flex-col items-center px-6 pb-5 pt-3">
        <div className="relative mb-3">
          <UserAvatar
            nickname={profile?.nickname} avatarUrl={profile?.avatar_url} size={80}
          />
          {editing && (
            <button type="button" aria-label="换头像" onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 rounded-full">
              <span className="absolute -right-1 -bottom-1 w-9 h-9 rounded-full bg-ink border-2 border-white flex items-center justify-center">{avatarUploading
                ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Camera size={17} color="white" aria-hidden />}</span>
            </button>
          )}
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
        </div>

        {editing ? (
          <div className="w-full flex flex-col gap-3">
            <div>
              <label htmlFor="st-nick" className="text-gray-400 text-sm mb-1 block">昵称</label>
              <input id="st-nick" autoComplete="nickname" value={nickname} onChange={e => setNickname(e.target.value)} maxLength={20}
                disabled={!canChangeNickname}
                className="inp"
                placeholder="输入昵称…" />
              {!canChangeNickname && (
                <p className="text-yellow-500 text-xs mt-1 px-1">还需等待 {nicknameCountdown} 天才能修改昵称</p>
              )}
            </div>
            <div>
              <label htmlFor="st-bio" className="text-gray-400 text-sm mb-1 block">个人简介</label>
              <textarea id="st-bio" value={bio} onChange={e => setBio(e.target.value)} maxLength={100} rows={3}
                className="inp resize-none"
                placeholder="介绍一下自己…" />
            </div>
            {saveError && <p className="text-red-400 text-sm px-1" role="alert">{saveError}</p>}
            <button onClick={handleSave} disabled={saving || !nickname.trim()}
              className="w-full bg-blue-600 disabled:opacity-50 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2">
              {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Check size={16} /> 保存</>}
            </button>
          </div>
        ) : (
          <>
            <p className="text-ink font-bold text-xl">{profile?.nickname || '—'}</p>
            <p className="text-gray-400 text-sm text-center mt-1">{profile?.bio || '还没写简介'}</p>
            <p className="text-gray-600 text-xs mt-1">{user?.email}</p>
          </>
        )}
      </div>

      {!editing && (
        <>
          {/* ── 我的内容 ── */}
          <div className="h-px bg-gray-800 mx-4" />
          <SectionHeader title="我的内容" />
          <Row icon={FileText} label="我的帖子" value={myPostsCount}
            onClick={() => onNavigate({ screen: 'myPosts', params: { userId: user?.id } })} />
          <Row icon={Heart} label="我的点赞" value={myLikesCount}
            onClick={() => onNavigate({ screen: 'myLikes' })} />

          {/* ── 账号设置 ── */}
          <div className="h-px bg-gray-800 mx-4 mt-2" />
          <SectionHeader title="账号设置" />


          {/* 修改密码（邮箱用户） */}
          {isEmailUser && (
            <>
              <button
                aria-expanded={showPwForm} onClick={() => { setShowPwForm(v => !v); setPwError(''); setPwDone(false); }}
                className="flex items-center justify-between w-full px-4 py-4 active:bg-gray-800 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Lock size={18} color="#66666e" />
                  <span className="text-ink text-[15px]">修改密码</span>
                </div>
                <ChevronRight size={16} color="#b5b5bc"
                  style={{ transform: showPwForm ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }} />
              </button>
              {showPwForm && (
                <div className="px-4 pb-4 flex flex-col gap-2">
                  <PwInput label="原密码" autoComplete="current-password" value={oldPw} onChange={e => setOldPw(e.target.value)} placeholder="原密码" />
                  <PwInput label="新密码" autoComplete="new-password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="新密码，至少 8 位，要有字母和数字" />
                  {pwError && <p className="text-red-400 text-sm px-1" role="alert">{pwError}</p>}
                  {pwDone && <p className="text-green-400 text-xs px-1">密码修改成功</p>}
                  <button onClick={handlePasswordChange} disabled={pwSaving || !newPw}
                    className="w-full py-3 bg-blue-600 disabled:opacity-50 text-white font-bold text-sm rounded-xl">
                    {pwSaving ? '保存中…' : '确认修改'}
                  </button>
                </div>
              )}
            </>
          )}

          {backup}

          {/* ── 更多 ── */}
          <div className="h-px bg-gray-800 mx-4 mt-2" />
          <SectionHeader title="更多" />
          <Row icon={MessageSquare} label="意见反馈" onClick={() => onNavigate({ screen: 'feedback' })} />
          <Row icon={Info} label="关于 Poker+" onClick={() => onNavigate({ screen: 'about' })} />

          {/* ── 退出 & 注销 ── */}
          <div className="h-px bg-gray-800 mx-4 mt-2" />
          <button onClick={() => setShowSignOutConfirm(true)}
            className="flex items-center gap-3 w-full px-4 py-4 active:bg-gray-800 transition-colors">
            <LogOut size={18} color="#cf2340" />
            <span className="text-red-400 text-[15px]">退出登录</span>
          </button>
          <button onClick={() => { setShowDeleteConfirm(true); setDeleteInput(''); }}
            className="flex items-center gap-3 w-full px-4 py-3 active:bg-gray-800 transition-colors">
            <Trash2 size={18} color="#66666e" />
            <span className="text-gray-500 text-[15px]">注销账号</span>
          </button>
        </>
      )}

      {showSignOutConfirm && (
        <Sheet title="确认退出登录？" onClose={() => setShowSignOutConfirm(false)}>
          <p className="mute">牌谱会留在本机，重新登录就能看到</p>
          <button className="btn pri" onClick={handleSignOut}>退出登录</button>
          <button className="btn" onClick={() => setShowSignOutConfirm(false)}>取消</button>
        </Sheet>
      )}

      {showDeleteConfirm && (
        <Sheet title="注销账号" onClose={() => setShowDeleteConfirm(false)}>
          <p>服务器上的账号、帖子、评论和牌谱备份会永久删除，无法恢复。本机上的牌谱会保留。</p>
          <PwInput autoComplete="current-password" placeholder="输入密码确认" value={deleteInput} onChange={e => setDeleteInput(e.target.value)} />
          <button className="btn pri" onClick={handleDeleteAccount} disabled={!deleteInput || deleting}>{deleting ? '注销中…' : '确认注销'}</button>
          <button className="btn" onClick={() => setShowDeleteConfirm(false)}>取消</button>
        </Sheet>
      )}
    </main>
  );
}
