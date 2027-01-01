import React from 'react';
import { here } from '../../lib/router.ts';
import { ls } from '../../lib/store.ts';
import { Sheet } from '../../record/ui.tsx';

/** 未登录时点发帖、评论、点赞会弹出来 */
export default function AuthModal({ open, onClose, onNavigate }) {
  if (!open) return null;
  // 登录或注册完回到当前这一页
  const to = (screen) => { ls.set('pp_after', here()); onClose(); onNavigate({ screen }); };
  return (
    <Sheet title="登录后继续" onClose={onClose}>
      <p className="mute">写好的内容会留着，登录后接着发</p>
      <button className="btn pri" onClick={() => to('register')}>注册新账号</button>
      <button className="btn" onClick={() => to('login')}>已有账号，去登录</button>
    </Sheet>
  );
}
