// 源码里照常写中文。打包时把每句中文换成 __t("原文", [插值])，英文在 i18n/en.js 里按原文查。
// 一句话被变量隔开（还有 {n} 条回复）时合成一句，译文可以换语序。
import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';
import MagicString from 'magic-string';
const traverse = _traverse.default ?? _traverse, PUNC = /[，。；：！？、（）“”]/, HAN = /[\u4e00-\u9fff]/;
// 这些文件里的中文是用户内容、输入语法或两种语言各写一份的正文，不翻译
export const SKIP = /(samples|demo|shorthand|legacy|legal)\.ts$|(contentFilter|constants\/poker)\.js$|i18n\.ts$|\.test\./;
/** JSX 里的换行和缩进不算文字，规则和 React 一致 */
const clean = (s) => { const ls = s.split(/\r\n|\n|\r/); let last = 0; ls.forEach((l, i) => { if (/[^ \t]/.test(l)) last = i; }); return ls.map((l, i) => { let x = l.replace(/\t/g, ' '); if (i) x = x.replace(/^ +/, ''); if (i !== ls.length - 1) x = x.replace(/ +$/, ''); return x && i !== last ? x + ' ' : x; }).join(''); };

/** 返回 { code, map, keys }；keys 是这个文件里要翻译的全部句子 */
export function transform(src, id) {
  if (!HAN.test(src)) return null;
  const ast = parse(src, { sourceType: 'module', plugins: ['typescript', ...(/x$/.test(id) ? ['jsx'] : [])] }), m = new MagicString(src), keys = [], q = JSON.stringify;
  const hasJsx = (p) => { let y = p.isJSXElement() || p.isJSXFragment(); if (!y) p.traverse({ JSXElement(x) { y = true; x.stop(); }, JSXFragment(x) { y = true; x.stop(); } }); return y; };
  traverse(ast, {
    StringLiteral(p) {
      const v = p.node.value, up = p.parentPath; if (!HAN.test(v)) { if (PUNC.test(v) && !up.isImportDeclaration() && !up.isJSXAttribute()) m.overwrite(p.node.start, p.node.end, `__p([${q(v)}])`); return; } // 只有标点的，英文换成半角
      if (up.isImportDeclaration() || up.isTSLiteralType() || (up.isObjectProperty() && p.key === 'key' && !up.node.computed)) return;
      if (up.isCallExpression() && up.node.callee.name === 'raw') return; // raw("…")：写进数据里的固定文字
      keys.push(v); m.overwrite(p.node.start, p.node.end, up.isJSXAttribute() ? `{__t(${q(v)})}` : `__t(${q(v)})`);
    },
    TemplateLiteral(p) {
      const { quasis, expressions } = p.node; if (p.parentPath.isTaggedTemplateExpression()) return;
      if (!quasis.some((x) => HAN.test(x.value.cooked))) { if (quasis.some((x) => PUNC.test(x.value.cooked))) m.appendLeft(p.node.start, '__p'); return; }
      if (p.parentPath.isCallExpression() && p.parentPath.node.callee.name === 'raw') return;
      const key = quasis.map((x, i) => x.value.cooked + (i < expressions.length ? `{${i}}` : '')).join(''); keys.push(key);
      m.overwrite(p.node.start, expressions.length ? expressions[0].start : p.node.end, `__t(${q(key)}${expressions.length ? ', [' : ')'}`);
      expressions.forEach((e, i) => { const n = expressions[i + 1]; m.overwrite(e.end, n ? n.start : p.node.end, n ? ', ' : '])'); });
    },
    JSXText(p) { if (HAN.test(p.node.value) && !p.node._done) run(p); },
  });
  // 一串相邻的文字和变量合成一句
  function run(p) {
    const sib = p.getAllPrevSiblings().reverse().concat(p, p.getAllNextSiblings()), ok = (x) => x.isJSXText() || (x.isJSXExpressionContainer() && !x.get('expression').isJSXEmptyExpression() && !hasJsx(x.get('expression')));
    let a = sib.indexOf(p), b = a; while (a > 0 && ok(sib[a - 1])) a--; while (b < sib.length - 1 && ok(sib[b + 1])) b++;
    let part = sib.slice(a, b + 1); part.forEach((x) => { x.node._done = true; });
    // 两头的纯空白不动
    while (part[0].isJSXText() && !clean(part[0].node.value)) part.shift(); while (part.at(-1).isJSXText() && !clean(part.at(-1).node.value)) part.pop();
    let key = '', n = 0; part.forEach((x) => { key += x.isJSXText() ? clean(x.node.value).replace(/&nbsp;/g, '\u00a0') : `{${n++}}`; }); keys.push(key);
    if (!n) return m.overwrite(part[0].node.start, part[0].node.end, `{__t(${q(key)})}`);
    let k = 0; part.forEach((x, i) => {
      const head = i ? '' : `{__x(${q(key)}, [`, tail = i === part.length - 1 ? '])}' : '';
      if (x.isJSXText()) m.overwrite(x.node.start, x.node.end, head + tail || ' ');
      else { const e = x.node.expression; m.overwrite(x.node.start, e.start, head + (k++ ? ', (' : '(')); m.overwrite(e.end, x.node.end, ')' + tail); }
    });
  }
  if (!keys.length) return null;
  return { code: `import { __p, __t, __x } from "/src/lib/i18n.ts";\n` + m.toString(), map: m.generateMap({ hires: true }), keys };
}
export default function i18n() {
  return { name: 'pp-i18n', enforce: 'pre', transform(src, id) { const f = id.split('?')[0]; if (!/\/(src|shared)\/.*\.[jt]sx?$/.test(f) || f.includes('node_modules') || SKIP.test(f)) return null; const r = transform(src, f); return r && { code: r.code, map: r.map }; } };
}
