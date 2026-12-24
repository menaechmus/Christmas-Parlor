// The flags, small and simple: the Christmas table's twelve places (feast.js)
// and the big globe's countries (atlas.js). Each is drawn 30 x 20.

const f2 = v => Math.round(v * 100) / 100;

const star = (cx, cy, r, points = 5, inner = 0.4, rot = 0) => {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + rot + (i * Math.PI) / points, q = i % 2 ? r * inner : r;
    d += `${i ? 'L' : 'M'}${f2(cx + Math.cos(a) * q)} ${f2(cy + Math.sin(a) * q)}`;
  }
  return d + 'Z';
};
const upright = (a, b, c) => `<path fill="${a}" d="M0 0h10v20H0z"/><path fill="${b}" d="M10 0h10v20H10z"/><path fill="${c}" d="M20 0h10v20H20z"/>`;
const level = (a, b, c) => `<path fill="${a}" d="M0 0h30v6.7H0z"/><path fill="${b}" d="M0 6.66h30v6.7H0z"/><path fill="${c}" d="M0 13.33h30V20H0z"/>`;
const FLAGS = {
  england: '<path fill="#fff" d="M0 0h30v20H0z"/><path d="M0 10h30M15 0v20" stroke="#ce1124" stroke-width="4"/>',
  france: upright('#0b2f8f', '#fff', '#e0202f'),
  germany: level('#151515', '#d8121f', '#ffcc1f'),
  italy: upright('#0a8a42', '#fff', '#cd2230'),
  mexico: `${upright('#0a6a42', '#fff', '#c81c30')}<path d="M12.2 8.6q2.8 -2.4 5.6 0q-.6 2 -1.8 2.4l1 1.6h-4l1 -1.6q-1.4 -.6 -1.8 -2.4z" fill="#8a5a2a"/><path d="M11.8 12.4q3.2 2.6 6.4 0" stroke="#3a8a3a" stroke-width="1" fill="none"/>`,
  sweden: '<path fill="#0b5ea8" d="M0 0h30v20H0z"/><path d="M0 10h30M10.6 0v20" stroke="#fecb12" stroke-width="4"/>',
  poland: '<path fill="#fff" d="M0 0h30v10H0z"/><path fill="#d8143a" d="M0 10h30v10H0z"/>',
  japan: '<path fill="#fff" d="M0 0h30v20H0z"/><circle cx="15" cy="10" r="6" fill="#c0092f"/>',
  philippines: `<path fill="#0a3aa8" d="M0 0h30v10H0z"/><path fill="#ce1226" d="M0 10h30v10H0z"/><path fill="#fff" d="M0 0L17.3 10L0 20z"/><circle cx="5.8" cy="10" r="2" fill="#fcd016"/><path d="${star(5.8, 10, 3.8, 8, 0.4)}${star(2, 3.4, 1.2)}${star(2, 16.6, 1.2)}${star(13.8, 10, 1.2)}" fill="#fcd016"/>`,
  australia: `<path fill="#0b1f6a" d="M0 0h30v20H0z"/><path d="M0 0L15 10M15 0L0 10" stroke="#fff" stroke-width="2"/><path d="M0 0L15 10M15 0L0 10" stroke="#d8142a" stroke-width=".8"/><path d="M7.5 0v10M0 5h15" stroke="#fff" stroke-width="3.2"/><path d="M7.5 0v10M0 5h15" stroke="#d8142a" stroke-width="1.8"/><path d="${star(7.5, 15, 2.8, 7, 0.5)}${star(22.5, 16.8, 1.5, 7, 0.5)}${star(18.8, 9.4, 1.5, 7, 0.5)}${star(22.5, 3.6, 1.5, 7, 0.5)}${star(26.4, 8, 1.5, 7, 0.5)}${star(24.4, 11.6, 0.9)}" fill="#fff"/>`,
  puertorico: `<path fill="#e01428" d="M0 0h30v20H0z"/><path d="M0 6h30M0 14h30" stroke="#fff" stroke-width="4"/><path fill="#1450c0" d="M0 0L17.3 10L0 20z"/><path d="${star(5.8, 10, 3.9)}" fill="#fff"/>`,
  ethiopia: `${level('#0a8a34', '#fcdd12', '#d8141f')}<circle cx="15" cy="10" r="5.6" fill="#1546a8"/><path d="${star(15, 10, 4.3)}" fill="none" stroke="#fcdd12" stroke-width=".9"/>`,
  usa: `<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#b8202e" d="${Array.from({ length: 7 }, (_, i) => `M0 ${f2(i * 40 / 13)}h30v1.54H0z`).join('')}"/><path fill="#2a3a72" d="M0 0h13v10.77H0z"/><path fill="#fff" d="${Array.from({ length: 5 }, (_, r) => Array.from({ length: r % 2 ? 4 : 5 }, (_, c) => star(1.7 + c * 2.4 + (r % 2) * 1.2, 1.7 + r * 1.86, 0.85)).join('')).join('')}"/>`,
  canada: `<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#d8202a" d="M0 0h7.5v20H0zM22.5 0H30v20h-7.5zM15 3.4l1.5 2.7l1.6 -.8l-.8 4l2 -2l.5 1.2l2.2 -.4l-.8 2.3l1 .6l-3.7 3l.4 1.3l-3.5 -.5l.2 2.7h-1.2l.2 -2.7l-3.5 .5l.4 -1.3l-3.7 -3l1 -.6l-.8 -2.3l2.2 .4l.5 -1.2l2 2l-.8 -4l1.6 .8z"/>`,
  brazil: '<path fill="#0a9a44" d="M0 0h30v20H0z"/><path fill="#fcdc10" d="M15 2.2L27.6 10L15 17.8L2.4 10z"/><circle cx="15" cy="10" r="4.5" fill="#1c3280"/><path d="M10.7 9.2q4.8 -.9 8.5 2.5" stroke="#fff" stroke-width="1" fill="none"/>',
  uk: '<path fill="#1c2f78" d="M0 0h30v20H0z"/><path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0L30 20M30 0L0 20" stroke="#cc1430" stroke-width="1.4"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6.6"/><path d="M15 0v20M0 10h30" stroke="#cc1430" stroke-width="4"/>',
  ireland: upright('#149a56', '#fff', '#f88a34'),
  spain: '<path fill="#c01a24" d="M0 0h30v20H0z"/><path fill="#fcc40c" d="M0 5h30v10H0z"/><path d="M7.4 7.6h4v3.6q0 1.6 -2 2q-2 -.4 -2 -2z" fill="#c01a24" stroke="#8a5a1a" stroke-width=".4"/><path d="M7.6 7.2q1.8 -1.8 3.6 0" stroke="#b8860c" stroke-width="1" fill="none"/><path d="M6.2 8v5M12.6 8v5" stroke="#e8e0d0" stroke-width=".9"/>',
  finland: '<path fill="#fff" d="M0 0h30v20H0z"/><path d="M0 10h30M10.6 0v20" stroke="#123c86" stroke-width="5"/>',
  iceland: '<path fill="#12479c" d="M0 0h30v20H0z"/><path d="M0 10h30M10.4 0v20" stroke="#fff" stroke-width="4.6"/><path d="M0 10h30M10.4 0v20" stroke="#d8202e" stroke-width="2.2"/>',
  greece: `<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#1560b0" d="${[0, 2, 4, 6, 8].map(i => `M0 ${f2(i * 20 / 9)}h30v2.23H0z`).join('')}M0 0h11.1v11.11H0z"/><path d="M5.55 0v11.11M0 5.55h11.1" stroke="#fff" stroke-width="2.22"/>`,
  ukraine: '<path fill="#1a5cc0" d="M0 0h30v10H0z"/><path fill="#fcd616" d="M0 10h30v10H0z"/>',
  nigeria: upright('#0a8650', '#fff', '#0a8650'),
  southafrica: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#dc3a2c" d="M4.5 0H30v6H13.5z"/><path fill="#12268c" d="M4.5 20H30v-6H13.5z"/><path d="M0 0L13 10L0 20M13 10H30" stroke="#0a7a4c" stroke-width="4" fill="none"/><path fill="#fcb618" d="M0 3.6L8.4 10L0 16.4z"/><path fill="#111" d="M0 5.3L6.2 10L0 14.7z"/>',
  lebanon: '<path fill="#e0202c" d="M0 0h30v20H0z"/><path fill="#fff" d="M0 5h30v10H0z"/><path fill="#0a9a4c" d="M15 5.5l1.7 2h-.8l2.5 2h-1.2l3 2.2h-1.6l2.4 1.9H9l2.4 -1.9H9.8l3 -2.2h-1.2l2.5 -2h-.8zM14.5 13.5h1v1.2h-1z"/>',
  india: `${level('#f8962c', '#fff', '#128a26')}<circle cx="15" cy="10" r="2.7" fill="none" stroke="#1a2a86" stroke-width=".6"/><path d="M15 7.3v5.4M12.3 10h5.4M13.1 8.1l3.8 3.8M16.9 8.1l-3.8 3.8" stroke="#1a2a86" stroke-width=".35"/><circle cx="15" cy="10" r=".6" fill="#1a2a86"/>`,
};
export const FLAG_IDS = Object.keys(FLAGS);
export const flag = id => `<svg class="ft-flag" viewBox="0 0 30 20" aria-hidden="true" focusable="false">${FLAGS[id]}<rect x=".4" y=".4" width="29.2" height="19.2" fill="none" stroke="#000" stroke-opacity=".22" stroke-width=".8"/></svg>`;
