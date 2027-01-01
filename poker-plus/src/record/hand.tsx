import { useEffect, useState, type ReactNode } from "react";
import { Copy, Images, Link2, Pencil, Play, Share2, Star, Trash2, Users } from "lucide-react";
import { STREETS, fmt, forShare, heroIndex, label, newHand, positions, settle, stateAt, type Hand } from "../../shared/hand.ts";
import { isCard, type Card } from "../../shared/cards.ts";
import { api, ApiError, ask as sure, DEMO } from "../lib/api.ts";
import { autoTitle, bestAsk, choices, decisions, streetCuts } from "../lib/describe.ts";
import { shareImage } from "../lib/image.ts";
import { back, nav } from "../lib/router.ts";
import { handsOf, ls, remove, restore, save, uid, useStore } from "../lib/store.ts";
import { Bar, Columns, Pcs, ResultText, Sheet, money, toast, tone, when } from "./ui.tsx";
import { getSetup, HandRow, okToDrop } from "./record.tsx";
import { toGame } from "../lib/toGame.ts";
import ReplayPlayer from "../components/replay/ReplayPlayer.jsx";

/** 牌面总览：我的牌、公共牌、已知的对手牌 */
export function Felt({ h, upto, showVs = true, net }: { h: Hand; upto?: number; showVs?: boolean; net?: number | null }) {
  const s = stateAt(h, upto), hi = heroIndex(h), me = h.players[hi], vs = h.players.filter((p, i) => i !== hi && (p.cards.some(isCard) || (h.brief && p.pos)));
  return <div className="fsum"><div className="fsum-t"><Pcs cs={me.cards} size="m" /><span><b>{me.pos ? `我在 ${me.pos}` : "我"}</b>{!h.brief && <small>底池 {fmt(s.pot)}</small>}</span>{net !== null && net !== undefined && <b className="fsum-n">{money(net)}</b>}{s.board.length > 0 && <div className="fsum-b"><Pcs cs={s.board} size="m" /></div>}</div>
    {showVs && vs.length > 0 && <div className="fsum-v">{vs.map((p) => <span key={p.id}>{label(p)}<Pcs cs={p.cards} size="xs" /></span>)}</div>}</div>;
}

