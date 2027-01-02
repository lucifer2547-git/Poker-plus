import { useMemo } from 'react';
import { mine, remove, save, useStore } from '../lib/store.ts';

/** Bankroll 记录。先存本机，再由存储层在后台同步 */
export function useLedger() {
  const store = useStore();
  const records = useMemo(() => mine(store, 'ledger').map(r => ({ ...r.data, id: r.id }))
    .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')) || String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? ''))), [store]);
  const loading = !store.ready, error = null;
  const withProfit = ({ id, ...r }) => ({ ...r, profit: Math.round((r.cashOut - r.buyIn) * 100) / 100 });
  const addRecord = (r) => save('ledger', { createdAt: new Date().toISOString(), ...withProfit(r) });
  const updateRecord = (id, data) => { const old = records.find(r => r.id === id); return old && save('ledger', withProfit({ ...old, ...data }), id); };
  const deleteRecord = (id) => remove(id);

  const summary = useMemo(() => {
    if (!records.length) return null;
    const totalProfit = records.reduce((s, r) => s + r.profit, 0);
    const totalSessions = records.length;
    const avgProfit = totalProfit / totalSessions;
    const bestSession = records.reduce((b, r) => r.profit > b.profit ? r : b, records[0]);
    const worstSession = records.reduce((w, r) => r.profit < w.profit ? r : w, records[0]);
    const totalHours = records.reduce((s, r) => s + (r.duration || 0), 0);
    const profitPerHour = totalHours > 0 ? totalProfit / totalHours : null;
    return { totalProfit, totalSessions, avgProfit, bestSession, worstSession, totalHours, profitPerHour };
  }, [records]);

  const savedLocations = useMemo(() => {
    const seen = new Set();
    const result = [];
    for (const r of records) {
      if (r.location && !seen.has(r.location)) {
        seen.add(r.location);
        result.push(r.location);
      }
    }
    return result;
  }, [records]);

  /** 用过的行程，新的在前 */
  const savedTrips = useMemo(() => [...new Set(records.map(r => r.trip).filter(Boolean))], [records]);

  const locationStats = useMemo(() => {
    const map = {};
    for (const r of records) {
      const key = r.location || null;
      if (!key) continue;
      if (!map[key]) map[key] = { location: key, profit: 0, sessions: 0 };
      map[key].profit += r.profit;
      map[key].sessions += 1;
    }
    return Object.values(map).sort((a, b) => b.profit - a.profit);
  }, [records]);

  return { records, addRecord, updateRecord, deleteRecord, summary, savedLocations, savedTrips, locationStats, loading, error };
}
