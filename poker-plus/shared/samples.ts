// 社区的示例帖子：刚上线没什么内容时，用来看版式和玩法。账号名都带“（示例）”，标签都有 #示例，不冒充真实用户。
// 服务器（server/samples.ts）和体验版（src/lib/demo.ts）共用这一份。
import { newHand, stateAt, streetEnd, type Hand } from "./hand.ts";
import { parseShorthand } from "./shorthand.ts";

export type Who = "A" | "B" | "C" | "D";
export type Sample = { id: string; by: Who; hours: number; title: string; body: string; tags: string[]; hand: Hand | null; ask: number | null; cut: number | null; likes: Who[]; votes: Partial<Record<Who, string>>; comments: { by: Who; text: string; to?: number }[] };
export const WHO: Who[] = ["A", "B", "C", "D"];
const NAME: Record<Who, string> = { A: "小满", B: "老周", C: "Kenji", D: "阿宁" };
/** 公开的服务器上必须带标记；体验版是私人的，只看版式，用 plain */
export const nickOf = (w: Who, plain = false) => (plain ? NAME[w] : `${NAME[w]}（示例）`);
export const BIO = "示例账号，帖子和评论都是测试内容";

const hand = (t: string): Hand => { const r = parseShorthand(t, { sb: 1, bb: 2, n: 6 }); if (!r.hand) throw new Error(r.error ?? "示例牌谱写错了"); return r.hand; };
/** 我在这条街上最后一次行动的位置，投票就停在这之前 */
const myTurn = (h: Hand, street: number) => { let at = -1; h.events.forEach((e, i) => { if (e.t === "act" && e.p === h.heroId && stateAt(h, i).street === street) at = i; }); return at; };
type Raw = Partial<Omit<Sample, "hand" | "ask" | "cut">> & { by: Who; hours: number; hand?: Hand; vote?: number; upto?: number };
const make = (id: string, { hand: h, vote, upto, ...o }: Raw): Sample => {
  const ask = h && vote !== undefined ? myTurn(h, vote) : null;
  return { title: "", body: "", likes: [], votes: {}, comments: [], ...o, id: `sample-${id}`, tags: [...(o.tags ?? []), "示例"], hand: h ?? null, ask, cut: ask ?? (h && upto !== undefined ? streetEnd(h, upto) : null) };
};

