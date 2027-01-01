// 牌局引擎。唯一的事实来源是 events；底池、轮到谁、边池、输赢全部由它推导。
// 撤销 = 去掉最后一个事件；回放 = 只取前 n 个事件。
import { evaluate, handName, isCard, type Card } from "./cards.ts";

export type Player = {
  id: number;
  pos: string;
  name: string; // 空字符串表示用位置称呼
  stack: number | null; // null 表示没记筹码
  cards: (Card | null)[];
};
export type Act = "fold" | "check" | "call" | "raise" | "allin";
export type Ev =
  | { t: "act"; p: number; k: Act; to?: number }
  | { t: "board"; cards: (Card | null)[] };

export type Hand = {
  v: 2;
  session: string; // 牌局名
  sessionId: string;
  playedAt: number;
  sb: number;
  bb: number;
  ante: number;
  blinds: boolean; // 是否自动下盲注（快捷模式和旧快捷存档为 false）
  startStreet: 0 | 1;
  startEach: number; // 从翻牌开始记时，每人翻前已投入
  startDead: number; // 弃牌玩家留下的死钱
  heroId: number;
  players: Player[]; // 按行动顺序排列
  firstPre: number;
  firstPost: number;
  events: Ev[];
  winners: number[][] | null; // 手动指定的每个底池赢家；null 为自动
  note: string;
  star: boolean;
  legacy?: boolean;
  brief?: { net: number | null }; // 极速记：没有行动过程，只有牌、公共牌和手填的输赢
};

export type PState = {
  bet: number; // 本轮已下
  invested: number; // 本手总投入
  folded: boolean;
  allIn: boolean;
  acted: boolean;
  faced: number; // 上次行动时面对的最高注
  last: string; // 本轮最近一次动作的文字
  lastK: Act | null;
};
export type Phase = "action" | "board" | "showdown" | "folded";
export type State = {
  street: number;
  pot: number;
  high: number;
  lastRaise: number;
  toAct: number | null; // players 下标
  phase: Phase;
  board: (Card | null)[];
  ps: PState[];
};

export const STREETS = ["翻前", "翻牌", "转牌", "河牌"];
export const round2 = (n: number) => Math.round(n * 100) / 100;

export function positions(n: number): string[] {
  const mid: Record<number, string[]> = {
    2: ["BTN", "BB"], 3: ["BTN", "SB", "BB"], 4: ["CO", "BTN", "SB", "BB"],
    5: ["UTG", "CO", "BTN", "SB", "BB"], 6: ["UTG", "HJ", "CO", "BTN", "SB", "BB"],
    7: ["UTG", "UTG+1", "HJ", "CO", "BTN", "SB", "BB"],
    8: ["UTG", "UTG+1", "LJ", "HJ", "CO", "BTN", "SB", "BB"],
    9: ["UTG", "UTG+1", "UTG+2", "LJ", "HJ", "CO", "BTN", "SB", "BB"],
    10: ["UTG", "UTG+1", "UTG+2", "UTG+3", "LJ", "HJ", "CO", "BTN", "SB", "BB"],
  };
  return mid[n] ?? mid[6];
}
/** 翻后的行动顺序：小盲最先，按钮最后 */
export const postflopOrder = (pos: string[]) =>
  pos.length === 2 ? [pos[1], pos[0]] : [...pos.slice(-2), ...pos.slice(0, -2)];

const live = (s: State) => s.ps.filter((p) => !p.folded);

function initial(h: Hand): State {
  const ps: PState[] = h.players.map(() => ({
    bet: 0, invested: 0, folded: false, allIn: false, acted: false, faced: 0, last: "", lastK: null,
  }));
  const s: State = { street: h.startStreet, pot: 0, high: 0, lastRaise: h.bb, toAct: null, phase: "action", board: [], ps };
  const put = (i: number, amt: number, live: boolean) => {
    const st = h.players[i].stack;
    const a = st === null ? amt : Math.min(amt, st - ps[i].invested);
    if (live) ps[i].bet += a;
    ps[i].invested = round2(ps[i].invested + a);
    if (st !== null && ps[i].invested >= st) ps[i].allIn = true;
    s.pot = round2(s.pot + a);
  };
  if (h.startStreet === 1) {
    ps.forEach((_, i) => put(i, h.startEach, false));
    s.pot = round2(s.pot + h.startDead);
    s.phase = "board";
    s.street = 0; // 等翻牌发出来
  } else {
    if (h.ante) ps.forEach((_, i) => put(i, h.ante, false));
    if (h.blinds && ps.length >= 2) {
      const n = ps.length;
      put(n === 2 ? 0 : n - 2, h.sb, true);
      put(n - 1, h.bb, true);
      s.high = h.bb;
    }
    s.toAct = nextActor(s, h.firstPre);
    if (s.toAct === null) s.phase = "board";
  }
  return s;
}

