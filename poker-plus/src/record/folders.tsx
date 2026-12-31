import { useMemo, useState } from "react";
import { FolderInput, FolderPlus, Pencil, Search, Star, Trash2, X } from "lucide-react";
import { cardText, isCard } from "../../shared/cards.ts";
import { heroIndex, round2, settle, type Hand } from "../../shared/hand.ts";
import { ask } from "../lib/api.ts";
import { back, nav } from "../lib/router.ts";
import { folderOf, handsOf, ls, patchHands, removeMany, uid, useStore, type Rec } from "../lib/store.ts";
import { HandRow } from "./record.tsx";
import { Bar, Pcs, Sheet, money, toast, tone } from "./ui.tsx";

/** 牌局常打过零点，凌晨 6 点前的牌算前一天 */
const day = (t: number) => { const d = new Date(t - 6 * 36e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dayName = (k: string) => new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "short" }).format(new Date(k + "T12:00"));
const monthName = (k: string) => { const [y, m] = k.split("-"); return +y === new Date().getFullYear() ? `${+m} 月` : `${y} 年 ${+m} 月`; };
const netOf = (rs: Rec[]) => round2(rs.reduce((a, r) => a + (settle(r.data).net[heroIndex(r.data)] ?? 0), 0));
const hero = (h: Hand) => h.players[heroIndex(h)];
/** 按名字、位置、笔记或手牌（AK、A♥）搜索 */
const match = (h: Hand, q: string) => { const cs = hero(h).cards.filter(isCard), rs = cs.map((c) => c[0]).join(""), t = q.trim().toUpperCase().replace("10", "T"); return [h.session, hero(h).pos, h.note, ...h.players.map((p) => p.name), cs.map(cardText).join(""), rs, [...rs].reverse().join("")].some((x) => x.toUpperCase().includes(t)); };

function Tile({ to, name, rs }: { to: string; name: string; rs: Rec[] }) {
  const net = netOf(rs), shown = rs.map((r) => hero(r.data).cards).filter((c) => c.some(isCard)).slice(0, 3);
  return <a className="tile" href={to} onClick={(e) => { e.preventDefault(); nav(to); }}><span className="tile-c">{shown.length ? shown.map((c, i) => <Pcs key={i} cs={c} size="s" />) : <Pcs cs={[null, null]} size="s" />}</span><b>{name}</b><small>{rs.length} 手<em className={tone(net)}>{money(net)}</em></small></a>;
}

export function Folders() {
  const hands = handsOf(useStore()), [dim, setDim0] = useState<"t" | "n">(() => ls.get("pp_dim", "t")), [q, setQ] = useState<string | null>(null), [make, setMake] = useState(false); const setDim = (d: "t" | "n") => { setDim0(d); ls.set("pp_dim", d); };
  const groups = useMemo(() => { const m = new Map<string, Rec[]>(); for (const r of hands) { const k = dim === "t" ? day(r.data.playedAt) : folderOf(r.data); m.set(k, [...(m.get(k) ?? []), r]); } return [...m]; }, [hands, dim]);
  const months = [...new Set(groups.map(([k]) => k.slice(0, 7)))], named = groups.filter(([k]) => k), loose = groups.find(([k]) => !k)?.[1], stars = hands.filter((r) => r.data.star), hit = q?.trim() ? hands.filter((r) => match(r.data, q)) : null;
  return <main className="rec page"><Bar title="文件夹" onBack={() => back("/")} right={<><button className="ib" aria-label="搜索手牌" aria-expanded={q !== null} onClick={() => setQ(q === null ? "" : null)}><Search /></button><button className="ib" aria-label="新建文件夹" onClick={() => setMake(true)}><FolderPlus /></button></>} />
    {q !== null && <label className="search"><Search aria-hidden /><input type="search" autoFocus aria-label="搜索手牌" placeholder="AK、BTN、牌友名字、笔记…" value={q} onChange={(e) => setQ(e.target.value)} /></label>}
    {hit ? <><p className="mute">找到 {hit.length} 手</p><div className="rows">{hit.slice(0, 100).map((r) => <HandRow key={r.id} id={r.id} h={r.data} showFolder />)}</div></> : <>
      <div className="utabs" role="tablist">{([["t", "按时间"], ["n", "按名字"]] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={dim === k} className={`utab ${dim === k ? "on" : ""}`} onClick={() => setDim(k)}>{t}</button>)}</div>
      {!hands.length && <p className="mute pad">存过的牌都会出现在这里。</p>}
      {dim === "t" ? months.map((m) => <section key={m} className="month"><h2>{monthName(m)}</h2><div className="tiles2">{groups.filter(([k]) => k.startsWith(m)).map(([k, rs]) => <Tile key={k} to={`/folder/t/${k}`} name={dayName(k)} rs={rs} />)}</div></section>)
        : <div className="tiles2">{stars.length > 0 && <Tile to="/folder/star" name="收藏" rs={stars} />}{named.sort((a, b) => a[0].localeCompare(b[0], "zh-CN")).map(([k, rs]) => <Tile key={k} to={`/folder/n/${encodeURIComponent(k)}`} name={k} rs={rs} />)}{loose && <Tile to="/folder/n/" name="未归类" rs={loose} />}</div>}</>}
    {make && <MoveSheet title="新建文件夹" hands={hands} onClose={() => setMake(false)} onDone={(name) => { setMake(false); ls.set("pp_folder", { name, at: Date.now() }); nav("/"); toast(`接下来记的牌会放进“${name}”`); }} fresh />}
  </main>;
}

