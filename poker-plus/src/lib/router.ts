import { useSyncExternalStore } from "react";
import { DEMO } from "./api.ts";
// 每个页面都有自己的地址，手机返回键可用。体验版嵌在别的页面里，只用内存地址。
/** 这一页是不是通过“返回”或刷新来到的 */
let popped = true; export const isBack = () => popped;
// iPhone 限制 30 秒内最多 100 次，超了会报错，不能影响跳转
const keepY = () => { try { history.replaceState({ ...history.state, y: Math.round(scrollY) }, ""); } catch {} };
/** 内容是异步出来的，等页面够高了再滚回去；用户一动手就停 */
function restoreY(y: number) {
  if (!y) return scrollTo(0, 0); let on = true; const t0 = performance.now(), stop = () => { on = false; };
  for (const e of ["touchstart", "wheel", "keydown"]) addEventListener(e, stop, { once: true, passive: true });
  const tick = () => { if (!on) return; if (document.documentElement.scrollHeight - innerHeight >= y) { scrollTo(0, y); return; } performance.now() - t0 < 2500 ? requestAnimationFrame(tick) : scrollTo(0, y); }; requestAnimationFrame(tick);
}
if (!DEMO) {
  history.scrollRestoration = "manual"; addEventListener("pagehide", keepY); addEventListener("popstate", () => { popped = true; restoreY(history.state?.y ?? 0); }, true); restoreY(history.state?.y ?? 0);
  // 滚动停下来就记住位置：点系统返回键时来不及再记
  let t: any; addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(keepY, 150); }, { passive: true });
}
let mem = ["/"]; const subs = new Set<() => void>(); const fire = () => { popped = false; subs.forEach((f) => f()); scrollTo(0, 0); };
const cur = () => (DEMO ? mem[mem.length - 1] : location.pathname);
export const here = cur;
// 返回时只挂一个监听，一次通知所有人。各挂各的话，浏览器会在两个监听之间先刷新一部分界面：正要离开的页面会拿到新地址
addEventListener("popstate", () => subs.forEach((f) => f()));
export const usePath = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, cur);
export function nav(to: string, replace = false) {
  if (DEMO) { replace ? (mem[mem.length - 1] = to) : mem.push(to); }
  else if (replace) history.replaceState({ ...history.state, y: 0 }, "", to); else { keepY(); history.pushState({ n: (history.state?.n ?? 0) + 1 }, "", to); }
  fire();
}
export function back(fallback = "/") {
  if (DEMO) { mem.length > 1 ? mem.pop() : (mem = [fallback]); fire(); }
  else if (history.state?.n) history.back(); else nav(fallback, true);
}

/** 社区页面用 { screen, params } 导航，这里统一换成地址 */
let editing: any = null; export const editingPost = () => editing;
export function go({ screen, params }: { screen: string; params?: any }) {
  if (screen === "editPost") { editing = params.post; return nav(`/edit/${params.post.id}`); }
  nav(({ feed: "/feed", post: `/p/${params?.postId}`, create: "/talk", search: "/search", notifications: "/notifications", userProfile: `/u/${params?.userId}`, myPosts: `/u/${params?.userId}`, login: "/login", register: "/register", settings: "/me", myLikes: "/likes", about: "/about", blocks: "/blocks", admin: "/admin", privacy: "/privacy", terms: "/terms", reset: "/reset", feedback: "/feedback", notificationSettings: "/notify-settings" } as Record<string, string>)[screen] ?? "/");
}
