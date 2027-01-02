// 专业简记：把打字或语音转成的文字解析成完整牌谱。中文、英文缩写、口语数字都认。
//   6人 1/2 我BTN AhKh
//   CO加注6 我加18 CO跟
//   翻牌 Kd7c2h CO过 我下20 CO跟
import { isCard, type Card } from "./cards.ts";
import { legal, newHand, positions, skipTo, stateAt, type Act, type Ev, type Hand } from "./hand.ts";

export type Parsed = { hand: Hand | null; error: string | null; bad: string[] };

const CN: Record<string, number> = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function cnNum(s: string): string {
  return s.replace(/[零一二两三四五六七八九十百千万]+/g, (m) => {
    let total = 0, sec = 0, n = 0;
    for (const c of m) {
      if (c in CN) n = CN[c];
      else if (c === "万") { total += (sec + n) * 1e4; sec = 0; n = 0; }
      else { sec += (n || 1) * ({ 十: 10, 百: 100, 千: 1000 } as any)[c]; n = 0; }
    }
    // “一百五”是 150，“一千二”是 1200
    const tail = m.length > 2 && m[m.length - 1] in CN ? ({ 百: 10, 千: 100, 万: 1000 } as any)[m[m.length - 2]] : undefined;
    return String(total + sec + (tail ? n * tail : n));
  });
}
const SU: Record<string, string> = { 黑桃: "s", 红桃: "h", 红心: "h", 方块: "d", 方片: "d", 梅花: "c", 草花: "c", "♠": "s", "♥": "h", "♦": "d", "♣": "c" };
function clean(t: string): string {
  t = t.replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\u3000/g, " ").replace(/\uFE0F|\uFE0E/g, "");
  const word = "黑桃|红桃|红心|方块|方片|梅花|草花", sym = "[♠♥♦♣]", rk = "10|十|[2-9TJQKAtjqka二三四五六七八九]";
  const rank = (r: string) => (r === "10" || r === "十" ? "T" : r in CN ? String(CN[r]) : r.toUpperCase());
  const suitFirst = (u: string) => { t = t.replace(new RegExp(`(${u})\\s*(${rk})`, "g"), (_, s, r) => ` ${rank(r)}${SU[s]} `); };
  const rankFirst = (u: string) => { t = t.replace(new RegExp(`(${rk})\\s*(${u})`, "g"), (_, r, s) => ` ${rank(r)}${SU[s]} `); };
  // 口语先说花色（红桃A），符号先写点数（A♥）
  suitFirst(word); rankFirst(word); rankFirst(sym); suitFirst(sym);
  t = t.replace(/10([shdc])(?![a-z])/gi, "T$1");
  return cnNum(t.replace(/三bet/gi, "3bet"));
}

