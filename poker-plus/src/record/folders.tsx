import { useMemo, useState } from "react";
import { ChevronLeft, FolderInput, FolderPlus, Pencil, Star, Trash2, X, SquarePen } from "lucide-react";
import { cardText, isCard } from "../../shared/cards.ts";
import { heroIndex, type Hand } from "../../shared/hand.ts";
import { ask } from "../lib/api.ts";
import { back, nav } from "../lib/router.ts";
import { folderOf, handsOf, ls, patchHands, removeMany, uid, useStore, type Rec } from "../lib/store.ts";
import { dayKey, dayName, Days, HandRow, LibHead, netOf } from "./record.tsx";
import { Bar, Pcs, Sheet, money, toast, tone } from "./ui.tsx";

const monthName = (k: string) => { const [y, m] = k.split("-"); return +y === new Date().getFullYear() ? `${+m} 月` : `${y} 年 ${+m} 月`; };
const hero = (h: Hand) => h.players[heroIndex(h)];
/** 按名字、位置、笔记或手牌（AK、A♥）搜索 */
const match = (h: Hand, q: string) => { const cs = hero(h).cards.filter(isCard), rs = cs.map((c) => c[0]).join(""), t = q.trim().toUpperCase().replace("10", "T"); return [h.session, hero(h).pos, h.note, ...h.players.map((p) => p.name), cs.map(cardText).join(""), rs, [...rs].reverse().join("")].some((x) => x.toUpperCase().includes(t)); };

function Tile({ to, name, rs }: { to: string; name: string; rs: Rec[] }) {
  const net = netOf(rs), cs = hero((rs.find((r) => hero(r.data).cards.some(isCard)) ?? rs[0]).data).cards;
  return <a className="tile" href={to} onClick={(e) => { e.preventDefault(); nav(to); }}><Pcs cs={cs} size="s" /><span><b className="one">{name}</b><small>{rs.length} 手</small></span>{net !== 0 && <b className={`net ${tone(net)}`}>{money(net)}</b>}</a>;
}

export function Folders() {
  const hands = handsOf(useStore()), [dim, setDim0] = useState<"t" | "n">(() => ls.get("pp_dim", "n")), [make, setMake] = useState(false); const setDim = (d: "t" | "n") => { setDim0(d); ls.set("pp_dim", d); };
  const groups = useMemo(() => { const m = new Map<string, Rec[]>(); for (const r of hands) { const k = dim === "t" ? dayKey(r.data.playedAt) : folderOf(r.data); m.set(k, [...(m.get(k) ?? []), r]); } return [...m]; }, [hands, dim]);
  const months = [...new Set(groups.map(([k]) => k.slice(0, 7)))], named = groups.filter(([k]) => k), loose = groups.find(([k]) => !k)?.[1];
  return <main className="rec page tabbed"><LibHead />
    <div className="sub"><div role="tablist" aria-label="怎么分" style={{ display: "flex", gap: 18 }}>{([["n", "按名字"], ["t", "按时间"]] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={dim === k} onClick={() => setDim(k)}>{t}</button>)}</div><button className="ib" style={{ marginLeft: "auto", marginRight: -10 }} aria-label="新建文件夹" onClick={() => setMake(true)}><FolderPlus /></button></div>
    {!hands.length && <p className="empty">还没有牌谱</p>}
    <div className="flist">{dim === "t" ? months.map((m) => <section key={m}><h2>{monthName(m)}</h2>{groups.filter(([k]) => k.startsWith(m)).map(([k, rs]) => <Tile key={k} to={`/folder/t/${k}`} name={dayName(k)} rs={rs} />)}</section>)
      : <>{named.sort((a, b) => a[0].localeCompare(b[0], "zh-CN")).map(([k, rs]) => <Tile key={k} to={`/folder/n/${encodeURIComponent(k)}`} name={k} rs={rs} />)}{loose && <Tile to="/folder/n/" name="未归类" rs={loose} />}</>}</div>
    {make && <MoveSheet title="新建文件夹" hands={hands} onClose={() => setMake(false)} onDone={(name) => { setMake(false); ls.set("pp_folder", { name, at: Date.now() }); nav("/"); toast(`接下来记的牌会放进“${name}”`); }} fresh />}</main>;
}

/** 收藏：只有列表 */
export function Starred() {
  const s = useStore(), rs = handsOf(s).filter((r) => r.data.star);
  return <main className="rec page tabbed"><LibHead />{s.ready && !rs.length && <p className="empty">还没有收藏</p>}<Days rs={rs} /></main>;
}

export function Find() {
  const hands = handsOf(useStore()), [v, setV] = useState(""), hit = v.trim() ? hands.filter((r) => match(r.data, v)) : [];
  return <main className="rec page"><header className="bar"><button className="ib" aria-label="返回" onClick={() => back("/")}><ChevronLeft /></button><h1 className="sr-only">搜索手牌</h1><label className="search" style={{ marginRight: 12 }}><input autoCapitalize="none" autoCorrect="off" type="search" autoFocus autoComplete="off" aria-label="搜索手牌" placeholder="AK、BTN、牌友、笔记" value={v} onChange={(e) => setV(e.target.value)} /></label></header>
    {v.trim() && !hit.length && <p className="empty">没有找到</p>}{hit.slice(0, 100).map((r) => <HandRow key={r.id} id={r.id} h={r.data} showFolder />)}</main>;
}

