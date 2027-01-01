import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, CloudOff, Delete, Folder, Keyboard, ListChecks, RefreshCw, Share2, Star, Undo2, Users, X, Zap } from "lucide-react";
import { ask, DEMO } from "../lib/api.ts";
import { isCard, type Card } from "../../shared/cards.ts";
import { STREETS, flopPot, fmt, heroIndex, label, legal, newHand, positions, postflopOrder, round2, settle, skipTo, stateAt, usedCards, type Act, type Ev, type Hand } from "../../shared/hand.ts";
import { parseShorthand } from "../../shared/shorthand.ts";
import { folderOf, getState, handsOf, importedOld, ls, parked, pending, save, sync, uid, useStore } from "../lib/store.ts";
import { back, nav } from "../lib/router.ts";
import { Bar, Columns, Num, Pc, Pcs, Picker, Table, money, toast, tone, when } from "./ui.tsx";

// preset：开局前就录好的公共牌，走到那条街时自动翻出来
export type Draft = { id: string; hand: Hand; marks: number[]; preset?: (Card | null)[] };
export const getDraft = () => ls.get<Draft | null>("pp_draft", null);
export const okToDrop = () => !getDraft() || ask("有一手没记完的牌，继续会丢弃它。确定吗？");
export const shareNow = (id: string) => { ls.set("pp_share_now", id); nav(`/h/${id}`, true); };

export function SyncChip() {
  const s = useStore(), n = pending(s);
  if (DEMO) return <span className="sync">体验版，数据只在这个浏览器里</span>;
  if (!s.persistent) return <span className="sync warn">浏览器禁止保存数据，请关闭无痕模式</span>;
  if (!s.user) return <button className="sync" onClick={() => nav("/login")}>仅存在本机，登录后可备份</button>;
  if (s.sync === "expired") return <button className="sync warn" onClick={() => nav("/login")}>登录已过期，牌谱都在本机。重新登录</button>;
  if (s.sync === "offline" || s.sync === "error") return <button className="sync warn" onClick={() => sync()}><CloudOff aria-hidden />{n ? `${n} 条待同步，已存在本机` : "暂时连不上服务器"}</button>;
  if (s.sync === "busy" || n) return <span className="sync"><RefreshCw aria-hidden />正在同步…</span>;
  return <span className="sync"><Check aria-hidden />已同步</span>;
}

const star = (id: string, h: Hand) => save("hand", { ...h, star: !h.star }, id).catch(() => toast("没存下来：本机空间不足"));
/** 一手牌。picked 有值时是多选状态，点整行就是勾选。 */
export function HandRow({ id, h, onPick, picked, showFolder }: { id: string; h: Hand; onPick?: () => void; picked?: boolean; showFolder?: boolean }) {
  const r = useMemo(() => settle(h), [h]), hi = heroIndex(h), s = useMemo(() => stateAt(h), [h]), me = h.players[hi], net = r.net[hi];
  const info = [when(h.playedAt), showFolder && folderOf(h), h.brief ? "极速记" : !s.board.length && `${STREETS[s.street]}结束`].filter(Boolean).join("，");
  return <div className={`hrow ${picked ? "picked" : ""}`}>
    <a href={`/h/${id}`} aria-pressed={picked} role={picked === undefined ? undefined : "button"} onClick={(e) => { e.preventDefault(); onPick ? onPick() : nav(`/h/${id}`); }}>
      {picked !== undefined && <i className="tick" aria-hidden>{picked && <Check />}</i>}
      <Pcs cs={me?.cards ?? [null, null]} size="s" />
      <span className="hrow-m"><span className="hrow-t">{me?.pos || "未记位置"}{s.board.length > 0 && <Pcs cs={s.board} size="xs" />}</span><small className="one">{h.note || info}</small></span>
      <b className={`net ${tone(net)}`}>{r.done ? money(net!) : "未记"}</b>
    </a>
    {!onPick && <button className="star" aria-label={h.star ? "取消收藏" : "收藏"} aria-pressed={h.star} onClick={() => star(id, h)}><Star fill={h.star ? "currentColor" : "none"} /></button>}
  </div>;
}

