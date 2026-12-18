// Gilded Tide — Duel of the Sunken Court.
// A complete original card duel: you, the tidecaller, against Admiral Vex,
// keeper of the Drowned Vault. Play cards with energy, chain matching suits
// for Resonance, read Vex's telegraphed intent, and sink him before he sinks you.
import { CARDS, DECK_RECIPE, SUITS, cardText, cardArt, heroPortrait, rivalPortrait } from './cards.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = (s, r = document) => r.querySelector(s);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
if (SHOT) document.body.classList.add('shot');

// Seeded RNG so ?seed= replays the same shuffle; normal play is unseeded.
let rngState = (parseInt(params.get('seed') || '0', 10) >>> 0) || (Math.random() * 2 ** 31) >>> 0;
function rnd() { rngState |= 0; rngState = (rngState + 0x6D2B79F5) | 0; let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = arr => arr[Math.floor(rnd() * arr.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const wait = ms => new Promise(r => setTimeout(r, SHOT ? 0 : ms));
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const DIFFS = {
  calm:    { label: 'Calm Seas', rivalHp: 46, dmgMod: -2 },
  duel:    { label: 'The Duel',  rivalHp: 58, dmgMod: 0 },
  tempest: { label: 'Tempest',   rivalHp: 68, dmgMod: 2 },
};

let S = null;          // game state
let screen = 'title';  // title | battle | victory | defeat
let difficulty = 'duel';
let helpOpen = false;
let focusIdx = -1;

function newGame(diff = difficulty) {
  const d = DIFFS[diff];
  const deck = shuffle(Object.entries(DECK_RECIPE).flatMap(([id, n]) => Array(n).fill(id)));
  S = {
    diff, turn: 1, busy: false, over: false,
    hero:  { hp: 30, maxHp: 30, shield: 0, rot: 0 },
    rival: { hp: d.rivalHp, maxHp: d.rivalHp, shield: 0, rot: 0, weaken: 0, handCount: 5 },
    deck, hand: [], discard: [], played: [], lastSuit: null,
    energy: 3, maxEnergy: 3, intent: null, log: [],
    stats: { cards: 0, dealt: 0, taken: 0, healed: 0, chain: 0, bestChain: 0 },
  };
  drawCards(5, true);
  S.intent = rollIntent();
  log(`The duel begins. Vex guards <b>${d.rivalHp} life</b> — sink him first.`);
  screen = 'battle'; focusIdx = -1;
}

function log(html) { S.log.unshift(html); S.log = S.log.slice(0, 5); }

function drawCards(n, silent = false) {
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (!S.deck.length) { if (!S.discard.length) break; S.deck = shuffle(S.discard); S.discard = []; log('The discard pile is <b>reshuffled</b> into your deck.'); }
    const id = S.deck.pop();
    if (S.hand.length >= 8) { S.discard.push(id); log(`Hand full — <b>${CARDS[id].name}</b> drifts to discard.`); }
    else { S.hand.push(id); drawn++; }
  }
  if (drawn && !silent) sfx.draw();
  return drawn;
}

// Vex telegraphs his next move; the tide makes him hit harder as turns pass.
function rollIntent() {
  const scale = Math.floor((S.turn - 1) / 2) + DIFFS[S.diff].dmgMod;
  const pool = [
    { kind: 'attack', w: 34, amount: ri(8, 12) + scale, name: 'Broadside' },
    { kind: 'heavy',  w: 16, amount: ri(15, 19) + scale, name: 'Keelbreaker' },
    { kind: 'double', w: 14, amount: ri(5, 7) + Math.max(0, scale), name: 'Twin Pistols' },
    { kind: 'shield', w: 16, amount: ri(7, 10), name: 'Iron Bulwark' },
    { kind: 'rot',    w: 12, amount: ri(2, 3), name: 'Bilge Hex' },
    { kind: 'heal',   w: S.rival.hp < S.rival.maxHp - 5 ? 10 : 0, amount: ri(5, 8), name: 'Rum & Resolve' },
  ].filter(p => p.w > 0);
  let roll = rnd() * pool.reduce((a, p) => a + p.w, 0);
  for (const p of pool) { roll -= p.w; if (roll <= 0) return p; }
  return pool[0];
}

function intentText(it) {
  const weak = S.rival.weaken;
  const atk = n => Math.max(1, n - weak);
  switch (it.kind) {
    case 'attack': return `Strikes you for <b>${atk(it.amount)}</b> damage${weak ? ` (weakened from ${it.amount})` : ''}. Shield up or finish him.`;
    case 'heavy':  return `A crushing blow for <b>${atk(it.amount)}</b> damage${weak ? ` (weakened from ${it.amount})` : ''}. Brace yourself!`;
    case 'double': return `Fires twice for <b>${atk(it.amount)}</b> damage each. Shield eats both shots.`;
    case 'shield': return `Raises <b>${it.amount} shield</b>. Strike now, before the wall goes up.`;
    case 'rot':    return `Curses you with <b>${it.amount} Rot</b> — it gnaws at each turn's start.`;
    case 'heal':   return `Drinks deep and restores <b>${it.amount} life</b>. Press the attack!`;
  }
  return '';
}

// Damage through shield; returns life actually lost.
function dealDamage(target, amount) {
  const absorbed = Math.min(target.shield, amount);
  target.shield -= absorbed;
  const through = amount - absorbed;
  target.hp = Math.max(0, target.hp - through);
  return { absorbed, through };
}

function floatNum(text, cls, x, y) {
  if (SHOT) return;
  const el = document.createElement('div');
  el.className = `float-num ${cls}`; el.textContent = text;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  $('#fx').appendChild(el);
  setTimeout(() => el.remove(), 1200);
}
const RIVAL_POS = [196, 118], HERO_POS = [196, 452];

function banner(text) {
  if (SHOT) return;
  const b = $('#banner');
  b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}

function checkEnd() {
  if (S.rival.hp <= 0) { endGame(true); return true; }
  if (S.hero.hp <= 0) { endGame(false); return true; }
  return false;
}

function endGame(won) {
  S.over = true; S.busy = false;
  screen = won ? 'victory' : 'defeat';
  if (won) sfx.win(); else sfx.lose();
  render();
}

async function playCard(idx, el) {
  if (screen !== 'battle' || S.busy || S.over) return;
  const id = S.hand[idx], card = CARDS[id];
  if (!card || card.cost > S.energy) { sfx.hurt(); return; }
  S.busy = true;
  const resonant = S.lastSuit === card.suit;
  // Fly a clone of the card to the table before the state changes.
  if (el && !SHOT) {
    const stage = $('#stage').getBoundingClientRect(), scale = stage.width / 1280;
    const r = el.getBoundingClientRect();
    const clone = el.cloneNode(true);
    clone.classList.add('fly-card'); clone.classList.remove('focused');
    clone.style.cssText = `left:${(r.left - stage.left) / scale}px;top:${(r.top - stage.top) / scale}px;transform:rotate(0deg);margin:0;`;
    $('#stage').appendChild(clone);
    requestAnimationFrame(() => {
      clone.style.left = `${640 - 59 + (S.played.length - 1) * 132}px`;
      clone.style.top = '230px'; clone.style.width = '118px'; clone.style.height = '166px';
    });
    sfx.play();
    await wait(400);
    clone.remove();
  }
  S.hand.splice(idx, 1);
  S.energy -= card.cost;
  S.played.push(id);
  S.stats.cards++;
  const f = card.fx, b = resonant ? 2 : 0;
  if (resonant) { S.stats.chain++; S.stats.bestChain = Math.max(S.stats.bestChain, S.stats.chain); sfx.resonate(); }
  else S.stats.chain = 0;
  S.lastSuit = card.suit;
  const notes = [];
  if (f.dmg) {
    const { absorbed, through } = dealDamage(S.rival, f.dmg + b);
    S.stats.dealt += through;
    floatNum(through > 0 ? `-${through}` : 'BLOCKED', 'dmg', ...RIVAL_POS);
    if (f.dmg + b >= 11) sfx.bigHit(); else sfx.hit();
    notes.push(`<b>${card.name}</b> hits Vex for <span class="bad">${through}</span>${absorbed ? ` (${absorbed} shielded)` : ''}`);
  }
  if (f.rot) { S.rival.rot += f.rot; floatNum(`+${f.rot} ROT`, 'rot', RIVAL_POS[0] + 90, RIVAL_POS[1] + 40); sfx.rot(); notes.push(`Vex gains <span class="bad">${f.rot} Rot</span>`); }
  if (f.shield) { S.hero.shield += f.shield + b; floatNum(`+${f.shield + b} 🛡`, 'shield', ...HERO_POS); sfx.shield(); notes.push(`You gain <span class="good">${f.shield + b} shield</span>`); }
  if (f.heal) {
    const healed = Math.min(S.hero.maxHp - S.hero.hp, f.heal + b);
    S.hero.hp += healed; S.stats.healed += healed;
    floatNum(`+${healed}`, 'heal', ...HERO_POS); sfx.heal();
    notes.push(`You restore <span class="good">${healed} life</span>`);
  }
  if (f.weaken) { S.rival.weaken += f.weaken; notes.push(`Vex is weakened by <b>${f.weaken}</b>`); }
  if (f.energy) { S.energy += f.energy; sfx.energy(); notes.push(`+<b>${f.energy}</b> energy`); }
  if (f.self) { S.hero.hp = Math.max(0, S.hero.hp - f.self); floatNum(`-${f.self}`, 'dmg', ...HERO_POS); notes.push(`The tithe costs you <span class="bad">${f.self} life</span>`); }
  if (f.draw) { const n = drawCards(f.draw); if (n) notes.push(`Drew <b>${n}</b>`); }
  log(notes.join(' · ') + (resonant ? ' — <b>Resonance!</b>' : '') + '.');
  focusIdx = -1;
  render();
  if (f.dmg) shakeFighter('.fighter.rival');
  S.busy = false;
  checkEnd();
}

function shakeFighter(sel) {
  const el = $(sel); if (!el || SHOT) return;
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
}

async function endTurn() {
  if (screen !== 'battle' || S.busy || S.over) return;
  S.busy = true;
  S.discard.push(...S.played); S.played = []; S.lastSuit = null; S.stats.chain = 0;
  banner("VEX'S TURN"); sfx.turn(); render();
  await wait(750);
  // Rot gnaws Vex first; his old shield crumbles.
  S.rival.shield = 0;
  if (S.rival.rot > 0) {
    S.rival.hp = Math.max(0, S.rival.hp - S.rival.rot);
    floatNum(`-${S.rival.rot} ROT`, 'rot', ...RIVAL_POS); sfx.rot();
    log(`Rot gnaws Vex for <span class="bad">${S.rival.rot}</span>.`);
    render(); await wait(650);
    if (checkEnd()) return;
  }
  const it = S.intent;
  S.rival.handCount = Math.max(3, S.rival.handCount - 1);
  if (it.kind === 'attack' || it.kind === 'heavy' || it.kind === 'double') {
    const shots = it.kind === 'double' ? 2 : 1;
    for (let i = 0; i < shots; i++) {
      const amount = Math.max(1, it.amount - S.rival.weaken);
      const { absorbed, through } = dealDamage(S.hero, amount);
      S.stats.taken += through;
      floatNum(through > 0 ? `-${through}` : 'BLOCKED', 'dmg', ...HERO_POS);
      if (it.kind === 'heavy') sfx.bigHit(); else sfx.hit();
      log(`<b>${it.name}</b> — Vex hits you for <span class="bad">${through}</span>${absorbed ? ` (${absorbed} shielded)` : ''}.`);
      render(); shakeFighter('.fighter.hero');
      await wait(620);
      if (checkEnd()) return;
    }
  } else if (it.kind === 'shield') {
    S.rival.shield += it.amount; floatNum(`+${it.amount} 🛡`, 'shield', ...RIVAL_POS); sfx.shield();
    log(`<b>${it.name}</b> — Vex raises <span class="bad">${it.amount} shield</span>.`);
    render(); await wait(600);
  } else if (it.kind === 'heal') {
    const healed = Math.min(S.rival.maxHp - S.rival.hp, it.amount);
    S.rival.hp += healed; floatNum(`+${healed}`, 'heal', ...RIVAL_POS); sfx.heal();
    log(`<b>${it.name}</b> — Vex restores <span class="bad">${healed} life</span>.`);
    render(); await wait(600);
  } else if (it.kind === 'rot') {
    S.hero.rot += it.amount; floatNum(`+${it.amount} ROT`, 'rot', HERO_POS[0] + 90, HERO_POS[1] + 40); sfx.rot();
    log(`<b>${it.name}</b> — you gain <span class="bad">${it.amount} Rot</span>.`);
    render(); await wait(600);
  }
  S.rival.weaken = 0;
  S.rival.handCount = Math.min(6, S.rival.handCount + ri(1, 2));
  // Your turn: shield fades, rot gnaws, energy refills and grows, draw two.
  S.turn++;
  S.hero.shield = 0;
  if (S.hero.rot > 0) {
    S.hero.hp = Math.max(0, S.hero.hp - S.hero.rot);
    floatNum(`-${S.hero.rot} ROT`, 'rot', ...HERO_POS); sfx.rot();
    log(`Rot gnaws you for <span class="bad">${S.hero.rot}</span>.`);
    if (checkEnd()) return;
  }
  S.maxEnergy = Math.min(3 + S.turn - 1, 8);
  S.energy = S.maxEnergy;
  drawCards(2);
  S.intent = rollIntent();
  banner(`YOUR TURN · ${S.turn}`); sfx.turn();
  log(`Turn <b>${S.turn}</b> — ${S.energy} energy. Vex readies <b>${S.intent.name}</b>.`);
  S.busy = false; focusIdx = -1;
  render();
}

// ---------- rendering ----------
function cardHTML(id, { hotkey = null, playable = true, resonant = false, focused = false } = {}) {
  const c = CARDS[id], suit = SUITS[c.suit];
  return `<div class="card ${c.suit}${playable ? ' playable' : ' unplayable'}${resonant ? ' resonant' : ''}${focused ? ' focused' : ''}"
      data-card="${id}" role="button" aria-label="${esc(c.name)}, cost ${c.cost}. ${esc(cardText(c, resonant).replace(/<[^>]+>/g, ''))}">
    <div class="cost">${c.cost}</div><div class="suit" title="${suit.label}">${suit.glyph}</div>
    ${hotkey !== null ? `<div class="hotkey">${hotkey}</div>` : ''}
    <div class="cname">${esc(c.name)}</div>
    <div class="art">${cardArt(id)}</div>
    <div class="ctype">${suit.glyph} ${suit.label} · ${c.type}</div>
    <div class="ctext">${cardText(c, resonant)}</div>
    ${resonant ? '<div class="res-tag">✦ RESONANCE +2</div>' : ''}
  </div>`;
}

function fighterHTML(who) {
  const f = S[who], isHero = who === 'hero';
  const pct = Math.max(0, Math.round(f.hp / f.maxHp * 100));
  const badges = [
    f.shield > 0 ? `<span class="badge shield">🛡 ${f.shield} shield</span>` : '',
    f.rot > 0 ? `<span class="badge rot">☣ ${f.rot} rot</span>` : '',
    !isHero && S.rival.weaken > 0 ? `<span class="badge weak">▼ weakened ${S.rival.weaken}</span>` : '',
  ].join('');
  return `<div class="fighter ${isHero ? 'hero' : 'rival'}">
    <div class="plate panel">
      <div class="portrait">${isHero ? heroPortrait() : rivalPortrait()}</div>
      <div class="who">
        <div class="name">${isHero ? 'You, the Tidecaller' : 'Admiral Vex'}</div>
        <div class="role">${isHero ? 'CHALLENGER OF THE SUNKEN COURT' : 'KEEPER OF THE DROWNED VAULT'}</div>
        <div class="life-row"><span class="life-heart">♥</span>
          <div class="life-bar"><div class="life-fill${isHero ? ' hero-fill' : ''}" style="width:${pct}%"></div></div>
          <span class="life-num">${f.hp} / ${f.maxHp}</span></div>
        <div class="badges">${badges}</div>
      </div>
    </div></div>`;
}

function battleHTML() {
  const n = S.hand.length, mid = (n - 1) / 2;
  const hand = S.hand.map((id, i) => {
    const c = CARDS[id], off = i - mid;
    const fan = `rotate(${(off * 4.6).toFixed(1)}deg) translate(${Math.round(off * 97)}px, ${Math.round(Math.abs(off) * Math.abs(off) * 5)}px)`;
    return `<div class="hand-slot" style="--fan:${fan};z-index:${10 + i}" data-idx="${i}">${
      cardHTML(id, { hotkey: i + 1, playable: c.cost <= S.energy && !S.busy, resonant: S.lastSuit === c.suit && c.cost <= S.energy, focused: i === focusIdx })}</div>`;
  }).join('');
  const rivalBacks = Array.from({ length: S.rival.handCount }, (_, i) => {
    const off = i - (S.rival.handCount - 1) / 2;
    return `<div class="card-back" style="transform:rotate(${(off * -4).toFixed(1)}deg) translate(${Math.round(off * 62)}px, ${Math.round(Math.abs(off) * 5)}px);z-index:${i}"></div>`;
  }).join('');
  const played = S.played.slice(-4).map(id => cardHTML(id)).join('');
  const pips = Array.from({ length: S.maxEnergy }, (_, i) => `<span class="pip${i < S.energy ? ' on' : ''}"></span>`).join('');
  const resonance = S.lastSuit
    ? `Resonance: play another <b>${SUITS[S.lastSuit].glyph} ${SUITS[S.lastSuit].label}</b> card for <b>+2</b>`
    : 'Chain matching suits for <b>Resonance +2</b>';
  return `<div class="battle">
    <div class="topbar">
      <div class="brand">GILDED TIDE <span>DUEL OF THE SUNKEN COURT</span></div>
      <div class="tools">
        <button class="icon-btn" id="btn-help" title="How to play (H)">?</button>
        <button class="icon-btn" id="btn-mute" title="Sound on/off (M)">${isMuted() ? '🔇' : '🔊'}</button>
        <button class="icon-btn" id="btn-restart" title="Restart duel (R)">↻</button>
      </div>
    </div>
    ${fighterHTML('rival')}
    <div class="rival-hand">${rivalBacks}</div>
    <div class="hand-count">VEX HOLDS ${S.rival.handCount} CARDS</div>
    <div class="intent panel">
      <div class="k">⚠ VEX INTENDS</div>
      <div class="what">${esc(S.intent.name)}</div>
      <div class="detail">${intentText(S.intent)}</div>
    </div>
    <div class="turn-chip panel"><div class="k">TURN</div><div class="v">${S.turn}</div>
      <div class="round">${DIFFS[S.diff].label}</div></div>
    <div class="log panel"><div class="k">DUEL LOG</div><ul>${S.log.map(l => `<li>${l}</li>`).join('')}</ul></div>
    <div class="table"></div>
    <div class="played-zone">${played}</div>
    ${S.played.length ? '<div class="zone-label">PLAYED THIS TURN</div>' : ''}
    ${fighterHTML('hero')}
    <div class="pile deck"><div class="stack"><div class="card-back"></div><div class="card-back s2"></div><div class="card-back s3"></div></div>
      <div class="lbl">DECK</div><div class="cnt">${S.deck.length}</div></div>
    <div class="pile discard"><div class="stack">${S.discard.length ? cardHTML(S.discard[S.discard.length - 1]) : '<div class="card-back" style="opacity:.25"></div>'}</div>
      <div class="lbl">DISCARD</div><div class="cnt">${S.discard.length}</div></div>
    <div class="hand">${hand}</div>
    <div class="hud">
      <div class="energy panel"><div class="coin">✦</div>
        <div><div class="ek">ENERGY</div><div class="pips">${pips}</div></div>
        <div class="enum">${S.energy}/${S.maxEnergy}</div></div>
      <div class="resonance panel">${resonance}</div>
      <button class="btn" id="end-turn" ${S.busy ? 'disabled' : ''}>END TURN ⏎</button>
    </div>
  </div>`;
}

function titleHTML() {
  const fanIds = ['dagger', 'cutlass', 'leviathan', 'surge', 'veil'];
  const fan = fanIds.map((id, i) => {
    const off = i - 2;
    return `<div style="position:absolute;left:50%;top:8px;margin-left:-79px;transform:rotate(${off * 9}deg) translate(${off * 122}px, ${Math.abs(off) * 11}px) scale(.8);z-index:${5 - Math.abs(off)}">${cardHTML(id)}</div>`;
  }).join('');
  return `<div class="center-screen">
    <div class="title-kicker">THE SUNKEN COURT PRESENTS</div>
    <h1 class="title-main">GILDED TIDE</h1>
    <div class="title-sub serif">— Duel of the Sunken Court —</div>
    <div class="title-rule"></div>
    <div class="title-fan">${fan}</div>
    <p class="title-blurb">Admiral Vex hoards the Drowned Vault's gold. Duel him card by card: spend <b>energy</b>,
      chain matching <b>suits</b> for Resonance, read his telegraphed <b>intent</b>, and sink his life to zero before he sinks yours.</p>
    <div class="title-row">
      <div class="diff">${Object.entries(DIFFS).map(([k, d]) =>
        `<button data-diff="${k}" class="${difficulty === k ? 'on' : ''}">${d.label}</button>`).join('')}</div>
      <button class="btn" id="btn-start">⚔ BEGIN THE DUEL</button>
      <button class="btn ghost" id="btn-help">How to play</button>
    </div>
    <div class="keys-hint">Mouse or <kbd>1</kbd>–<kbd>8</kbd> play a card · <kbd>Space</kbd> end turn · <kbd>←</kbd><kbd>→</kbd> + <kbd>Enter</kbd> choose · <kbd>R</kbd> restart · <kbd>H</kbd> help · <kbd>M</kbd> mute</div>
  </div>`;
}

function endHTML(won) {
  const st = S.stats;
  const stats = [
    [S.turn, 'TURNS'], [st.cards, 'CARDS PLAYED'], [st.dealt, 'DAMAGE DEALT'],
    [st.bestChain, 'BEST RESONANCE CHAIN'], [won ? S.hero.hp : S.rival.hp, won ? 'LIFE REMAINING' : "VEX'S LIFE LEFT"],
  ].map(([v, k]) => `<div class="stat panel"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  return `<div class="center-screen">
    <div class="end-medal">${won ? '✦ THE VAULT IS YOURS ✦' : '✦ THE TIDE TAKES ANOTHER ✦'}</div>
    <h1 class="end-title ${won ? 'win' : 'lose'}">${won ? 'VICTORY!' : 'DEFEAT'}</h1>
    <p class="end-quote">${won
      ? `Admiral Vex sinks beneath the gilded waves on turn ${S.turn}. The Drowned Vault opens, and its gold catches the light at last.`
      : `Your cards scatter across the court floor as Vex laughs from the deep. The vault stays drowned — this time.`}</p>
    <div class="end-stats">${stats}</div>
    <div class="end-row">
      <button class="btn" id="btn-again">↻ DUEL AGAIN</button>
      <button class="btn ghost" id="btn-title">Back to title</button>
    </div>
    <div class="keys-hint">Press <kbd>R</kbd> or <kbd>Space</kbd> to duel again</div>
  </div>`;
}

function helpHTML() {
  return `<div class="help-overlay"><div class="help-box panel">
    <h2 class="serif">How to play</h2>
    <ul>
      <li><b>Goal:</b> reduce Admiral Vex's life to <b>0</b> before he reduces yours. You start with 30 life.</li>
      <li><b>Energy:</b> cards cost energy (teal coin, top-left). You refill each turn and gain +1 maximum, up to 8. Unspent energy is lost.</li>
      <li><b>Suits &amp; Resonance:</b> Sun ☀, Moon ☾, Tide ≈, Anchor ⚓. Playing a card whose suit matches the previous card this turn grants <b>Resonance: +2</b> to its damage, shield or healing.</li>
      <li><b>Shield 🛡</b> absorbs damage, then fades at the start of your next turn. <b>Rot ☣</b> deals its value in damage at the start of the victim's turn, every turn.</li>
      <li><b>Intent:</b> Vex always telegraphs his next move (top-right). Shield before a Keelbreaker, strike before he walls up or heals. The tide strengthens him every 3 turns.</li>
      <li><b>Hand:</b> draw 2 cards each turn, hold up to 8. When the deck runs out, the discard pile is reshuffled.</li>
      <li><b>Controls:</b> click a card or press <kbd>1</kbd>–<kbd>8</kbd>; <kbd>Space</kbd> ends your turn; <kbd>R</kbd> restarts; <kbd>M</kbd> mutes.</li>
    </ul>
    <button class="btn" id="btn-close-help">Back to the duel</button>
  </div></div>`;
}

function render() {
  const html = screen === 'title' ? titleHTML()
    : screen === 'battle' ? battleHTML()
    : endHTML(screen === 'victory');
  $('#screen').innerHTML = html + (helpOpen ? helpHTML() : '');
  const status = screen === 'battle' && S
    ? `Turn ${S.turn}. Your life ${S.hero.hp}, Vex's life ${S.rival.hp}, energy ${S.energy} of ${S.maxEnergy}. Vex intends ${S.intent.name}.`
    : screen === 'title' ? 'Gilded Tide title screen.' : `Duel over: ${screen}.`;
  $('#status').textContent = status;
  bind();
}

function bind() {
  const on = (sel, fn) => { const el = $(sel); if (el) el.addEventListener('click', fn); };
  on('#btn-start', () => { sfx.click(); newGame(); banner('YOUR TURN · 1'); render(); });
  on('#btn-again', () => { sfx.click(); newGame(); render(); });
  on('#btn-title', () => { screen = 'title'; render(); });
  on('#btn-help', () => { helpOpen = true; sfx.click(); render(); });
  on('#btn-close-help', () => { helpOpen = false; render(); });
  on('#btn-mute', () => { setMuted(!isMuted()); render(); });
  on('#btn-restart', () => { newGame(); render(); });
  on('#end-turn', () => endTurn());
  document.querySelectorAll('[data-diff]').forEach(el =>
    el.addEventListener('click', () => { difficulty = el.dataset.diff; sfx.click(); render(); }));
  document.querySelectorAll('.hand-slot').forEach(slot => {
    const idx = Number(slot.dataset.idx);
    slot.addEventListener('click', () => playCard(idx, slot.querySelector('.card')));
    slot.addEventListener('mouseenter', () => { if (focusIdx !== idx) { focusIdx = idx; } });
  });
  const overlay = $('.help-overlay');
  if (overlay) overlay.addEventListener('click', e => { if (e.target === overlay) { helpOpen = false; render(); } });
}

document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'm') { setMuted(!isMuted()); render(); return; }
  if (k === 'h') { helpOpen = !helpOpen; render(); return; }
  if (helpOpen) { if (k === 'escape' || k === 'enter' || k === ' ') { helpOpen = false; render(); } return; }
  if (screen === 'title') {
    if (k === 'enter' || k === ' ') { e.preventDefault(); newGame(); render(); }
    return;
  }
  if (screen === 'victory' || screen === 'defeat') {
    if (k === 'r' || k === 'enter' || k === ' ') { e.preventDefault(); newGame(); render(); }
    return;
  }
  if (k === 'r') { newGame(); render(); return; }
  if (S.busy) return;
  if (/^[1-8]$/.test(k)) {
    const idx = Number(k) - 1;
    const slot = document.querySelector(`.hand-slot[data-idx="${idx}"] .card`);
    if (slot) playCard(idx, slot);
  } else if (k === ' ') { e.preventDefault(); endTurn(); }
  else if (k === 'arrowright' || k === 'arrowleft') {
    e.preventDefault();
    const n = S.hand.length; if (!n) return;
    focusIdx = focusIdx < 0 ? 0 : (focusIdx + (k === 'arrowright' ? 1 : -1) + n) % n;
    render();
  } else if (k === 'enter') {
    e.preventDefault();
    if (focusIdx >= 0 && focusIdx < S.hand.length) {
      const slot = document.querySelector(`.hand-slot[data-idx="${focusIdx}"] .card`);
      playCard(focusIdx, slot);
    } else endTurn();
  }
});

