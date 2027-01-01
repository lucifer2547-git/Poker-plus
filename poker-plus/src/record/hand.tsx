import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Copy, ImageDown, Link2, MoreHorizontal, Pause, Pencil, Play, Star, Trash2, X } from "lucide-react";
import { STREETS, fmt, forShare, heroIndex, label, newHand, positions, settle, stateAt, type Hand } from "../../shared/hand.ts";
import { isCard, type Card } from "../../shared/cards.ts";
import { api, ApiError, ask as sure, DEMO } from "../lib/api.ts";
import { autoTitle, bestAsk, choices, decisions, streetCuts } from "../lib/describe.ts";
import { shareImage } from "../lib/image.ts";
import { back, nav } from "../lib/router.ts";
import { folderOf, handsOf, ls, remove, restore, save, uid, useStore } from "../lib/store.ts";
import { Bar, chipsAt, Pcs, ResultText, Sheet, Story, Table, money, toast, tone, when } from "./ui.tsx";
import { getSetup, HandRow, okToDrop } from "./record.tsx";

/** 牌面：我的牌最大，公共牌其次，其余都退到后面 */
export function Stage({ h, upto, showVs = true, net, children }: { h: Hand; upto?: number; showVs?: boolean; net?: number | null; children?: ReactNode }) {
  const s = stateAt(h, upto), hi = heroIndex(h), me = h.players[hi], vs = showVs ? h.players.filter((p, i) => i !== hi && p.cards.some(isCard)) : [], foes = h.brief ? h.players.slice(1).map((p) => p.pos).filter(Boolean).join("、") : "";
  return <div className="stage"><div className="stage-t"><Pcs cs={me.cards} size="xl" />{net !== null && net !== undefined && <b className={`net ${tone(net)}`}>{money(net)}</b>}</div>
    {s.board.length > 0 && <Pcs cs={s.board} size="m" />}
    {vs.length > 0 && <div className="stage-v">{vs.map((p) => <span key={p.id}>{label(p)}<Pcs cs={p.cards} size="xs" /></span>)}</div>}
    <div className="stage-m"><span>{[foes ? `${me.pos} 对 ${foes}` : me.pos, !h.brief && `${h.players.length} 人`, h.bb > 0 && !h.brief && `${fmt(h.sb)}/${fmt(h.bb)}`].filter(Boolean).join("　")}</span>{children ?? (!h.brief && <span>底池 <b>{fmt(s.pot)}</b></span>)}</div></div>;
}

