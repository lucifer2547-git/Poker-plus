// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { allKeys } from '../../i18n/keys.js';
import { transform } from '../../i18n/plugin.js';
import en from '../../i18n/en.js';

const slots = (s) => [...new Set([...s.matchAll(/\{(\d)/g)].map((m) => m[1]))].sort();
describe('英文界面', () => {
  const keys = allKeys();
  it('每一句都有英文，没有多余的', () => { expect([...keys.keys()].filter((k) => !(k in en))).toEqual([]); expect(Object.keys(en).filter((k) => !keys.has(k))).toEqual([]); });
  it('英文里没有漏掉的中文，插值没有写错', () => {
    for (const [k, v] of Object.entries(en)) { if (k !== '中文##lang') expect(v, k).not.toMatch(/[\u4e00-\u9fff，。！？；：（）「」《》]/); for (const s of slots(v)) expect(slots(k), k).toContain(s); }
  });
  it('一句话被变量隔开时合成一句；标记写进数据的文字不动', () => {
    const r = transform('const a = <p>还有 {n} 条回复</p>, b = `共 ${x} 手`, c = raw("牌局"), d = <i title="返回" />;', 'a.jsx');
    expect(r.keys).toEqual(['还有 {0} 条回复', '共 {0} 手', '返回']); expect(r.code).toContain('__x("还有 {0} 条回复", [(n)])'); expect(r.code).toContain('raw("牌局")');
  });
});
