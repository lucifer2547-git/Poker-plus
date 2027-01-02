// 界面语言。源码里写中文，打包时由 i18n/plugin.js 换成 __t(...)；英文在 i18n/en.js。
// 语言在打开时定下来，切换后整页重新打开，所以写在模块顶层的文字也会跟着变。
import { Fragment, createElement, type ReactNode } from "react";
import en from "../../i18n/en.js";

const saved = (() => { try { return JSON.parse(localStorage.getItem("pp_lang") ?? "null"); } catch { return null; } })();
export const LANG: "zh" | "en" = saved === "zh" || saved === "en" ? saved : /^zh/i.test(globalThis.navigator?.language ?? "zh") ? "zh" : "en";
export const LOCALE = LANG === "zh" ? "zh-CN" : "en-US";
if (typeof document !== "undefined") document.documentElement.lang = LOCALE;
export function setLang(l: "zh" | "en") { localStorage.setItem("pp_lang", JSON.stringify(l)); location.reload(); }

const dict = en as Record<string, string>;
export const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// {0} 插值；{0:m} 月份；{0|hand|hands} 按数量选单复数，不显示数字
const SLOT = /\{(\d)(?::(m)|\|([^|}]*)\|([^}]*))?\}/g;
// “全部##hand” 这种后缀只用来区分同一个中文词的不同意思，不显示
const look = (k: string) => (LANG === "en" && dict[k]) || k.replace(/##\w+$/, "");
const slot = (a: unknown, m?: string, one?: string, many?: string) => (m ? MON[Number(a) - 1] : many !== undefined ? (Number(a) === 1 ? one! : many) : a);
export const __t = (k: string, args: unknown[] = []) => look(k).replace(SLOT, (_, i, m, one, many) => String(slot(args[+i], m, one, many) ?? ""));
/** JSX 里的句子：插值可以是节点 */
export function __x(k: string, args: unknown[]) {
  const s = look(k), out: unknown[] = []; let at = 0;
  for (const x of s.matchAll(SLOT)) { out.push(s.slice(at, x.index), slot(args[+x[1]], x[2], x[3], x[4])); at = x.index! + x[0].length; }
  return createElement(Fragment, null, ...([...out, s.slice(at)] as ReactNode[]));
}
/** 只有标点、没有汉字的拼接。只换写在源码里的标点，不动插值 */
const HALF: Record<string, string> = { "，": ", ", "、": ", ", "：": ": ", "；": "; ", "。": ". ", "！": "! ", "？": "? ", "（": " (", "）": ")", "“": "“", "”": "”" };
export const __p = (s: readonly string[], ...v: unknown[]) => s.map((x, i) => (LANG === "en" ? x.replace(/[，、：；。！？（）]/g, (c) => HALF[c]) : x) + (i < v.length ? String(v[i]) : "")).join("");
/** 写进牌谱数据里的固定文字，不跟着界面语言变 */
export const raw = (s: string) => s;

/** 服务器返回的中文提示。先按原句查，再按带插值的句式对 */
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pats = LANG === "en" ? Object.keys(dict).filter((k) => /\{0\}/.test(k) && k.replace(/\{\d\}/g, "").length > 5).map((k) => ({ k, r: new RegExp("^" + k.split(/\{\d\}/).map(esc).join("([\\s\\S]*)") + "$") })) : [];
export function tr(s: string): string {
  if (LANG === "zh" || !/[\u4e00-\u9fff]/.test(s)) return s; if (dict[s]) return __t(s);
  for (const { k, r } of pats) { const m = s.match(r); if (m) return __t(k, m.slice(1)); } return s;
}