/** 回放：同一张牌桌，按步走。拖动条可以停在任何一步 */
function Replay({ h, upto = h.events.length, onClose }: { h: Hand; upto?: number; onClose: () => void }) {
  const [i, setI] = useState(0), [on, setOn] = useState(true), s = stateAt(h, i), n = h.events.length, open = upto >= n, done = i >= upto;
  useEffect(() => { if (!on || done) return; const t = setTimeout(() => setI(i + 1), h.events[i]?.t === "board" ? 1000 : h.events[i - 1]?.t === "board" ? 1300 : 900); return () => clearTimeout(t); }, [i, on, done]);
  const ref = useRef<HTMLDivElement>(null); useEffect(() => { ref.current?.focus(); document.body.style.overflow = "hidden"; const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => { document.body.style.overflow = ""; removeEventListener("keydown", k); }; }, []);
  const shown = open ? h : { ...h, players: h.players.map((p, k) => (k === heroIndex(h) ? p : { ...p, cards: [null, null] })) };
  return <div className="replay rec" role="dialog" aria-modal aria-label="回放" tabIndex={-1} ref={ref} style={{ outline: "none" }}><header className="bar"><button className="ib" aria-label="关闭回放" onClick={onClose}><X /></button><h1 style={{ textAlign: "center", paddingRight: 48 }}>{STREETS[s.street]}</h1></header>
    <Table h={shown} s={done ? { ...s, toAct: null } : s} showAll={open} chips={chipsAt(h, i, open)} />
    <div className="replay-c"><button className="ib" aria-label="上一步" disabled={!i} onClick={() => { setOn(false); setI(i - 1); }}><ChevronLeft /></button><button className="ib pl" aria-label={on && !done ? "暂停" : "播放"} onClick={() => { if (done) { setI(0); setOn(true); } else setOn(!on); }}>{on && !done ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button><button className="ib" aria-label="下一步" disabled={done} onClick={() => { setOn(false); setI(i + 1); }}><ChevronRight /></button>
      <input type="range" aria-label="进度" min={0} max={upto} value={i} onChange={(e) => { setOn(false); setI(+e.target.value); }} /></div></div>;
}

export function HandPage({ id }: { id: string }) {
  const s = useStore(), r = s.recs.get(id), h = r && !r.deleted ? (r.data as Hand) : null, [play, setPlay] = useState(false), [more, setMore] = useState(false), [note, setNote0] = useState<string | null>(() => { const d = ls.get<any>("pp_note", null); return d?.id === id ? d.t : null; });
  const setNote = (t: string) => { setNote0(t); ls.set("pp_note", { id, t }); }; // 先放草稿，失去焦点再正式保存
  const [share, setShare] = useState(() => { const x = ls.get("pp_share_now", "") === id; if (x) ls.set("pp_share_now", null); return x; });
  // 上次写完没来得及保存就刷新了：补存
  useEffect(() => { if (s.ready && h && note !== null && note !== h.note) save("hand", { ...h, note }, id).then(() => ls.set("pp_note", null)).catch(() => {}); }, [s.ready]);
  if (!s.ready) return <main className="rec page"><Bar title="" /></main>;
  if (!h) return <main className="rec page"><Bar title="" onBack={() => back("/")} /><p className="empty">本机没有这手牌。如果是在别的设备上记的，登录后会自动同步过来。</p></main>;
  const res = settle(h), hi = heroIndex(h), st = stateAt(h), net = res.net[hi], box = (e: HTMLTextAreaElement | null) => { if (e) { e.style.height = "auto"; e.style.height = `${e.scrollHeight}px`; } };
  const put = (p: Partial<Hand>) => save("hand", { ...h, ...p }, id).catch(() => toast("没存下来：本机空间不足")), saveNote = () => { if (note !== null && note !== h.note) put({ note }); if (ls.get<any>("pp_note", null)?.id === id) ls.set("pp_note", null); };
  const draft = (hand: Hand, preset?: (Card | null)[]) => { if (!okToDrop()) return; saveNote(); ls.set("pp_draft", { id, hand, marks: [], preset }); nav("/play"); };
  // 极速记的牌补成完整牌谱：位置、手牌、公共牌都带过去
  const expand = () => {
    const f = getSetup(); let n = f.n; const ps = h.players.map((p) => p.pos).filter(Boolean); while (n < 10 && ps.some((p) => !positions(n).includes(p))) n++;
    const pos = positions(n), hero = Math.max(0, h.players[0].pos ? pos.indexOf(h.players[0].pos) : Math.min(f.hero, n - 1));
    draft(newHand({ session: h.session, sessionId: h.sessionId, playedAt: h.playedAt, sb: h.sb || 1, bb: h.bb || 2, note: h.note, star: h.star, heroId: hero, players: pos.map((p, k) => ({ id: k, pos: p, name: "", stack: null, cards: k === hero ? h.players[0].cards : h.players.slice(1).find((x) => x.pos === p)?.cards ?? [null, null] })) }), st.board);
  };
  const del = async () => { await remove(id); back("/"); toast("已删除", { label: "撤销", run: () => restore(id) }); };
  return <main className="rec page has-foot"><Bar title={<>{folderOf(h) || "手牌"}<small>{when(h.playedAt)}</small></>} onBack={() => back("/")} right={<><button className="ib" aria-label={h.star ? "取消收藏" : "收藏"} aria-pressed={h.star} onClick={() => put({ star: !h.star })}><Star fill={h.star ? "currentColor" : "none"} /></button><button className="ib" aria-label="更多" onClick={() => setMore(true)}><MoreHorizontal /></button></>} />
    <Stage h={h} net={net} />
    <textarea className="line" style={{ marginTop: 32 }} ref={box} rows={1} maxLength={5000} aria-label="笔记，只有自己能看到" value={note ?? h.note} placeholder="写点当时的想法，只有你能看到" onChange={(e) => { setNote(e.target.value); box(e.target); }} onBlur={saveNote} />
    {h.brief ? <div className="sec" style={{ marginTop: 32 }}>{res.names[hi] && <p className="mute" style={{ marginBottom: 20 }}>我的牌型：{res.names[hi]}</p>}<button className="btn" onClick={expand}>补成完整牌谱</button></div>
      : <section className="sec"><Story h={h} end={<ResultText h={h} />} /></section>}
    <div className="foot"><div className={h.brief ? "" : "two"} style={{ gridTemplateColumns: h.brief ? undefined : "1fr 1.7fr" }}>{!h.brief && <button className="btn" onClick={() => setPlay(true)}>回放</button>}<button className="btn pri" onClick={() => { saveNote(); setShare(true); }}>分享这手牌</button></div></div>
    {more && <Sheet title={h.brief ? "更多" : `我投入 ${fmt(st.ps[hi].invested)}，底池 ${fmt(st.pot)}`} onClose={() => setMore(false)}><div className="menu">{!h.legacy && !h.brief && <button onClick={() => { setMore(false); draft(h); }}><Pencil aria-hidden />修改或补录</button>}<button className="danger" onClick={del}><Trash2 aria-hidden />删除</button></div></Sheet>}
    {play && <Replay h={h} onClose={() => setPlay(false)} />}
    {share && <ShareSheet recId={id} h={h} onClose={() => setShare(false)} />}</main>;
}

/** 瀑布流里的封面：只有牌。问题交给标题 */
export function HandCover({ post, height }: { post: any; height: number }) {
  const h = post.hand as Hand, upto = post.cut !== null && post.closed ? post.cut : undefined, s = stateAt(h, upto), hi = heroIndex(h), net = settle(h).net[hi];
  return <div className="cover" style={{ height }}><Pcs cs={h.players[hi].cards} size="l" />{s.board.length > 0 && <Pcs cs={s.board} size="s" />}{!post.closed && net !== null && <b className={`net ${tone(net)}`}>{money(net)}</b>}</div>;
}
/** 社区里“分享一手牌”：从存档里挑，挑完直接打开分享面板 */
export function PickHand({ onClose }: { onClose: () => void }) {
  const hands = handsOf(useStore());
  return <Sheet title="分享哪一手？" onClose={onClose}>{hands.length ? <div className="pickl">{hands.slice(0, 40).map((r) => <HandRow key={r.id} id={r.id} h={r.data} onPick={() => { ls.set("pp_share_now", r.id); nav(`/h/${r.id}`); }} />)}</div> : <p className="mute">还没有存过牌谱</p>}<button className={`btn ${hands.length ? "" : "pri"}`} onClick={() => nav("/flash")}>记一手新的</button></Sheet>;
}
/** 帖子里的牌谱。没公布的部分服务器不会发过来；楼主看得到全部，并能一键公布。 */
export function PostHand({ post, vote, castVote, reveal, children }: { post: any; children?: ReactNode; vote: { mine: string | null; counts: Record<string, number> }; castVote: (c: string) => Promise<void>; reveal: () => Promise<void> }) {
  const h = post.hand as Hand, askAt = post.ask as number | null, own = useStore().user?.id === post.user_id, [play, setPlay] = useState(false), [all, setAll] = useState(false);
  const cut = post.closed && !(own && all) ? (post.cut as number) : null, upto = cut ?? undefined, cho = askAt !== null ? choices(h, askAt) : [], total = Object.values(vote.counts).reduce((a, b) => a + b, 0), voted = !!vote.mine || own || !post.closed, real = askAt !== null && (own || !post.closed) ? h.events[askAt] : null, net = cut === null ? settle(h).net[heroIndex(h)] : null, st = STREETS[stateAt(h, upto).street];
  const open = async () => { if (!sure("公布后续？所有人都能看到完整行动和结果，不能再收回。")) return; try { await reveal(); toast("已公布，参与过的人会收到通知"); } catch (e) { toast((e as Error).message); } };
  return <div className="phand"><Stage h={h} upto={upto} showVs={cut === null} net={net} />
    {children}
    {askAt !== null && <section className="vote sec"><h2>{voted ? (total ? `${total} 人投票` : "等大家投票") : "你怎么打？"}</h2>
      {!voted ? <div className="vote-b">{cho.map((c) => <button key={c.k} onClick={() => castVote(c.k).catch((e) => toast(e.message))}>{c.t}</button>)}</div>
        : <div className="bars">{cho.map((c) => { const n = vote.counts[c.k] ?? 0, pc = total ? Math.round((n / total) * 100) : 0; return <div key={c.k} className={vote.mine === c.k ? "mine" : ""}><i style={{ transform: `scaleX(${pc / 100})` }} /><span>{c.t}{vote.mine === c.k && <small>你选的</small>}{real?.t === "act" && real.k === c.k && <small>楼主实际打法</small>}</span>{total > 0 && <b>{pc}%</b>}</div>; })}</div>}</section>}
    {!h.brief && <section className="sec"><Story h={h} upto={upto} end={post.closed && !own ? <p className="mute">后面的行动，楼主还没公布</p> : cut === null ? <ResultText h={h} /> : undefined} /><button className="link" style={{ margin: "12px 0 0 46px" }} onClick={() => setPlay(true)}><Play aria-hidden fill="currentColor" style={{ width: 14 }} />{cut === null ? "回放" : `回放到${st}`}</button></section>}
    {own && post.closed && <div className="own" style={{ marginTop: 28 }}><span>后面的还没公开</span><button className="link" onClick={() => setAll(!all)}>{all ? "看别人看到的" : "看完整的"}</button><button className="btn pri btn-s" onClick={open}>公布</button></div>}
    {play && <Replay h={h} upto={upto} onClose={() => setPlay(false)} />}</div>;
}

/** 打开就全部填好：标题自动写，公开到哪条街自动选，直接点即可。 */
function ShareSheet({ recId, h, onClose }: { recId: string; h: Hand; onClose: () => void }) {
  const s = useStore(), sts = streetCuts(h), best = decisions(h).find((x) => x.i === bestAsk(h)), key = `pp_share_${recId}`, prev = ls.get<{ id: string; owner: string } | null>(key, null);
  const [to, setTo] = useState<number | null>(() => best?.street ?? null), [stop, setStop] = useState(true), [title, setTitle] = useState<string | null>(null), [body, setBody] = useState(""), [names, setNames] = useState(false), [img, setImg] = useState(""), [post, setPost] = useState<string | null>(prev && prev.owner === s.user?.id ? prev.id : null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const at = sts.find((x) => x.k === to), ask = at && stop ? at.ask : null, cut = at ? ask ?? at.end : null;
  const auto = autoTitle(h, ask, cut), t = title ?? auto, url = post && !DEMO ? `${location.origin}/p/${post}` : undefined, sh = forShare(h, { names });
  useEffect(() => { let live = true; const k = setTimeout(() => shareImage(sh, { title: t, ask, cut, url, nick: s.user?.nick }).then((c) => live && setImg(c.toDataURL("image/png"))).catch(() => live && setErr("图片生成失败，可以改用链接分享")), 120); return () => { live = false; clearTimeout(k); }; }, [t, ask, cut, url, names]); const box = useRef<HTMLTextAreaElement>(null); useEffect(() => { const e = box.current; if (e) { e.style.height = "auto"; e.style.height = `${e.scrollHeight}px`; } }, [t]);
  const publish = async (listed: boolean): Promise<string | null> => {
    if (!s.user) { onClose(); ls.set("pp_after", `/h/${recId}`); ls.set("pp_share_now", recId); nav("/login"); toast("登录后接着分享，这手牌已经存好了"); return null; }
    setBusy(true); setErr(""); const id = post ?? uid();
    try { await api("POST", "/posts", { id, title: t, body, hand: sh, ask, cut, listed }); ls.set(key, { id, owner: s.user.id }); setPost(id); return id; }
    catch (e) { setErr(e instanceof ApiError && e.status === 401 ? "登录已过期，请重新登录后再分享" : (e as Error).message); return null; } finally { setBusy(false); }
  };
  const link = async () => { const id = post ?? (await publish(false)); if (!id) return; const x = `${location.origin}/p/${id}`; try { await navigator.clipboard.writeText(x); toast("链接已复制"); } catch { prompt("长按复制链接", x); } };
  const file = async () => { if (DEMO) return toast("体验版里请长按或右键图片保存"); const blob = await (await fetch(img)).blob(), f = new File([blob], "poker-plus.png", { type: "image/png" }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: t }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } } const a = document.createElement("a"); a.href = img; a.download = "poker-plus.png"; a.click(); };
  return <Sheet title="分享" onClose={onClose}><div className="share">
      <div className="ttl"><textarea className="ttl-in" ref={box} rows={1} aria-label="标题" value={t} placeholder="没有标题" maxLength={60} onChange={(e) => { setTitle(e.target.value.replace(/\n/g, "")); }} />
        <div className="ttl-a">{title !== null && title !== auto && <button className="link" onClick={() => setTitle(null)}>自动生成</button>}{t && <button className="link" onClick={() => setTitle("")}>不要标题</button>}</div></div>
      <div className="share-img">{img ? <img src={img} alt={`分享图：${t || "没有标题"}`} width={1080} height={1440} /> : <span className="skel" style={{ width: 230, height: 306 }} role="status" aria-label="正在生成图片" />}</div>
      {sts.length > 0 && <div><div className="cuts" role="group" aria-label="公开到哪条街">{sts.map((x) => <button key={x.k} aria-pressed={to === x.k} onClick={() => setTo(x.k)}>{STREETS[x.k]}</button>)}<button aria-pressed={to === null} onClick={() => setTo(null)}>全部</button></div>
        <p className="cut-h">{!at ? "完整公开，包括结果" : ask !== null ? `停在${STREETS[at.k]}我行动前，让大家投票` : `只公开到${STREETS[at.k]}`}</p></div>}
      <details className="more"><summary>更多<ChevronDown aria-hidden /></summary><div className="form">
        <label className="field"><span>补充说明</span><textarea rows={2} maxLength={2000} value={body} placeholder="对手的风格、当时的想法…" onChange={(e) => setBody(e.target.value)} /></label>
        {h.note && !body && <button className="link" style={{ margin: "-16px 0 -8px -8px" }} onClick={() => setBody(h.note)}>填入我的笔记</button>}
        {at && at.ask !== null && <label className="check"><input type="checkbox" checked={stop} onChange={(e) => setStop(e.target.checked)} />停在我行动前，让大家投票</label>}
        {h.players.some((p, i) => p.name && i !== heroIndex(h)) && <label className="check"><input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} />显示牌友的名字</label>}</div></details>
      {err && <p className="err" role="alert">{err}</p>}</div>
    <div className="share-f"><button className="btn pri" disabled={busy} onClick={async () => { const id = await publish(true); if (id) { onClose(); nav(`/p/${id}`); toast("已发到社区"); } }}>{busy ? "正在发布…" : post ? "更新到社区" : "发到社区"}</button><button className="ib" aria-label="发图片" disabled={!img} onClick={file}><ImageDown /></button><button className="ib" aria-label="复制链接" disabled={busy || DEMO} onClick={link}>{post ? <Copy /> : <Link2 />}</button></div>
</Sheet>;
}
