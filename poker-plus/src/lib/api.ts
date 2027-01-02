import { demoApi } from "./demo.ts";
import { tr } from "./i18n.ts";
import { APP, HOST, appHeaders } from "./native.ts";
export const DEMO = import.meta.env.VITE_DEMO === "1";
// 体验版跑在沙盒页面里，浏览器不允许弹确认框
export const ask = (m: string) => DEMO || confirm(m);
export class ApiError extends Error { status: number; constructor(status: number, m: string) { super(m); this.status = status; } }

/** 旧 iPhone 和微信内置浏览器没有 AbortSignal.timeout */
function timeout(ms: number) { if (AbortSignal.timeout) return AbortSignal.timeout(ms); const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  if (DEMO) return demoApi(method, path, body) as T;
  let r: Response;
  try {
    r = await fetch(HOST + "/api" + path, { method, credentials: APP ? "omit" : "same-origin", signal: timeout(20000),
      headers: { ...appHeaders(), ...(body !== undefined && { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiError(0, "连不上服务器，请检查网络后重试"); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new ApiError(r.ok ? 502 : r.status, j?.error ? tr(j.error) : "服务器暂时不可用，请稍后重试");
  return j;
}
