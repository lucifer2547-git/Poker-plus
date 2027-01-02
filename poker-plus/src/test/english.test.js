import { beforeAll, describe, expect, it, vi } from 'vitest';
import { parseShorthand } from '../../shared/shorthand.ts';

let d, ui; const H = (t) => parseShorthand(t, { sb: 1, bb: 2, n: 6 }).hand;
beforeAll(async () => { localStorage.setItem('pp_lang', '"en"'); vi.resetModules(); d = await import('../lib/describe.ts'); ui = await import('../record/ui.tsx'); });
const A = '6max 1/2 stack 200 hero BTN AhKh\nCO raise 6, hero raise 18, CO call\nflop Kd7c2h CO check, hero bet 20, CO call\nturn Ts CO check, hero bet 40, CO call\nriver 3h CO all in, hero call\nCO 7d7s';
describe('英文', () => {
  it('英文文字记牌能认', () => { const h = H(A); expect(h.players.length).toBe(6); expect(h.players[h.heroId].pos).toBe('BTN'); expect(h.players[h.heroId].stack).toBe(200); expect(h.events.filter((e) => e.t === 'board').length).toBe(3); });
  it('自动标题读起来是英文牌友的话', () => {
    const h = H(A), titles = d.streetCuts(h).map((s) => d.autoTitle(h, s.ask, s.ask)); console.log(titles.concat(d.autoTitle(h, null, null), d.autoTitle(h, null, d.streetCuts(h)[1].end)).join('\n'));
    console.log(ui.lines(h).map((l) => l.acts.filter((a) => a.k !== 'fold').map((a) => `${a.who} ${a.text}`).join(', ')).join('\n'));
    const q = H('6max 1/2 stack 500 hero CO 9h8h\nhero raise 6, BTN call\nflop 7h6c2h hero bet 10, BTN raise 35, hero call\nturn Kd hero check, BTN bet 60, hero fold'); console.log(d.streetCuts(q).map((s) => d.autoTitle(q, s.ask, s.ask)).join('\n'));
    for (const t of titles) expect(t).not.toMatch(/[\u4e00-\u9fff]/);
  });
});