const MODES = [
  { to: "/flash", t: "极速记", d: "10 秒记完", I: Zap }, { to: "/new", t: "全量复盘", d: "每一步都记", I: ListChecks },
  { to: "/quick", t: "快捷复盘", d: "从翻牌开始", I: Users }, { to: "/text", t: "专业简记", d: "打字或语音", I: Keyboard },
];
const RECENT = 8;
export function Home() {
  const s = useStore(), hands = handsOf(s), d = getDraft(), park = parked(s), stars = hands.filter((r) => r.data.star).length, folders = new Set(hands.map((r) => folderOf(r.data)).filter(Boolean)).size, [, bump] = useState(0), into = currentFolder();
  useEffect(() => { if (importedOld && !ls.get("pp_old_told", false)) { ls.set("pp_old_told", true); toast(`已导入旧版的 ${importedOld} 条记录`); } }, [s.ready]);
  const link = (to: string) => ({ href: to, onClick: (e: React.MouseEvent) => { e.preventDefault(); nav(to); } });
  return <main className="rec page">
    <div className="brand"><h1 className="logo" translate="no">POKER+</h1><SyncChip /></div>
    {d && <button className="resume" onClick={() => nav("/play")}><Pcs cs={d.hand.players[heroIndex(d.hand)].cards} size="s" /><span><b>有一手没记完</b><small>停在{STREETS[stateAt(d.hand).street]}，接着记</small></span><ChevronRight /></button>}
    <div className="modes">{MODES.map(({ to, t, d, I }, i) => <a key={to} {...link(to)} className={`m${i}`}><i><I aria-hidden /></i><b>{t}</b><small>{d}</small></a>)}</div>
    {into && <p className="into">新记的牌会放进“{into}”<button className="link" onClick={() => { ls.set("pp_folder", null); bump((n) => n + 1); }}>取消</button></p>}
    {park > 0 && <button className="notice" onClick={() => nav("/login")}>本机还有 {park} 手牌属于已退出的账号，登录后就会显示。</button>}
    <div className="lib"><a {...link("/folders")}><Folder aria-hidden /><span><b>文件夹</b><small>{folders > 0 ? `${folders} 个，共 ${hands.length} 手` : `${hands.length} 手牌`}</small></span><ChevronRight aria-hidden /></a><a {...link("/folder/star")}><Star aria-hidden fill="currentColor" className="gold" /><span><b>收藏</b><small>{stars} 手</small></span><ChevronRight aria-hidden /></a></div>
    <div className="list-h"><h2>最近</h2>{hands.length > RECENT && <a className="link" {...link("/folders")}>全部 {hands.length} 手</a>}</div>
    {s.ready && !hands.length && <p className="mute pad">还没有牌谱。刚打完一手有意思的牌，用“极速记”先存下来，回头再补细节。</p>}
    <div className="rows">{hands.slice(0, RECENT).map((r) => <HandRow key={r.id} id={r.id} h={r.data} showFolder />)}</div>
  </main>;
}

// ---- 开局设置 ----
type Setup = { n: number; sb: string; bb: string; ante: string; stack: string; hero: number; each: string };
export const getSetup = (): Setup => ({ n: 6, sb: "1", bb: "2", ante: "", stack: "", hero: 3, each: "", ...ls.get<Partial<Setup>>("pp_setup", {}) });
const today = () => new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", weekday: "short" }).format(Date.now()) + "牌局";
/** 从某个文件夹里点“记一手”后，18 小时内新记的牌都放进去 */
export const currentFolder = () => { const f = ls.get<{ name: string; at: number } | null>("pp_folder", null); return f && Date.now() - f.at < 18 * 36e5 ? f.name : ""; };
/** 同一晚、同名同盲注的牌归到同一场 */
function sess(name: string, bb: number) { const session = name.trim().slice(0, 40) || currentFolder() || today(); const a = handsOf(getState()).find((r) => r.data.session === session && r.data.bb === bb && Date.now() - r.data.playedAt < 18 * 36e5); return { session, sessionId: (a?.data.sessionId as string) ?? uid() }; }
const Blinds = ({ f, set }: { f: Setup; set: (p: Partial<Setup>) => void }) => <><Num label="小盲" value={f.sb} onChange={(sb) => set({ sb })} /><Num label="大盲" value={f.bb} onChange={(bb) => set({ bb })} /></>;
const badBlind = (f: Setup) => (!(+f.bb > 0) || +f.sb > +f.bb ? "大盲要大于 0，且不小于小盲" : "");

/** 第一下点的是自己，之后点的是对手 */
function Seats({ all, v, set }: { all: string[]; v: string[]; set: (v: string[]) => void }) {
  return <div className="chips-row" role="group" aria-label="位置">{all.map((p) => { const i = v.indexOf(p); return <button key={p} className={i === 0 ? "me" : i > 0 ? "vs" : ""} aria-pressed={i >= 0} onClick={() => set(i >= 0 ? v.filter((x) => x !== p) : [...v, p])}>{p}{i === 0 && <small>我</small>}{i > 0 && <small>对手</small>}</button>; })}</div>;
}
const RING = positions(9);

