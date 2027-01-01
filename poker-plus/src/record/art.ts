// 牌背、筹码、皮革纹理。全部用代码画成 SVG，任何大小都清楚，也不用加载图片。
export const uri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const around = (n: number, f: (deg: number, i: number) => string) => Array.from({ length: n }, (_, i) => f((360 / n) * i, i)).join("");

/** 牌背：双线框、珠边、菱格底、中央玫瑰章。fine 用在大牌上，小牌只留得下的细节 */
export function cardBack(base: string, line: string, fine = true) {
  const rose = (r: number) => `<g transform="translate(50 70)"><circle r="${r}" fill="${base}"/><circle r="${r}" fill="none" stroke="${line}" stroke-width="${fine ? 1.1 : 2.4}"/>${fine ? `<circle r="${r - 2.6}" fill="none" stroke="${line}" stroke-width="1.5" stroke-dasharray="0 2.62" stroke-linecap="round"/>` : ""}
    ${around(fine ? 12 : 8, (d) => `<path transform="rotate(${d})" d="M0 ${-r * 0.3}C${r * 0.17} ${-r * 0.5} ${r * 0.15} ${-r * 0.68} 0 ${-r * 0.8}C${-r * 0.15} ${-r * 0.68} ${-r * 0.17} ${-r * 0.5} 0 ${-r * 0.3}z" fill="${line}"/>`)}
    ${fine ? around(12, (d) => `<circle transform="rotate(${d + 15})" cy="${-r * 0.7}" r=".9" fill="${line}"/>`) : ""}<circle r="${r * 0.2}" fill="none" stroke="${line}" stroke-width="${fine ? 1 : 2}"/><circle r="${r * 0.08}" fill="${line}"/></g>`;
  const fan = (x: number, y: number, s: string) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0H15A15 15 0 0 1 0 15z" fill="${base}"/><path d="M15 0A15 15 0 0 1 0 15M11.500 0A11.500 11.500 0 0 1 0 11.500" fill="none" stroke="${line}" stroke-width=".8"/>${[15, 37.500, 60, 75].map((d) => `<path transform="rotate(${d})" d="M3 0H10" stroke="${line}" stroke-width="1"/>`).join("")}<circle r="2.200" fill="${line}"/></g>`;
  const g = fine ? 6 : 13;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><defs><pattern id="p" width="${g}" height="${g}" patternUnits="userSpaceOnUse" patternTransform="translate(50 70) rotate(45)"><path d="M0 0H${g}M0 0V${g}" stroke="${line}" stroke-width="${fine ? 1.1 : 3}"/>${fine ? `<circle cx="3" cy="3" r=".75" fill="${line}"/>` : ""}</pattern></defs>
    <rect width="100" height="140" rx="10" fill="${base}"/>${fine ? `<rect x="4" y="4" width="92" height="132" rx="7" fill="none" stroke="${line}" stroke-width=".9"/><rect x="8" y="8" width="84" height="124" rx="4.500" fill="none" stroke="${line}" stroke-width=".7"/><rect x="11.800" y="11.800" width="76.400" height="116.400" rx="3" fill="none" stroke="${line}" stroke-width="3" stroke-dasharray="0 4.820" stroke-linecap="round"/><rect x="16" y="16" width="68" height="108" fill="url(#p)" stroke="${line}" stroke-width="1"/>${fan(16, 16, "1 1")}${fan(84, 16, "-1 1")}${fan(16, 124, "1 -1")}${fan(84, 124, "-1 -1")}${rose(19)}`
      : `<rect x="8" y="8" width="84" height="124" rx="6" fill="url(#p)" stroke="${line}" stroke-width="3"/>${rose(22)}`}</svg>`;
}

/** 筹码：斜俯视，墨线勾边。从大到小分面值，最多叠 6 枚 */
const INK = "#140d0b", DYE = [["#a39a88", "#d8cfbd"], ["#7d2a22", "#9e3d31"], ["#3a3029", "#54473b"], ["#8a6c36", "#b3935a"], ["#1d1814", "#3a2f24"]];
function chip(c: number, y: number, x: number) {
  const [side, top] = DYE[c], W = "#f0e8d8";
  return `<g transform="translate(${x} ${y})"><path d="M2 12V19A20 9 0 0 0 42 19V12z" fill="${side}" stroke="${INK}" stroke-width="1.700" stroke-linejoin="round"/>
    <path d="M9.500 18.600V25.300L15 26.900V20.200zM27.500 20.500V27.200L33.500 25.700V19z" fill="${W}"/><path d="M5 17v5M7 18.200v4.500M18.500 21.200v5M21 21.400v5M23.500 21.400v4M36.500 18.500v4.500M39 16.800v5" stroke="${INK}" stroke-width=".9" opacity=".75"/>
    <ellipse cx="22" cy="12" rx="20" ry="9" fill="${top}" stroke="${INK}" stroke-width="1.700"/><ellipse cx="22" cy="12" rx="16.300" ry="7.200" fill="none" stroke="${W}" stroke-width="3.600" pathLength="16" stroke-dasharray="1 1"/><ellipse cx="22" cy="12" rx="12.300" ry="5.300" fill="${side}" stroke="${INK}" stroke-width="1.100"/><ellipse cx="22" cy="12" rx="9.800" ry="4" fill="${top}"/><path d="M16 13.800l7-4.400M19.500 14.900l7.500-4.700M24.500 15l4.500-2.800" stroke="${INK}" stroke-width=".8" opacity=".55"/></g>`;
}
/** 按大盲倍数挑颜色和枚数：越多越高、越贵 */
export function chipsFor(bbs: number): number[] {
  const out: number[] = []; let left = Math.max(1, Math.round(bbs)); for (const [v, c] of [[100, 4], [25, 3], [10, 2], [3, 1], [1, 0]]) while (left >= v && out.length < 6) { out.push(c); left -= v; } return out;
}
export function chipStack(cs: number[]) {
  const n = cs.length, h = 30 + (n - 1) * 7; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 ${h}" width="44" height="${h}">${cs.map((c, i) => chip(c, (n - 1 - i) * 7, [0, 0.8, -0.6, 0.4, -0.8, 0.5][i % 6])).join("")}</svg>`;
}

