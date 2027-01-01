import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent as PE, type ReactNode } from "react";
import { isCard } from "../../shared/cards.ts";
import { fmt, heroIndex, label, round2, settle, stateAt, type Hand, type State } from "../../shared/hand.ts";
import { chipSrc } from "./art.ts";
import { Pc, Pcs, Suit } from "./ui.tsx";

// 牌桌的位置全部按实际像素算：名字写在桌沿中线上，牌和筹码都在金线以内，金线从头到尾不断。
const RAIL = 46, MX = 6, MY = 4, GAP = 7;
type Box = { x: number; y: number; w: number; h: number };
const hit = (a: Box, b: Box, m = 0) => Math.max(0, (a.w + b.w) / 2 + m - Math.abs(a.x - b.x)) * Math.max(0, (a.h + b.h) / 2 + m - Math.abs(a.y - b.y));

/** 桌沿中线上，从最下方顺时针走 d 像素到哪里；nx、ny 指向桌内 */
function rim(W: number, H: number, d: number) {
  const r = Math.min(W, H) / 2, sx = W / 2 - r, sy = H / 2 - r, q = (Math.PI * r) / 2, arc = (cx: number, cy: number, a: number) => ({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), nx: -Math.cos(a), ny: -Math.sin(a) });
  const P = 4 * (sx + sy + q); d = ((d % P) + P) % P;
  const side: [number, (t: number) => { x: number; y: number; nx: number; ny: number }][] = [
    [sx, (t) => ({ x: -t, y: H / 2, nx: 0, ny: -1 })], [q, (t) => arc(-sx, sy, Math.PI / 2 + t / r)], [2 * sy, (t) => ({ x: -W / 2, y: sy - t, nx: 1, ny: 0 })], [q, (t) => arc(-sx, -sy, Math.PI + t / r)],
    [2 * sx, (t) => ({ x: -sx + t, y: -H / 2, nx: 0, ny: 1 })], [q, (t) => arc(sx, -sy, Math.PI * 1.5 + t / r)], [2 * sy, (t) => ({ x: W / 2, y: -sy + t, nx: -1, ny: 0 })], [q, (t) => arc(sx, sy, t / r)], [sx + 1, (t) => ({ x: sx - t, y: H / 2, nx: 0, ny: -1 })]];
  for (const [l, f] of side) { if (d <= l) return f(d); d -= l; } return side[0][1](0);
}
/** 每个座位的名字、手牌、下注各放哪。seat 0 是自己，顺时针数 */
export function layout(w: number, h: number, n: number) {
  const W = w - MX * 2, H = h - MY * 2, cw = W - RAIL, ch = H - RAIL, P = 4 * (Math.abs(cw - ch) / 2) + Math.PI * Math.min(cw, ch);
  const foe = n > 7 || H < 350 || W < 340 ? 20 : 26, hero = Math.max(30, Math.min(n > 7 ? W * 0.12 : 62, H * 0.125, (W - RAIL * 2 - foe * 4 - 36) / 2)), board = Math.max(24, Math.min(44, (W - RAIL * 2 - 36) / 5, H * 0.1)), potH = H < 400 ? 24 : 32, mg = H < 400 ? 7 : 12;
  const top = -H / 2 + RAIL + GAP, inner = Math.min(W, H) / 2 - RAIL, lift = Math.abs(W - H) / 2 > 0 && W > H ? 0 : inner - Math.sqrt(Math.max(0, inner ** 2 - (hero + 3) ** 2)), heroTop = H / 2 - RAIL - GAP - lift - hero * 1.4, block = potH + mg + board * 1.4, from = top + foe * 1.4 + 6, midY = Math.min(heroTop - block / 2 - 6, from + (heroTop - from) * (H < 400 ? 0.46 : 0.42));
  const pot: Box = { x: 0, y: midY - block / 2 + potH / 2, w: 128, h: potH }, bd: Box = { x: 0, y: midY + block / 2 - board * 0.7, w: board * 5 + 20, h: board * 1.4 };
  const name = Array.from({ length: n }, (_, i) => rim(cw, ch, (P / n) * i));
  const cards = name.map((p, i): Box => {
    const k = i ? foe : hero, b = { x: 0, y: 0, w: k * 2 + (i ? 3 : 6), h: k * 1.4 }, e = RAIL / 2 + GAP + (i ? 0 : lift) + Math.abs(p.nx) * (b.w / 2) + Math.abs(p.ny) * (b.h / 2); b.x = p.x + p.nx * e; b.y = p.y + p.ny * e;
    if (i && hit(b, bd, 4)) b.y = b.y >= bd.y ? bd.y + bd.h / 2 + b.h / 2 + 5 : bd.y - bd.h / 2 - b.h / 2 - 5; return b;
  });
  // 下注：从手牌往桌心挪，找第一个不压到牌、底池和别人筹码的地方
  const taken: Box[] = [pot, bd, ...cards], bets: (Box & { tight?: boolean })[] = [];
  cards.forEach((c, i) => {
    const p = name[i], tx = -p.ny, ty = p.nx; let best: Box & { tight?: boolean } = { ...c }, low = Infinity; const base = Math.abs(p.nx) * (c.w / 2) + Math.abs(p.ny) * (c.h / 2) + 22;
    for (let k = 0; k < 90; k += 6) for (const s of i ? [0, 16, -16, 32, -32, 48, -48] : [0, 20, -20, 44, -44]) {
      const b = { x: c.x + p.nx * (base + k) + tx * s, y: c.y + p.ny * (base + k) + ty * s, w: 36, h: 44 }, cost = taken.reduce((a, t) => a + hit(b, t, 1), 0) * 10 + k + Math.abs(s) * 0.6; if (cost < low) { low = cost; best = { ...b, tight: taken.some((t) => hit({ ...b, w: 24, h: 16 }, t) > 0) }; }
    }
    bets.push(best); taken.push(best);
  });
  return { name, cards, bets, pot, hero, board, foe, midY, btn: (i: number) => rim(cw, ch, (P / n) * i - 42) };
}

