import { useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import { ls } from '../lib/store.ts';

/** 服务器上设置的联系邮箱。记住上次的，断网也能看到 */
export function useConfig() {
  const [c, set] = useState(() => ls.get('pp_conf', { contact: '', reset: false }));
  useEffect(() => { api('GET', '/config').then(r => { ls.set('pp_conf', r); set(r); }).catch(() => {}); }, []);
  return c;
}
export const useContact = () => useConfig().contact || '';
