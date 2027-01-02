// 本地优先的数据层。
// 规则：每次改动先写进本机 IndexedDB 才算保存成功；同步只是把本机的改动搬到服务器。
// 任何网络错误、登录过期都只会让记录保持“待同步”，不会删除或隐藏它。
import { useSyncExternalStore } from "react";
import { api, ApiError, DEMO } from "./api.ts";
import { bootNative, mirror, readMirror, setToken } from "./native.ts";
import { fromLegacy } from "../../shared/legacy.ts";
import { isHand, type Hand } from "../../shared/hand.ts";

export type Rec = { id: string; kind: "hand" | "ledger"; data: any; updated: number; deleted: boolean; dirty: boolean; owner: string | null; bad?: boolean };
export type User = { id: string; email: string; nick: string; bio: string; created: number; admin: boolean; avatar_url: string | null; nickname_changed_at: string | null; post_count: number; like_count: number };
type S = { ready: boolean; user: User | null; recs: Map<string, Rec>; sync: "idle" | "busy" | "offline" | "expired" | "error"; lastSync: number; persistent: boolean; v: number };

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""));
export const ls = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k: string, v: unknown) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};

let state: S = { ready: false, user: ls.get<User | null>("pp_user", null), recs: new Map(), sync: "idle", lastSync: ls.get("pp_last", 0), persistent: true, v: 0 };
const subs = new Set<() => void>();
const set = (p: Partial<S>) => { state = { ...state, ...p, v: state.v + 1 }; subs.forEach((f) => f()); };
export const getState = () => state;
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);

