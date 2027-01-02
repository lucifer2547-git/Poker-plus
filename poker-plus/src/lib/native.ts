// 网页和手机 App 的差别都收在这里。网页构建时 APP 是 false，下面这些分支会整段去掉。
export const APP = import.meta.env.VITE_APP === "1";
const SITE = import.meta.env.VITE_SITE || "https://poker-plus.hare-games.com"; // VITE_SITE 只在自动测试里用
/** 接口和头像的前缀：App 里页面装在本机，要写全地址 */
export const HOST = APP ? SITE : "";
/** 分享出去的链接一律用正式网址 */
export const ORIGIN = APP ? SITE : location.origin;
export const avatarSrc = (u: string | null | undefined) => (u?.startsWith("/") ? HOST + u : u || null);

// ---- 登录令牌和本机编号：放在系统的偏好存储里，网页存储被系统清理时也还在 ----
let token = "", device = "";
export const appHeaders = (): Record<string, string> => ({ "x-poker-plus": APP ? "app" : "1", ...(token && { authorization: `Bearer ${token}` }), ...(device && { "x-device": device }) });
export async function setToken(t: string) {
  if (!APP) return; token = t; const { Preferences } = await import("@capacitor/preferences");
  await (t ? Preferences.set({ key: "token", value: t }) : Preferences.remove({ key: "token" }));
}
export async function bootNative() {
  if (!APP) return;
  const { Preferences } = await import("@capacitor/preferences");
  token = (await Preferences.get({ key: "token" })).value ?? ""; device = (await Preferences.get({ key: "device" })).value ?? "";
  if (!device) { device = crypto.randomUUID(); await Preferences.set({ key: "device", value: device }); }
  // 按下关键按钮时轻轻震一下
  const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
  addEventListener("click", (e) => { if ((e.target as Element).closest?.(".chip,.suit button,.key button,.key-s,.vote-b button,.acts .btn,.seat-b,.lk,.ib[aria-pressed]")) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}); }, true);
}

// ---- 牌谱的第二份：除了浏览器数据库，再写一个文件。系统空间不足清掉网页存储时，从文件恢复 ----
const FILE = "poker-plus-records.json";
let timer: any, get: (() => string) | null = null;
async function flush() {
  if (!get) return; const data = get(); get = null; clearTimeout(timer);
  const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
  // 先写临时文件再换名，写到一半退出也不会弄坏上一份
  await Filesystem.writeFile({ path: FILE + ".tmp", data, directory: Directory.Library, encoding: Encoding.UTF8 });
  await Filesystem.deleteFile({ path: FILE, directory: Directory.Library }).catch(() => {});
  await Filesystem.rename({ from: FILE + ".tmp", to: FILE, directory: Directory.Library });
}
export function mirror(f: () => string) { if (!APP) return; get = f; clearTimeout(timer); timer = setTimeout(() => flush().catch((e) => console.error(e)), 800); }
if (APP) document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush().catch(() => {}); });
export async function readMirror(): Promise<any[]> {
  if (!APP) return []; const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
  for (const path of [FILE, FILE + ".tmp"]) { try { const r = JSON.parse((await Filesystem.readFile({ path, directory: Directory.Library, encoding: Encoding.UTF8 })).data as string); if (Array.isArray(r)) return r; } catch {} }
  return [];
}

// ---- 复制和分享 ----
export async function copyText(t: string): Promise<boolean> {
  try { if (APP) { const { Clipboard } = await import("@capacitor/clipboard"); await Clipboard.write({ string: t }); } else await navigator.clipboard.writeText(t); return true; } catch { return false; }
}
const b64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => no(r.error); r.readAsDataURL(b); });
/** 系统分享面板（存相册、发微信都在里面）；不支持时直接下载 */
export async function shareFile(name: string, blob: Blob, title = "") {
  if (APP) {
    const { Filesystem, Directory } = await import("@capacitor/filesystem"), { Share } = await import("@capacitor/share");
    const { uri } = await Filesystem.writeFile({ path: name, data: await b64(blob), directory: Directory.Cache });
    try { await Share.share({ files: [uri] }); } catch (e) { if (!/cancel/i.test(String((e as Error)?.message))) throw e; } return;
  }
  const f = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
