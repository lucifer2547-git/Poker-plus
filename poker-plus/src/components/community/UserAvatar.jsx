import React from 'react';

const COLORS = ['#2563c9', '#0b7d55', '#a15c00', '#c7323f', '#6d45c9', '#bf2f74', '#0d7a72', '#b9500b'];

function colorForNickname(nickname = '') {
  let h = 0;
  for (let i = 0; i < nickname.length; i++) h = (h * 31 + nickname.charCodeAt(i)) & 0xffffffff;
  return COLORS[Math.abs(h) % COLORS.length];
}

/**
 * 用户头像：有 avatar_url 则显示图片，否则显示昵称首字母彩色背景
 */
export default function UserAvatar({ nickname = '?', avatarUrl = null, size = 32 }) {
  const bg = colorForNickname(nickname);
  const initial = nickname.charAt(0).toUpperCase();
  const fontSize = Math.round(size * 0.4);

  const base = {
    width: size, height: size, borderRadius: '50%',
    flexShrink: 0, overflow: 'hidden',
  };

  if (avatarUrl) {
    return (
      <div style={base}>
        <img src={avatarUrl} alt="" width={size} height={size} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
    );
  }

  return (
    <div
      style={{ ...base, backgroundColor: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      aria-hidden="true"
    >
      <span style={{ color: 'white', fontWeight: 700, fontSize, lineHeight: 1 }}>{initial}</span>
    </div>
  );
}
