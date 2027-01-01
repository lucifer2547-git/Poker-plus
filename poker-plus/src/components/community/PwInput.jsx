import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** 带“显示密码”按钮的密码框 */
export default function PwInput({ label = '密码', ...p }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...p} type={show ? 'text' : 'password'} aria-label={label} spellCheck={false} className="inp pr-12" />
      <button type="button" aria-label={show ? '隐藏密码' : '显示密码'} aria-pressed={show} onClick={() => setShow((v) => !v)} className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 grid place-items-center text-gray-500">{show ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}</button>
    </div>
  );
}
