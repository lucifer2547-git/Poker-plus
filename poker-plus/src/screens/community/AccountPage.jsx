import React, { useEffect, useRef, useState } from 'react';
import { Ban, Camera, Download, Flag, Lock, LogOut, MessageSquare, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import UserAvatar from '../../components/community/UserAvatar';
import PwInput from '../../components/community/PwInput';
import { SyncChip } from '../../record/record.tsx';
import { Bar, Sheet, toast } from '../../record/ui.tsx';
import { ask, DEMO } from '../../lib/api.ts';
import { shareFile } from '../../lib/native.ts';
import { exportAll, handsOf, importAll, pending, refreshMe, useStore } from '../../lib/store.ts';

// 账号、备份和其他不常用的都收在这一页
export default function AccountPage({ onBack, onNavigate }) {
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
    shareFile(`poker-plus-${new Date().toISOString().slice(0, 10)}.json`, new Blob([exportAll()], { type: 'application/json' })).catch(() => toast('导出失败，请重试'));
  };
  const doImport = async (f) => { if (!f) return; try { const n = await importAll(await f.text()); toast(n ? `导入了 ${n} 条记录` : '这些记录本机都已经有了'); } catch (e) { toast(e.message); } };
  const Row = ({ icon: I, label, value, onClick, danger, ...p }) => <li><button className={danger ? 'danger' : ''} onClick={onClick} {...p}><I aria-hidden /><span>{label}</span>{value && <em>{value}</em>}</button></li>;
  return (
    <main className="rec page"><Bar title="账号与备份" onBack={onBack} />
      {isLoggedIn && (editing ? <div className="form" style={{ marginTop: 12 }}>
        <button type="button" aria-label="换头像" onClick={() => fileInputRef.current?.click()} style={{ position: 'relative', alignSelf: 'flex-start' }}><UserAvatar nickname={profile?.nickname} avatarUrl={profile?.avatar_url} size={76} /><span className="ib" style={{ position: 'absolute', right: -10, bottom: -8, width: 36, height: 36, background: 'var(--s3)' }}>{avatarUploading ? '…' : <Camera aria-hidden style={{ width: 17 }} />}</span></button>
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
        <label className="field"><span>昵称</span><input autoComplete="nickname" autoCapitalize="none" autoCorrect="off" value={nickname} onChange={e => setNickname(e.target.value)} maxLength={20} disabled={!canChangeNickname} />{!canChangeNickname && <small>{nicknameCountdown} 天后才能再改</small>}</label>
        <label className="field"><span>简介</span><textarea value={bio} onChange={e => setBio(e.target.value)} maxLength={100} rows={3} /></label>
        {saveError && <p className="err" role="alert">{saveError}</p>}
        <div className="two"><button className="btn" onClick={() => setEditing(false)}>取消</button><button className="btn pri" onClick={handleSave} disabled={saving || !nickname.trim()}>{saving ? '保存中…' : '保存'}</button></div>
      </div> : <button className="me-h" onClick={() => { setNickname(profile?.nickname || ''); setBio(profile?.bio || ''); setSaveError(''); setEditing(true); }}><UserAvatar nickname={profile?.nickname} avatarUrl={profile?.avatar_url} size={60} /><span style={{ flex: 1, minWidth: 0 }}><b className="one">{profile?.nickname}</b><small>{user?.email}</small></span><span className="link">编辑</span></button>)}
      <section className="sec"><h2>牌谱备份</h2><SyncChip />
        <ul className="rows"><Row icon={Download} label="导出备份文件" onClick={doExport} /><Row icon={Upload} label="导入备份文件" onClick={() => importRef.current?.click()} /></ul>
        <input ref={importRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { doImport(e.target.files?.[0]); e.target.value = ''; }} /></section>
      <section className="sec"><ul className="rows">
        {isLoggedIn && <Row icon={Lock} label="修改密码" aria-expanded={showPwForm} onClick={() => { setShowPwForm(v => !v); setPwError(''); setPwDone(false); }} />}
        {showPwForm && <li className="form" style={{ gap: 10, padding: '4px 8px 16px' }}><PwInput label="原密码" autoComplete="current-password" value={oldPw} onChange={e => setOldPw(e.target.value)} placeholder="原密码" /><PwInput label="新密码" autoComplete="new-password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="新密码，至少 8 位，含字母和数字" />{pwError && <p className="err" role="alert">{pwError}</p>}{pwDone && <p className="mute" role="status">密码已修改</p>}<button className="btn pri" onClick={handlePasswordChange} disabled={pwSaving || !newPw}>{pwSaving ? '保存中…' : '确认修改'}</button></li>}
        {isLoggedIn && <Row icon={Ban} label="黑名单" onClick={() => onNavigate({ screen: 'blocks' })} />}
        {user?.admin && <Row icon={Flag} label="处理举报" onClick={() => onNavigate({ screen: 'admin' })} />}
        <Row icon={MessageSquare} label="意见反馈" onClick={() => onNavigate({ screen: 'feedback' })} />
        {isLoggedIn && <><Row icon={LogOut} label="退出登录" onClick={() => setShowSignOutConfirm(true)} /><Row icon={Trash2} label="注销账号" danger onClick={() => { setShowDeleteConfirm(true); setDeleteInput(''); }} /></>}</ul></section>

      {showSignOutConfirm && (
        <Sheet title="退出登录？" onClose={() => setShowSignOutConfirm(false)}>
          <p className="mute">牌谱会留在本机</p>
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