/** 极淡的横向拉丝。界面和海报共用：每条线深浅随机，两端渐隐 */
export function brush(g: CanvasRenderingContext2D, w: number, h: number, strength: number) {
  for (let y = 0; y < h; y++) {
    const c = Math.random() > 0.5 ? "232,190,128" : "0,0,0", a = Math.random() ** 1.6 * strength, x = Math.random() * w, l = g.createLinearGradient(x - w * 0.8, 0, x + w * 0.8, 0);
    l.addColorStop(0, `rgba(${c},0)`); l.addColorStop(0.5, `rgba(${c},${a})`); l.addColorStop(1, `rgba(${c},0)`); g.fillStyle = l; g.fillRect(0, y, w, 1);
  }
}
/** 界面用的拉丝贴图，两倍精度 */
function brushTile() { const c = document.createElement("canvas"); c.width = 896; c.height = 512; const g = c.getContext?.("2d"); if (!g) return "none"; brush(g, 896, 512, 0.04); return `url(${c.toDataURL()})`; }
/** 牌背：底色和线。线只比底亮一点，花纹凑近才看清，不和亮着的牌面抢 */
const BACK = ["#211a13", "#645238"] as const;
const chipCache = new Map<number, string>();
/** 一摞筹码的图片地址 */
export const chipSrc = (bbs: number) => { const k = Math.max(1, Math.round(bbs)); if (!chipCache.has(k)) chipCache.set(k, `data:image/svg+xml,${encodeURIComponent(chipStack(chipsFor(k)))}`); return chipCache.get(k)!; };
if (typeof document !== "undefined") {
  const st = document.documentElement.style; st.setProperty("--back", uri(cardBack(...BACK))); st.setProperty("--back-s", uri(cardBack(...BACK, false))); st.setProperty("--brushed", brushTile());
}
