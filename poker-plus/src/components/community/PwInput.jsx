import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** 带“显示密码”按钮的密码框 */
export default function PwInput({ label = '密码', ...p }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...p} autoCapitalize="none" autoCorrect="off" type={show ? 'text' : 'password'} aria-label={label} spellCheck={false} className="inp pr-12" />
      <button type="button" aria-label={show ? '隐藏密码' : '显示密码'} aria-pressed={show} onClick={() => setShow((v) => !v)} className="ib absolute right-1 top-1">{show ? <EyeOff aria-hidden /> : <Eye aria-hidden />}</button>
    </div>
  );
}