export function HandPage({ id }: { id: string }) {
  const s = useStore(), r = s.recs.get(id), h = r && !r.deleted ? (r.data as Hand) : null, [play, setPlay] = useState(false), [note, setNote0] = useState<string | null>(() => { const d = ls.get<any>("pp_note", null); return d?.id === id ? d.t : null; });
  const setNote = (t: string) => { setNote0(t); ls.set("pp_note", { id, t }); }; // 先放草稿，失去焦点再正式保存
  const [share, setShare] = useState(() => { const x = ls.get("pp_share_now", "") === id; if (x) ls.set("pp_share_now", null); return x; });
  // 上次写完没来得及保存就刷新了：补存
  useEffect(() => { if (s.ready && h && note !== null && note !== h.note) save("hand", { ...h, note }, id).then(() => ls.set("pp_note", null)).catch(() => {}); }, [s.ready]);
  if (!s.ready) return <main className="rec page"><Bar title="手牌复盘" /></main>;
  if (!h) return <main className="rec page"><Bar title="手牌复盘" onBack={() => back("/")} /><p className="mute pad">本机没有这手牌。如果是在别的设备上记的，登录后会自动同步过来。</p></main>;
  const res = settle(h), hi = heroIndex(h), st = stateAt(h), net = res.net[hi];
  const put = (p: Partial<Hand>) => save("hand", { ...h, ...p }, id).catch(() => toast("没存下来：本机空间不足")), saveNote = () => { if (note !== null && note !== h.note) put({ note }); if (ls.get<any>("pp_note", null)?.id === id) ls.set("pp_note", null); };
  const draft = (hand: Hand, preset?: (Card | null)[]) => { if (!okToDrop()) return; saveNote(); ls.set("pp_draft", { id, hand, marks: [], preset }); nav("/play"); };
  // 极速记的牌补成完整牌谱：位置、手牌、公共牌都带过去
  const expand = () => {
    const f = getSetup(); let n = f.n; const ps = h.players.map((p) => p.pos).filter(Boolean); while (n < 10 && ps.some((p) => !positions(n).includes(p))) n++;
    const pos = positions(n), hero = Math.max(0, h.players[0].pos ? pos.indexOf(h.players[0].pos) : Math.min(f.hero, n - 1));
    draft(newHand({ session: h.session, sessionId: h.sessionId, playedAt: h.playedAt, sb: h.sb || 1, bb: h.bb || 2, note: h.note, star: h.star, heroId: hero, players: pos.map((p, k) => ({ id: k, pos: p, name: "", stack: null, cards: k === hero ? h.players[0].cards : h.players.slice(1).find((x) => x.pos === p)?.cards ?? [null, null] })) }), st.board);
  };
  const del = async () => { await remove(id); back("/"); toast("已删除", { label: "撤销", run: () => restore(id) }); };
  return <main className="rec page has-foot"><Bar title={<>手牌复盘<small>{h.session}，{when(h.playedAt)}</small></>} onBack={() => back("/")} right={<button className="ib" aria-label={h.star ? "取消收藏" : "收藏"} aria-pressed={h.star} onClick={() => put({ star: !h.star })}><Star fill={h.star ? "currentColor" : "none"} /></button>} />
    <Felt h={h} />
    <div className="tiles"><div><span>这手我</span><b className={tone(net)}>{net === null ? "未记" : money(net)}</b></div>{h.brief ? <div><span>牌型</span><b className="cn">{res.names[hi] ?? "未知"}</b></div> : <><div><span>我投入</span><b>{fmt(st.ps[hi].invested)}</b></div><div><span>总底池</span><b>{fmt(st.pot)}</b></div></>}</div>
    {h.brief ? <button className="btn" onClick={expand}><Pencil aria-hidden />补成完整牌谱</button> : <><button className="btn" onClick={() => setPlay(true)}><Play aria-hidden fill="currentColor" />播放复盘动画</button>
      <Columns h={h} /><ResultText h={h} /></>}
    <label className="field"><span>笔记，只有自己能看到</span><textarea rows={3} maxLength={5000} value={note ?? h.note} placeholder="当时怎么想的，对手什么风格…" onChange={(e) => setNote(e.target.value)} onBlur={saveNote} /></label>
    <div className="row2">{!h.legacy && !h.brief && <button className="btn" onClick={() => draft(h)}><Pencil aria-hidden />修改 / 补录</button>}<button className="btn danger" onClick={del}><Trash2 aria-hidden />删除</button></div>
    <div className="foot"><button className="btn pri" onClick={() => { saveNote(); setShare(true); }}><Share2 aria-hidden />分享这手牌</button></div>
    {play && <ReplayPlayer savedGame={toGame(h)} onClose={() => setPlay(false)} />}
    {share && <ShareSheet recId={id} h={h} onClose={() => setShare(false)} />}</main>;
}