function nextActor(s: State, from: number): number | null {
  const n = s.ps.length;
  const canAct = s.ps.filter((p) => !p.folded && !p.allIn);
  for (let k = 0; k < n; k++) {
    const i = (from + k) % n;
    const p = s.ps[i];
    if (p.folded || p.allIn) continue;
    if (p.bet < s.high && s.ps.some((o, j) => j !== i && !o.folded && o.bet > p.bet)) return i;
    if (!p.acted && canAct.length > 1) return i;
  }
  return null;
}

export type Legal = {
  toCall: number; canCheck: boolean; canRaise: boolean;
  minTo: number; maxTo: number | null; isBet: boolean;
};
export function legal(h: Hand, s: State): Legal | null {
  if (s.phase !== "action" || s.toAct === null) return null;
  const p = s.ps[s.toAct];
  const st = h.players[s.toAct].stack;
  const maxTo = st === null ? null : round2(p.bet + st - p.invested);
  const toCall = round2(Math.max(0, Math.min(s.high, maxTo ?? Infinity) - p.bet));
  // 短码全下不足一个完整加注时，已行动过的人只能跟或弃
  const reopened = !p.acted || s.high - p.faced >= s.lastRaise;
  const othersCanAct = s.ps.some((o, i) => i !== s.toAct && !o.folded && !o.allIn);
  const canRaise = reopened && othersCanAct && (maxTo === null || maxTo > s.high);
  const minTo = round2(s.high + s.lastRaise);
  return { toCall, canCheck: toCall === 0, canRaise, minTo: maxTo === null ? minTo : Math.min(minTo, maxTo), maxTo, isBet: s.high === 0 };
}

export const fmt = (n: number) => String(round2(n));

function applyAct(h: Hand, s: State, e: Extract<Ev, { t: "act" }>) {
  const i = h.players.findIndex((p) => p.id === e.p);
  if (i < 0) return;
  const p = s.ps[i];
  const st = h.players[i].stack;
  const cap = st === null ? Infinity : p.bet + st - p.invested;
  const moveTo = (to: number) => {
    const t = Math.min(to, cap);
    const add = round2(t - p.bet);
    p.bet = round2(t); p.invested = round2(p.invested + add); s.pot = round2(s.pot + add);
    if (t === cap) p.allIn = true;
  };
  const wasHigh = s.high;
  if (e.k === "fold") { p.folded = true; p.last = "弃牌"; }
  else if (e.k === "check") p.last = "过牌";
  else if (e.k === "call") { moveTo(Math.max(s.high, p.bet)); p.last = `跟注 ${fmt(p.bet)}`; }
  else {
    moveTo(e.to ?? (cap === Infinity ? s.high : cap));
    if (e.k === "allin") p.allIn = true;
    p.last = p.allIn ? `全下 ${fmt(p.bet)}` : wasHigh === 0 ? `下注 ${fmt(p.bet)}` : `加注到 ${fmt(p.bet)}`;
    if (p.bet > wasHigh) {
      const inc = round2(p.bet - wasHigh);
      s.high = p.bet;
      if (inc >= s.lastRaise) s.lastRaise = inc;
    }
  }
  if (p.allIn && e.k === "call") p.last = `全下 ${fmt(p.bet)}`;
  p.acted = true; p.faced = s.high; p.lastK = p.allIn && e.k !== "fold" ? "allin" : e.k;

  if (live(s).length <= 1) { s.phase = "folded"; s.toAct = null; return; }
  s.toAct = nextActor(s, (i + 1) % s.ps.length);
  if (s.toAct === null) s.phase = s.street >= 3 ? "showdown" : "board";
}

function applyBoard(h: Hand, s: State, cards: (Card | null)[]) {
  s.street += 1;
  s.board = [...s.board, ...cards];
  s.high = 0; s.lastRaise = h.bb;
  for (const p of s.ps) { p.bet = 0; p.faced = 0; p.acted = false; p.last = ""; p.lastK = null; }
  s.phase = "action";
  s.toAct = nextActor(s, h.firstPost);
  if (s.toAct === null) s.phase = s.street >= 3 ? "showdown" : "board";
}

/** 推导前 upto 个事件之后的局面 */
export function stateAt(h: Hand, upto = h.events.length): State {
  const s = initial(h);
  for (const e of h.events.slice(0, upto)) e.t === "act" ? applyAct(h, s, e) : applyBoard(h, s, e.cards);
  return s;
}

