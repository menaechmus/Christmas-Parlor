// Little storybook pictures for the panels' buttons and tabs (decorative:
// every button keeps its words too).

export const icon = (viewBox, body) => `<svg viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`;

// A small snowman, `s` times life size, for the size buttons and the yard bar.
const snowman = (s = 1, dx = 0) => `<g transform="translate(${12 + dx} 22) scale(${s})">
  <circle cy="-5.5" r="5.5" fill="#f4f7fd" stroke="#9fb0cf" stroke-width=".7"/>
  <circle cy="-14" r="4" fill="#f4f7fd" stroke="#9fb0cf" stroke-width=".7"/>
  <circle cx="-1.4" cy="-14.8" r=".6" fill="#1e1e22"/><circle cx="1.4" cy="-14.8" r=".6" fill="#1e1e22"/>
  <path d="M0 -13.6l2.6 .6l-2.6 .5z" fill="#f2851a"/>
  <path d="M-4 -17.4h8M-2.6 -17.4v-3.2h5.2v3.2" stroke="#1e1e22" stroke-width="1.2" fill="#1e1e22"/>
  <path d="M-4 -10.4q4 2 8 0" stroke="#c1272d" stroke-width="1.5" fill="none" stroke-linecap="round"/></g>`;

export const ICON = {
  stop: icon('0 0 24 24', '<circle cx="12" cy="12" r="10" fill="#3a2226" stroke="#e8c46a" stroke-width="1.4"/><rect x="8" y="8" width="8" height="8" rx="1.5" fill="#e8c46a"/>'),
  peek: icon('0 0 24 24', '<path d="M2 12q10 -10 20 0q-10 10 -20 0z" fill="#fbf6ea" stroke="#e8c46a" stroke-width="1.3"/><circle cx="12" cy="12" r="4" fill="#5a8ad0"/><circle cx="12" cy="12" r="2" fill="#1e1e22"/><circle cx="13.2" cy="10.8" r=".8" fill="#fff"/>'),
  empty: icon('0 0 24 24', '<path d="M8 3h8v8l3 5q1 4 -3 5h-5q-4 -1 -3 -5l2 -3z" fill="#c1272d"/><rect x="7" y="2" width="10" height="4" rx="1.5" fill="#f4efe2"/><path d="M3 20l18 -16" stroke="#f4efe2" stroke-width="2" stroke-linecap="round"/>'),
  again: icon('0 0 24 24', '<path d="M19 12a7 7 0 1 1 -2 -5" fill="none" stroke="#e8c46a" stroke-width="2.4" stroke-linecap="round"/><path d="M18.5 2.5v5h-5z" fill="#e8c46a"/>'),
  clear: icon('0 0 24 24', '<path d="M12 3v3" stroke="#c9a24a" stroke-width="1.4"/><rect x="10.3" y="5" width="3.4" height="2.4" rx=".6" fill="#c9a24a"/><circle cx="12" cy="14" r="7" fill="#c1272d"/><circle cx="9.6" cy="11.6" r="2" fill="#fff" opacity=".55"/><path d="M8 14h8" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>'),
  log: icon('0 0 24 24', '<rect x="3" y="8" width="16" height="9" rx="4.5" fill="#7a4a26"/><path d="M6 10.5h9M7 14h8" stroke="#5a3418" stroke-width="1"/><ellipse cx="19" cy="12.5" rx="3" ry="4.5" fill="#d8a868"/><ellipse cx="19" cy="12.5" rx="1.6" ry="2.6" fill="none" stroke="#a87840" stroke-width=".8"/><path d="M8 6q2 -3 1 -5q4 2 2 5" fill="#ff9a3a"/>'),
  poker: icon('0 0 24 24', '<path d="M4 20l12 -12" stroke="#4a4f5e" stroke-width="2.4" stroke-linecap="round"/><path d="M16 8l3 -1l-1 3" stroke="#4a4f5e" stroke-width="2" fill="none" stroke-linejoin="round"/><circle cx="4" cy="20" r="2.2" fill="#c9a24a"/><circle cx="19" cy="4" r="1.2" fill="#ffd27a"/><circle cx="21" cy="7" r=".9" fill="#ff9a3a"/><circle cx="16" cy="3" r=".8" fill="#ff9a3a"/>'),
  sleigh: icon('0 0 24 24', '<path d="M3 18h16q3 0 3 -3" fill="none" stroke="#c9a24a" stroke-width="1.6" stroke-linecap="round"/><path d="M5 16q-2 -6 2 -8h4l2 4h5q1 4 -2 4z" fill="#c1272d"/><path d="M7 16v2M15 16v2" stroke="#c9a24a" stroke-width="1.4"/><circle cx="9" cy="7" r="2.4" fill="#e8c4a0"/><path d="M6.6 6.4q2.4 -5 5 -.6z" fill="#d42a33"/><circle cx="12" cy="5.4" r=".9" fill="#fff"/>'),
  smaller: icon('0 0 24 24', `${snowman(0.6, -3)}<path d="M15 9h6M17.5 6.5l-2.5 2.5l2.5 2.5" stroke="#e8c46a" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  bigger: icon('0 0 24 24', `${snowman(0.95, -3)}<path d="M15 9h6M18.5 6.5l2.5 2.5l-2.5 2.5" stroke="#e8c46a" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  snowman: icon('0 0 24 24', snowman(1)),
  snowball: icon('0 0 24 24', '<circle cx="12" cy="13" r="8" fill="#f4f7fd" stroke="#9fb0cf" stroke-width="1"/><circle cx="9.5" cy="10.5" r="2.4" fill="#fff"/><path d="M15 16q-2 2 -5 1" stroke="#c9d4ea" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M3 6l2 1M2 10h2M5 3l1.4 1.6" stroke="#c9d4ea" stroke-width="1.2" stroke-linecap="round"/>'),
  sled: icon('0 0 24 24', '<path d="M2 17h17q3 0 3 -3" fill="none" stroke="#7a8492" stroke-width="1.6" stroke-linecap="round"/><path d="M4 15h14l-1 -4h-12z" fill="#c1272d"/><path d="M6 15v2M15 15v2" stroke="#7a8492" stroke-width="1.4"/><path d="M5 11q-1 -3 -3 -4" stroke="#8a5a32" stroke-width="1.2" fill="none" stroke-linecap="round"/>'),
  note: icon('0 0 24 24', '<path d="M9 18V6l10 -2v12" fill="none" stroke="#e8c46a" stroke-width="2" stroke-linejoin="round"/><ellipse cx="6.6" cy="18" rx="3" ry="2.3" fill="#e8c46a"/><ellipse cx="16.6" cy="16" rx="3" ry="2.3" fill="#e8c46a"/>'),
  sheet: icon('0 0 24 24', '<rect x="4" y="2" width="16" height="20" rx="1.5" fill="#fbf6ea"/><path d="M6 7h12M6 9h12M6 11h12M6 15h12M6 17h12M6 19h12" stroke="#8a7a60" stroke-width=".6"/><circle cx="9" cy="10" r="1.2" fill="#2a1a10"/><circle cx="13" cy="8" r="1.2" fill="#c1272d"/><circle cx="11" cy="17" r="1.2" fill="#2a1a10"/><circle cx="15" cy="16" r="1.2" fill="#2a1a10"/>'),
  target: icon('0 0 24 24', '<circle cx="12" cy="12" r="10" fill="none" stroke="#2f7a3e" stroke-width="4"/><circle cx="12" cy="12" r="10" fill="none" stroke="#4a9a52" stroke-width="1.4" stroke-dasharray="2 2.6"/><circle cx="12" cy="12" r="5.6" fill="none" stroke="#d42a33" stroke-width="2.4"/><circle cx="12" cy="12" r="2.4" fill="#e8c46a"/><circle cx="6" cy="5" r="1.3" fill="#d42a33"/><circle cx="19" cy="17" r="1.3" fill="#d42a33"/>'),
  elf: icon('0 0 24 24', '<path d="M7 23v-6q0 -4 5 -4t5 4v6z" fill="#2f7a3e"/><path d="M8.6 14.4l3.4 3l3.4 -3" fill="none" stroke="#c1272d" stroke-width="1.6"/><circle cx="12" cy="10" r="4" fill="#f2c9a0"/><path d="M8 10l-3 -2l3 3zM16 10l3 -2l-3 3z" fill="#f2c9a0"/><path d="M7.6 8.6q1 -7 9 -6q-2 1 -2 3l1 3z" fill="#c1272d"/><path d="M7.4 8.4h8.8" stroke="#fbf6ea" stroke-width="1.6" stroke-linecap="round"/><circle cx="16.8" cy="2.8" r="1.4" fill="#e8c46a"/><circle cx="10.6" cy="10.4" r=".6" fill="#1e1e22"/><circle cx="13.4" cy="10.4" r=".6" fill="#1e1e22"/>'),
  reindeer: icon('0 0 24 24', '<path d="M4 21v-6M7 21v-5M14 21v-5M17 21v-6" stroke="#6a4426" stroke-width="1.6"/><ellipse cx="10.5" cy="13.5" rx="8" ry="4" fill="#9a6a3a"/><path d="M16 12l3 -5" stroke="#9a6a3a" stroke-width="3" stroke-linecap="round"/><ellipse cx="20" cy="6.6" rx="3" ry="2.2" fill="#9a6a3a"/><path d="M18.6 5l-1.6 -3.6M17.4 2.8l-1.6 .4M20.4 4.8l.6 -3.4M20.8 2.6l1.6 -.6" stroke="#6a4426" stroke-width="1"/><circle cx="22.6" cy="6.8" r="1.2" fill="#d42a33"/>'),
  sunrise: icon('0 0 24 24', '<path d="M0 0h24v17h-24z" fill="#f4b07a" opacity=".35"/><circle cx="12" cy="17" r="6" fill="#ffc35a"/><path d="M12 7v-3M5.5 10.5l-2 -2M18.5 10.5l2 -2" stroke="#ffc35a" stroke-width="1.6" stroke-linecap="round"/><path d="M0 17q6 -3 12 -1t12 -1v9h-24z" fill="#5d6aa0"/><path d="M0 18.5q6 -2.6 12 -.8t12 -.8" stroke="#eef3fd" stroke-width="1.2" fill="none"/>'),
  noon: icon('0 0 24 24', '<circle cx="12" cy="12" r="10" fill="#8fb8e6" opacity=".35"/><circle cx="12" cy="12" r="5.2" fill="#ffe08a"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8 -1.8M16.9 7.1l1.8 -1.8" stroke="#ffd060" stroke-width="1.6" stroke-linecap="round"/>'),
  sunset: icon('0 0 24 24', '<path d="M0 0h24v17h-24z" fill="#e88a7a" opacity=".35"/><circle cx="12" cy="18" r="6" fill="#ff9a50"/><path d="M12 9v-3M6 12l-2 -2M18 12l2 -2" stroke="#ff9a50" stroke-width="1.6" stroke-linecap="round"/><path d="M0 17q6 -3 12 -1t12 -1v9h-24z" fill="#4a5488"/><path d="M0 18.5q6 -2.6 12 -.8t12 -.8" stroke="#eef3fd" stroke-width="1.2" fill="none"/>'),
  moon: icon('0 0 24 24', '<circle cx="12" cy="12" r="11" fill="#1c2452" opacity=".5"/><circle cx="12" cy="12" r="6.4" fill="#f1ecd6"/><circle cx="10" cy="10.6" r="1.6" fill="#cfc7a6"/><circle cx="14.2" cy="14" r="1.1" fill="#cfc7a6"/><circle cx="4.6" cy="6" r=".8" fill="#fff8e8"/><circle cx="19.4" cy="7.4" r=".7" fill="#fff8e8"/><circle cx="18" cy="19" r=".6" fill="#fff8e8"/>'),
  bulb: icon('0 0 24 24', '<circle cx="12" cy="13" r="8" fill="#ffd43b" opacity=".25"/><path d="M12 5c-3 1.4 -3.6 8 0 10.4c3.6 -2.4 3 -9 0 -10.4z" fill="#ffd43b"/><rect x="10.4" y="3" width="3.2" height="3" rx=".6" fill="#2f5a3a"/><circle cx="11" cy="9" r=".9" fill="#fff" opacity=".8"/>'),
};

// A closed book in its cover colour, for the bookcase's buttons.
export const bookIcon = color => icon('0 0 24 24', `<path d="M5 3h12a2 2 0 0 1 2 2v15H7a2 2 0 0 1 -2 -2z" fill="${color}"/>
  <path d="M7 20a2 2 0 0 1 0 -3h12" fill="#fbf6ea" stroke="#d8ccb0" stroke-width=".6"/>
  <path d="M8 6h8M8 8h6" stroke="#e8c46a" stroke-width="1" opacity=".9"/><path d="M5 5v13" stroke="#000" stroke-width="1.2" opacity=".2"/>`);