/** 瀑布流里的封面：手牌最大，公共牌其次，底部一句话说明停在哪 */
export function HandCover({ post, height }: { post: any; height: number }) {
  const h = post.hand as Hand, ask = post.ask as number | null, upto = post.cut !== null && post.closed ? post.cut : undefined, s = stateAt(h, upto), hi = heroIndex(h), me = h.players[hi], net = settle(h).net[hi], foe = s.ps.map((p, i) => ({ p, i })).filter((x) => x.i !== hi && !x.p.folded && x.p.last).pop();
  return <div className={`cover ${post.closed ? "" : "done"}`} style={{ height }}><span className="cover-t">{h.brief ? "一手牌" : `${STREETS[s.street]}　底池 ${fmt(s.pot)}`}</span><Pcs cs={me.cards} size="m" />{s.board.length > 0 && <Pcs cs={s.board} size="s" />}
    {post.closed ? <span className="cover-q">{ask !== null ? `${foe ? `${label(h.players[foe.i])} ${foe.p.last}，` : ""}你怎么打？` : "后面怎么走？"}</span> : net !== null && <span className={`cover-n ${tone(net)}`}>{money(net)}</span>}</div>;
}
/** 社区里“分享一手牌”：从存档里挑，挑完直接打开分享面板 */
export function PickHand({ onClose }: { onClose: () => void }) {
  const hands = handsOf(useStore());
  return <Sheet title="选一手牌来分享" onClose={onClose}>{hands.length ? <div className="pickl">{hands.slice(0, 40).map((r) => <HandRow key={r.id} id={r.id} h={r.data} onPick={() => { ls.set("pp_share_now", r.id); nav(`/h/${r.id}`); }} />)}</div> : <p className="mute">还没有存过牌谱。</p>}<button className="btn pri" onClick={() => nav("/flash")}>现在记一手新的</button></Sheet>;
}
/** 帖子里的牌谱。没公布的部分服务器不会发过来；楼主看得到全部，并能一键公布。 */
export function PostHand({ post, vote, castVote, reveal, children }: { post: any; children?: ReactNode; vote: { mine: string | null; counts: Record<string, number> }; castVote: (c: string) => Promise<void>; reveal: () => Promise<void> }) {
  const h = post.hand as Hand, askAt = post.ask as number | null, own = useStore().user?.id === post.user_id, [play, setPlay] = useState(false), [all, setAll] = useState(false);
  const cut = post.closed && !(own && all) ? (post.cut as number) : null, upto = cut ?? undefined, cho = askAt !== null ? choices(h, askAt) : [], total = Object.values(vote.counts).reduce((a, b) => a + b, 0), voted = !!vote.mine || own || !post.closed, real = askAt !== null && (own || !post.closed) ? h.events[askAt] : null, net = cut === null ? settle(h).net[heroIndex(h)] : null, st = STREETS[stateAt(h, upto).street];
  const open = async () => { if (!sure("公布后续？所有人都能看到完整行动和结果，不能再收回。")) return; try { await reveal(); toast("已公布，参与过的人会收到通知"); } catch (e) { toast((e as Error).message); } };
  return <div className="phand rec"><Felt h={h} upto={upto} showVs={cut === null} net={net} />
    {!h.brief && <Columns h={h} upto={upto} end={post.closed && !own ? <span>后面的行动<br />楼主还没公布</span> : undefined} />}
    {children}
    <div className="phand-in">{cut === null && <ResultText h={h} />}
      {askAt !== null && <section className="vote"><h2>{voted ? (total ? "大家会怎么打" : "还没有人投票") : "轮到你了，怎么打？"}</h2>
        {!voted ? <div className="vote-b">{cho.map((c) => <button key={c.k} className="btn" onClick={() => castVote(c.k).catch((e) => toast(e.message))}>{c.t}</button>)}</div>
          : <><div className="bars">{cho.map((c) => { const n = vote.counts[c.k] ?? 0, pc = total ? Math.round((n / total) * 100) : 0; return <div key={c.k} className={vote.mine === c.k ? "mine" : ""}><i style={{ transform: `scaleX(${pc / 100})` }} /><span>{c.t}{vote.mine === c.k && "（我选的）"}{real?.t === "act" && real.k === c.k && "（楼主实际打法）"}</span>{total > 0 && <b>{pc}%</b>}</div>; })}</div>{(total > 0 || (!own && post.closed)) && <p className="mute">{total} 人投票{!own && post.closed && "，楼主公布后续时会通知你"}</p>}</>}</section>}
      {own && post.closed && <div className="own"><p><b>别人只能看到{st}</b>后面的行动还没公开。</p><div className="two"><button className="btn" onClick={() => setAll(!all)}>{all ? "看别人看到的" : "看完整的"}</button><button className="btn pri" onClick={open}>公布后续</button></div></div>}
      {!h.brief && <button className="btn" onClick={() => setPlay(true)}><Play aria-hidden fill="currentColor" />{cut === null ? "播放动画" : `播放到${st}`}</button>}</div>
    {play && <ReplayPlayer savedGame={toGame(h, upto)} onClose={() => setPlay(false)} />}</div>;
}

