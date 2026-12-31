import { useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import { usePosts } from './usePosts';

/** 某个用户的主页 */
export function useUserPosts(userId) {
  const [profile, setProfile] = useState(null);
  const list = usePosts('all', { user: userId });
  useEffect(() => { let live = true; api('GET', `/users/${userId}`).then(r => live && setProfile(r.profile)).catch(() => {}); return () => { live = false; }; }, [userId]);
  return { ...list, profile };
}
