// Gilded Tide — card catalogue, suits and hand-drawn inline-SVG art.
// Every name, effect and picture here is original to this game.

export const SUITS = {
  sun:    { glyph: '☀', label: 'SUN',    hue: '#e8a81c' },
  moon:   { glyph: '☾', label: 'MOON',   hue: '#6a58c8' },
  tide:   { glyph: '≈', label: 'TIDE',   hue: '#159a9e' },
  anchor: { glyph: '⚓', label: 'ANCHOR', hue: '#c97b3d' },
};

// fx keys: dmg, shield, heal, draw, energy, rot (damage over time), weaken, self (life paid)
// Resonance: playing a card whose suit matches the previous card played this turn
// adds +2 to its main number (dmg / shield / heal / rot).
export const CARDS = {
  cutlass:   { name: 'Gilded Cutlass',    suit: 'sun',    cost: 1, type: 'STRIKE',  fx: { dmg: 4 } },
  volley:    { name: 'Sunflare Volley',   suit: 'sun',    cost: 2, type: 'STRIKE',  fx: { dmg: 4, draw: 1 } },
  aegis:     { name: 'Dawn Aegis',        suit: 'sun',    cost: 1, type: 'WARD',    fx: { shield: 6 } },
  sunrise:   { name: 'Second Sunrise',    suit: 'sun',    cost: 2, type: 'RESTORE', fx: { heal: 7 } },
  tempest:   { name: 'Gilded Tempest',    suit: 'sun',    cost: 4, type: 'STRIKE',  fx: { dmg: 11, heal: 4 } },
  dagger:    { name: 'Moonlit Dagger',    suit: 'moon',   cost: 1, type: 'STRIKE',  fx: { dmg: 3, draw: 1 } },
  veil:      { name: 'Eclipse Veil',      suit: 'moon',   cost: 2, type: 'WARD',    fx: { shield: 9, weaken: 3 } },
  tithe:     { name: "Night's Tithe",     suit: 'moon',   cost: 0, type: 'RITUAL',  fx: { energy: 2, self: 2 } },
  requiem:   { name: 'Crescent Requiem',  suit: 'moon',   cost: 3, type: 'STRIKE',  fx: { dmg: 9 } },
  brine:     { name: 'Brine Bolt',        suit: 'tide',   cost: 1, type: 'HEX',     fx: { dmg: 3, rot: 2 } },
  surge:     { name: 'Tidal Surge',       suit: 'tide',   cost: 2, type: 'STRIKE',  fx: { dmg: 7 } },
  current:   { name: 'Deep Current',      suit: 'tide',   cost: 1, type: 'RITUAL',  fx: { draw: 2 } },
  maelstrom: { name: 'Maelstrom Edict',   suit: 'tide',   cost: 3, type: 'HEX',     fx: { dmg: 7, rot: 3 } },
  slam:      { name: 'Anchor Slam',       suit: 'anchor', cost: 2, type: 'STRIKE',  fx: { dmg: 7 } },
  plating:   { name: 'Hull Plating',      suit: 'anchor', cost: 1, type: 'WARD',    fx: { shield: 7 } },
  salvage:   { name: 'Salvage Rites',     suit: 'anchor', cost: 1, type: 'RESTORE', fx: { heal: 4, draw: 1 } },
  leviathan: { name: "Leviathan's Due",   suit: 'anchor', cost: 4, type: 'STRIKE',  fx: { dmg: 13 } },
};

// The tidecaller's 28-card deck (id -> copies).
export const DECK_RECIPE = {
  cutlass: 3, volley: 2, aegis: 2, sunrise: 1, tempest: 1,
  dagger: 3, veil: 1, tithe: 2, requiem: 1,
  brine: 2, surge: 2, current: 2, maelstrom: 1,
  slam: 2, plating: 2, salvage: 1, leviathan: 1,
};

