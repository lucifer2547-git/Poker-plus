// 体验版用的假服务器：只在内存里，刷新即清空。正式构建不会走到这里。
import { parseShorthand } from "../../shared/shorthand.ts";
import { cutHand, positions, type Ev, type Hand } from "../../shared/hand.ts";
const me = { id: "demo-me", email: "demo@example.com", nick: "体验用户", bio: "", created: 0, admin: false, avatar_url: null, nickname_changed_at: null, post_count: 0, like_count: 0 };
const a = (p: number, k: any, to?: number): Ev => ({ t: "act", p, k, ...(to !== undefined && { to }) }), b = (...cards: string[]): Ev => ({ t: "board", cards });
export function sampleHand(): Hand {
  return { v: 2, session: "示例牌局", sessionId: "demo", playedAt: Date.now() - 36e5, sb: 1, bb: 2, ante: 0, blinds: true, startStreet: 0, startEach: 0, startDead: 0, heroId: 3,
    players: positions(6).map((pos, id) => ({ id, pos, name: "", stack: id === 2 ? 320 : 260, cards: id === 3 ? ["Ah", "Kh"] : id === 2 ? ["7d", "7s"] : [null, null] })), firstPre: 0, firstPost: 4,
    events: [a(0, "fold"), a(1, "fold"), a(2, "raise", 6), a(3, "raise", 18), a(4, "fold"), a(5, "fold"), a(2, "call"), b("Kd", "7c", "2h"), a(2, "check"), a(3, "raise", 20), a(2, "call"), b("Ts"), a(2, "check"), a(3, "raise", 50), a(2, "call"), b("3h"), a(2, "allin", 232), a(3, "call")], winners: null, note: "", star: false };
}
const second = (): Hand => ({ ...sampleHand(), heroId: 5, players: positions(6).map((pos, id) => ({ id, pos, name: "", stack: null, cards: id === 5 ? ["Qs", "Js"] : [null, null] })),
  events: [a(0, "fold"), a(1, "fold"), a(2, "fold"), a(3, "raise", 5), a(4, "fold"), a(5, "call"), b("Ts", "9d", "2s"), a(5, "check"), a(3, "raise", 7), a(5, "raise", 24), a(3, "call"), b("4h"), a(5, "raise", 40), a(3, "call"), b("Kc"), a(5, "raise", 120), a(3, "fold")] });
const text = (t: string, p: Partial<Hand> = {}): Hand => ({ ...parseShorthand(t, { sb: 1, bb: 2, n: 6 }).hand!, session: "", sessionId: "demo", ...p });
const QQ = "6人 1/2 筹码200 我BB QsQd\nCO加注6 我加22 CO跟\n翻牌 Jd8c2h 我下20 CO跟\n转牌 Js 我过 CO下50 我跟\n河牌 3h 我过 CO过\nCO AdTd", WATCH = "6人 1/2 筹码300 我UTG\n我弃 CO加注6 BTN加20 CO跟\n翻牌 Jh8h3c CO过 BTN下25 CO跟\n转牌 2s CO过 BTN下60 CO跟\n河牌 Jc CO过 BTN下120 CO跟\nCO TcTs BTN AhQh", DRAW = "6人 2/5 筹码500 我CO 9h8h\n我加注15 BTN跟\n翻牌 7h6c2h 我下20 BTN加60 我跟\n转牌 Kd 我过 BTN下120 我弃", AA = "6人 1/2 筹码300 我UTG AsAc\n我加注6 CO跟 BB跟\n翻牌 Qh9d4s BB过 我下12 CO跟 BB弃\n转牌 2c 我下35 CO跟\n河牌 Ks 我下90 CO跟\nCO KhQd";
/** 体验版的示例牌谱，分在不同日期和文件夹里 */
export const demoHands = (): Hand[] => { const D = 864e5, now = Date.now(); return [
  { ...sampleHand(), session: "老王家", star: true }, text(DRAW, { session: "老王家", playedAt: now - 2 * 36e5 }), text(WATCH, { session: "老王家", playedAt: now - 2.5 * 36e5 }), text(QQ, { session: "老王家", playedAt: now - 3 * 36e5 }),
  text(AA, { session: "深圳出差", playedAt: now - 6 * D, star: true, note: "河牌他跟得很快，是不是下小了" }), text(DRAW, { session: "深圳出差", playedAt: now - 6 * D - 36e5 }), text(QQ, { playedAt: now - 13 * D }), text(AA, { playedAt: now - 34 * D })]; };
