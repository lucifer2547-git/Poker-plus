import { useSyncExternalStore } from "react";
import { DEMO } from "./api.ts";
// 每个页面都有自己的地址，手机返回键可用。体验版嵌在别的页面里，只用内存地址。
let mem = ["/"]; const subs = new Set<() => void>(); const fire = () => { subs.forEach((f) => f()); scrollTo(0, 0); };
const cur = () => (DEMO ? mem[mem.length - 1] : location.pathname);
export const usePath = () => useSyncExternalStore((f) => { subs.add(f); addEventListener("popstate", f); return () => { subs.delete(f); removeEventListener("popstate", f); }; }, cur);
export function nav(to: string, replace = false) {
  if (DEMO) { replace ? (mem[mem.length - 1] = to) : mem.push(to); }
  else if (replace) history.replaceState(history.state, "", to); else history.pushState({ n: (history.state?.n ?? 0) + 1 }, "", to);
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
  nav(({ feed: "/feed", post: `/p/${params?.postId}`, create: "/talk", search: "/search", notifications: "/notifications", userProfile: `/u/${params?.userId}`, myPosts: `/u/${params?.userId}`, login: "/login", register: "/register", settings: "/me", myLikes: "/likes", about: "/about", feedback: "/feedback", notificationSettings: "/notify-settings" } as Record<string, string>)[screen] ?? "/");
}