export function New() {
  const [f, setF] = useState(getSetup), [name, setName] = useState(""), [who, setWho] = useState<Record<string, { name: string; stack: string }>>({}), [err, setErr] = useState(""); const set = (p: Partial<Setup>) => setF({ ...f, ...p });
  const pos = positions(f.n), hi = Math.min(f.hero, f.n - 1);
  const go = () => {
    const e = badBlind(f); if (e) return setErr(e); if (!okToDrop()) return;
    const hand = newHand({ ...sess(name, +f.bb), sb: +f.sb, bb: +f.bb, ante: +f.ante || 0, heroId: hi, players: pos.map((p, id) => { const st = who[p]?.stack || f.stack; return { id, pos: p, name: (who[p]?.name ?? "").trim().slice(0, 12), stack: +st > 0 ? +st : null, cards: [null, null] }; }) });
    ls.set("pp_setup", f); ls.set("pp_draft", { id: uid(), hand, marks: [] }); nav("/play", true);
  };
  return <main className="rec page has-foot"><Bar title="全量复盘" />
    <h2 className="h">桌上几个人</h2><div className="ns" role="group" aria-label="人数">{[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <button key={n} aria-pressed={f.n === n} onClick={() => set({ n, hero: n === 2 ? 0 : n - 3 })}>{n}</button>)}</div>
    <h2 className="h">我坐哪</h2><div className="chips-row" role="group" aria-label="我的位置">{pos.map((p, i) => <button key={p} className={i === hi ? "me" : ""} aria-pressed={i === hi} onClick={() => set({ hero: i })}>{p}</button>)}</div>
    <div className="row3"><Blinds f={f} set={set} /><Num label="每人筹码" value={f.stack} placeholder="不记" onChange={(stack) => set({ stack })} /></div>
    <p className="mute">手牌和公共牌进桌后再录，都可以不录。记了筹码才能自动算全下和边池。</p>
    <details className="more"><summary>更多：文件夹、前注、牌友名字</summary><div className="row2"><label className="field"><span>放进文件夹</span><input value={name} maxLength={40} autoComplete="off" placeholder={currentFolder() || today()} onChange={(e) => setName(e.target.value)} /></label><Num label="前注" value={f.ante} placeholder="没有" onChange={(ante) => set({ ante })} /></div>
      {pos.map((p, i) => <div className="who" key={p}><b>{p}</b><input aria-label={`${p} 的名字`} placeholder={i === hi ? "我" : "名字"} maxLength={12} autoComplete="off" value={who[p]?.name ?? ""} onChange={(e) => setWho({ ...who, [p]: { stack: who[p]?.stack ?? "", name: e.target.value } })} /><input aria-label={`${p} 的筹码`} placeholder={f.stack || "筹码"} inputMode="decimal" autoComplete="off" value={who[p]?.stack ?? ""} onChange={(e) => setWho({ ...who, [p]: { name: who[p]?.name ?? "", stack: e.target.value.replace(/[^\d.]/g, "") } })} /></div>)}</details>
    <div className="foot">{err && <p className="err" role="alert">{err}</p>}<button className="btn pri" onClick={go}>进桌</button></div></main>;
}

export function Quick() {
  const [f, setF] = useState(getSetup), [v, setV] = useState<string[]>([]), [potIn, setPot] = useState<string | null>(null), [err, setErr] = useState("");
  const set = (p: Partial<Setup>) => { setF({ ...f, ...p }); setPot(null); setErr(""); }, each = f.each || String(round2(+f.bb * 3) || ""), sum = round2(v.length * +each);
  const pot = potIn ?? (v.length ? String(flopPot(v, +each || 0, +f.sb || 0, +f.bb || 0)) : ""), dead = round2(+pot - sum);
  const go = () => {
    const e = badBlind(f) || (v.length < 2 ? "先点自己的位置，再点至少一个对手" : !(+each > 0) ? "填一下每人投入多少" : dead < 0 ? `${v.length} 人每人 ${fmt(+each)} 已经有 ${fmt(sum)}，底池不能比这还少` : ""); if (e) return setErr(e); if (!okToDrop()) return;
    const seats = postflopOrder(RING).filter((p) => v.includes(p));
    const hand = newHand({ ...sess("", +f.bb), sb: +f.sb, bb: +f.bb, blinds: false, startStreet: 1, startEach: +each, startDead: dead, heroId: seats.indexOf(v[0]), firstPost: 0, players: seats.map((p, id) => ({ id, pos: p, name: "", stack: null, cards: [null, null] })) });
    ls.set("pp_setup", { ...f, each: "" }); ls.set("pp_draft", { id: uid(), hand, marks: [] }); nav("/play", true);
  };
  return <main className="rec page has-foot"><Bar title="快捷复盘" />
    <h2 className="h">谁进了翻牌 <small>{v.length ? `${v.length} 人` : "先点自己，再点对手"}</small></h2><Seats all={RING} v={v} set={(x) => { setV(x); setPot(null); setErr(""); }} />
    <div className="row2 bigf"><Num label="每人投入" value={each} onChange={(each) => set({ each })} /><Num label="翻牌底池" value={pot} placeholder="自动算" onChange={(x) => { setPot(x); setErr(""); }} /></div>
    <p className="mute">{potIn !== null ? <>底池已手动修改。<button className="link" onClick={() => setPot(null)}>恢复自动</button></> : "底池自动算，已含弃掉的盲注。不对就直接改。"}</p>
    <details className="more"><summary>盲注 {f.sb || "0"}/{f.bb || "0"}，点这里改</summary><div className="row2"><Blinds f={f} set={set} /></div></details>
    <div className="foot">{err && <p className="err" role="alert">{err}</p>}<button className="btn pri" onClick={go}>从翻牌开始记</button></div></main>;
}

