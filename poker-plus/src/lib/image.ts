// 分享长图。微信里链接常被折叠，图片才是主要的传播形式，所以单独排版，而不是截屏。
import qrcode from "qrcode-generator";
import { SUIT_CHAR, isCard, rankLabel, type Card } from "../../shared/cards.ts";
import { STREETS, fmt, heroIndex, label, settle, stateAt, type Hand } from "../../shared/hand.ts";
import { lines } from "../record/ui.tsx";
import { choices } from "./describe.ts";

const W = 1080, P = 72;
const C = { bg: "#1f2023", felt: "#b91c1c", ink: "#241a05", card: "#fffdf8", chip: "#fbbf24", text: "#f6f7f8", mute: "#a3a9b3", s: "#1b2433", h: "#d3303a", d: "#1f63c9", c: "#17803d" } as Record<string, string>;
const F = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif', N = '"Barlow Condensed",' + F;

const BB = '"Bebas Neue",' + N, brand = (g: CanvasRenderingContext2D) => { const b = g.createLinearGradient(P, 0, P + 230, 0); b.addColorStop(0, "#60a5fa"); b.addColorStop(1, "#34d399"); return b; };
export async function shareImage(h: Hand, o: { title: string; ask: number | null; url?: string; nick?: string }): Promise<HTMLCanvasElement> {
  await Promise.all([document.fonts?.load(`400 60px "Bebas Neue"`), document.fonts?.load(`600 60px "Barlow Condensed"`), document.fonts?.load(`700 60px "Barlow Condensed"`)]).catch(() => {});
  const cv = document.createElement("canvas"); cv.width = W; cv.height = 4000; const g = cv.getContext("2d")!;
  const font = (px: number, w = 500, f = F) => (g.font = `${w} ${px}px ${f}`);
  const rr = (x: number, y: number, w: number, hh: number, r: number, fill: string) => { g.beginPath(); g.roundRect(x, y, w, hh, r); g.fillStyle = fill; g.fill(); };
  const card = (c: Card | null, x: number, y: number, w: number) => {
    const hh = w * 1.36; if (!isCard(c)) { rr(x, y, w, hh, w * 0.12, "#ffffff2b"); return; }
    rr(x, y, w, hh, w * 0.12, C.card); g.fillStyle = C[c[1]]; g.textAlign = "center"; font(w * 0.72, 700, N); g.fillText(rankLabel(c), x + w / 2, y + hh * 0.5); font(w * 0.5, 400, "serif"); g.fillText(SUIT_CHAR[c[1]] + "\uFE0E", x + w / 2, y + hh * 0.9); g.textAlign = "left";
  };
  const wrap = (t: string, max: number) => { const out: string[] = []; let l = ""; for (const ch of t) { if (g.measureText(l + ch).width > max && l) { out.push(l); l = ch; } else l += ch; } if (l) out.push(l); return out; };

  const upto = o.ask ?? h.events.length, s = stateAt(h, upto), hi = heroIndex(h), hero = h.players[hi];
  g.fillStyle = C.bg; g.fillRect(0, 0, W, 4000);
  // 标题
  let y = 116; g.fillStyle = C.text; font(58, 700); for (const l of wrap(o.title, W - P * 2).slice(0, 3)) { g.fillText(l, P, y); y += 78; }
  font(32); g.fillStyle = C.mute; g.fillText([!h.brief && `${h.players.length} 人${h.startStreet === 1 ? "看翻牌" : "入座"}`, h.bb > 0 && `盲注 ${fmt(h.sb)}/${fmt(h.bb)}`, o.nick && `来自 ${o.nick}`].filter(Boolean).join("，"), P, y - 8); y += 34;
  // 牌桌区：手牌最大，公共牌其次
  const vs = o.ask === null ? h.players.filter((p, i) => i !== hi && p.cards.some(isCard)).slice(0, 3) : []; const th = s.board.length ? 588 : 408; { // 金边木框加红绒
    const x = P - 24, w = W - x * 2; const gold = g.createLinearGradient(x, y, x + w, y + th); gold.addColorStop(0, "#8a6424"); gold.addColorStop(0.5, "#e0b457"); gold.addColorStop(1, "#7a5518"); g.beginPath(); g.roundRect(x, y, w, th, 56); g.fillStyle = gold; g.fill(); rr(x + 5, y + 5, w - 10, th - 10, 52, "#2b1a10"); const f = g.createRadialGradient(W / 2, y + th / 2, 60, W / 2, y + th / 2, w * 0.62); f.addColorStop(0, "#d02c2c"); f.addColorStop(1, "#8d1515"); g.beginPath(); g.roundRect(x + 20, y + 20, w - 40, th - 40, 40); g.fillStyle = f; g.fill(); }
  card(hero.cards[0], P + 24, y + 58, 200); card(hero.cards[1], P + 244, y + 58, 200);
  const rx = P + 500; g.fillStyle = "#ffdcd6"; font(34); if (hero.pos) g.fillText(`我在 ${hero.pos}`, rx, y + 106); if (!h.brief) { g.fillText("底池", rx, y + 178); g.fillStyle = C.chip; font(112, 700, N); g.fillText(fmt(s.pot), rx, y + 280); }
  if (vs.length) { let vx = P + 730; let vy = y + 74; for (const p of vs) { g.fillStyle = "#ffdcd6"; font(30); g.fillText(label(p), vx, vy + 44); card(p.cards[0], vx + 92, vy, 52); card(p.cards[1], vx + 150, vy, 52); vy += 86; } }
  if (s.board.length) for (let i = 0; i < 5; i++) { const x = P + 24 + i * 178; i < s.board.length ? card(s.board[i], x, y + 370, 124) : rr(x, y + 370, 124, 168, 15, "#00000033"); }
  y += th + 62;
  // 每条街一段，行动从左到右排开
  for (const l of h.brief ? [] : lines(h, upto)) {
    g.fillStyle = C.text; font(40, 700); g.fillText(STREETS[l.street], P, y); let x = P + 108;
    for (const c of l.board) { if (isCard(c)) { rr(x, y - 40, 78, 52, 8, C.card); g.fillStyle = C[c[1]]; font(40, 700, N); g.textAlign = "center"; g.fillText(rankLabel(c) + SUIT_CHAR[c[1]] + "\uFE0E", x + 39, y); g.textAlign = "left"; } else rr(x, y - 40, 78, 52, 8, "#ffffff2b"); x += 88; }
    g.textAlign = "right"; g.fillStyle = C.mute; font(32); g.fillText(`底池 ${fmt(l.pot)}`, W - P, y); g.textAlign = "left"; y += 62; x = P;
    // 连续弃牌合并成一句，图上只留有用的信息
    const acts: { t: string; hero: boolean; k: string }[] = []; let folds: string[] = [];
    const flush = () => { if (folds.length) acts.push({ t: folds.length > 2 ? `${folds.length} 人弃牌` : folds.join("、") + " 弃牌", hero: false, k: "fold" }); folds = []; };
    for (const a of l.acts) { if (a.k === "fold" && !a.hero) folds.push(a.who); else { flush(); acts.push({ t: `${a.who} ${a.text}`, hero: a.hero, k: a.k }); } } flush();
    for (const a of acts) {
      font(34, a.hero ? 700 : 500); const w = g.measureText(a.t).width + 36; if (x + w > W - P && x > P) { x = P; y += 70; }
      rr(x, y - 42, w, 58, 12, a.hero ? C.chip : a.k === "fold" ? "transparent" : "#34373d"); g.fillStyle = a.hero ? C.ink : a.k === "fold" ? C.mute : C.text; g.fillText(a.t, x + 18, y - 1); x += w + 12;
    }
    y += 84;
  }
  if (o.ask !== null) {
    y += 4; const q = choices(h, o.ask).map((c) => c.t).join("、"); rr(P - 24, y - 24, W - (P - 24) * 2, 156, 28, C.chip); g.fillStyle = C.ink; font(48, 700); g.fillText("轮到你了，怎么打？", P + 16, y + 42); font(34); g.fillText(q, P + 16, y + 98); y += 190;
  } else {
    const r = settle(h); if (r.done) { const n = r.net[hi]!; g.fillStyle = C.mute; font(36); g.fillText("这手结果", P, y + 26); g.fillStyle = n < 0 ? "#ff9a9a" : n > 0 ? "#7fe0a3" : C.text; font(84, 700, N); g.fillText((n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n)), P + 170, y + 40); y += 96; }
  }
  // 页脚
  y += 10; g.fillStyle = "#ffffff22"; g.fillRect(P, y, W - P * 2, 2); y += 40;
  if (o.url) {
    const q = qrcode(0, "M"); q.addData(o.url); q.make(); const m = q.getModuleCount(), sz = 196, u = sz / (m + 4); rr(W - P - sz, y, sz, sz, 14, "#fff"); g.fillStyle = "#000";
    for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) if (q.isDark(a, b)) g.fillRect(W - P - sz + (b + 2) * u, y + (a + 2) * u, u + 0.4, u + 0.4);
    g.fillStyle = C.text; font(72, 400, BB); g.fillStyle = brand(g); g.fillText("POKER+", P, y + 74); g.fillStyle = C.mute; font(34); g.fillText(h.brief ? "长按识别，来聊聊这手牌" : o.ask !== null ? "长按识别，投票后看后续" : "长按识别，看完整回放", P, y + 122); y += sz + 56;
  } else { font(72, 400, BB); g.fillStyle = brand(g); g.fillText("POKER+", P, y + 48); y += 96; }
  const out = document.createElement("canvas"); out.width = W; out.height = Math.ceil(y); out.getContext("2d")!.drawImage(cv, 0, 0); return out;
}
