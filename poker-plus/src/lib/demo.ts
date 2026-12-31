// 体验版用的假服务器：只在内存里，刷新即清空。正式构建不会走到这里。
import { positions, type Ev, type Hand } from "../../shared/hand.ts";
const me = { id: "demo-me", email: "demo@example.com", nick: "体验用户", bio: "", created: 0, admin: false, avatar_url: null, nickname_changed_at: null, post_count: 0, like_count: 0 };
const a = (p: number, k: any, to?: number): Ev => ({ t: "act", p, k, ...(to !== undefined && { to }) }), b = (...cards: string[]): Ev => ({ t: "board", cards });
export function sampleHand(): Hand {
  return { v: 2, session: "示例牌局", sessionId: "demo", playedAt: Date.now() - 36e5, sb: 1, bb: 2, ante: 0, blinds: true, startStreet: 0, startEach: 0, startDead: 0, heroId: 3,
    players: positions(6).map((pos, id) => ({ id, pos, name: "", stack: id === 2 ? 320 : 260, cards: id === 3 ? ["Ah", "Kh"] : id === 2 ? ["7d", "7s"] : [null, null] })), firstPre: 0, firstPost: 4,
    events: [a(0, "fold"), a(1, "fold"), a(2, "raise", 6), a(3, "raise", 18), a(4, "fold"), a(5, "fold"), a(2, "call"), b("Kd", "7c", "2h"), a(2, "check"), a(3, "raise", 20), a(2, "call"), b("Ts"), a(2, "check"), a(3, "raise", 50), a(2, "call"), b("3h"), a(2, "allin", 232), a(3, "call")], winners: null, note: "", star: false };
}
const second = (): Hand => ({ ...sampleHand(), heroId: 5, players: positions(6).map((pos, id) => ({ id, pos, name: "", stack: null, cards: id === 5 ? ["Qs", "Js"] : [null, null] })),
  events: [a(0, "fold"), a(1, "fold"), a(2, "fold"), a(3, "raise", 5), a(4, "fold"), a(5, "call"), b("Ts", "9d", "2s"), a(5, "check"), a(3, "raise", 7), a(5, "raise", 24), a(3, "call"), b("4h"), a(5, "raise", 40), a(3, "call"), b("Kc"), a(5, "raise", 120), a(3, "fold")] });
let user: any = null; const posts: any[] = [], cms: any[] = [], votes: Record<string, any> = {}, ago = (m: number) => Date.now() - m * 6e4, iso = (t: number) => new Date(t).toISOString();
const add = (p: any, t = Date.now()) => { posts.unshift({ body: "", tags: [], hand: null, ask: null, listed: true, like_count: 0, comment_count: 0, vote_count: 0, liked: false, user_id: me.id, profile: { nickname: user?.nick ?? me.nick, avatar_url: null }, can_delete: true, created: t, created_at: iso(t), ...p, type: p.hand ? "replay" : "discussion" }); votes[p.id] ??= { mine: null, counts: {} }; };
const ex = { can_delete: false, user_id: "demo-a", profile: { nickname: "示例帖子", avatar_url: null } };
add({ ...ex, id: "demo-post-2", title: "BB Q♠J♠，河牌成顺怎么拿价值？", hand: second(), ask: 15, vote_count: 6, like_count: 3 }, ago(300)); votes["demo-post-2"].counts = { check: 1, raise: 4, allin: 1 };
add({ ...ex, id: "demo-talk-1", title: "短码 20BB 进场，你们怎么调整？", body: "示例内容：最近常玩的局买入变浅，感觉同花连张不好打了。大家翻前范围会怎么改？", tags: ["短码"] }, ago(120));
add({ ...ex, id: "demo-post-1", title: "BTN A♥K♥，河牌面对全下 232，怎么打？", body: "示例内容：对手偏紧，很少诈唬。", hand: { ...sampleHand(), session: "" }, ask: 16, vote_count: 9, like_count: 5 }, ago(60)); votes["demo-post-1"].counts = { fold: 6, call: 3 };
export async function demoApi(method: string, path: string, body: any): Promise<any> {
  const [u, qs] = path.split("?"), q = new URLSearchParams(qs), seg = u.split("/").slice(1);
  if (u === "/login" || u === "/register") return { user: (user = { ...me, nick: body.nick || me.nick }) };
  if (u === "/logout") { user = null; return {}; }
  if (u === "/me") return method === "GET" ? { user } : { user: (user = { ...me, ...user, ...(body.nick && { nick: body.nick }), ...(body.bio !== undefined && { bio: body.bio }), ...(body.avatar && { avatar_url: body.avatar }) }) };
  if (seg[0] === "users") return { profile: { id: seg[1], nickname: seg[1] === me.id ? user?.nick ?? me.nick : "示例帖子", bio: "", avatar_url: null, post_count: posts.filter((p) => p.user_id === seg[1]).length } };
  if (u === "/posts" && method === "GET") { let r = posts.filter((p) => (q.get("user") ? p.user_id === q.get("user") : p.listed) && (!q.get("type") || p.type === q.get("type")) && (!q.get("liked") || p.liked) && (!q.get("q") || (p.title + p.body + p.tags).includes(q.get("q")!))); if (q.get("sort") === "hot") r = [...r].sort((a, b) => b.vote_count - a.vote_count); return { posts: r, more: false }; }
  if (u === "/posts") { const o = posts.find((p) => p.id === body.id); o ? Object.assign(o, body) : add(body); return {}; }
  if (u === "/notifications") return { notifications: [] };
  if (u === "/likes") { const x = body.type === "post" ? posts.find((p) => p.id === body.id) : cms.find((c) => c.id === body.id); x.liked = body.on; x.like_count += body.on ? 1 : -1; return { liked: x.liked, count: x.like_count }; }
  if (seg[0] === "comments") { const i = cms.findIndex((c) => c.id === seg[1]); if (i >= 0) { posts.find((p) => p.id === cms[i].post).comment_count--; cms.splice(i, 1); } return {}; }
  if (seg[0] !== "posts") return {};
  const p = posts.find((x) => x.id === seg[1]); if (!p) throw new Error("这篇内容已被删除"); const v = votes[p.id];
  if (method === "DELETE") { posts.splice(posts.indexOf(p), 1); return {}; } if (method === "GET") return { post: { ...p }, comments: cms.filter((c) => c.post === p.id).map((c) => ({ ...c })), vote: { ...v } };
  if (seg[2] === "vote") { if (!v.mine) { v.mine = body.choice; v.counts = { ...v.counts, [body.choice]: (v.counts[body.choice] ?? 0) + 1 }; p.vote_count++; } return { vote: { ...v } }; }
  if (seg[2] === "comments") { const to = cms.find((c) => c.id === body.reply_to), c = { id: "c" + Math.random(), post: p.id, parent_id: to ? to.parent_id ?? to.id : null, content: body.content, created_at: iso(Date.now()), like_count: 0, liked: false, can_delete: true, profile: { nickname: user.nick, avatar_url: null } }; cms.push(c); p.comment_count++; return { id: c.id }; }
  return {};
}