// ---- 极速记 ----
type At = { t: "me" | "b" | string; i: number } | null;
export function Flash() {
  const f = getSetup(), [d0] = useState(() => ls.get<any>("pp_flash", null)); const [me, setMe] = useState<(Card | null)[]>(d0?.me ?? [null, null]), [b, setB] = useState<(Card | null)[]>(d0?.b ?? [null, null, null, null, null]), [v, setV] = useState<string[]>(d0?.v ?? []), [vc, setVc] = useState<Record<string, (Card | null)[]>>(d0?.vc ?? {});
  const [at, setAt] = useState<At>(d0 ? null : { t: "me", i: 0 }), [sign, setSign] = useState<1 | -1 | 0 | null>(d0?.sign ?? null), [amt, setAmt] = useState(d0?.amt ?? ""), [note, setNote] = useState(d0?.note ?? ""), busy = useRef(false);
  const used = new Set([...me, ...b, ...v.slice(1).flatMap((p) => vc[p] ?? [])].filter(isCard));
  const put = (c: Card) => { if (!at) return; const { t, i } = at; const upd = (a: (Card | null)[]) => a.map((x, k) => (k === i ? c : x));
    if (t === "me") { setMe(upd(me)); setAt(i ? { t: "b", i: 0 } : { t, i: 1 }); } else if (t === "b") { setB(upd(b)); setAt(i < 4 ? { t, i: i + 1 } : null); } else { setVc({ ...vc, [t]: upd(vc[t] ?? [null, null]) }); setAt(i ? null : { t, i: 1 }); } };
  const slot = (t: string, i: number, c: Card | null, size: "m" | "s", name: string) => { const on = at?.t === t && at.i === i; return <button key={i} className={`slot ${on ? "on" : ""}`} aria-label={`${name}第 ${i + 1} 张`} onClick={() => { const clr = (a: (Card | null)[]) => a.map((x, k) => (k === i ? null : x)); if (t === "me") setMe(clr(me)); else if (t === "b") setB(clr(b)); else setVc({ ...vc, [t]: clr(vc[t] ?? [null, null]) }); setAt({ t, i }); }}>{c ? <Pc c={c} size={size} /> : <span className={`pc ${size} hole ${on ? "next" : ""}`} />}</button>; };
  const name = !at ? "" : at.t === "me" ? `我的第 ${at.i + 1} 张` : at.t === "b" ? ["翻牌第 1 张", "翻牌第 2 张", "翻牌第 3 张", "转牌", "河牌"][at.i] : `${at.t} 第 ${at.i + 1} 张`;
  const empty = !used.size && sign === null && !note.trim();
  const clear = () => { setMe([null, null]); setB([null, null, null, null, null]); setV([]); setVc({}); setSign(null); setAmt(""); setNote(""); setAt({ t: "me", i: 0 }); };
  // 填到一半刷新或来电话都不丢
  useEffect(() => { ls.set("pp_flash", empty && !v.length ? null : { me, b, v, vc, sign, amt, note }); }, [me, b, v, vc, sign, amt, note]);
  useEffect(() => { if (d0) toast("接着上次没存的这手", { label: "清空", run: clear }); }, []);
  const store = async (then: "share" | "next" | "view") => {
    if (busy.current) return; if (empty) return toast("至少记一张牌、一个输赢，或者一句话"); if (sign && !(+amt > 0)) return toast("填一下输赢多少，或者点一下取消“赢/输”"); busy.current = true;
    const n = b.reduce((a, c, i) => (c ? i + 1 : a), 0); const ev: Ev[] = []; if (n) ev.push({ t: "board", cards: b.slice(0, 3) }); if (n > 3) ev.push({ t: "board", cards: [b[3]] }); if (n > 4) ev.push({ t: "board", cards: [b[4]] });
    const hand = newHand({ ...sess("", +f.bb || 2), sb: +f.sb || 0, bb: +f.bb || 0, blinds: false, heroId: 0, players: (v.length ? v : [""]).map((p, id) => ({ id, pos: p, name: "", stack: null, cards: id ? vc[p] ?? [null, null] : me })), events: ev, brief: { net: sign === null ? null : round2(sign * +amt || 0) }, note: note.trim(), firstPost: 0 });
    const id = uid(); try { await save("hand", hand, id); } catch { busy.current = false; return toast("没存下来：本机空间不足或浏览器不允许"); }
    ls.set("pp_flash", null); busy.current = false; if (then === "share") return shareNow(id); if (then === "view") return nav(`/h/${id}`, true);
    clear(); scrollTo(0, 0); toast("已保存，记下一手");
  };
  return <main className={`rec page flash ${at ? "picking" : "has-foot"}`}><Bar title="极速记" right={<button className="link" onClick={() => store("next")} disabled={empty}>存，下一手</button>} />
    <div className="fl-felt"><div><span>我的牌</span><div className="pcs">{me.map((c, i) => slot("me", i, c, "m", "我的"))}</div></div><div><span>公共牌</span><div className="pcs">{b.map((c, i) => slot("b", i, c, "m", "公共牌"))}</div></div></div>
    <div className="wl" role="group" aria-label="输赢">{([[1, "赢"], [-1, "输"], [0, "平"]] as const).map(([k, t]) => <button key={t} className={k > 0 ? "is-win" : k < 0 ? "is-lose" : "is-even"} aria-pressed={sign === k} onClick={() => { setAt(null); setSign(sign === k ? null : k); }}>{t}</button>)}<input inputMode="decimal" aria-label="输赢多少" placeholder="多少" autoComplete="off" disabled={!sign} value={amt} onFocus={() => setAt(null)} onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, "").slice(0, 9))} /></div>
    <h2 className="h">位置 <small>先点自己，再点对手，可不选</small></h2><Seats all={RING} v={v} set={setV} />
    {v.slice(1).map((p) => <div className="vs-row" key={p}><b>{p}</b><div className="pcs">{(vc[p] ?? [null, null]).map((c, i) => slot(p, i, c, "s", p))}</div><small>对手的牌，看到了再录</small></div>)}
    <label className="field"><span>一句话</span><textarea rows={2} maxLength={500} value={note} placeholder="他河牌突然全下，我想了两分钟…" onFocus={() => setAt(null)} onChange={(e) => setNote(e.target.value)} /></label>
    {at ? <div className="dock"><Picker key={at.t + at.i} need={1} title={name} used={used} onDone={(c) => put(c[0])} onSkip={() => setAt(null)} skipText="先不录" /></div>
      : <div className="foot"><div className="two"><button className="btn" onClick={() => store("view")}>保存</button><button className="btn pri" onClick={() => store("share")}><Share2 aria-hidden />保存并分享</button></div></div>}
  </main>;
}

