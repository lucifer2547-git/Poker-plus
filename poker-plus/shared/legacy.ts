// 把旧版 Poker+ 的存档（localStorage: pokerSavedGames / Supabase saved_games.game_data）转成新格式。
import { isCard, type Card } from "./cards.ts";
import { positions, type Ev, type Hand } from "./hand.ts";

const toCard = (c: any): Card | null => {
  const s = c && c.rank && c.suit ? String(c.rank).replace("10", "T") + c.suit : null;
  return isCard(s) ? s : null;
};

export function fromLegacy(g: any): Hand | null {
  if (!g || !Array.isArray(g.players) || g.players.length < 2 || !Array.isArray(g.history)) return null;
  const n = g.players.length;
  const quick = !!g.isV2Mode;
  const pos = quick ? g.players.map((_: any, i: number) => (i === 0 ? "BTN" : `P${i}`)) : positions(n);
  const defaults = new Set([...pos, "BTN/SB", "Hero", "HERO", ...positions(8), ...positions(9), "UTG+2", "UTG+3"]);
  const byName = new Map<string, number>(g.players.map((p: any, i: number) => [String(p.name), i]));
  const events: Ev[] = [];
  let winners: number[] = [];
  for (const h of g.history) {
    if (h.isDivider) {
      const cards = (h.cards ?? []).map(toCard);
      if (cards.length) events.push({ t: "board", cards });
      continue;
    }
    const a = String(h.action ?? "");
    if (h.isWinLog) {
      winners = a.split(" 赢下底池")[0].split(" & ").map((x) => byName.get(x.trim())).filter((x): x is number => x !== undefined);
      continue;
    }
    const p = byName.get(String(h.player));
    if (p === undefined || a.startsWith("小盲") || a.startsWith("大盲")) continue;
    const amt = Number(a.match(/([\d.]+)\s*$/)?.[1]);
    if (a === "Fold") events.push({ t: "act", p, k: "fold" });
    else if (a === "Check") events.push({ t: "act", p, k: "check" });
    else if (a.startsWith("Call")) events.push({ t: "act", p, k: "call" });
    else if (a.startsWith("All-in")) events.push({ t: "act", p, k: "allin", to: amt });
    else if (/^(Bet|Raise)/.test(a)) events.push({ t: "act", p, k: "raise", to: amt });
  }
  const when = Date.parse(g.created_at ?? "") || Date.parse(g.date ?? "") || (Number(g.id) > 1e12 ? Number(g.id) : Date.now());
  const hero = Math.max(0, g.players.findIndex((p: any) => p.isHero));
  return {
    v: 2, session: "旧版记录", sessionId: "legacy", playedAt: when,
    sb: Number(g.sbAmount) || 0, bb: Number(g.bbAmount) || 0, ante: 0,
    blinds: !quick, startStreet: 0, startEach: 0, startDead: 0, heroId: hero,
    players: g.players.map((p: any, i: number) => ({
      id: i, pos: pos[i], name: defaults.has(p.name) ? "" : String(p.name ?? "").slice(0, 24),
      stack: null, // 旧版筹码量不参与计算，带过来会改变结果
      cards: [0, 1].map((k) => toCard(p.knownCards?.[k])),
    })),
    firstPre: quick ? Math.min(1, n - 1) : 0,
    firstPost: quick ? Math.min(1, n - 1) : n === 2 ? 0 : n - 2, // 旧版单挑翻后是按钮先行动，这里照原样保留
    events, winners: winners.length ? Array.from({ length: n }, () => winners) : null,
    note: String(g.gameNotes ?? "").slice(0, 5000), star: false, legacy: true,
  };
}