/** 体验版的资金记录：一年左右，在家打、出差打、两趟行程 */
export function demoLedger() {
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const L: [number, string, string, number, number, number, number, number][] = [[1, "老王家", "", 1, 2, 400, 655, 5], [5, "老王家", "", 1, 2, 400, 120, 4.5], [9, "澳门", "澳门跨年", 25, 50, 5000, 9200, 7], [10, "澳门", "澳门跨年", 25, 50, 10000, 6400, 10], [11, "澳门", "澳门跨年", 25, 50, 5000, 7850, 6], [20, "老王家", "", 1, 2, 400, 780, 5], [27, "老王家", "", 1, 2, 600, 310, 6], [38, "深圳", "", 5, 10, 2000, 3150, 5], [45, "老王家", "", 1, 2, 400, 540, 4], [59, "深圳", "", 5, 10, 2000, 900, 8], [72, "老王家", "", 1, 2, 400, 925, 6], [88, "老王家", "", 1, 2, 400, 0, 3], [101, "深圳", "深圳出差", 5, 10, 2000, 4300, 6], [102, "深圳", "深圳出差", 5, 10, 2000, 2650, 4], [103, "深圳", "深圳出差", 5, 10, 3000, 1200, 9.5], [124, "老王家", "", 1, 2, 400, 610, 5], [140, "老王家", "", 1, 2, 400, 235, 2.5], [163, "深圳", "", 5, 10, 2000, 2980, 5], [181, "老王家", "", 1, 2, 400, 700, 5], [199, "老王家", "", 1, 2, 600, 480, 7], [226, "深圳", "", 5, 10, 2000, 640, 7], [247, "老王家", "", 1, 2, 400, 860, 5], [281, "老王家", "", 1, 2, 400, 505, 4], [318, "深圳", "", 5, 10, 2000, 2700, 5]];
  return L.map(([n, location, trip, sb, bb, buyIn, cashOut, duration]) => ({ date: day(n), location, ...(trip && { trip }), sb, bb, buyIn, cashOut, profit: cashOut - buyIn, duration, createdAt: new Date(Date.now() - n * 864e5).toISOString() }));
}
let user: any = null; const posts: any[] = [], cms: any[] = [], votes: Record<string, any> = {}, ago = (m: number) => Date.now() - m * 6e4, iso = (t: number) => new Date(t).toISOString();
const withCut = (p: any) => { const cut = p.ask ?? p.cut ?? null; return { ...p, cut, closed: cut !== null }; };
const add = (p: any, t = Date.now()) => { posts.unshift({ body: "", tags: [], hand: null, ask: null, cut: null, closed: false, listed: true, like_count: 0, comment_count: 0, vote_count: 0, liked: false, user_id: me.id, profile: { nickname: user?.nick ?? me.nick, avatar_url: null }, can_delete: true, created: t, created_at: iso(t), ...withCut(p), type: p.hand ? "replay" : "discussion" }); votes[p.id] ??= { mine: null, counts: {} }; };
const ex = { can_delete: false, user_id: "demo-a", profile: { nickname: "示例帖子", avatar_url: null } };
add({ ...ex, id: "demo-post-2", title: "河牌成顺了，怎么多赢一点？", hand: second(), ask: 15, vote_count: 6, like_count: 3 }, ago(300)); votes["demo-post-2"].counts = { check: 1, raise: 4, allin: 1 };
add({ ...ex, id: "demo-talk-1", title: "短码 20BB 进场，你们怎么调整？", body: "示例内容：最近常玩的局买入变浅，感觉同花连张不好打了。大家翻前范围会怎么改？", tags: ["短码"] }, ago(120));
add({ ...ex, id: "demo-post-1", title: "河牌他全下 232，跟吗？", body: "示例内容：对手偏紧，很少诈唬。", hand: { ...sampleHand(), session: "" }, ask: 17, vote_count: 9, like_count: 5 }, ago(60)); votes["demo-post-1"].counts = { fold: 6, call: 3 };
add({ ...ex, id: "demo-post-4", title: "三条街都下了，还是输", body: "示例内容：转牌该不该慢下来？", hand: text(AA), vote_count: 0, like_count: 12 }, ago(400));
add({ ...ex, id: "demo-post-3", title: "两头顺加同花听，他加注到 60，跟吗？", body: "示例内容：被加注之后，大家怎么计划转牌？", hand: text(DRAW), ask: 9, like_count: 7 }, ago(30));
const view = (p: any) => ({ ...p, hand: p.closed && p.user_id !== me.id ? cutHand(p.hand, p.cut) : p.hand });
export async function demoApi(method: string, path: string, body: any): Promise<any> {
  const [u, qs] = path.split("?"), q = new URLSearchParams(qs), seg = u.split("/").slice(1);
  if (u === "/login" || u === "/register") return { user: (user = { ...me, nick: body.nick || me.nick }) };
  if (u === "/logout") { user = null; return {}; }
  if (u === "/me") return method === "GET" ? { user } : { user: (user = { ...me, ...user, ...(body.nick && { nick: body.nick }), ...(body.bio !== undefined && { bio: body.bio }), ...(body.avatar && { avatar_url: body.avatar }) }) };
  if (seg[0] === "users") return { profile: { id: seg[1], nickname: seg[1] === me.id ? user?.nick ?? me.nick : "示例帖子", bio: "", avatar_url: null, post_count: posts.filter((p) => p.user_id === seg[1]).length } };
  if (u === "/posts" && method === "GET") { let r = posts.filter((p) => (q.get("user") ? p.user_id === q.get("user") : p.listed) && (!q.get("type") || p.type === q.get("type")) && (!q.get("liked") || p.liked) && (!q.get("q") || (p.title + p.body + p.tags).includes(q.get("q")!))); if (q.get("sort") === "hot") r = [...r].sort((a, b) => b.vote_count - a.vote_count); return { posts: r.map(view), more: false }; }
  if (u === "/posts") { const o = posts.find((p) => p.id === body.id); o ? Object.assign(o, withCut(body)) : add(body); return {}; }
  if (u === "/notifications") return { notifications: [] };
  if (u === "/likes") { const x = body.type === "post" ? posts.find((p) => p.id === body.id) : cms.find((c) => c.id === body.id); x.liked = body.on; x.like_count += body.on ? 1 : -1; return { liked: x.liked, count: x.like_count }; }
  if (seg[0] === "comments") { const i = cms.findIndex((c) => c.id === seg[1]); if (i >= 0) { posts.find((p) => p.id === cms[i].post).comment_count--; cms.splice(i, 1); } return {}; }
  if (seg[0] !== "posts") return {};
  const p = posts.find((x) => x.id === seg[1]); if (!p) throw new Error("这篇内容已被删除"); const v = votes[p.id];
  if (method === "DELETE") { posts.splice(posts.indexOf(p), 1); return {}; } if (method === "GET") return { post: view(p), comments: cms.filter((c) => c.post === p.id).map((c) => ({ ...c })), vote: { ...v } };
  if (seg[2] === "reveal") { p.closed = false; return { post: view(p) }; }
  if (seg[2] === "vote") { if (!v.mine) { v.mine = body.choice; v.counts = { ...v.counts, [body.choice]: (v.counts[body.choice] ?? 0) + 1 }; p.vote_count++; } return { vote: { ...v } }; }
  if (seg[2] === "comments") { const to = cms.find((c) => c.id === body.reply_to), c = { id: "c" + Math.random(), post: p.id, parent_id: to ? to.parent_id ?? to.id : null, content: body.content, created_at: iso(Date.now()), like_count: 0, liked: false, can_delete: true, profile: { nickname: user.nick, avatar_url: null } }; cms.push(c); p.comment_count++; return { id: c.id }; }
  return {};
}