// ---- 专业简记 / 语音 ----
const EX = "6人 1/2 筹码200 我BTN AhKh\nCO加注6 我加18 CO跟\n翻牌 Kd7c2h CO过 我下20 CO跟\n转牌 Ts CO过 我下40 CO跟\n河牌 3h CO过 我过\nCO 7d7s";
export function Text() {
  const f = getSetup(), [t, setT] = useState(() => ls.get("pp_text", "")), busy = useRef(false); const p = useMemo(() => parseShorthand(t, { sb: +f.sb || 1, bb: +f.bb || 2, n: f.n }), [t]); useEffect(() => { ls.set("pp_text", t); }, [t]);
  const h = p.hand, r = h && settle(h), full = () => ({ ...h!, ...sess("", h!.bb), playedAt: Date.now() });
  const store = async (share: boolean) => { if (!h || busy.current) return; busy.current = true; const id = uid(); try { await save("hand", full(), id); ls.set("pp_text", ""); share ? shareNow(id) : nav(`/h/${id}`, true); } catch { toast("没存下来：本机空间不足"); } finally { busy.current = false; } };
  const table = () => { if (!h || !okToDrop()) return; ls.set("pp_draft", { id: uid(), hand: full(), marks: [] }); ls.set("pp_text", ""); nav("/play", true); };
  return <main className="rec page has-foot"><Bar title="专业简记" right={t && <button className="link" onClick={() => setT("")}>清空</button>} />
    <label className="field"><span>打字，或点输入法上的麦克风直接说</span><textarea className="code" rows={7} value={t} spellCheck={false} placeholder={EX} onChange={(e) => setT(e.target.value)} /></label>
    {!t && <><button className="btn" onClick={() => setT(EX)}>填入示例看看</button><div className="help"><p><b>先写位置：</b>我BTN，再写牌 AhKh（h 红桃，s 黑桃，d 方块，c 梅花）。</p><p><b>行动：</b>加注6、下20、跟、过、弃、全下。英文 r6 b20 c x f 也行，6bb 会按大盲换算。</p><p><b>没提到的人</b>自动弃牌或过牌。对手的牌写成“CO 7d7s”，不知道就不写。</p></div></>}
    {t && p.error && <p className="err" role="alert">{p.error}</p>}{p.bad.length > 0 && <p className="mute">没看懂，已跳过：{p.bad.join("、")}</p>}
    {h && <><div className="tx-h"><Pcs cs={h.players[heroIndex(h)].cards} size="m" /><span>{h.players[heroIndex(h)].pos}，{h.players.length} 人，盲注 {fmt(h.sb)}/{fmt(h.bb)}</span>{r!.done && <b className={`net ${tone(r!.net[heroIndex(h)])}`}>{money(r!.net[heroIndex(h)]!)}</b>}</div><Columns h={h} /></>}
    <div className="foot"><div className="two"><button className="btn" disabled={!h} onClick={table}>到牌桌接着记</button><button className="btn pri" disabled={!h} onClick={() => store(true)}><Share2 aria-hidden />保存并分享</button></div>{h && <button className="link c" onClick={() => store(false)}>只保存</button>}</div></main>;
}