// ---------- stage scaling + bubbles ----------
function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  $('#stage').style.transform = `scale(${s})`;
}
addEventListener('resize', fit); fit();
$('#bubbles').innerHTML = Array.from({ length: 20 }, (_, i) => {
  const size = 4 + (i * 7) % 16;
  return `<i style="left:${(i * 61) % 1240 + 14}px;width:${size}px;height:${size}px;animation-duration:${9 + (i * 13) % 11}s;animation-delay:-${(i * 7) % 12}s"></i>`;
}).join('');

// ---------- deterministic screenshot staging (real state, real rendering) ----------
function stageShot(name) {
  if (name === 'title') { screen = 'title'; render(); return; }
  newGame('duel');
  if (name === 'battle') {
    S.turn = 4; S.maxEnergy = 6; S.energy = 3;
    S.hero = { hp: 23, maxHp: 30, shield: 6, rot: 0 };
    S.rival = { hp: 34, maxHp: 58, shield: 4, rot: 3, weaken: 0, handCount: 5 };
    S.hand = ['cutlass', 'aegis', 'surge', 'dagger', 'current', 'leviathan'];
    S.played = ['volley', 'brine'];
    S.lastSuit = 'tide';
    S.deck = S.deck.slice(0, 14);
    S.discard = ['plating', 'slam', 'tithe', 'salvage'];
    S.intent = { kind: 'heavy', amount: 14, name: 'Keelbreaker' };
    S.stats = { cards: 9, dealt: 21, taken: 13, healed: 4, chain: 1, bestChain: 2 };
    S.log = [
      '<b>Brine Bolt</b> hits Vex for <span class="bad">3</span> · Vex gains <span class="bad">2 Rot</span>.',
      '<b>Sunflare Volley</b> hits Vex for <span class="bad">4</span> · Drew <b>1</b>.',
      'Turn <b>4</b> — 6 energy. Vex readies <b>Keelbreaker</b>.',
      '<b>Broadside</b> — Vex hits you for <span class="bad">7</span> (3 shielded).',
      'Rot gnaws Vex for <span class="bad">3</span>.',
    ];
    screen = 'battle';
  } else if (name === 'victory' || name === 'defeat') {
    const won = name === 'victory';
    S.turn = won ? 13 : 14;
    S.hero.hp = won ? 14 : 0;
    S.rival.hp = won ? 0 : 9;
    S.stats = { cards: won ? 34 : 33, dealt: won ? 66 : 49, taken: won ? 41 : 52, healed: 11, chain: 0, bestChain: 4 };
    S.over = true;
    screen = name;
  }
  render();
}

if (SHOT) stageShot(SHOT); else render();

// Exposed for automated playtests (read-only state + the same actions the UI calls).
window.__game = { get state() { return S; }, get screen() { return screen; }, newGame, playCard, endTurn, render };