export type Pot = { amount: number; eligible: number[]; refund: boolean };
/** 主池与边池。eligible 是 players 下标。 */
export function pots(h: Hand, s: State): Pot[] {
  const levels = [...new Set(s.ps.filter((p) => !p.folded).map((p) => p.invested))].sort((a, b) => a - b);
  const out: Pot[] = [];
  let prev = 0;
  for (const l of levels) {
    const part = s.ps.map((p) => Math.max(0, Math.min(p.invested, l) - prev));
    const amount = round2(part.reduce((a, b) => a + b, 0));
    const eligible = s.ps.flatMap((p, i) => (!p.folded && p.invested >= l ? [i] : []));
    const givers = part.filter((x) => x > 0).length;
    if (amount > 0) out.push({ amount, eligible, refund: givers === 1 && eligible.length === 1 && levels.length > 1 });
    prev = l;
  }
  const rest = round2(s.pot - out.reduce((a, p) => a + p.amount, 0));
  if (rest > 0) out.length ? (out[0].amount = round2(out[0].amount + rest)) : out.push({ amount: rest, eligible: s.ps.flatMap((p, i) => (p.folded ? [] : [i])), refund: false });
  return out;
}

export type Result = {
  done: boolean;
  pots: (Pot & { winners: number[] | null })[];
  net: (number | null)[]; // 每位玩家本手净输赢
  names: (string | null)[]; // 牌型
  auto: boolean; // 是否由牌面自动判定
};
export function settle(h: Hand): Result {
  const s = stateAt(h);
  if (h.brief) {
    const b = s.board.filter(isCard);
    return { done: h.brief.net !== null, pots: [], auto: false, net: h.players.map((p) => (p.id === h.heroId ? h.brief!.net : null)),
      names: h.players.map((p) => (b.length >= 3 && p.cards.length === 2 && p.cards.every(isCard) ? handName(evaluate([...(p.cards as Card[]), ...b])) : null)) };
  }
  const ps = pots(h, s);
  const alive = s.ps.flatMap((p, i) => (p.folded ? [] : [i]));
  const board = s.board.filter(isCard);
  const score = h.players.map((p, i) =>
    !s.ps[i].folded && board.length === 5 && p.cards.length === 2 && p.cards.every(isCard)
      ? evaluate([...(p.cards as Card[]), ...board]) : null);
  const ended = s.phase === "showdown" || s.phase === "folded" || !!h.winners;
  let auto = true;
  const res = ps.map((pot, k) => {
    let w: number[] | null = null;
    if (alive.length === 1) w = alive;
    else if (pot.eligible.length === 1) w = pot.eligible;
    else if (h.winners?.[k]?.length) { w = h.winners[k].filter((i) => pot.eligible.includes(i)); auto = false; if (!w.length) w = null; }
    else if (s.phase === "showdown" && pot.eligible.every((i) => score[i] !== null)) {
      const best = Math.max(...pot.eligible.map((i) => score[i]!));
      w = pot.eligible.filter((i) => score[i] === best);
    }
    return { ...pot, winners: w };
  });
  const done = ended && res.length > 0 && res.every((p) => p.winners);
  const net = s.ps.map((p, i) => done ? round2(res.reduce((a, r) => a + (r.winners!.includes(i) ? r.amount / r.winners!.length : 0), 0) - p.invested) : null);
  return { done, pots: res, net, names: score.map((x) => (x === null ? null : handName(x))), auto };
}

export const heroIndex = (h: Hand) => h.players.findIndex((p) => p.id === h.heroId);
/** 这手牌有没有我的戏。只是坐在桌上、没看牌就弃了的，算在记别人的牌 */
export function mine(h: Hand) {
  const hi = heroIndex(h); if (hi < 0) return false; if (h.brief || h.players[hi].cards.some(isCard)) return true;
  return h.events.some((e) => e.t === "act" && e.p === h.heroId && e.k !== "fold" && e.k !== "check") || !stateAt(h).ps[hi].folded;
}
/** 要显示的输赢。没参与的牌不写 0，也不写没结果的 */
export function myNet(h: Hand): number | null {
  const r = settle(h), hi = heroIndex(h), n = r.net[hi]; if (!r.done || n === null || n === undefined) return null;
  return n || h.brief || (mine(h) && stateAt(h).ps[hi].invested > 0) ? n : null;
}
/** 牌面的主角：先是我；没录我的牌，就看别人亮出来的，赢家优先。open=false 时不看别人的牌。都没有返回 -1 */
export function leadOf(h: Hand, open = true): number {
  const hi = heroIndex(h), has = (i: number) => h.players[i].cards.some(isCard); if (hi >= 0 && has(hi)) return hi; if (!open) return -1;
  const won = settle(h).pots.flatMap((p) => p.winners ?? []); return won.find(has) ?? h.players.findIndex((_, i) => has(i));
}
/** 最后交手的几个人，例如“CO 对 BB” */
export function duel(h: Hand, upto = h.events.length): string {
  for (let i = upto; i >= 0; i--) { const s = stateAt(h, i), a = h.players.filter((_, k) => !s.ps[k].folded); if (a.length > 1) return a.length < 4 ? a.map(label).join(" 对 ") : ""; }
  return "";
}
export const label = (p: Player) => p.name || p.pos || "对手";

