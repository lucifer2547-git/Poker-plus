import React from 'react';
import { Heart } from 'lucide-react';
import { useLike } from '../../hooks/useLike';
import { useAuth } from '../../contexts/AuthContext';

export default function LikeButton({ targetType, targetId, initialCount = 0, initialLiked = false, onNeedAuth, small = false }) {
  const { user } = useAuth();
  const { liked, count, toggle } = useLike(targetType, targetId, initialCount, initialLiked);

  const handleClick = (e) => {
    e.stopPropagation();
    if (!user) { onNeedAuth?.(); return; }
    toggle();
  };

  const iconSize = small ? 16 : 18;

  return (
    <button
      aria-label="点赞" aria-pressed={liked}
      onClick={handleClick}
      className={`flex items-center gap-1 min-h-[40px] min-w-[40px] ${
        liked ? 'text-brand' : 'text-gray-500'
      }`}
    >
      <Heart size={iconSize} fill={liked ? 'currentColor' : 'none'} strokeWidth={2} />
      <span className={`${'text-[13px] tabular-nums'} font-medium`}>{count || ''}</span>
    </button>
  );
}
