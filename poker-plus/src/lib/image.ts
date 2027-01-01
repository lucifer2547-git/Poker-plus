// 分享海报，3:4。一眼只看三样东西：问题、我的牌、公共牌。行动经过缩成底部几行小字，想细看的人扫码进帖子。
import qrcode from "qrcode-generator";
import { isCard, rankLabel, type Card } from "../../shared/cards.ts";
import { STREETS, fmt, heroIndex, settle, stateAt, type Hand } from "../../shared/hand.ts";
import { SUIT_INK, SUIT_PATH } from "../record/suits.ts";
import { lines, money } from "../record/ui.tsx";

const W = 1080, H = 1440, P = 84, INK = "#f2ede3", DIM = "#9aa89e";
const SANS = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif', SONG = '"Noto Serif SC","Songti SC","STSong","Noto Serif CJK SC",serif', NUM = '"Oranienbaum",' + SONG;

export async function shareImage(h: Hand, o: { title: string; ask: number | null; cut: number | null; url?: string; nick?: string }): Promise<HTMLCanvasElement> {
  await Promise.race([Promise.all([document.fonts?.load(`400 60px "Oranienbaum"`), document.fonts?.load(`600 80px "Noto Serif SC"`, o.title)]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d")!;
  const font = (px: number, w = 400, f = SANS) => (g.font = `${w} ${px}px ${f}`), text = (t: string, x: number, y: number, c: string, a: CanvasTextAlign = "left") => { g.textAlign = a; g.fillStyle = c; g.fillText(t, x, y); g.textAlign = "left"; };
  const card = (c: Card | null, x: number, y: number, w: number) => {
    const hh = w * 1.4; g.save(); g.shadowColor = "#00000073"; g.shadowBlur = w * 0.16; g.shadowOffsetY = w * 0.07; g.beginPath(); g.roundRect(x, y, w, hh, w * 0.1);
    const f = g.createLinearGradient(x, y, x + w * 0.5, y + hh); f.addColorStop(0, "#fbf7ee"); f.addColorStop(1, "#e7e0d0"); g.fillStyle = isCard(c) ? f : "#2a2f2d"; g.fill(); g.restore(); if (!isCard(c)) return;
    g.fillStyle = SUIT_INK[c[1]]; g.textBaseline = "top"; font(w * 0.82, 400, NUM); const big = w > 200; g.textAlign = big ? "left" : "center"; g.fillText(rankLabel(c), big ? x + w * 0.1 : x + w / 2, y + w * 0.07); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const k = (w * (big ? 0.46 : 0.42)) / 24; g.save(); g.translate(big ? x + w * 0.9 - 24 * k : x + w / 2 - 12 * k, y + hh - w * 0.1 - 24 * k); g.scale(k, k); g.fill(new Path2D(SUIT_PATH[c[1]])); g.restore();
  };
  // 标点不落在行首
  const wrap = (t: string, max: number) => { const out: string[] = []; let l = ""; for (const ch of t) { if (g.measureText(l + ch).width > max && l) { const k = /[，。？！、）：；”?!,.)]/.test(ch) && l.length > 1 ? l.length - 1 : l.length; out.push(l.slice(0, k)); l = l.slice(k) + ch; } else l += ch; } if (l) out.push(l); return out; };

  const upto = o.cut ?? h.events.length, s = stateAt(h, upto), hi = heroIndex(h), hero = h.players[hi], net = o.cut === null ? settle(h).net[hi] : null;
  g.fillStyle = "#101613"; g.fillRect(0, 0, W, H); const bg = g.createRadialGradient(W / 2, 300, 60, W / 2, 380, 1150); bg.addColorStop(0, "#2b473b"); bg.addColorStop(0.5, "#1a2b23"); bg.addColorStop(1, "#0f1512"); g.fillStyle = bg; g.fillRect(0, 0, W, H);

  // 标题：先自己断句，再按字数定大小
  const t = o.title.trim(), cutAt = t.search(/[，,]/); let size = t.length <= 16 ? 96 : t.length <= 28 ? 78 : 62, ls: string[] = [];
  for (;; size -= 6) { font(size, 600, SONG); ls = cutAt > 0 && t.length <= 20 && g.measureText(t.slice(0, cutAt + 1)).width <= W - P * 2 && g.measureText(t.slice(cutAt + 1)).width <= W - P * 2 ? [t.slice(0, cutAt + 1), t.slice(cutAt + 1)].filter(Boolean) : wrap(t, W - P * 2); if (ls.length <= 3 || size < 50) break; }
  let y = 92 + size; for (const l of ls.slice(0, 3)) { text(l, P, y, INK); y += size * 1.4; }

  // 牌
  const bw = 168, gap = (W - P * 2 - bw * 5) / 4, has = s.board.length > 0, foot = 1170, room = foot - (y - size * 0.55), hw = Math.min(has ? 262 : 350, (room - (has ? bw * 1.4 + 50 : 0) - 70) / 1.4), top = y - size * 0.55 + Math.max(20, (room - hw * 1.4 - (has ? bw * 1.4 + 50 : 0)) / 2 - 10);
  card(hero.cards[0], P, top, hw); card(hero.cards[1], P + hw + 22, top, hw);
  if (net !== null) { let px = 150; do font((px -= 8), 400, NUM); while (g.measureText(money(net)).width > W - P - (P + hw * 2 + 60)); text(money(net), W - P, top + hw * 1.4 - 6, net < 0 ? "#ea8177" : net > 0 ? "#82c99d" : INK, "right"); }
  else if (!h.brief) { font(34); text("底池", W - P, top + hw * 1.4 - 128, DIM, "right"); font(118, 400, NUM); text(fmt(s.pot), W - P, top + hw * 1.4 - 6, INK, "right"); }
  if (hero.pos) { font(40); text(hero.pos, W - P, top + 42, DIM, "right"); }
  if (has) for (let i = 0; i < 5; i++) { const x = P + i * (bw + gap), by = top + hw * 1.4 + 50; if (i < s.board.length) card(s.board[i], x, by, bw); else { g.beginPath(); g.roundRect(x, by, bw, bw * 1.4, bw * 0.1); g.strokeStyle = "#ffffff1f"; g.lineWidth = 2; g.stroke(); } }

  // 行动经过：每条街一行，自己亮，别人暗，弃牌不写
  let fy = foot + 74; const rows = h.brief ? [] : lines(h, upto).map((l) => ({ st: STREETS[l.street], acts: l.acts.filter((a) => a.k !== "fold" || a.hero).map((a) => ({ me: a.hero, t: `${a.who} ${a.text.replace("加注到", "加注")}` })) })).filter((l) => l.acts.length);
  rows.forEach((l, i) => {
    const max = W - P * 2 - 84 - (o.url ? 236 : i > 1 ? 230 : 0), wid = (px: number) => l.acts.reduce((a, x) => (font(px, x.me ? 600 : 400), a + g.measureText(x.t).width + px * 0.9), 0); let px = 28; while (px > 18 && wid(px) > max) px--;
    font(28); text(l.st, P, fy, "#7f8d84"); let x = P + 84; for (const a of l.acts) { font(px, a.me ? 600 : 400); text(a.t, x, fy, a.me ? INK : DIM); x += g.measureText(a.t).width + px * 0.9; } fy += 50;
  });
  if (!rows.length) { font(30); text([h.bb > 0 && !h.brief && `盲注 ${fmt(h.sb)}/${fmt(h.bb)}`, o.nick].filter(Boolean).join("　"), P, fy, DIM); }
  if (o.url) {
    const q = qrcode(0, "M"); q.addData(o.url); q.make(); const m = q.getModuleCount(), z = 196, u = z / (m + 4), x0 = W - P - z, y0 = foot + 44; g.beginPath(); g.roundRect(x0, y0, z, z, 14); g.fillStyle = INK; g.fill(); g.fillStyle = "#121614";
    for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) if (q.isDark(a, b)) g.fillRect(x0 + (b + 2) * u, y0 + (a + 2) * u, u + 0.4, u + 0.4);
  } else { font(64, 400, NUM); text("Poker+", W - P, foot + 220, INK, "right"); }
  return cv;
}