// ---- IndexedDB ----
let dbp: Promise<IDBDatabase> | null = null;
const db = () => (dbp ??= new Promise((ok, no) => {
  const r = indexedDB.open("poker-plus", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("records", { keyPath: "id" });
  r.onsuccess = () => { const d = r.result; d.onclose = d.onversionchange = () => { d.close(); dbp = null; }; ok(d); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error("blocked"));
}));
async function write(rs: Rec[]) {
  if (!rs.length || !state.persistent) return;
  // iPhone 切到后台久了会断开数据库连接，重连一次再写
  try { await put(rs); } catch { dbp = null; await put(rs); }
  chan?.postMessage(1);
}
async function put(rs: Rec[]) {
  const d = await db();
  await new Promise<void>((ok, no) => {
    const t = d.transaction("records", "readwrite", { durability: "strict" });
    rs.forEach((r) => t.objectStore("records").put(r));
    t.oncomplete = () => ok(); t.onerror = () => no(t.error); t.onabort = () => no(t.error);
  });
}
async function readAll(): Promise<Rec[]> {
  const d = await db();
  return new Promise((ok, no) => { const q = d.transaction("records").objectStore("records").getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
}
// 多个标签页：别的页写了数据或登录/退出，这页跟着更新
const chan = (() => { try { return new BroadcastChannel("poker-plus"); } catch { return null; } })();
async function reread() {
  if (!state.ready || !state.persistent) return;
  try { const m = new Map(state.recs); for (const r of await readAll()) { const l = m.get(r.id); if (!l || r.updated > l.updated || (r.updated === l.updated && (r.owner !== l.owner || r.dirty !== l.dirty))) m.set(r.id, r); } set({ recs: m }); } catch {}
}
async function commit(rs: Rec[]) {
  await write(rs); // 先落盘，再更新界面
  const m = new Map(state.recs); rs.forEach((r) => m.set(r.id, r)); set({ recs: m });
  if (rs.length) mirror(() => JSON.stringify([...state.recs.values()]));
}

// ---- 读 ----
export const mine = (s: S, kind: Rec["kind"]) => [...s.recs.values()].filter((r) => r.kind === kind && !r.deleted && r.owner === (s.user?.id ?? null));
export const handsOf = (s: S) => mine(s, "hand").sort((a, b) => (b.data as Hand).playedAt - (a.data as Hand).playedAt);
/** 文件夹就是牌局名；没起名字的自动名（如“12/30周三牌局”）算未归类，返回空 */
export const folderOf = (h: Hand) => (!h.session || /^\d+\/\d+周.牌局$/.test(h.session) ? "" : h.session);
/** 批量改牌谱：一次写盘、一次同步 */
export async function patchHands(ids: string[], f: (h: Hand) => Partial<Hand>) {
  const now = Date.now(); await commit(ids.map((id) => state.recs.get(id)).filter((r): r is Rec => !!r).map((r) => ({ ...r, data: { ...r.data, ...f(r.data) }, dirty: true, bad: false, updated: Math.max(now, r.updated + 1) }))); sync();
}
export async function removeMany(ids: string[], deleted = true) {
  const now = Date.now(); await commit(ids.map((id) => state.recs.get(id)).filter((r): r is Rec => !!r).map((r) => ({ ...r, deleted, dirty: true, updated: Math.max(now, r.updated + 1) }))); sync();
}
export const pending = (s: S) => [...s.recs.values()].filter((r) => r.dirty && r.owner === s.user?.id && !r.bad).length;
/** 属于某个已退出账号、仍留在本机的牌谱数 */
export const parked = (s: S) => (s.user ? 0 : [...s.recs.values()].filter((r) => r.owner && !r.deleted && r.kind === "hand").length);

// ---- 写 ----
export async function save(kind: Rec["kind"], data: any, id = uid()) {
  const old = state.recs.get(id);
  await commit([{ id, kind, data, updated: Math.max(Date.now(), (old?.updated ?? 0) + 1), deleted: false, dirty: true, owner: old?.owner ?? state.user?.id ?? null }]);
  sync(); return id;
}
export async function remove(id: string) {
  const r = state.recs.get(id); if (!r) return;
  await commit([{ ...r, deleted: true, dirty: true, updated: Math.max(Date.now(), r.updated + 1) }]); sync();
}
export async function restore(id: string) {
  const r = state.recs.get(id); if (!r?.data) return;
  await commit([{ ...r, deleted: false, dirty: true, updated: Math.max(Date.now(), r.updated + 1) }]); sync();
}

// ---- 同步 ----
let running: Promise<void> | null = null, again = false;
export function sync(): Promise<void> {
  if (DEMO || !state.user || !state.ready) return Promise.resolve();
  if (running) { again = true; return running; }
  running = doSync().finally(() => { running = null; if (again) { again = false; if (state.sync === "idle") sync(); } });
  return running;
}
async function doSync() {
  const me = state.user!.id, ck = `pp_cursor_${me}`;
  set({ sync: "busy" });
  try {
    for (let guard = 0; guard < 200; guard++) {
      const push = [...state.recs.values()].filter((r) => r.dirty && !r.bad && r.owner === me).slice(0, 100);
      const res = await api("POST", "/sync", { since: ls.get(ck, 0), changes: push.map(({ id, kind, data, updated, deleted }) => ({ id, kind, data: deleted ? null : data, updated, deleted })) });
      if (state.user?.id !== me) return;
      const out = new Map<string, Rec>();
      const cur = (id: string) => out.get(id) ?? state.recs.get(id);
      for (const p of push) {
        const now = state.recs.get(p.id)!;
        if (res.invalid.includes(p.id)) out.set(p.id, { ...now, bad: true });
        else if (res.accepted.includes(p.id) && now.updated === p.updated) out.set(p.id, { ...now, dirty: false });
      }
      for (const c of [...res.changes, ...res.stale]) {
        const l = cur(c.id);
        if (l && l.owner !== me && l.owner !== null) continue;
        if (l && (l.dirty ? l.updated >= c.updated : l.updated > c.updated)) continue;
        // 删除标记带上本机原数据，方便撤销
        out.set(c.id, { id: c.id, kind: c.kind, data: c.data ?? l?.data ?? null, updated: c.updated, deleted: c.deleted, dirty: false, owner: me });
      }
      // 服务器从旧备份恢复过：把本机已有的全部重新推一遍，补回缺的部分
      if (res.reset) for (const r of state.recs.values()) if (r.owner === me && !out.has(r.id)) out.set(r.id, { ...r, dirty: true });
      await commit([...out.values()]);
      ls.set(ck, res.cursor);
      const left = [...state.recs.values()].some((r) => r.dirty && !r.bad && r.owner === me);
      if (!res.more && !left) break;
    }
    const t = Date.now(); ls.set("pp_last", t); set({ sync: "idle", lastSync: t });
  } catch (e) {
    const s = e instanceof ApiError ? e.status : -1;
    set({ sync: s === 401 ? "expired" : s === 0 ? "offline" : "error" });
  }
}

// ---- 账号 ----
// 记住每个账号编号对应的邮箱：服务器数据丢失、用同一邮箱重新注册后，本机牌谱能认回来
const owners = () => ls.get<Record<string, string>>("pp_owners", {});
/** 没有主人的、或属于同一邮箱旧账号的记录，都归到这个账号 */
async function adopt(user: User) {
  const o = owners(), mail = user.email.toLowerCase(); if (o[user.id] !== mail) ls.set("pp_owners", { ...o, [user.id]: mail });
  await commit([...state.recs.values()].filter((r) => r.owner === null || (r.owner !== user.id && o[r.owner] === mail)).map((r) => ({ ...r, owner: user.id, dirty: true, bad: false })));
}
async function enter(user: User) {
  ls.set("pp_user", user);
  set({ user, sync: "idle" });
  await adopt(user); // 未登录时记的牌全部归到这个账号
  if (!DEMO) sync();
}
const welcome = async (r: { user: User; token?: string }) => { if (r.token) await setToken(r.token); await enter(r.user); };
export async function signIn(email: string, password: string) { await welcome(await api("POST", "/login", { email, password })); }
export async function signUp(email: string, password: string, nick: string) { await welcome(await api("POST", "/register", { email, password, nick })); }
export async function resetPw(email: string, code: string, password: string) { await welcome(await api("POST", "/reset/confirm", { email, code, password })); }
export async function signOut() { try { await api("POST", "/logout"); } catch {} await setToken(""); ls.set("pp_user", null); set({ user: null, sync: "idle" }); }
export function setUser(user: User) { ls.set("pp_user", user); set({ user }); }
export async function forgetAccount() {
  const id = state.user!.id; await setToken(""); ls.set("pp_user", null); ls.set(`pp_cursor_${id}`, null);
  // 注销后牌谱留在本机，变回未登录状态的本地记录
  const rs = [...state.recs.values()].filter((r) => r.owner === id).map((r) => ({ ...r, owner: null, dirty: true }));
  set({ user: null, sync: "idle" }); await commit(rs);
}

export const refreshMe = () => api("GET", "/me").then((r) => { if (r.user && state.user?.id === r.user.id) setUser(r.user); }).catch(() => {});

// ---- 备份文件 ----
export const exportAll = () => JSON.stringify({ app: "poker-plus", v: 2, at: new Date().toISOString(), records: [...mine(state, "hand"), ...mine(state, "ledger")].map(({ id, kind, data, updated }) => ({ id, kind, data, updated })) }, null, 1);
export async function importAll(text: string): Promise<number> {
  let j: any; try { j = JSON.parse(text); } catch { throw new Error("这不是 Poker+ 的备份文件"); }
  const owner = state.user?.id ?? null, out: Rec[] = [];
  // 旧版导出 / Supabase saved_games 表导出的 JSON 数组也认
  const items: any[] = Array.isArray(j) ? j.map(legacyRec) : j?.app === "poker-plus" && Array.isArray(j.records) ? j.records : [];
  for (const x of items) {
    if (!x || typeof x.id !== "string" || !["hand", "ledger"].includes(x.kind) || (x.kind === "hand" && !isHand(x.data)) || (x.kind === "ledger" && !x.data)) continue;
    let id = x.id; const old = state.recs.get(id);
    if (old && !old.deleted && old.owner === owner) continue;
    if (old && old.owner !== owner) id = uid();
    out.push({ id, kind: x.kind, data: x.data, updated: Math.max(Date.now(), (old?.updated ?? 0) + 1), deleted: false, dirty: true, owner });
  }
  if (!items.length) throw new Error("文件里没有找到牌谱");
  await commit(out); sync(); return out.length;
}
function legacyRec(g: any) {
  const src = g?.game_data ? { ...g.game_data, id: g.id, created_at: g.created_at } : g;
  const data = fromLegacy(src); return data && { id: `old-${String(src.id).replace(/[^\w-]/g, "")}`.slice(0, 60), kind: "hand", data };
}
async function importOld() {
  if (ls.get("pp_old_done", false)) return 0;
  const owner = state.user?.id ?? null, out: Rec[] = [];
  const base = { updated: Date.now(), deleted: false, dirty: true, owner };
  for (const g of ls.get<any[]>("pokerSavedGames", []) ?? []) { const r = legacyRec(g); if (r && !state.recs.has(r.id)) out.push({ ...base, id: r.id, kind: "hand", data: r.data }); }
  for (const l of ls.get<any[]>("poker_ledger_records", []) ?? []) {
    const id = `oldl-${l?.id}`; if (!l || state.recs.has(id)) continue;
    const { id: _i, ...data } = l;
    out.push({ ...base, id, kind: "ledger", data });
  }
  await commit(out); ls.set("pp_old_done", true); // 旧数据原样保留，不删除
  return out.length;
}

export let importedOld = 0;
export async function boot() {
  await bootNative().catch((e) => console.error(e));
  try { const rs = await readAll(); state.recs = new Map(rs.map((r) => [r.id, r])); }
  catch { state.persistent = false; }
  if (!state.recs.size) { const rs = (await readMirror()).filter((r) => r && typeof r.id === "string"); if (rs.length) { state.recs = new Map(rs.map((r) => [r.id, r])); await write(rs).catch(() => {}); } } // 只有 App 有第二份
  try { importedOld = await importOld(); } catch {}
  set({ ready: true });
  if (DEMO) return;
  navigator.storage?.persist?.().catch(() => {});
  // 上次登录后还没归类完就刷新了，或另一个标签页在登录前记的牌：这里补上
  if (state.user) { await adopt(state.user).catch(() => {}); sync(); refreshMe(); }
  else api("GET", "/me").then((r) => r.user && enter(r.user)).catch(() => {});
  addEventListener("storage", (e) => {
    if (e.key !== "pp_user") return; const user = ls.get<User | null>("pp_user", null);
    if (user?.id !== state.user?.id) { set({ user, sync: "idle" }); reread().then(() => user && adopt(user)).then(() => sync()).catch(() => {}); }
  });
  if (chan) chan.onmessage = () => { reread(); };
  addEventListener("online", () => sync());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sync(); });
  setInterval(() => { if (state.sync === "offline" || state.sync === "error" || pending(state)) sync(); }, 30000);
}