export const samples = (): Sample[] => [
  make("river-shove", { by: "A", hours: 1, title: "河牌他突然全下 172，跟吗？", body: "前面三条街他一直只是跟，河牌先全下了。", tags: ["河牌", "全下"], vote: 3, likes: ["B", "C", "D"], votes: { B: "call", C: "fold", D: "fold" },
    hand: hand("6人 1/2 筹码260 我BTN AhKh\nCO加注6 我加18 CO跟\n翻牌 Kd7c2h CO过 我下20 CO跟\n转牌 Ts CO过 我下50 CO跟\n河牌 3h CO全下 我跟\nCO 7d7s"),
    comments: [{ by: "C", text: "一路只跟，河牌突然全下，多半是三条或两对。我弃。" }, { by: "B", text: "跟 172 去赢 351，胜率有三分之一就够了。我会跟。" }, { by: "A", text: "QJ 听顺没成，也可能是诈唬，所以很纠结。", to: 0 }] }),
  make("combo-draw", { by: "B", hours: 4, title: "两头顺带同花听，他加注到 60，跟还是再加？", tags: ["翻牌"], vote: 1, likes: ["A", "D"], votes: { A: "raise", C: "call", D: "call" },
    hand: hand("6人 2/5 筹码500 我CO 9h8h\n我加注15 BTN跟\n翻牌 7h6c2h 我下20 BTN加60 我跟\n转牌 Kd 我过 BTN下120 我弃"),
    comments: [{ by: "A", text: "顺子加同花有 15 张补牌，我会再加，让他做难的决定。" }, { by: "D", text: "没有位置，先跟一下看转牌。" }] }),
  make("short-stack", { by: "C", hours: 7, title: "短码 20BB 进场，你们怎么调整？", body: "最近常玩的局买入变浅，感觉同花连张不好打了。大家翻前范围会怎么改？", tags: ["短码"], likes: ["A"],
    comments: [{ by: "B", text: "小对子和同花连张少玩，高牌多玩。" }, { by: "C", text: "AJ、KQ 这种你会直接全下吗？", to: 0 }, { by: "B", text: "看位置，后面位置会。", to: 0 }] }),
  make("aces-cracked", { by: "D", hours: 11, title: "三条街都下了，还是输给两对", body: "转牌或者河牌，是不是该慢下来？", tags: ["AA"], likes: ["A", "B", "C"],
    hand: hand("6人 1/2 筹码300 我UTG AsAc\n我加注6 CO跟 BB跟\n翻牌 Qh9d4s BB过 我下12 CO跟 BB弃\n转牌 2c 我下35 CO跟\n河牌 Ks 我下90 CO跟\nCO KhQd"),
    comments: [{ by: "A", text: "前两条街没问题，河牌 90 有点大。" }, { by: "B", text: "河牌出 K，我会先过牌，看他怎么打。" }] }),
  make("quick-qq", { by: "A", hours: 20, likes: ["D"],
    hand: newHand({ sb: 1, bb: 2, heroId: 0, players: [{ id: 0, pos: "BTN", name: "", stack: null, cards: ["Qs", "Qd"] }], events: [{ t: "board", cards: ["Jd", "8c", "2h"] }, { t: "board", cards: ["5s"] }, { t: "board", cards: ["3c"] }], brief: { net: 120 } }) }),
  make("straight-value", { by: "C", hours: 26, title: "河牌成顺了，怎么多赢一点？", tags: ["河牌"], vote: 3, likes: ["B", "D"], votes: { A: "raise", B: "raise", D: "check" },
    hand: hand("6人 1/2 筹码400 我BB QsJs\nBTN加注5 我跟\n翻牌 Ts9d2s 我过 BTN下7 我加24 BTN跟\n转牌 4h 我下40 BTN跟\n河牌 Kc 我下120 BTN跟\nBTN TcTh"),
    comments: [{ by: "B", text: "他有三条或者两对都不太会弃，直接下大。" }, { by: "D", text: "我会过牌，等他自己下。" }] }),
  make("session-length", { by: "B", hours: 33, title: "打多久你们会收手？", body: "我超过四五个小时，河牌的决定就明显变差。大家会不会提前定好时间？", likes: ["A", "C"],
    comments: [{ by: "D", text: "定四小时，到点就走，输赢都一样。" }] }),
  make("jj-preflop", { by: "D", hours: 47, title: "翻前拿 JJ，前面加注又再加注，怎么办？", tags: ["翻前"], vote: 0, likes: ["B"], votes: { A: "fold", B: "call", C: "fold" },
    hand: hand("9人 2/5 筹码500 我BTN JcJd\nUTG加注15 CO加50 我弃 UTG弃"),
    comments: [{ by: "A", text: "UTG 加注，后面还敢再加，这里弃掉不亏。" }] }),
  make("watch-tt", { by: "A", hours: 58, title: "旁观：TT 连跟三条街", body: "我早就弃牌了，把这手记了下来。", likes: ["C"],
    hand: hand("6人 1/2 筹码300 我UTG\n我弃 CO加注6 BTN加20 CO跟\n翻牌 Jh8h3c CO过 BTN下25 CO跟\n转牌 2s CO过 BTN下60 CO跟\n河牌 Jc CO过 BTN下120 CO跟\nCO TcTs BTN AhQh"),
    comments: [{ by: "C", text: "BTN 有同花听，前两枪很正常，第三枪我就放弃了。" }, { by: "D", text: "换我转牌就弃了。" }] }),
  make("flop-only", { by: "C", hours: 75, title: "QQ 在 J 高的翻牌，你打算怎么打？", body: "先放到翻牌，后面的等大家说完再公布。", tags: ["翻牌"], upto: 1, likes: ["A"],
    hand: hand("6人 1/2 筹码200 我BB QsQd\nCO加注6 我加22 CO跟\n翻牌 Jd8c2h 我下20 CO跟\n转牌 Js 我过 CO下50 我跟\n河牌 3h 我过 CO过\nCO AdTd"),
    comments: [{ by: "B", text: "翻牌小注，转牌看牌再定。" }] }),
];
