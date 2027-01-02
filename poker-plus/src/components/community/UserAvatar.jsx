import React from 'react';
import { avatarSrc } from '../../lib/native.ts';

// 同一个棕色系里深浅不同，只为区分人
const COLORS = ['#3d3126', '#4a3a2a', '#332b25', '#56452f', '#40302a', '#4b4034'];
const hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

export default function UserAvatar({ nickname, avatarUrl = null, size = 32 }) {
  const n = nickname || '?', box = { width: size, height: size };
  if (avatarUrl) return <img className="ava" src={avatarSrc(avatarUrl)} alt="" width={size} height={size} style={box} />;
  return <span className="ava" aria-hidden style={{ ...box, fontSize: Math.max(12, Math.round(size * 0.42)), background: COLORS[hash(n) % COLORS.length] }}>{n.charAt(0).toUpperCase()}</span>;
}
