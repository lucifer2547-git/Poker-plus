import React from 'react';

// 压暗的底色，只为区分人，不抢牌面的光
const COLORS = ['#34495f', '#2f5546', '#5f4a2c', '#5d3038', '#473a63', '#5c2f4b', '#2b5355', '#5e3d2b'];
const hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

export default function UserAvatar({ nickname, avatarUrl = null, size = 32 }) {
  const n = nickname || '?', box = { width: size, height: size };
  if (avatarUrl) return <img className="ava" src={avatarUrl} alt="" width={size} height={size} style={box} />;
  return <span className="ava" aria-hidden style={{ ...box, fontSize: Math.max(12, Math.round(size * 0.42)), background: COLORS[hash(n) % COLORS.length] }}>{n.charAt(0).toUpperCase()}</span>;
}