/** 筹码。in：推到身前；sweep：一条街结束收进底池；win：底池推给赢家 */
export type Chips = { key: string; seat: number; amt: number; kind: "in" | "sweep" | "win"; allin?: boolean };
/** 第 i 步时桌上的筹码。最后一步 open 时把底池推给赢家 */
export function chipsAt(h: Hand, i: number, open: boolean): Chips[] {
  const s = stateAt(h, i), over = i >= h.events.length;
  const sweep = (ps: State["ps"], tag: string): Chips[] => ps.flatMap((p, k) => (p.bet > 0 ? [{ key: `s${tag}-${k}`, seat: k, amt: p.bet, kind: "sweep" as const }] : []));
  if (over && open) {
    const r = settle(h), to = new Map<number, number>(); r.pots.forEach((p) => p.winners?.forEach((w) => to.set(w, round2((to.get(w) ?? 0) + p.amount / p.winners!.length))));
    return [...sweep(s.ps, "end"), ...(r.done ? [...to] : []).map(([k, amt]) => ({ key: `w${k}`, seat: k, amt, kind: "win" as const }))];
  }
  const prev = i > 0 && h.events[i - 1].t === "board" ? sweep(stateAt(h, i - 1).ps, String(i)) : [];
  return [...prev, ...s.ps.flatMap((p, k): Chips[] => (p.bet > 0 ? [{ key: `${s.street}-${k}-${p.bet}`, seat: k, amt: p.bet, kind: "in", allin: p.lastK === "allin" }] : []))];
}

/** 牌桌。自己永远坐最下面，行动顺时针走。
 *  点牌 = 录这个人的手牌（任何人、任何时候）；点名字 = 跳到他行动。左滑弃牌、右滑跟注。 */