function MoveSheet({ title, hands, onClose, onDone, fresh, now, ok }: { title: string; hands: Rec[]; onClose: () => void; onDone: (name: string) => void; fresh?: boolean; now?: string; ok?: string }) {
  const [v, setV] = useState(""), names = [...new Set(hands.map((r) => folderOf(r.data)).filter((x) => x && x !== now))].sort((a, b) => a.localeCompare(b, "zh-CN"));
  return <Sheet title={title} onClose={onClose}><form className="mkf" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onDone(v.trim().slice(0, 40)); }}><input aria-label="文件夹名字" placeholder={fresh ? "名字" : "新文件夹"} maxLength={40} autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} /><button className="btn pri" disabled={!v.trim()}>{ok ?? (fresh ? "建好" : "移过去")}</button></form>
    {!fresh && names.length > 0 && <div className="menu">{names.map((n) => <button key={n} onClick={() => onDone(n)}><FolderInput />{n}</button>)}</div>}</Sheet>;
}

export function FolderPage({ dim, id }: { dim: string; id: string }) {
  const all = handsOf(useStore()), rs = all.filter((r) => (dim === "star" ? r.data.star : dim === "t" ? dayKey(r.data.playedAt) === id : folderOf(r.data) === id)), name = dim === "star" ? "收藏" : dim === "t" ? dayName(id) : id || "未归类";
  const [sel, setSel] = useState<Set<string> | null>(null), [move, setMove] = useState(false), [ren, setRen] = useState(false), [shown, setShown] = useState(60), net = netOf(rs), ids = sel ? [...sel] : [];
  const canName = dim === "n" && !!id, done = () => { setSel(null); setMove(false); };
  const to = async (n: string) => { const sid = all.find((r) => folderOf(r.data) === n)?.data.sessionId ?? uid(); await patchHands(ids, () => ({ session: n, sessionId: sid })); done(); toast(`已把 ${ids.length} 手移到“${n}”`); };
  const rename = async (n: string) => { const sid = all.find((r) => folderOf(r.data) === n)?.data.sessionId ?? uid(); await patchHands(rs.map((r) => r.id), () => ({ session: n, sessionId: sid })); setRen(false); nav(`/folder/n/${encodeURIComponent(n)}`, true); toast("文件夹已改名"); };
  const del = async () => { if (!ask(`删除选中的 ${ids.length} 手牌？`)) return; const x = ids; await removeMany(x); done(); toast(`已删除 ${x.length} 手`, { label: "撤销", run: () => removeMany(x, false) }); };
  const record = () => { if (canName) ls.set("pp_folder", { name: id, at: Date.now() }); nav("/flash"); };
  return <main className={`rec page ${sel || dim === "n" ? "has-foot" : ""}`}><Bar title={sel ? `已选 ${ids.length} 手` : name} onBack={sel ? () => setSel(null) : () => back("/folders")} right={sel ? <button className="link" onClick={() => setSel(ids.length === rs.length ? new Set() : new Set(rs.map((r) => r.id)))}>{ids.length === rs.length ? "全不选" : "全选"}</button> : <>{canName && <button className="ib" aria-label="改名" onClick={() => setRen(true)}><Pencil /></button>}{rs.length > 0 && <button className="link" onClick={() => setSel(new Set())}>管理</button>}</>} />
    {rs.length > 0 && !sel && <p className="fstat">{net !== 0 && <b className={`net ${tone(net)}`}>{money(net)}</b>}{rs.length} 手</p>}
    {!rs.length && <p className="empty">空文件夹</p>}
    <div>{rs.slice(0, shown).map((r) => <HandRow key={r.id} id={r.id} h={r.data} showFolder={dim !== "n"} picked={sel ? sel.has(r.id) : undefined} onPick={sel ? () => { const n = new Set(sel); n.has(r.id) ? n.delete(r.id) : n.add(r.id); setSel(n); } : undefined} />)}</div>
    {rs.length > shown && <button className="link c" onClick={() => setShown(shown + 60)}>再看 60 手</button>}
    {sel ? <div className="foot acts4"><button disabled={!ids.length} onClick={() => setMove(true)}><FolderInput />移动</button><button disabled={!ids.length} onClick={async () => { const on = !rs.filter((r) => sel.has(r.id)).every((r) => r.data.star); await patchHands(ids, () => ({ star: on })); done(); toast(on ? "已收藏" : "已取消收藏"); }}><Star />收藏</button><button className="danger" disabled={!ids.length} onClick={del}><Trash2 />删除</button><button onClick={() => setSel(null)}><X />完成</button></div>
      : dim === "n" && <div className="foot"><button className="key key-s" aria-label={canName ? "在这里记一手" : "记一手"} onClick={record}>{!rs.length && "记一手"}<SquarePen aria-hidden /></button></div>}
    {move && <MoveSheet title={`把 ${ids.length} 手移到`} hands={all} now={dim === "n" ? id : undefined} onClose={() => setMove(false)} onDone={to} />}
    {ren && <MoveSheet title="改名" ok="改名" fresh hands={[]} onClose={() => setRen(false)} onDone={rename} />}
  </main>;
}