export function cardText(card, resonant = false) {
  const f = card.fx, b = resonant ? 2 : 0, parts = [];
  if (f.dmg) parts.push(`Deal <b>${f.dmg + b}</b> damage`);
  if (f.shield) parts.push(`Gain <b>${f.shield + b}</b> shield`);
  if (f.heal) parts.push(`Restore <b>${f.heal + b}</b> life`);
  if (f.rot) parts.push(`Apply <b>${f.rot + (f.dmg ? 0 : b)} Rot</b>`);
  if (f.weaken) parts.push(`Vex strikes for <b>${f.weaken} less</b>`);
  if (f.draw) parts.push(`Draw <b>${f.draw}</b> card${f.draw > 1 ? 's' : ''}`);
  if (f.energy) parts.push(`Gain <b>${f.energy}</b> energy`);
  if (f.self) parts.push(`Lose <b>${f.self}</b> life`);
  return parts.join('. ') + '.';
}

// ---- inline SVG card art: one little painted scene per card ----
const sky = (a, b) => `<defs><linearGradient id="g${a}" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${b[0]}"/><stop offset="1" stop-color="${b[1]}"/></linearGradient></defs>
  <rect width="140" height="84" fill="url(#g${a})"/>`;
const waves = (c, y = 58) => `<path d="M0 ${y} Q 18 ${y - 9} 35 ${y} T 70 ${y} T 105 ${y} T 140 ${y} V84 H0 Z" fill="${c}" opacity=".85"/>
  <path d="M0 ${y + 11} Q 18 ${y + 3} 35 ${y + 11} T 70 ${y + 11} T 105 ${y + 11} T 140 ${y + 11} V84 H0 Z" fill="${c}"/>`;
