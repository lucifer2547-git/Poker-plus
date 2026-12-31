// 牌面与牌力。牌用两个字符表示：点数 + 花色，例如 "As"、"Td"。
export type Card = string;
export const RANKS = "23456789TJQKA";
export const SUITS = ["s", "h", "d", "c"] as const;
export const SUIT_CHAR: Record<string, string> = { s: "♠", h: "♥", d: "♦", c: "♣" };

export const isCard = (c: unknown): c is Card =>
  typeof c === "string" && c.length === 2 && RANKS.includes(c[0]) && "shdc".includes(c[1]);

export const fullDeck = (): Card[] =>
  [...RANKS].flatMap((r) => SUITS.map((s) => r + s));

/** 界面上的写法：T 显示成 10 */
export const rankLabel = (c: Card) => (c[0] === "T" ? "10" : c[0]);
export const cardText = (c: Card | null) => (c ? rankLabel(c) + SUIT_CHAR[c[1]] : "?");

const CAT = ["高牌", "一对", "两对", "三条", "顺子", "同花", "葫芦", "四条", "同花顺"];

function straightHigh(mask: number): number {
  // mask 的第 0 位是 2，第 12 位是 A；A 也可以当 1 用
  for (let hi = 12; hi >= 4; hi--) if (((mask >> (hi - 4)) & 31) === 31) return hi;
  return (mask & 0b1000000001111) === 0b1000000001111 ? 3 : -1;
}

/** 5 到 7 张牌里最大的一手，数值越大越强，可直接比较。 */
export function evaluate(cards: Card[]): number {
  const cnt = new Array(13).fill(0);
  const suits: Record<string, number> = { s: 0, h: 0, d: 0, c: 0 };
  const suitN: Record<string, number> = { s: 0, h: 0, d: 0, c: 0 };
  let mask = 0;
  for (const c of cards) {
    const r = RANKS.indexOf(c[0]);
    cnt[r]++;
    mask |= 1 << r;
    suits[c[1]] |= 1 << r;
    suitN[c[1]]++;
  }
  const pack = (cat: number, ks: number[]) => {
    let v = cat;
    for (let i = 0; i < 5; i++) v = v * 13 + (ks[i] ?? 0);
    return v;
  };
  const top = (m: number, n: number, skip: number[] = []) => {
    const out: number[] = [];
    for (let r = 12; r >= 0 && out.length < n; r--) if ((m >> r) & 1 && !skip.includes(r)) out.push(r);
    return out;
  };
  const fs = SUITS.find((s) => suitN[s] >= 5);
  if (fs) {
    const sf = straightHigh(suits[fs]);
    if (sf >= 0) return pack(8, [sf]);
  }
  const by = (n: number) => { const o: number[] = []; for (let r = 12; r >= 0; r--) if (cnt[r] === n) o.push(r); return o; };
  const q = by(4), t = by(3), p = by(2);
  if (q.length) return pack(7, [q[0], ...top(mask, 1, [q[0]])]);
  if (t.length > 1) return pack(6, [t[0], Math.max(t[1], p[0] ?? -1)]);
  if (t.length && p.length) return pack(6, [t[0], p[0]]);
  if (fs) return pack(5, top(suits[fs], 5));
  const st = straightHigh(mask);
  if (st >= 0) return pack(4, [st]);
  if (t.length) return pack(3, [t[0], ...top(mask, 2, [t[0]])]);
  if (p.length > 1) return pack(2, [p[0], p[1], ...top(mask, 1, [p[0], p[1]])]);
  if (p.length) return pack(1, [p[0], ...top(mask, 3, [p[0]])]);
  return pack(0, top(mask, 5));
}

export const handName = (score: number) => CAT[Math.floor(score / 13 ** 5)];

/** 胜率。未知手牌（null）按随机处理。返回每位玩家的底池份额 0 到 1。 */
export function equity(hands: (Card | null)[][], board: Card[], iterations = 20000): number[] {
  const known = new Set([...hands.flat(), ...board].filter(Boolean) as Card[]);
  const deck = fullDeck().filter((c) => !known.has(c));
  const need = hands.reduce((n, h) => n + h.filter((c) => !c).length, 0) + (5 - board.length);
  const share = hands.map(() => 0);
  const run = (drawn: Card[]) => {
    let k = 0;
    const hs = hands.map((h) => h.map((c) => c ?? drawn[k++]));
    const b = [...board, ...drawn.slice(k)];
    const sc = hs.map((h) => evaluate([...h, ...b]));
    const best = Math.max(...sc);
    const n = sc.filter((s) => s === best).length;
    sc.forEach((s, i) => { if (s === best) share[i] += 1 / n; });
  };
  let total = 0;
  if (need === 0) { run([]); total = 1; }
  else if (need === 1) for (const c of deck) { run([c]); total++; }
  else if (need === 2 && board.length === 3) {
    for (let i = 0; i < deck.length; i++) for (let j = i + 1; j < deck.length; j++) { run([deck[i], deck[j]]); total++; }
  } else {
    for (; total < iterations; total++) {
      for (let i = 0; i < need; i++) {
        const j = i + Math.floor(Math.random() * (deck.length - i));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      run(deck.slice(0, need));
    }
  }
  return share.map((s) => s / total);
}
