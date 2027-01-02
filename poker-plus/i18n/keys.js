// 列出全部要翻译的句子；node i18n/keys.js 打印还缺哪些
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { SKIP, transform } from './plugin.js';
const ROOT = join(import.meta.dirname, '..'), walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
export function allKeys() {
  const at = new Map(), add = (f) => { for (const k of transform(readFileSync(f, 'utf8'), f)?.keys ?? []) at.set(k, [...(at.get(k) ?? []), f.slice(ROOT.length + 1)]); };
  for (const f of [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'shared'))]) if (/\.[jt]sx?$/.test(f) && !SKIP.test(f) && !f.includes('/test/')) add(f);
  add(join(ROOT, 'server/app.ts')); for (const k of transform(readFileSync(join(ROOT, 'src/utils/contentFilter.js'), 'utf8'), 'x.js').keys) if (k.includes('{0}')) at.set(k, ['contentFilter']); // 词表本身不翻
  for (const l of readFileSync(join(ROOT, 'shared/shorthand.ts'), 'utf8').split('\n')) if (l.includes('err = ')) for (const m of l.matchAll(/`([^`]*)`|"([^"]*)"/g)) { let n = 0; const k = (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, () => `{${n++}}`); if (/[一-龥]{2}/.test(k)) at.set(k, ['shorthand']); }
  for (const k of ['没有头像', '邮件没发出去', '接口不存在', '请求来源不正确', 'Poker+ 验证码 {0}', 'Poker+ 有新的举报']) at.delete(k); for (const k of at.keys()) if (/^(你正在重设|类型：)/.test(k)) at.delete(k); // 邮件和日志，不经过界面
  return at;
}
if (process.argv[1] === import.meta.filename) {
  const { default: en } = await import('./en.js').catch(() => ({ default: {} })); const all = allKeys();
  for (const [k, f] of all) if (!(k in en)) console.log(JSON.stringify(k) + (process.argv[2] ? '  // ' + [...new Set(f)].map((x) => x.split('/').pop()) : ''));
  for (const k of Object.keys(en)) if (!all.has(k) && !k.startsWith('~')) console.error('用不到了：' + k);
}