const sunDisc = (x, y, r, c = '#ffd95e') => Array.from({ length: 12 }, (_, i) => {
    const a = i * Math.PI / 6;
    return `<line x1="${x + Math.cos(a) * (r + 3)}" y1="${y + Math.sin(a) * (r + 3)}" x2="${x + Math.cos(a) * (r + 11)}" y2="${y + Math.sin(a) * (r + 11)}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
  }).join('') + `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * .68}" fill="#fff0b8"/>`;
const moonDisc = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f4efff"/>
  <circle cx="${x + r * .45}" cy="${y - r * .28}" r="${r * .86}" fill="#241a52" opacity=".92"/>`;
const stars = (n, seed) => Array.from({ length: n }, (_, i) => {
    const x = (seed * 37 + i * 53) % 136 + 2, y = (seed * 17 + i * 29) % 46 + 3;
    return `<circle cx="${x}" cy="${y}" r="${1 + (i % 3) * .6}" fill="#fff" opacity="${.5 + (i % 4) * .13}"/>`;
  }).join('');
const anchorShape = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round">
  <circle cx="0" cy="-24" r="7"/><line x1="0" y1="-17" x2="0" y2="26"/><line x1="-15" y1="-6" x2="15" y2="-6"/>
  <path d="M-24 8 Q-22 27 0 28 Q22 27 24 8"/><path d="M-24 8 l-3 -9 M-24 8 l10 -2 M24 8 l3 -9 M24 8 l-10 -2"/></g>`;
const blade = (x, y, rot, c = '#f7e3a1') => `<g transform="translate(${x} ${y}) rotate(${rot})">
  <path d="M0 -34 Q7 -8 3 16 L-3 16 Q-5 -10 0 -34Z" fill="${c}" stroke="#8a5c0d" stroke-width="1.4"/>
  <rect x="-11" y="16" width="22" height="5" rx="2.5" fill="#8a5c0d"/><rect x="-3" y="21" width="6" height="12" rx="3" fill="#5a3a10"/>
  <circle cx="0" cy="36" r="4" fill="#e8c56d"/></g>`;

const ART = {
  cutlass: () => sky('a', ['#7a3c10', '#2c1503']) + sunDisc(112, 22, 13) + blade(62, 42, 38) + waves('#123a4a', 66),
  volley: () => sky('b', ['#8a4a12', '#331a04']) + sunDisc(70, 34, 17) +
    [30, 52, 88, 110].map(x => `<line x1="${x}" y1="6" x2="${x - 8}" y2="52" stroke="#ffe9a8" stroke-width="3" stroke-linecap="round" opacity=".85"/>`).join('') + waves('#123a4a', 68),
  aegis: () => sky('c', ['#5a3a8a', '#1c1440']) + stars(10, 3) + sunDisc(70, 40, 15) +
    `<path d="M70 8 L104 20 V46 Q104 68 70 80 Q36 68 36 46 V20 Z" fill="none" stroke="#ffe9a8" stroke-width="4"/>`,
  sunrise: () => sky('d', ['#e88a4e', '#5a2a4a']) + sunDisc(70, 52, 19, '#ffb35e') + waves('#1a3a5a', 58),
  tempest: () => sky('e', ['#3a2a6a', '#120a30']) + sunDisc(70, 30, 14) +
    `<path d="M28 84 Q52 30 84 44 Q112 56 96 84Z" fill="#7fd4cc" opacity=".8"/><path d="M52 84 Q70 48 96 56 Q114 64 106 84Z" fill="#d2f4ef" opacity=".85"/>` + waves('#0d2c3e', 74),
  dagger: () => sky('f', ['#241a52', '#0d0830']) + stars(14, 5) + moonDisc(108, 24, 14) + blade(58, 44, -32, '#d9d2ff'),
  veil: () => sky('g', ['#1c1440', '#08041f']) + stars(16, 7) + moonDisc(70, 40, 24) +
    `<circle cx="70" cy="40" r="30" fill="none" stroke="#b9aef0" stroke-width="2" stroke-dasharray="5 6" opacity=".8"/>`,
  tithe: () => sky('h', ['#2c1c5a', '#0d0830']) + stars(12, 9) + moonDisc(36, 26, 13) +
    [58, 80, 102].map((x, i) => `<circle cx="${x}" cy="${52 - i * 8}" r="11" fill="#eec25e" stroke="#8a5c0d" stroke-width="2.5"/><text x="${x}" y="${57 - i * 8}" text-anchor="middle" font-size="13" font-weight="bold" fill="#7a5205">✦</text>`).join('') + waves('#141038', 72),
  requiem: () => sky('i', ['#120a38', '#05021a']) + stars(18, 11) + moonDisc(70, 38, 26) + blade(70, 52, 180, '#e6e2ff'),
  brine: () => sky('j', ['#0a4a52', '#03222c']) + waves('#159a9e', 40) + waves('#0d6a72', 58) +
    `<circle cx="70" cy="30" r="13" fill="#b8ec8a" opacity=".9"/><circle cx="64" cy="25" r="4" fill="#eaffd8"/>`,
  surge: () => sky('k', ['#0d5a6a', '#042a36']) +
    `<path d="M-4 84 Q10 18 62 12 Q118 6 104 52 Q96 76 70 66 Q92 44 70 32 Q38 16 26 84Z" fill="#2fb8b0"/>
     <path d="M26 84 Q40 34 74 30 Q96 28 92 50 Q88 66 72 60 Q86 46 72 40 Q50 32 44 84Z" fill="#a8ece4"/>` + waves('#073a44', 76),
  current: () => sky('l', ['#073a4e', '#021a26']) + waves('#159a9e', 30) + waves('#0d7a86', 50) + waves('#09525e', 68) +
    [34, 70, 106].map(x => `<circle cx="${x}" cy="${18 + (x % 3) * 6}" r="4" fill="none" stroke="#c8f4ee" stroke-width="1.6"/>`).join(''),
  maelstrom: () => sky('m', ['#062a3e', '#02121e']) +
    [34, 25, 16, 8].map((r, i) => `<ellipse cx="70" cy="46" rx="${r * 1.7}" ry="${r * .62}" fill="none" stroke="${['#2fb8b0', '#7fd4cc', '#a8ece4', '#eafffb'][i]}" stroke-width="4" stroke-dasharray="${14 + i * 7} 9"/>`).join('') + stars(8, 13),
  slam: () => sky('n', ['#6a3a14', '#2c1503']) + sunDisc(26, 20, 10) + anchorShape(74, 42, 1.05, '#f0c98a') + waves('#123a4a', 70),
  plating: () => sky('o', ['#4a2c12', '#1f1004']) +
    [0, 1, 2].map(r => [0, 1, 2, 3].map(c => `<rect x="${8 + c * 33 + (r % 2) * 8}" y="${10 + r * 24}" width="30" height="21" rx="4" fill="${['#c97b3d', '#b56a30', '#d98d4a'][(r + c) % 3]}" stroke="#5a3410" stroke-width="2"/>`).join('')).join('') +
    anchorShape(70, 44, .62, '#ffe3c2'),
  salvage: () => sky('p', ['#0d4a5a', '#04222e']) + sunDisc(112, 20, 11) +
    `<rect x="42" y="42" width="56" height="34" rx="5" fill="#7a4a1c" stroke="#3a2208" stroke-width="2.5"/>
     <path d="M42 52 Q70 34 98 52" fill="#96601f" stroke="#3a2208" stroke-width="2.5"/>
     <circle cx="70" cy="58" r="6" fill="#eec25e" stroke="#8a5c0d" stroke-width="2"/>` + waves('#0d6a72', 74),
  leviathan: () => sky('q', ['#08303e', '#02141e']) + moonDisc(116, 20, 11) +
    `<path d="M6 84 Q14 30 52 26 Q78 23 84 44 L104 30 Q98 58 76 62 Q40 68 34 84Z" fill="#14586a"/>
     <path d="M84 44 L104 30 L96 52Z" fill="#0d4254"/><circle cx="66" cy="40" r="4.5" fill="#ffd95e"/>
     <path d="M78 54 l5 8 5 -8 5 8" stroke="#eafffb" stroke-width="2.6" fill="none"/>` + waves('#0d6a72', 76),
};

export function cardArt(id) {
  return `<svg viewBox="0 0 140 84" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(ART[id] || ART.surge)()}</svg>`;
}

// ---- portraits: the tidecaller (you) and Admiral Vex ----
export function heroPortrait() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs><linearGradient id="hp" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2fb8b0"/><stop offset="1" stop-color="#07304a"/></linearGradient></defs>
    <rect width="100" height="100" fill="url(#hp)"/>${sunDisc(78, 22, 10)}
    <path d="M0 100 Q8 62 50 60 Q92 62 100 100Z" fill="#0a4a52"/>
    <path d="M28 100 Q34 72 50 70 Q66 72 72 100Z" fill="#e8b64c"/>
    <circle cx="50" cy="46" r="17" fill="#f2c79b"/>
    <path d="M31 46 Q30 22 50 20 Q70 22 69 46 Q66 32 50 31 Q34 32 31 46Z" fill="#123a4a"/>
    <path d="M33 40 Q50 26 67 40 L67 34 Q50 20 33 34Z" fill="#e8c56d"/>
    <circle cx="44" cy="47" r="2.2" fill="#12303e"/><circle cx="56" cy="47" r="2.2" fill="#12303e"/>
    <path d="M44 56 Q50 60 56 56" stroke="#a85a3a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <circle cx="50" cy="78" r="6" fill="#7fd4cc" stroke="#e8c56d" stroke-width="2.4"/>
    <path d="M0 92 Q16 84 33 92 T66 92 T100 92 V100 H0Z" fill="#159a9e" opacity=".8"/></svg>`;
}

export function rivalPortrait() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs><linearGradient id="rp" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a2a6a"/><stop offset="1" stop-color="#0d0830"/></linearGradient></defs>
    <rect width="100" height="100" fill="url(#rp)"/>${stars(14, 21)}${moonDisc(20, 20, 10)}
    <path d="M0 100 Q10 60 50 58 Q90 60 100 100Z" fill="#241a52"/>
    <path d="M36 100 L50 70 L64 100Z" fill="#b9aef0"/>
    <circle cx="50" cy="45" r="16" fill="#d9c8b0"/>
    <path d="M28 40 Q50 14 72 40 L78 46 Q50 34 22 46Z" fill="#170f38"/>
    <path d="M34 38 Q50 20 66 38 L64 30 Q50 18 36 30Z" fill="#2c1c5a"/>
    <circle cx="50" cy="29" r="4.5" fill="#e8c56d"/>
    <path d="M38 44 l9 3 M62 44 l-9 3" stroke="#170f38" stroke-width="3" stroke-linecap="round"/>
    <circle cx="44" cy="50" r="2.2" fill="#7a1a2a"/><circle cx="56" cy="50" r="2.2" fill="#7a1a2a"/>
    <path d="M36 62 Q50 84 64 62 Q58 92 50 94 Q42 92 36 62Z" fill="#8a94a8"/>
    <path d="M0 94 Q16 86 33 94 T66 94 T100 94 V100 H0Z" fill="#241a52" opacity=".9"/></svg>`;
}