export function Table({ h, s, onSeat, onCards, onBoard, onSwipe, showAll, swipeText, center, seatLabel, chips }: { h: Hand; s: State; onSeat?: (i: number) => void; onCards?: (i: number) => void; onBoard?: (i: number) => void; onSwipe?: (d: "l" | "r") => void; showAll?: boolean; swipeText?: [string, string]; center?: ReactNode; seatLabel?: (i: number) => string; chips?: Chips[] }) {
  const n = h.players.length, hero = Math.max(0, heroIndex(h)), btn = h.players.findIndex((p) => p.pos === "BTN"), box = useRef<HTMLDivElement>(null), [size, setSize] = useState<[number, number]>([390, 520]);
  useLayoutEffect(() => { const e = box.current!, f = () => e.clientWidth && e.clientHeight && setSize((o) => (o[0] === e.clientWidth && o[1] === e.clientHeight ? o : [e.clientWidth, e.clientHeight])); f(); const ro = new ResizeObserver(f); ro.observe(e); return () => ro.disconnect(); }, []);
  const L = useMemo(() => layout(size[0], size[1], n), [size, n]), slot = (i: number) => (i - hero + n) % n, px = (p: { x: number; y: number }) => ({ left: `calc(50% + ${p.x.toFixed(1)}px)`, top: `calc(50% + ${p.y.toFixed(1)}px)` });
  const [dx, setDx] = useState(0), from = useRef<{ x: number; y: number } | null>(null);
  const end = () => { if (from.current && Math.abs(dx) > 70) onSwipe?.(dx < 0 ? "l" : "r"); from.current = null; setDx(0); };
  const sw = onSwipe && { onPointerDown: (e: PE) => { from.current = { x: e.clientX, y: e.clientY }; }, onPointerMove: (e: PE) => { if (from.current && (Math.abs(dx) > 12 || Math.abs(e.clientX - from.current.x) > 12)) setDx(e.clientX - from.current.x); }, onPointerUp: end, onPointerCancel: () => { from.current = null; setDx(0); }, onPointerLeave: () => { from.current = null; setDx(0); } };
  const winners = chips?.filter((c) => c.kind === "win") ?? [], who = (i: number) => (i === hero ? "我" : label(h.players[i]));
  return <div className={`ptable n${n} ${size[1] < 240 && !center ? "tiny" : ""}`} ref={box} style={{ "--hw": `${L.hero.toFixed(1)}px`, "--bw": `${L.board.toFixed(1)}px`, "--fw": `${L.foe}px` } as any} {...sw}>
    <div className="rail"><div className="felt" /></div>
    {center ? <div className="mid">{center}</div> : <div className={`mid ${size[1] < 408 ? "low" : ""}`} style={{ top: `calc(50% + ${L.midY.toFixed(1)}px)` }}>
      <div className="pot">{winners.length ? `${winners.map((c) => who(c.seat)).join("、")}${winners.length > 1 ? " 平分" : " 赢下"}` : "底池"} <b>{fmt(s.pot)}</b></div>
      <div className="board">{[0, 1, 2, 3, 4].map((i) => { const c = i < s.board.length ? <Pc c={s.board[i]} size="m" /> : <span className="pc m hole"><Suit s="s" /></span>; return onBoard && i < s.board.length ? <button key={i} onClick={() => onBoard(i)} aria-label={`录入第 ${i + 1} 张公共牌`}>{c}</button> : <span key={i}>{c}</span>; })}</div>
    </div>}
    {h.players.map((p, i) => {
      const k = slot(i), st = s.ps[i], me = i === hero, known = p.cards.some(isCard), left = p.stack === null ? null : p.stack - st.invested, rest = Math.abs(L.name[k].nx) > 0.6;
      const show = (me || showAll || !!onCards) && known ? p.cards : [null, null], cards = <Pcs cs={show} size={me ? "l" : "s"} />;
      // 弃牌只把名字变暗；回放里下注有筹码，只有过牌要写字
      const word = st.folded || !st.last || L.bets[k].tight ? "" : chips ? (st.lastK === "check" ? "过牌" : "") : st.last.replace("加注到", "加注");
      return <div key={p.id} className={`seat ${st.folded ? "folded" : ""} ${known ? "known" : ""} ${s.toAct === i ? "act" : ""} ${me ? "hero" : ""}`}>
        {!center && (!st.folded || known) && (onCards ? <button className="seat-c" style={px(L.cards[k])} onClick={() => onCards(i)} aria-label={`录入${me ? "我" : label(p)}的手牌`}>{cards}</button> : <span className="seat-c" style={px(L.cards[k])}>{cards}</span>)}
        <button className={`seat-b ${rest ? "side" : ""}`} style={px(L.name[k])} disabled={!onSeat} onClick={() => onSeat?.(i)} aria-label={seatLabel ? seatLabel(i) : s.toAct === i ? `轮到${label(p)}` : `跳到${me ? `我 ${p.pos}` : label(p)}${left !== null ? ` ${fmt(left)}` : ""}${st.folded ? " 已弃牌" : ""}`}><span className="seat-n">{me && !seatLabel ? `我 ${p.pos}` : label(p)}</span>{left !== null && <span className="seat-s">{fmt(left)}</span>}</button>
        {word ? <span className={`tag k-${st.lastK}`} style={px(L.bets[k])}>{word}</span> : st.bet > 0 && !st.folded && !chips && !L.bets[k].tight ? <span className="tag" style={px(L.bets[k])}>{fmt(st.bet)}</span> : null}
        {i === btn && p.name && !me && <span className="dealer" style={px(L.btn(k))} aria-label="按钮位">D</span>}
      </div>;
    })}
    {chips?.map((c) => { const k = slot(c.seat), to = c.kind === "sweep" ? L.pot : L.bets[k], fr = c.kind === "in" ? L.cards[k] : c.kind === "win" ? L.pot : L.bets[k]; return <span key={c.key} className={`bet ${c.kind}`} style={{ ...px(to), "--fx": px(fr).left, "--fy": px(fr).top } as any}><img src={chipSrc(c.amt / (h.bb || 1))} alt="" />{c.kind !== "sweep" && <b className={c.allin ? "allin" : undefined} aria-label={c.allin ? `全下 ${fmt(c.amt)}` : undefined}>{fmt(c.amt)}</b>}</span>; })}
    {Math.abs(dx) > 12 && <div className={`swipe ${dx < 0 ? "l" : "r"} ${Math.abs(dx) > 70 ? "on" : ""}`} aria-hidden style={{ transform: `translate(calc(-50% + ${dx * 0.6}px),-50%) rotate(${dx / 14}deg)` }}>{dx < 0 ? swipeText?.[0] : swipeText?.[1]}</div>}
  </div>;
}