/** 已经用掉的牌 */
export const usedCards = (h: Hand): Set<Card> =>
  new Set([...h.players.flatMap((p) => p.cards), ...h.events.flatMap((e) => (e.t === "board" ? e.cards : []))].filter(isCard));

/** 分享版本：去掉别人的名字和私人备注 */
export function forShare(h: Hand, opts: { names: boolean }): Hand {
  return {
    ...h, session: "", sessionId: "", note: "", star: false,
    players: h.players.map((p) => ({ ...p, name: opts.names ? p.name : "" })),
  };
}

/** 服务器和导入时用的结构检查 */
export function isHand(x: any): x is Hand {
  const num = (n: any) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 1e14;
  const card = (c: any) => c === null || isCard(c);
  const str = (v: any, n: number) => typeof v === "string" && v.length <= n;
  return !!x && x.v === 2 && num(x.sb) && num(x.bb) && num(x.ante) && num(x.startEach) && num(x.startDead)
    && num(x.playedAt) && num(x.firstPre) && num(x.firstPost) && num(x.heroId)
    && str(x.session, 60) && str(x.sessionId, 60) && str(x.note, 5000)
    && (x.startStreet === 0 || x.startStreet === 1)
    && Array.isArray(x.players) && x.players.length >= (x.brief ? 1 : 2) && x.players.length <= 10
    && x.players.every((p: any) => p && num(p.id) && str(p.pos, 12) && str(p.name, 24)
      && (p.stack === null || num(p.stack)) && Array.isArray(p.cards) && p.cards.length === 2 && p.cards.every(card))
    && Array.isArray(x.events) && x.events.length <= 400
    && x.events.every((e: any) => e && (e.t === "board"
      ? Array.isArray(e.cards) && e.cards.length <= 3 && e.cards.every(card)
      : e.t === "act" && num(e.p) && ["fold", "check", "call", "raise", "allin"].includes(e.k) && (e.to === undefined || num(e.to))))
    && (x.brief === undefined || (!!x.brief && (x.brief.net === null || (Number.isFinite(x.brief.net) && Math.abs(x.brief.net) < 1e12))))
    && (x.winners === null || (Array.isArray(x.winners) && x.winners.length <= 10 && x.winners.every((w: any) => Array.isArray(w) && w.length <= 10 && w.every(num))));
}

/** 让 i 之前还没行动的人自动过牌或弃牌，返回补上的事件；轮不到 i 时返回 null */
export function skipTo(h: Hand, i: number): Ev[] | null {
  const evs: Ev[] = []; let x = h; const street = stateAt(h).street;
  for (let g = 0; g < 12; g++) {
    const s = stateAt(x), l = legal(x, s);
    if (!l || s.street !== street) return null;
    if (s.toAct === i) return evs;
    const e: Ev = { t: "act", p: h.players[s.toAct!].id, k: l.canCheck ? "check" : "fold" };
    evs.push(e); x = { ...x, events: [...x.events, e] };
  }
  return null;
}
export const newHand = (o: Partial<Hand> & Pick<Hand, "players">): Hand => ({
  v: 2, session: "", sessionId: "", playedAt: Date.now(), sb: 1, bb: 2, ante: 0, blinds: true, startStreet: 0, startEach: 0, startDead: 0,
  heroId: 0, firstPre: 0, firstPost: o.players.length === 2 ? 1 : Math.max(0, o.players.length - 2), events: [], winners: null, note: "", star: false, ...o,
});
/** 从翻牌开始记时的默认底池：每人投入加上没进翻牌的盲注 */
export const flopPot = (inPos: string[], each: number, sb: number, bb: number) => round2(inPos.length * each + (inPos.includes("SB") ? 0 : sb) + (inPos.includes("BB") ? 0 : bb));

/** 第 k 条街行动结束的位置（events 下标），没打到这条街返回 null */
export function streetEnd(h: Hand, k: number): number | null {
  const at = h.events.flatMap((e, i) => (e.t === "board" ? [i] : [])), first = h.startStreet === 1 ? 1 : 0; // at[j] 是进入第 j+1 条街的发牌
  if (k < first || k > at.length) return null;
  return k < at.length ? at[k] : h.events.length;
}
/** 只公开前 n 个行动：后面的行动、公共牌、对手底牌和输赢全部去掉 */
export const cutHand = (h: Hand, n: number): Hand => ({ ...h, events: h.events.slice(0, n), winners: null, players: h.players.map((p) => (p.id === h.heroId ? p : { ...p, cards: [null, null] })) });