/** 打开就全部填好：标题自动写，公开到哪条街自动选，直接点即可。 */
function ShareSheet({ recId, h, onClose }: { recId: string; h: Hand; onClose: () => void }) {
  const s = useStore(), sts = streetCuts(h), best = decisions(h).find((x) => x.i === bestAsk(h)), key = `pp_share_${recId}`, prev = ls.get<{ id: string; owner: string } | null>(key, null);
  const [to, setTo] = useState<number | null>(() => best?.street ?? null), [stop, setStop] = useState(true), [title, setTitle] = useState<string | null>(null), [body, setBody] = useState(""), [names, setNames] = useState(false), [img, setImg] = useState(""), [post, setPost] = useState<string | null>(prev && prev.owner === s.user?.id ? prev.id : null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const at = sts.find((x) => x.k === to), ask = at && stop ? at.ask : null, cut = at ? ask ?? at.end : null;
  const t = title ?? autoTitle(h, ask, cut), url = post && !DEMO ? `${location.origin}/p/${post}` : undefined, sh = forShare(h, { names });
  useEffect(() => { let live = true; const k = setTimeout(() => shareImage(sh, { title: t, ask, cut, url, nick: s.user?.nick }).then((c) => live && setImg(c.toDataURL("image/png"))).catch(() => live && setErr("图片生成失败，可以改用链接分享")), 120); return () => { live = false; clearTimeout(k); }; }, [t, ask, cut, url, names]);
  const publish = async (listed: boolean): Promise<string | null> => {
    if (!s.user) { onClose(); ls.set("pp_after", `/h/${recId}`); ls.set("pp_share_now", recId); nav("/login"); toast("登录后接着分享，这手牌已经存好了"); return null; }
    setBusy(true); setErr(""); const id = post ?? uid();
    try { await api("POST", "/posts", { id, title: t, body, hand: sh, ask, cut, listed }); ls.set(key, { id, owner: s.user.id }); setPost(id); return id; }
    catch (e) { setErr(e instanceof ApiError && e.status === 401 ? "登录已过期，请重新登录后再分享" : (e as Error).message); return null; } finally { setBusy(false); }
  };
  const link = async () => { const id = post ?? (await publish(false)); if (!id) return; const x = `${location.origin}/p/${id}`; try { await navigator.clipboard.writeText(x); toast("链接已复制"); } catch { prompt("长按复制链接", x); } };
  const file = async () => { if (DEMO) return toast("体验版里请长按或右键图片保存"); const blob = await (await fetch(img)).blob(), f = new File([blob], "poker-plus.png", { type: "image/png" }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: t }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } } const a = document.createElement("a"); a.href = img; a.download = "poker-plus.png"; a.click(); };
  return <Sheet title="分享这手牌" onClose={onClose}><div className="share">
      <div className="share-img">{img ? <img src={img} alt={`分享图：${t}`} width={1080} height={1440} /> : <span className="mute">正在生成图片…</span>}{!post && img && <p className="mute tiny">发布或复制链接后，图片会带上二维码</p>}</div>
      {sts.length > 0 && <fieldset><legend>公开到哪条街</legend><div className="cuts">{sts.map((x) => <button key={x.k} aria-pressed={to === x.k} onClick={() => setTo(x.k)}>{STREETS[x.k]}</button>)}<button aria-pressed={to === null} onClick={() => setTo(null)}>全部</button></div>
        {at ? <>{at.ask !== null && <label className="check"><input type="checkbox" checked={stop} onChange={(e) => setStop(e.target.checked)} />停在我做决定前，让大家投票</label>}<p className="mute">后面的行动和结果会隐藏，留给大家讨论。你随时可以在帖子里公布。</p></> : <p className="mute">完整行动、亮牌和结果都会公开。</p>}</fieldset>}
      <label className="field"><span>标题</span><input value={t} maxLength={60} autoComplete="off" onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="field"><span>补充说明，可不填</span><textarea rows={2} maxLength={2000} value={body} placeholder={h.brief ? "当时发生了什么，想问大家什么…" : "对手的风格、之前的过节…"} onChange={(e) => setBody(e.target.value)} /></label>
      {h.brief && h.note && !body && <button className="link" onClick={() => setBody(h.note)}>把笔记填进来</button>}
      {h.players.some((p, i) => p.name && i !== heroIndex(h)) && <label className="check"><input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} />显示牌友的名字<small>默认只显示位置</small></label>}
      {err && <p className="err" role="alert">{err}</p>}</div>
    <div className="share-f"><button className="sq main" disabled={busy} onClick={async () => { const id = await publish(true); if (id) { onClose(); nav(`/p/${id}`); toast("已发到社区"); } }}><Users aria-hidden />{busy ? "正在发布…" : post ? "更新到社区" : "发到社区"}</button><button className="sq" disabled={!img} onClick={file}><Images aria-hidden />发图片</button><button className="sq" disabled={busy || DEMO} onClick={link}>{post ? <Copy aria-hidden /> : <Link2 aria-hidden />}复制链接</button></div>
</Sheet>;
}