function MoveSheet({ title, hands, onClose, onDone, fresh, now, ok }: { title: string; hands: Rec[]; onClose: () => void; onDone: (name: string) => void; fresh?: boolean; now?: string; ok?: string }) {
  const [v, setV] = useState(""), names = [...new Set(hands.map((r) => folderOf(r.data)).filter((x) => x && x !== now))].sort((a, b) => a.localeCompare(b, "zh-CN"));
  return <Sheet title={title} onClose={onClose}><form className="mkf" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onDone(v.trim().slice(0, 40)); }}><input aria-label="文件夹名字" placeholder={fresh ? "例如：老王家、深圳出差" : "新文件夹的名字"} maxLength={40} autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} /><button className="btn pri" disabled={!v.trim()}>{ok ?? (fresh ? "建好" : "移过去")}</button></form>
    {!fresh && names.length > 0 && <div className="menu">{names.map((n) => <button key={n} onClick={() => onDone(n)}><FolderInput />{n}</button>)}</div>}</Sheet>;
}

export function FolderPage({ dim, id }: { dim: string; id: string }) {
  const all = handsOf(useStore()), rs = all.filter((r) => (dim === "star" ? r.data.star : dim === "t" ? day(r.data.playedAt) === id : folderOf(r.data) === id)), name = dim === "star" ? "收藏" : dim === "t" ? dayName(id) : id || "未归类";
  const [sel, setSel] = useState<Set<string> | null>(null), [move, setMove] = useState(false), [ren, setRen] = useState(false), [shown, setShown] = useState(60), net = netOf(rs), ids = sel ? [...sel] : [];
  const canName = dim === "n" && !!id, done = () => { setSel(null); setMove(false); };
  const to = async (n: string) => { const sid = all.find((r) => folderOf(r.data) === n)?.data.sessionId ?? uid(); await patchHands(ids, () => ({ session: n, sessionId: sid })); done(); toast(`已把 ${ids.length} 手移到“${n}”`); };
  const rename = async (n: string) => { const sid = all.find((r) => folderOf(r.data) === n)?.data.sessionId ?? uid(); await patchHands(rs.map((r) => r.id), () => ({ session: n, sessionId: sid })); setRen(false); nav(`/folder/n/${encodeURIComponent(n)}`, true); toast("文件夹已改名"); };
  const del = async () => { if (!ask(`删除选中的 ${ids.length} 手牌？`)) return; const x = ids; await removeMany(x); done(); toast(`已删除 ${x.length} 手`, { label: "撤销", run: () => removeMany(x, false) }); };
  const record = () => { if (canName) ls.set("pp_folder", { name: id, at: Date.now() }); nav("/flash"); };
  return <main className={`rec page ${sel || dim === "n" ? "has-foot" : ""}`}><Bar title={sel ? `已选 ${ids.length} 手` : name} onBack={sel ? () => setSel(null) : () => back("/folders")} right={sel ? <button className="link" onClick={() => setSel(ids.length === rs.length ? new Set() : new Set(rs.map((r) => r.id)))}>{ids.length === rs.length ? "全不选" : "全选"}</button> : <>{canName && <button className="ib" aria-label="改名" onClick={() => setRen(true)}><Pencil /></button>}{rs.length > 0 && <button className="link" onClick={() => setSel(new Set())}>管理</button>}</>} />
    {rs.length > 0 && !sel && <div className="fstat"><div><b>{rs.length}</b><small>手牌</small></div><div><b className={tone(net)}>{money(net)}</b><small>输赢</small></div><div><b>{rs.filter((r) => r.data.star).length}</b><small>收藏</small></div></div>}
    {!rs.length && <p className="mute pad">{dim === "star" ? "还没有收藏。在任意一手牌右边点星号，重要的牌就会集中到这里。" : "这个文件夹是空的。"}</p>}
    <div className="rows">{rs.slice(0, shown).map((r) => <HandRow key={r.id} id={r.id} h={r.data} showFolder={dim !== "n"} picked={sel ? sel.has(r.id) : undefined} onPick={sel ? () => { const n = new Set(sel); n.has(r.id) ? n.delete(r.id) : n.add(r.id); setSel(n); } : undefined} />)}</div>
    {rs.length > shown && <button className="btn" onClick={() => setShown(shown + 60)}>再看 60 手</button>}
    {sel ? <div className="foot acts4"><button disabled={!ids.length} onClick={() => setMove(true)}><FolderInput />移动</button><button disabled={!ids.length} onClick={async () => { const on = !rs.filter((r) => sel.has(r.id)).every((r) => r.data.star); await patchHands(ids, () => ({ star: on })); done(); toast(on ? "已收藏" : "已取消收藏"); }}><Star />收藏</button><button className="danger" disabled={!ids.length} onClick={del}><Trash2 />删除</button><button onClick={() => setSel(null)}><X />完成</button></div>
      : dim === "n" && <div className="foot"><button className="btn pri" onClick={record}>{canName ? "在这里记一手" : "记一手"}</button></div>}
    {move && <MoveSheet title={`把 ${ids.length} 手移到`} hands={all} now={dim === "n" ? id : undefined} onClose={() => setMove(false)} onDone={to} />}
    {ren && <MoveSheet title="改名" ok="改名" fresh hands={[]} onClose={() => setRen(false)} onDone={rename} />}
  </main>;
}
