import { describe, expect, it } from 'vitest';
import { autoTitle, bestAsk, madeOf } from '../lib/describe.ts';
import { parseShorthand } from '../../shared/shorthand.ts';

const made = (me, b) => madeOf(me.split(' '), b.split(' '));
describe('牌力说法', () => {
  it.each([
    ['Ah Kh', 'Kd 7c 2h', '顶对'], ['Qs Qd', 'Jd 8c 2h', '超对'], ['7d 7s', 'Kd 7c 2h', '暗三条'], ['7d 6d', 'Kd 7c 2h', '中对'], ['3s 2d', 'Kd 7c 2h', '底对'],
    ['9h 8h', '7h 6c 2h', '两头顺加同花听'], ['Qs Js', 'Ts 9d 2c', '两头顺听'], ['Ah 5h', 'Kh 9h 2c', '同花听'], ['Ah Kh', 'Kh 9h 2h', '同花'], ['Kd 7s', 'Kh 7c 2h', '两对'], ['Ah Jd', '9c 6s 2h', '高张'], ['Qs Js', 'Ts 9d 2s 4h Kc', '顺子'], ['Kh Jd', '9c 9s 9d 9h Ac', '打公牌'],
  ])('%s 在 %s 是 %s', (me, b, t) => expect(made(me, b)).toBe(t));
});
describe('自动标题', () => {
  const h = (t) => parseShorthand(t, { sb: 1, bb: 2, n: 6 }).hand, A = '6人 1/2 筹码200 我BTN AhKh\nCO加注6 我加18 CO跟\n翻牌 Kd7c2h CO过 我下20 CO跟\n转牌 Ts CO过 我下40 CO跟\n河牌 3h CO全下 我跟\nCO 7d7s';
  it('先说局面，再问一句', () => expect(autoTitle(h(A), bestAsk(h(A)))).toBe('3bet 底池顶对，河牌他全下 122，跟吗？'));
  it('完整公开时问结果', () => expect(autoTitle(h(A), null)).toBe('3bet 底池顶对，输了 200，问题在哪？'));
  it('只公开到翻牌时，不说出后面的牌力', () => { const x = h(A), cut = x.events.findIndex((e, i) => e.t === 'board' && i > 8); expect(autoTitle(x, null, cut)).toBe('3bet 底池顶对，打到翻牌，后面怎么走？'); });
});
