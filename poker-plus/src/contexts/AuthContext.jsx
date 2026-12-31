import React, { createContext, useContext, useMemo } from 'react';
import { api } from '../lib/api.ts';
import { forgetAccount, setUser, signIn, signOut, signUp, useStore } from '../lib/store.ts';

// 登录状态放在本地存储层里（lib/store.ts），这里只负责给界面提供原来的接口。
const AuthContext = createContext(null);
const wrap = async (f) => { try { await f(); return { error: null }; } catch (e) { return { error: { message: e.message } }; } };

/** 头像裁成 256 的正方形再上传 */
async function shrink(file) {
  const img = await createImageBitmap(file); const s = Math.min(img.width, img.height); const c = document.createElement('canvas'); c.width = c.height = 256;
  c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
  return c.toDataURL('image/jpeg', 0.85);
}

export function AuthProvider({ children }) {
  const { user: u } = useStore();
  const value = useMemo(() => ({
    user: u && { id: u.id, email: u.email, admin: u.admin },
    profile: u && { id: u.id, nickname: u.nick, bio: u.bio, avatar_url: u.avatar_url, nickname_changed_at: u.nickname_changed_at, post_count: u.post_count, like_count: u.like_count },
    isLoggedIn: !!u, loading: false, tokenReady: true, signOut,
    signInWithEmail: (email, password) => wrap(() => signIn(email, password)),
    signUpWithEmail: (email, password, nickname) => wrap(() => signUp(email, password, nickname)),
    updateProfile: ({ nickname, bio }) => wrap(async () => setUser((await api('PATCH', '/me', { nick: nickname, bio })).user)),
    uploadAvatar: (file) => wrap(async () => { let avatar; try { avatar = await shrink(file); } catch { throw new Error('这张图片打不开，换一张试试'); } setUser((await api('PATCH', '/me', { avatar })).user); }),
    changePassword: (oldPassword, password) => wrap(() => api('PATCH', '/me', { oldPassword, password })),
    deleteAccount: (password) => wrap(async () => { await api('DELETE', '/me', { password }); await forgetAccount(); }),
  }), [u]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