type Tok = { k: "n" | "blind" | "stack" | "me" | "pos" | "street" | "cards" | "act" | "rest" | "win" | "bad"; v?: any; to?: number; bb?: boolean; raw: string };
const POS: [RegExp, string][] = [
  [/^utg\s*\+\s*([123])/i, "UTG+"], [/^(utg|枪口)/i, "UTG"], [/^(lj|mp)(?![a-z])/i, "LJ"], [/^(hj|劫位)(?![a-z])/i, "HJ"], [/^(co|关煞|关位)(?![a-z])/i, "CO"],
  [/^(btn|bu|button|按钮位?|庄位?|庄家)(?![a-z])/i, "BTN"], [/^(sb|小盲位?)(?![a-z])/i, "SB"], [/^(bb|大盲位?)(?![a-z])/i, "BB"],
];
const AMT = "\\s*(?:到|了|至|to|for|:)?\\s*(\\d+(?:\\.\\d+)?)(bb(?!\\s*(?:[跟弃过加下全推打再]|[cfxrb](?:\\d|\\b)))|\\s*个?大盲(?!位|\\s*[跟弃过加下全推])|k(?![a-z]))?";
const RULES: [RegExp, (m: RegExpMatchArray) => Omit<Tok, "raw"> | null][] = [
  [/^[\s,.;，。；、:：|/\\>\-→]+/, () => null],
  [/^(\d+)[\s-]*(人桌|人局|人|max|handed|players)/i, (m) => ({ k: "n", v: +m[1] })],
  [/^(?:盲注?\s*)?(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/, (m) => ({ k: "blind", v: [+m[1], +m[2]] })],
  [/^(?:筹码|后手|有效(?:筹码)?|码深)\s*(\d+(?:\.\d+)?)\s*(bb|个?大盲)?/i, (m) => ({ k: "stack", v: +m[1], bb: !!m[2] })],
  [/^(?:stacks?|eff(?:ective)?(?:\s*stacks?)?)\s*(\d+(?:\.\d+)?)\s*(bb)?/i, (m) => ({ k: "stack", v: +m[1], bb: !!m[2] })],
  [/^(\d+(?:\.\d+)?)\s*(bb|个?大盲)?\s*(?:后手|码深|筹码|deep|effective|eff)/i, (m) => ({ k: "stack", v: +m[1], bb: !!m[2] })],
  [/^(翻牌?前|preflop|pre)(?![a-z])/i, () => ({ k: "street", v: 0 })], [/^(翻牌|flop)/i, () => ({ k: "street", v: 1 })], [/^(转牌|turn)/i, () => ({ k: "street", v: 2 })], [/^(河牌|river)/i, () => ({ k: "street", v: 3 })],
  [/^(?:(?:[2-9TJQKA][shdc])\s*)+(?![a-z0-9])/i, (m) => ({ k: "cards", v: [...m[0].matchAll(/([2-9TJQKA])([shdc])/gi)].map((x) => x[1].toUpperCase() + x[2].toLowerCase()) })],
  [/^(其他人?|其余|剩下的?|大家|都|everyone(?:\s+else)?|others|the\s+rest|rest)\s*(?:都|全部?)?\s*(弃牌?|folds?|f|过牌?|checks?)?(?![a-z])/i, () => ({ k: "rest" })],
  [/^(我|hero)\s*(?:是|在|坐)?/i, () => ({ k: "me" })],
  [new RegExp(`^(?:all\\s*-?\\s*in|ai|shove|jam|全下|全押|梭哈|推了?)(?:${AMT})?`, "i"), (m) => ({ k: "act", v: "allin", to: m[1] ? +m[1] : undefined, bb: /b|盲/i.test(m[2] ?? "") })],
  [new RegExp(`^(?:[345]-?bet|再加注?|反加|raises?|加注?|r|bets?|下注?|打|b)${AMT}`, "i"), (m) => ({ k: "act", v: "raise", to: +m[1] * (/k/i.test(m[2] ?? "") ? 1000 : 1), bb: /b|盲/i.test(m[2] ?? "") })],
  [/^(folds?|弃牌?|扔了?|f)(?![a-z])/i, () => ({ k: "act", v: "fold" })], [/^(checks?|过牌?|看牌|x)(?![a-z])/i, () => ({ k: "act", v: "check" })],
  [/^(calls?|跟注?|跟了|c)\s*\d*(?:\.\d+)?(?![a-z])/i, () => ({ k: "act", v: "call" })],
  [/^(赢了?|收池|收下|拿下|wins?)/i, () => ({ k: "win" })],
];
function lex(t: string): Tok[] {
  const out: Tok[] = [];
  outer: while (t) {
    for (const [r, f] of RULES) { const m = t.match(r); if (m && m[0]) { const x = f(m); if (x) out.push({ ...x, raw: m[0].trim() }); t = t.slice(m[0].length); continue outer; } }
    for (const [r, p] of POS) { const m = t.match(r); if (m) { out.push({ k: "pos", v: p === "UTG+" ? "UTG+" + m[1] : p, raw: m[0] }); t = t.slice(m[0].length); continue outer; } }
    const last = out[out.length - 1]; if (last?.k === "bad" && !/\s/.test(t[0])) last.raw += t[0]; else out.push({ k: "bad", raw: t[0] });
    t = t.slice(1);
  }
  return out;
}

export function parseShorthand(input: string, def: { sb: number; bb: number; n: number }): Parsed {
  const tk = lex(clean(input)); const bad = tk.filter((x) => x.k === "bad").map((x) => x.raw);
  const fail = (error: string): Parsed => ({ hand: null, error, bad });
  if (!tk.some((x) => x.k !== "bad")) return fail("");
  const [sb, bb] = tk.find((x) => x.k === "blind")?.v ?? [def.sb, def.bb];
  if (!(bb > 0)) return fail("大盲要大于 0");
  let n: number = tk.find((x) => x.k === "n")?.v ?? def.n;
  if (n < 2 || n > 10) return fail("人数要在 2 到 10 之间");
  const named = tk.filter((x) => x.k === "pos").map((x) => x.v as string);
  // 没写人数时，用到更靠前的位置就自动把桌子变大
  if (!tk.some((x) => x.k === "n")) while (n < 10 && named.some((p) => !positions(n).includes(p))) n++;
  const pos = positions(n), idx = (p: string) => (n === 2 && p === "SB" ? 0 : pos.indexOf(p));
  const wrong = named.find((p) => idx(p) < 0); if (wrong) return fail(`${n} 人桌没有 ${wrong} 这个位置`);
  const mi = tk.findIndex((x, i) => x.k === "me" && tk[i + 1]?.k === "pos");
  if (mi < 0) return fail("先写你的位置，例如“我BTN”");
  const hero = idx(tk[mi + 1].v); const st = tk.find((x) => x.k === "stack");
  const stack = st ? st.v * (st.bb ? bb : 1) : null;
  let h: Hand = newHand({ sb, bb, heroId: hero, players: pos.map((p, id) => ({ id, pos: p, name: "", stack, cards: [null, null] })) });
  const push = (...e: Ev[]) => { h = { ...h, events: [...h.events, ...e] }; };
  const used = new Set<Card>(); let who: number | null = null, winners: number[] = [], err = "", want = 0;
  const closeStreet = () => { for (let g = 0; g < 12; g++) { const s = stateAt(h), l = legal(h, s); if (!l) break; push({ t: "act", p: s.toAct!, k: l.canCheck ? "check" : "fold" }); } };
  for (let i = 0; i < tk.length && !err; i++) {
    const x = tk[i];
    if (x.k === "me") who = hero;
    else if (x.k === "pos") who = idx(x.v);
    else if (x.k === "street") { want = x.v; who = null; }
    else if (x.k === "rest") { closeStreet(); who = null; }
    else if (x.k === "win") { if (who !== null) winners.push(who); }
    else if (x.k === "cards") {
      const cs = x.v as Card[]; const dup = cs.find((c, k) => used.has(c) || cs.indexOf(c) !== k); if (dup) { err = `${dup} 出现了两次`; break; }
      cs.forEach((c) => used.add(c));
      const s = stateAt(h);
      if (cs.length === 2 && (who !== null || (h.events.length === 0 && want === 0))) { const w = who ?? hero; h = { ...h, players: h.players.map((p, k) => (k === w ? { ...p, cards: cs } : p)) }; continue; }
      if (cs.length === 2) { err = `${x.raw} 是谁的牌？前面加上位置`; break; }
      const queue = cs.length === 1 ? [cs] : cs.length === 3 ? [cs] : cs.length === 4 ? [cs.slice(0, 3), cs.slice(3)] : cs.length === 5 ? [cs.slice(0, 3), [cs[3]], [cs[4]]] : null;
      if (!queue) { err = `${x.raw} 的张数不对`; break; }
      for (const q of queue) {
        if (stateAt(h).phase === "action") closeStreet();
        const z = stateAt(h);
        if (z.phase !== "board") { err = z.phase === "folded" ? "其他人都弃牌了，后面不会再发牌。检查一下有没有漏写跟注" : "公共牌已经发完了"; break; }
        if ((z.street === 0) !== (q.length === 3)) { err = z.street === 0 ? "翻牌要写三张" : `${q.join("")} 应该只有一张`; break; }
        push({ t: "board", cards: q });
      }
      who = null; void s;
    } else if (x.k === "act") {
      let s = stateAt(h);
      if (s.phase === "action" && want > s.street) { closeStreet(); s = stateAt(h); }
      if (s.phase === "board") { push({ t: "board", cards: s.street === 0 ? [null, null, null] : [null] }); s = stateAt(h); }
      if (s.phase !== "action") { err = `“${x.raw}”前面这手牌已经结束了`; break; }
      // 翻前没写是谁：先看前面主动投过钱、现在要面对加注的人，盲注默认弃牌
      if (who === null && s.street === 0) { const back = s.ps.findIndex((p) => p.acted && !p.folded && !p.allIn && p.bet < s.high); if (back >= 0) who = back; }
      if (who !== null && s.toAct !== who) {
        const e = skipTo(h, who); if (!e) { err = `${who === hero ? "我" : pos[who]} 在“${x.raw}”这里还没轮到行动`; break; }
        push(...e); s = stateAt(h);
      }
      const l = legal(h, s)!; const p = h.players[s.toAct!].id; let k = x.v as Act, to = x.to === undefined ? undefined : x.to * (x.bb ? bb : 1);
      if (k === "check" && !l.canCheck) { err = `${pos[s.toAct!]} 面对下注，不能过牌`; break; }
      if (k === "call" && l.canCheck) k = "check";
      if (k === "raise" && to !== undefined && to <= s.high) { err = `“${x.raw}”太小，至少要到 ${l.minTo}`; break; }
      if (k === "allin" && to === undefined) { to = l.maxTo ?? undefined; if (to === undefined) { err = "全下要写金额，或者在开头写筹码，例如“筹码200”"; break; } }
      if ((k === "raise" || k === "allin") && !l.canRaise && to! > s.high) k = "call";
      push({ t: "act", p, k, ...(k === "raise" || k === "allin" ? { to } : {}) }); who = null;
    }
  }
  if (err) return fail(err);
  if (winners.length) h = { ...h, winners: Array.from({ length: n }, () => winners) };
  return { hand: h, error: null, bad };
}
void isCard;
