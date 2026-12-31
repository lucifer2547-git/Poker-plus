import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import { useAuth } from '../contexts/AuthContext';

/** 通知。回到页面和每分钟各刷新一次 */
export function useNotifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const load = useCallback(async () => {
    if (!user) { setNotifications([]); setLoading(false); return; }
    try { setNotifications((await api('GET', '/notifications')).notifications); setError(null); } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [user?.id]);
  useEffect(() => {
    load(); const see = () => document.visibilityState === 'visible' && load(); const t = setInterval(see, 60000); document.addEventListener('visibilitychange', see);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', see); };
  }, [load]);
  const markAllRead = async () => { setNotifications(n => n.map(x => ({ ...x, is_read: true }))); try { await api('POST', '/notifications/read'); } catch { load(); } };
  return { notifications, loading, unreadCount: notifications.filter(n => !n.is_read).length, markAllRead, refresh: load, error };
}