// ---- 牌桌 ----
function sizes(h: Hand, s: ReturnType<typeof stateAt>, minTo: number, maxTo: number | null) {
  const unit = Number.isInteger(h.sb) && Number.isInteger(h.bb) ? 1 : 0.5, r = (x: number) => round2(Math.round(x / unit) * unit), call = s.high - s.ps[s.toAct!].bet;
  const raw: [string, number][] = s.street === 0 && s.high <= h.bb ? [["2.5倍", h.bb * 2.5], ["3倍", h.bb * 3], ["4倍", h.bb * 4], ["5倍", h.bb * 5]] : s.high === 0 ? [["1/3 池", s.pot / 3], ["1/2 池", s.pot / 2], ["3/4 池", s.pot * 0.75], ["满池", s.pot]] : [["2.5倍", s.high * 2.5], ["3倍", s.high * 3], ["4倍", s.high * 4], ["满池", s.high + s.pot + call]];
  const seen = new Set<number>(); return raw.map(([l, x]) => ({ l, to: r(x) })).filter((x) => x.to >= minTo && (maxTo === null || x.to < maxTo) && !seen.has(x.to) && seen.add(x.to)).slice(0, 4).sort((a, b) => a.to - b.to);
}
function deal(d: Draft): Draft {
  let h = d.hand; for (let g = 0; g < 3; g++) { const s = stateAt(h); if (s.phase !== "board" || !d.preset) break; const c = s.street === 0 ? d.preset.slice(0, 3) : [d.preset[s.street + 2]]; if (!c.length || !c.every(isCard)) break; h = { ...h, events: [...h.events, { t: "board", cards: c }] }; }
  return h === d.hand ? d : { ...d, hand: h };
}
export function Play() {
  const [d, setD] = useState<Draft | null>(() => { const x = getDraft(); return x && deal(x); }), [pick, setPick] = useState<number | null>(null), [bd, setBd] = useState<number | null>(null), [pad, setPad] = useState<Pad>(null), busy = useRef(false);
  useEffect(() => { if (!d) nav("/", true); }, []); if (!d) return null;
  const h = d.hand, s = stateAt(h), l = legal(h, s), hi = heroIndex(h);
  // 每一步都立刻写进本机，刷新或来电话都不丢
  const up = (x: Draft) => { if (!ls.set("pp_draft", x)) toast("本机空间不足，这一步没存下来"); setD(x); };
  const add = (evs: Ev[]) => { setPad(null); setPick(null); setBd(null); up(deal({ ...d, hand: { ...h, events: [...h.events, ...evs], winners: null }, marks: [...d.marks, h.events.length] })); };
  const act = (k: Act, to?: number) => add([{ t: "act", p: h.players[s.toAct!].id, k, ...(to !== undefined && { to }) }]);
  const cut = (n: number) => { const old = d; up({ ...d, preset: undefined, hand: { ...h, events: h.events.slice(0, Math.max(0, n)), winners: null }, marks: d.marks.filter((m) => m < n) }); setPad(null); setPick(null); setBd(null); return old; };
  const undo = () => cut(d.marks[d.marks.length - 1] ?? h.events.length - 1);
  const starts = [0, ...h.events.flatMap((e, i) => (e.t === "board" ? [i + 1] : []))];
  const goStreet = (k: number) => { const n = starts[k - h.startStreet + (h.startStreet ? 1 : 0)]; if (n === undefined || n >= h.events.length) return; const old = cut(n); toast(`回到${STREETS[k]}开头`, { label: "恢复", run: () => up(old) }); };
  const jump = (i: number) => { if (!l || i === s.toAct || s.ps[i].folded || s.ps[i].allIn) return setPick(i); const e = skipTo(h, i); if (!e?.length) return toast(`${label(h.players[i])} 这一轮已经行动过了`); add(e); toast(`${e.length} 人自动${e.some((x) => x.t === "act" && x.k === "fold") ? "弃牌" : "过牌"}`); };
  const setP = (i: number, p: Partial<Hand["players"][0]>, close = true) => { up({ ...d, hand: { ...h, players: h.players.map((x, k) => (k === i ? { ...x, ...p } : x)) } }); if (close) setPick(null); };
  // 已发出的公共牌随时能补录或改
  const bi = bd === null ? null : (() => { let k = 0; for (let e = 0; e < h.events.length; e++) { const x = h.events[e]; if (x.t === "board") { if (bd < k + x.cards.length) return { e, cards: x.cards, st: k === 0 ? 1 : k - 1 }; k += x.cards.length; } } return null; })();
  const finish = async (then: "next" | "view" | "share") => {
    if (busy.current) return; busy.current = true; try { await save("hand", h, d.id); } catch { busy.current = false; return toast("保存失败：本机空间不足或浏览器不允许。这手牌还在草稿里"); }
    if (then !== "next") { ls.set("pp_draft", null); return then === "share" ? shareNow(d.id) : nav(`/h/${d.id}`, true); }
    const r = settle(h), n = h.players.length, quick = h.startStreet === 1; if (quick) { ls.set("pp_draft", null); nav("/quick", true); toast("已保存，记下一手"); return; }
    const nh: Hand = { ...h, playedAt: Date.now(), events: [], winners: null, note: "", star: false, players: h.players.map((seat, i) => { const k = (i + 1) % n, p = h.players[k], st = p.stack === null ? null : round2(p.stack + (r.net[k] ?? 0)); return { ...p, pos: seat.pos, stack: st === 0 ? null : st, cards: [null, null] }; }) };
    busy.current = false; up({ id: uid(), hand: nh, marks: [] }); setPick(null); toast("已保存，按钮顺移一位");
  };
  const who = (i: number) => (i === hi ? "我" : label(h.players[i])), need = s.street === 0 ? 3 : 1, ended = s.phase === "showdown" || s.phase === "folded"; const edit = d.hand.players[pick ?? 0];
  return <main className="rec play"><h1 className="sr-only">记牌</h1><header className="ph"><button className="ib" aria-label="退出，草稿会保留" onClick={() => back("/")}><X /></button>
      <ol className="steps">{STREETS.map((t, k) => <li key={t} className={k === s.street ? "now" : k < s.street ? "done" : ""}><button disabled={k > s.street || k < h.startStreet || !h.events.length} onClick={() => goStreet(k)}><i />{t}</button></li>)}</ol>
      <button className="ib" aria-label="撤销一步" disabled={!h.events.length} onClick={undo}><Undo2 /></button></header>
    <Table h={h} s={s} onSeat={jump} onCards={(i) => { setBd(null); setPick(i); }} onBoard={(i) => { setPick(null); setBd(i); }} showAll onSwipe={l && !pad && pick === null && bd === null ? (x) => (x === "r" ? act(l.canCheck ? "check" : "call") : l.canCheck ? toast("可以过牌，不用弃") : act("fold")) : undefined} swipeText={["弃牌", l?.canCheck ? "过牌" : "跟注"]} />
    <div className="panel">
      {pick !== null ? <><Picker key={`p${pick}`} partial title={<>{who(pick)}的手牌<small>选填</small></>} need={2} used={new Set([...usedCards(h)].filter((c) => !edit.cards.includes(c)))} onDone={(c) => setP(pick, { cards: [c[0], c[1] ?? null] })} onSkip={() => (edit.cards.some(isCard) ? setP(pick, { cards: [null, null] }) : setPick(null))} skipText={edit.cards.some(isCard) ? "清除" : "不录"} />
          {pick !== hi && <input className="nm" aria-label="给他起个名字" placeholder="名字（选填，只有自己看得到）" maxLength={12} autoComplete="off" value={edit.name} onChange={(e) => setP(pick, { name: e.target.value }, false)} />}</>
        : bi ? <Picker key={`e${bi.e}`} title={`${STREETS[bi.st]}的牌`} need={bi.cards.length} used={new Set([...usedCards(h)].filter((c) => !bi.cards.includes(c)))} onDone={(c) => { up({ ...d, hand: { ...h, events: h.events.map((x, k) => (k === bi.e ? { t: "board", cards: c } : x)) } }); setBd(null); }} onSkip={() => setBd(null)} skipText="返回" />
        : s.phase === "board" ? <Picker key={`b${s.board.length}`} title={<>发{STREETS[s.street + 1]}<small>选填</small></>} need={need} used={usedCards(h)} onDone={(c) => add([{ t: "board", cards: c }])} onSkip={() => add([{ t: "board", cards: Array(need).fill(null) }])} skipText="不录，继续" />
        : l ? <Actions key={h.events.length} {...{ h, s, l, act, pad, setPad }} actor={who(s.toAct!)} heroAsk={!h.players[hi].cards.some(isCard) ? () => setPick(hi) : undefined} />
        : ended ? <End h={h} onWin={(w) => up({ ...d, hand: { ...h, winners: w } })} onCards={setPick} onSave={finish} /> : null}
    </div></main>;
}
type Pad = null | { mode: "raise" | "allin"; v: string };
function Actions({ h, s, l, actor, act, pad, setPad, heroAsk }: { h: Hand; s: ReturnType<typeof stateAt>; l: NonNullable<ReturnType<typeof legal>>; actor: string; act: (k: Act, to?: number) => void; pad: Pad; setPad: (p: Pad) => void; heroAsk?: () => void }) {
  const me = s.ps[s.toAct!], z = l.canRaise ? sizes(h, s, l.minTo, l.maxTo) : [], verb = l.isBet ? "下注" : "加注到"; const allin = () => (l.maxTo === null ? setPad({ mode: "allin", v: "" }) : act("allin", l.maxTo));
  if (pad) {
    const v = +pad.v, low = pad.mode === "raise" && v < l.minTo && v !== l.maxTo, high = l.maxTo !== null && v > l.maxTo, ok = v > me.bet && !low && !high; const key = (k: string) => setPad({ ...pad, v: k === "x" ? pad.v.slice(0, -1) : (pad.v + k).replace(/^0(?=\d)/, "").slice(0, 9) });
    return <div className="pad"><div className="pad-h"><span>{actor}{pad.mode === "allin" ? "全下，总共" : verb}</span><output>{pad.v || "0"}</output></div><div className="keys">{["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "x"].map((k) => <button key={k} disabled={k === "." && pad.v.includes(".")} aria-label={k === "x" ? "删除一位" : k} onClick={() => key(k)}>{k === "x" ? <Delete /> : k}</button>)}</div>
      <p className={`pad-t ${pad.v && !ok ? "err" : ""}`}>{high ? `筹码不够，最多 ${fmt(l.maxTo!)}` : pad.mode === "allin" ? "填这一轮他总共推了多少" : `最少 ${fmt(l.minTo)}`}</p><div className="two"><button className="btn" onClick={() => setPad(null)}>返回</button><button className="btn gold" disabled={!ok} onClick={() => act(pad.mode === "allin" || v === l.maxTo ? "allin" : "raise", v)}>确定</button></div></div>;
  }
  return <div className="acts"><div className="acts-h"><b>{actor}</b><span>{l.toCall > 0 ? `要跟 ${fmt(l.toCall)}` : "可以过牌"}</span>{heroAsk && <button className="link" onClick={heroAsk}>录我的手牌</button>}</div>
    {l.canRaise ? <div className="chips" role="group" aria-label={verb}>{z.map((x) => <button key={x.to} className="chip" onClick={() => act("raise", x.to)} aria-label={`${verb} ${fmt(x.to)} ${x.l}`}><b>{fmt(x.to)}</b><small>{x.l}</small></button>)}<button className="chip ghost" onClick={() => setPad({ mode: "raise", v: "" })}><b>…</b><small>自定</small></button><button className="chip red" onClick={allin}><b>{l.maxTo === null ? "All in" : fmt(l.maxTo)}</b><small>全下</small></button></div> : <p className="mute cant">这里只能跟注或弃牌</p>}
    <div className="two">{!l.canCheck && <button className="btn fold" onClick={() => act("fold")}>弃牌</button>}<button className="btn call" onClick={() => act(l.canCheck ? "check" : "call")}>{l.canCheck ? "过牌" : `跟注 ${fmt(l.toCall)}`}</button></div>
    {h.events.length < 3 && <p className="tip">点后面的人名，中间的人自动{l.toCall > 0 ? "弃牌" : "过牌"}。点牌背可以录他的牌。</p>}</div>;
}
function End({ h, onWin, onCards, onSave }: { h: Hand; onWin: (w: number[][]) => void; onCards: (i: number) => void; onSave: (t: "next" | "view" | "share") => void }) {
  const r = settle(h), s = stateAt(h), hi = heroIndex(h), alive = s.ps.flatMap((p, i) => (p.folded ? [] : [i])), nm = (i: number) => (i === hi ? "我" : label(h.players[i]));
  const toggle = (k: number, i: number) => { const w = r.pots.map((_, j) => h.winners?.[j] ?? []); w[k] = w[k].includes(i) ? w[k].filter((x) => x !== i) : [...w[k], i]; onWin(w); }; const open = r.pots.map((p, k) => ({ p, k })).filter(({ p }) => p.eligible.length > 1 && alive.length > 1);
  return <div className="end">{alive.length > 1 ? <><div className="show">{alive.map((i) => <button key={i} onClick={() => onCards(i)} aria-label={`录入${nm(i)}的手牌`}><span>{nm(i)}</span><Pcs cs={h.players[i].cards} size="s" /><small>{r.names[i] ?? "选填"}</small></button>)}</div>
      {open.map(({ p, k }) => <div className="who-won" key={k}><span>{open.length > 1 ? (k ? `边池 ${fmt(p.amount)}` : `主池 ${fmt(p.amount)}`) : `底池 ${fmt(p.amount)}`}，谁赢了</span><div className="chips-row">{p.eligible.map((i) => <button key={i} className={p.winners?.includes(i) ? "me" : ""} aria-pressed={!!p.winners?.includes(i)} onClick={() => toggle(k, i)}>{nm(i)}</button>)}</div></div>)}</> : <p className="end-t">{nm(alive[0])}收下底池 {fmt(s.pot)}</p>}
    {r.done && <p className="end-n">这手我 <b className={tone(r.net[hi])}>{money(r.net[hi]!)}</b></p>}
    <button className="btn pri" onClick={() => onSave("share")}><Share2 aria-hidden />保存并分享</button><div className="two"><button className="btn" onClick={() => onSave("view")}>只保存</button><button className="btn" onClick={() => onSave("next")}>保存，下一手</button></div></div>;
}
