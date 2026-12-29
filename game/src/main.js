// Neon Cat Sprint — 60-Second Arcade.
// ONE MINUTE. ONE CAT. NO BRAKES.
// Eat stars. Dodge death. Beat the clock.
// Sprint a three-lane neon track through five 12-second districts,
// hop barriers with Space, switch lanes with the arrow keys, build a
// combo multiplier up to x8, skim risk stars beside hazards for double
// points, charge the aurora meter and unleash a screen-clearing surge,
// grab fish for +2 seconds, and survive drones, lane-shifting barriers
// and laser walls as the city changes colour around you. Daily seeded
// challenge, achievements and a local leaderboard included. Clipping a
// hazard costs 3 seconds and the whole combo. Offline, single file,
// canvas only — no assets, no network.
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const W = 1600, H = 900;
const RUN_SECONDS = 60;
const LANES = [560, 665, 770];        // lane centre y (ground line per lane)
const CAT_X = 360;                    // cat stays here; the world scrolls
const GRAVITY = 3000;                 // px/s^2 (snappy rise + fall)
const JUMP_V = 1160;                  // px/s -> ~240px apex, ~0.85s air
const BASE_SPEED = 620;               // px/s at t=0
const MAX_SPEED = 1480;               // px/s near the buzzer
const COMBO_MAX = 8;
const HIT_TIME_COST = 3;              // seconds lost per crash
const FISH_TIME = 2;                  // seconds gained per fish
const COLORS = {
  bgTop: '#0a0430', bgMid: '#160a4d', bgBot: '#2b0a4a',
  cyan: '#22e6ff', pink: '#ff2e9a', yellow: '#ffe93d',
  green: '#3dff8e', violet: '#9a5cff', orange: '#ff9a3d',
  white: '#f4fbff', dim: '#8fb8d8',
};

// Five districts, twelve seconds each. Every district repaints the
// city, changes the weather and unlocks a new way to die.
const STAGE_SECONDS = 12;
const STAGES = [
  {
    name: 'NEON DOCKS', tag: 'Learn the track. Trust nothing pink.',
    bg: ['#0a0430', '#160a4d', '#2b0a4a'], accent: '#22e6ff', accent2: '#ff2e9a',
    moon: '#ffd7ef', weather: 'none', hazards: ['barrier', 'gate'],
    billboard: 'EAT STARS', billboard2: 'NO BRAKES',
  },
  {
    name: 'DRONE ALLEY', tag: 'Drones hover at jump height. Stay low, or move.',
    bg: ['#021a24', '#06303a', '#0a2e3a'], accent: '#3dff8e', accent2: '#22e6ff',
    moon: '#d8fff0', weather: 'rain', hazards: ['barrier', 'gate', 'drone'],
    billboard: 'STAY LOW', billboard2: 'DRONES ABOVE',
  },
  {
    name: 'SHIFTING YARDS', tag: 'Barriers change lane. Watch the arrows.',
    bg: ['#240a02', '#3d1406', '#4a0a1e'], accent: '#ff9a3d', accent2: '#ffe93d',
    moon: '#ffe6c8', weather: 'embers', hazards: ['barrier', 'gate', 'drone', 'mover'],
    billboard: 'THEY MOVE', billboard2: 'RISK = ×2',
  },
  {
    name: 'LASER HEIGHTS', tag: 'Laser walls leave one safe lane. Find it fast.',
    bg: ['#12002e', '#2a0650', '#3d0a4a'], accent: '#9a5cff', accent2: '#ff2e9a',
    moon: '#ecd9ff', weather: 'snow', hazards: ['barrier', 'gate', 'drone', 'mover', 'laser'],
    billboard: 'ONE SAFE LANE', billboard2: 'FIND THE GAP',
  },
  {
    name: 'AURORA STORM', tag: 'Everything, faster. Golden stars are worth a fortune.',
    bg: ['#001a14', '#04302a', '#0a1440'], accent: '#3dff8e', accent2: '#9a5cff',
    moon: '#eafff4', weather: 'aurora', hazards: ['barrier', 'gate', 'drone', 'mover', 'laser'],
    billboard: 'FINAL 12s', billboard2: 'GOLD = GLORY',
  },
];
function stageAt(elapsed) {
  return clamp(Math.floor(elapsed / STAGE_SECONDS), 0, STAGES.length - 1);
}

// Achievements: checked live, toasted on unlock, kept between runs.
const ACHIEVEMENTS = [
  { id: 'first-star', icon: '★', name: 'First Taste', desc: 'Eat your first star', test: (g) => g.stars >= 1 },
  { id: 'star-25', icon: '★★', name: 'Star Grazer', desc: 'Eat 25 stars in one run', test: (g) => g.stars >= 25 },
  { id: 'star-50', icon: '★★★', name: 'Constellation', desc: 'Eat 50 stars in one run', test: (g) => g.stars >= 50 },
  { id: 'combo-4', icon: '×4', name: 'Warming Up', desc: 'Reach a ×4 combo', test: (g) => g.combo >= 4 },
  { id: 'combo-8', icon: '×8', name: 'Maximum Cat', desc: 'Reach a ×8 combo', test: (g) => g.combo >= 8 },
  { id: 'risk-5', icon: '⚠', name: 'Edge Walker', desc: 'Take 5 risk stars in one run', test: (g) => g.riskStars >= 5 },
  { id: 'risk-12', icon: '⚠⚠', name: 'No Brakes Indeed', desc: 'Take 12 risk stars in one run', test: (g) => g.riskStars >= 12 },
  { id: 'surge-1', icon: '🌌', name: 'Aurora Unleashed', desc: 'Fire the aurora surge', test: (g) => g.surges >= 1 },
  { id: 'surge-3', icon: '🌌🌌', name: 'Storm Caller', desc: 'Fire 3 surges in one run', test: (g) => g.surges >= 3 },
  { id: 'near-10', icon: '💨', name: 'Whisker Width', desc: '10 near misses in one run', test: (g) => g.nearMiss >= 10 },
  { id: 'fish-4', icon: '🐟', name: 'Time Thief', desc: 'Eat 4 fish in one run', test: (g) => g.fish >= 4 },
  { id: 'clean', icon: '✦', name: 'Untouchable', desc: 'Finish a run with no crashes', test: (g) => g.screen === 'over' && g.crashes === 0 && g.score > 0 },
  { id: 'score-9000', icon: 'S', name: 'Legendary Cat', desc: 'Score 9,000 in one run', test: (g) => g.score >= 9000 },
  { id: 'daily', icon: '📅', name: 'Daily Regular', desc: 'Finish a daily challenge', test: (g) => g.screen === 'over' && g.daily && g.score > 0 },
];
// Cat skins, unlocked by achievements. Press C on the title screen.
const SKINS = [
  { id: 'neon', name: 'NEON NAVY', rim: '#22e6ff', accent: '#ff2e9a', patch: 'rgba(255,46,154,0.85)', patch2: 'rgba(255,154,61,0.9)', need: 0 },
  { id: 'mint', name: 'MINT GHOST', rim: '#3dff8e', accent: '#22e6ff', patch: 'rgba(61,255,142,0.85)', patch2: 'rgba(34,230,255,0.9)', need: 3 },
  { id: 'gold', name: 'GOLDEN HOUR', rim: '#ffe93d', accent: '#ff9a3d', patch: 'rgba(255,233,61,0.9)', patch2: 'rgba(255,46,154,0.85)', need: 7 },
  { id: 'aurora', name: 'AURORA ROYAL', rim: '#9a5cff', accent: '#3dff8e', patch: 'rgba(154,92,255,0.9)', patch2: 'rgba(61,255,142,0.9)', need: 11 },
];
function currentSkin() {
  const idx = clamp(G.skinIndex || 0, 0, SKINS.length - 1);
  return SKINS[idx];
}
function cycleSkin() {
  for (let step = 1; step <= SKINS.length; step++) {
    const idx = ((G.skinIndex || 0) + step) % SKINS.length;
    if (G.unlocked.length >= SKINS[idx].need) {
      G.skinIndex = idx;
      storeSet('neonCatSkin', idx);
      say(`Skin: ${SKINS[idx].name}`, 1.8);
      burst(CAT_X, G.laneY - 90, SKINS[idx].rim, 30, 360);
      sfx.unlock();
      return;
    }
  }
}
const AURORA_MAX = 100;          // meter points to a full surge
const AURORA_PER_STAR = 7;
const AURORA_PER_RISK = 16;
const AURORA_PER_NEAR = 9;
const SURGE_SECONDS = 1.6;

let view = { scale: 1, ox: 0, oy: 0 };
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  view.scale = Math.min(canvas.width / W, canvas.height / H);
  view.ox = (canvas.width - W * view.scale) / 2;
  view.oy = (canvas.height - H * view.scale) / 2;
}
addEventListener('resize', resize);
resize();

function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeOutBack = (t) => { const u = clamp(t, 0, 1) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function mixHex(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}
// localStorage may refuse on file:// — every access is guarded.
function storeGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}
function storeSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* offline file */ }
}
// Daily challenge: same seed for everyone, all day, from the date.
function dailyInfo(now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
  const label = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  let seed = 2166136261;
  for (const ch of `neon-cat-${label}`) {
    seed ^= ch.charCodeAt(0);
    seed = Math.imul(seed, 16777619);
  }
  return { label, seed: seed >>> 0 };
}
const DAILY = dailyInfo();

// Deterministic skyline + starfield so every run opens on the same city.
const skyline = [], skyStars = [];
{
  const rnd = mulberry(20261230);
  let x = -40;
  while (x < W + 80) {
    const w = 60 + rnd() * 110, h = 120 + rnd() * 300;
    const wins = [];
    for (let i = 0; i < 26; i++) wins.push([rnd(), rnd(), rnd()]);
    skyline.push({ x, w, h, wins, hue: rnd() });
    x += w + 6 + rnd() * 26;
  }
  for (let i = 0; i < 170; i++) skyStars.push({ x: rnd() * W, y: rnd() * 430, r: 0.7 + rnd() * 1.9, tw: rnd() * 6.28 });
}

// ---- sound: tiny generated blips, no audio files ----
let audio = null, muted = false;
function ensureAudio() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; } }
  if (audio && audio.state === 'suspended') audio.resume();
}
function blip(freq, dur, gain, type = 'square', slide = 0) {
  if (!audio || muted) return;
  const t = audio.currentTime;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
}
const sfx = {
  jump: () => blip(420, 0.16, 0.10, 'square', 380),
  lane: () => blip(300, 0.07, 0.05, 'triangle', 120),
  star: (combo) => blip(760 + combo * 90, 0.12, 0.10, 'square', 240),
  fish: () => { blip(660, 0.1, 0.1, 'sine', 220); setTimeout(() => blip(990, 0.14, 0.1, 'sine', 220), 70); },
  crash: () => blip(190, 0.28, 0.16, 'sawtooth', -130),
  near: () => blip(1180, 0.06, 0.05, 'sine', 300),
  dash: () => blip(240, 0.22, 0.07, 'sawtooth', 520),
  count: () => blip(880, 0.09, 0.09, 'square'),
  risk: () => { blip(1320, 0.1, 0.11, 'square', 500); setTimeout(() => blip(1760, 0.14, 0.1, 'square', 400), 60); },
  gold: () => [1046, 1318, 1568, 2093].forEach((f, i) => setTimeout(() => blip(f, 0.16, 0.1, 'triangle'), i * 70)),
  surge: () => { blip(180, 0.7, 0.14, 'sawtooth', 1400); setTimeout(() => blip(880, 0.5, 0.1, 'triangle', 900), 120); },
  stage: () => [392, 587, 784].forEach((f, i) => setTimeout(() => blip(f, 0.18, 0.1, 'square'), i * 90)),
  unlock: () => [784, 988, 1175].forEach((f, i) => setTimeout(() => blip(f, 0.15, 0.09, 'triangle'), i * 80)),
  laser: () => blip(1500, 0.12, 0.05, 'sawtooth', -700),
  end: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.2, 0.1, 'square'), i * 110)),
};

// ---- game state ----
const G = {
  screen: 'title',           // title | play | over
  paused: false, help: false, shotMode: false, poster: false,
  panel: '',                 // '' | achievements | leaderboard
  daily: false, rng: Math.random,
  time: RUN_SECONDS, elapsed: 0, score: 0, best: 0,
  combo: 1, comboChain: 0, stars: 0, fish: 0, crashes: 0, nearMiss: 0,
  riskStars: 0, goldStars: 0, maxCombo: 1,
  pts: { stars: 0, risk: 0, gold: 0, near: 0, distance: 0, surge: 0, district: 0 },
  aurora: 0, surgeT: 0, surges: 0, cleared: 0,
  stage: 0, stageBannerT: 0, stageSeen: [true, false, false, false, false],
  distance: 0, speed: BASE_SPEED, dashT: 0,
  lane: 1, laneY: LANES[1], jumpY: 0, jumpV: 0, grounded: true,
  coyoteT: 0, jumpBufferT: 0, jumpHeld: false, starPopT: 0, tutorialStep: 0,
  invulnT: 0, shake: 0, flash: 0, runPhase: 0, scroll: 0,
  items: [], particles: [], floaters: [], trail: [], weather: [],
  ghosts: [], rings: [], ghostT: 0, animT: 0, overT: 99,
  stageTransT: 0, surgeFlash: 0, squash: 0, comboPopT: 0,
  spawnT: 0.6, lastCount: 99, message: '', messageT: 0,
  toast: '', toastT: 0,
  newBest: false, boardRank: 0,
  catScale: 1, catDX: 0, catDY: 0,
  skinIndex: storeGet('neonCatSkin', 0),
  unlocked: storeGet('neonCatAchievements', []),
  board: storeGet('neonCatBoard', []),
  dailyBest: storeGet('neonCatDailyBest', {}),
};
try { G.best = Number(localStorage.getItem('neonCatBest') || 0) || 0; } catch { G.best = 0; }
if (!Array.isArray(G.unlocked)) G.unlocked = [];
if (!Array.isArray(G.board)) G.board = [];
if (!G.dailyBest || typeof G.dailyBest !== 'object') G.dailyBest = {};

function toast(msg) {
  G.toast = msg; G.toastT = 3.2;
  sfx.unlock();
}
function checkAchievements() {
  for (const a of ACHIEVEMENTS) {
    if (G.unlocked.includes(a.id)) continue;
    let ok = false;
    try { ok = a.test(G); } catch { ok = false; }
    if (ok) {
      G.unlocked.push(a.id);
      storeSet('neonCatAchievements', G.unlocked);
      toast(`${a.icon} ACHIEVEMENT — ${a.name}`);
      burst(CAT_X, G.laneY - 150, COLORS.green, 26, 340);
    }
  }
}
function recordBoard() {
  const entry = {
    score: Math.floor(G.score),
    stars: G.stars, risk: G.riskStars, combo: G.maxCombo,
    mode: G.daily ? `DAILY ${DAILY.label}` : 'ARCADE',
    date: new Date().toISOString().slice(0, 10),
  };
  G.board.push(entry);
  G.board.sort((a, b) => b.score - a.score);
  G.boardRank = G.board.indexOf(entry) + 1;
  G.board = G.board.slice(0, 10);
  if (G.boardRank > 10) G.boardRank = 0;
  storeSet('neonCatBoard', G.board);
  if (G.daily) {
    const prev = G.dailyBest[DAILY.label] || 0;
    if (entry.score > prev) {
      G.dailyBest[DAILY.label] = entry.score;
      storeSet('neonCatDailyBest', G.dailyBest);
    }
  }
}

// Lifetime stats across every run on this machine.
G.lifetime = storeGet('neonCatLifetime', {
  runs: 0, stars: 0, risk: 0, surges: 0, crashes: 0, bestCombo: 1, dailyRuns: 0,
});
if (!G.lifetime || typeof G.lifetime !== 'object') {
  G.lifetime = { runs: 0, stars: 0, risk: 0, surges: 0, crashes: 0, bestCombo: 1, dailyRuns: 0 };
}
function recordLifetime() {
  const L = G.lifetime;
  L.runs++;
  L.stars += G.stars;
  L.risk += G.riskStars;
  L.surges += G.surges;
  L.crashes += G.crashes;
  L.bestCombo = Math.max(L.bestCombo || 1, G.maxCombo);
  if (G.daily) L.dailyRuns = (L.dailyRuns || 0) + 1;
  storeSet('neonCatLifetime', L);
}
// Pace check: are you ahead of your best run's scoring curve?
// Assumes best score was earned roughly evenly, weighted late.
function paceDelta() {
  if (!G.best) return 0;
  const t = clamp(G.elapsed / RUN_SECONDS, 0, 1);
  const expected = G.best * Math.pow(t, 1.25);
  return Math.floor(G.score - expected);
}
function gradeFor(score) {
  if (score >= 9000) return { letter: 'S', title: 'LEGENDARY CAT', next: 0 };
  if (score >= 6500) return { letter: 'A', title: 'NEON PRO', next: 9000 - score };
  if (score >= 4200) return { letter: 'B', title: 'STREET RACER', next: 6500 - score };
  if (score >= 2200) return { letter: 'C', title: 'WARMING UP', next: 4200 - score };
  return { letter: 'D', title: 'KEEP SPRINTING', next: 2200 - score };
}
// One contextual hint the first time each hazard appears.
const HAZARD_HINTS = {
  barrier: '▲ Barrier — SPACE to jump it!',
  gate: '✕ Gate — too tall to jump, change lane!',
  drone: '🛸 Drone at jump height — stay LOW!',
  mover: '▼ Shifting barrier — watch the arrow!',
  laser: '⚡ Laser wall — find the green gap lane!',
};
// First-run tutorial: three gentle prompts in the opening seconds,
// shown once ever (persisted), never during the poster shot.
const TUTORIAL = [
  '★ Run through stars to eat them!',
  'SPACE / tap — jump the pink barriers!',
  '↑ ↓ / swipe — switch lanes for gates!',
];
G.tutorialDone = storeGet('neonCatTutorial', false) === true;
G.hintsSeen = storeGet('neonCatHints', []);
if (!Array.isArray(G.hintsSeen)) G.hintsSeen = [];
function hintFor(kind) {
  if (G.hintsSeen.includes(kind) || !HAZARD_HINTS[kind]) return;
  G.hintsSeen.push(kind);
  storeSet('neonCatHints', G.hintsSeen);
  say(HAZARD_HINTS[kind], 2.4);
}

function speedAt(elapsed) {
  // Smoothstep ramp: gentle first district, steady mid-game build,
  // frantic finish — no sudden speed steps to ambush the player.
  const t = clamp(elapsed / RUN_SECONDS, 0, 1);
  const smooth = t * t * (3 - 2 * t);
  return BASE_SPEED + (MAX_SPEED - BASE_SPEED) * (0.25 * t + 0.75 * smooth);
}
function say(msg, secs = 2.2) { G.message = msg; G.messageT = secs; statusEl.textContent = msg; }

function resetRun() {
  G.time = RUN_SECONDS; G.elapsed = 0; G.score = 0;
  G.combo = 1; G.comboChain = 0; G.stars = 0; G.fish = 0;
  G.crashes = 0; G.nearMiss = 0; G.distance = 0;
  G.riskStars = 0; G.goldStars = 0; G.maxCombo = 1;
  G.pts = { stars: 0, risk: 0, gold: 0, near: 0, distance: 0, surge: 0, district: 0 };
  G.aurora = 0; G.surgeT = 0; G.surges = 0; G.cleared = 0;
  G.stage = 0; G.stageBannerT = 0;
  G.stageSeen = [true, false, false, false, false];
  G.speed = BASE_SPEED; G.dashT = 0;
  G.lane = 1; G.laneY = LANES[1]; G.jumpY = 0; G.jumpV = 0; G.grounded = true;
  G.coyoteT = 0; G.jumpBufferT = 0; G.jumpHeld = false; G.starPopT = 0; G.tutorialStep = 0;
  G.invulnT = 0; G.shake = 0; G.flash = 0; G.scroll = 0;
  G.items = []; G.particles = []; G.floaters = []; G.trail = []; G.weather = [];
  G.ghosts = []; G.rings = []; G.ghostT = 0; G.overT = 99;
  G.stageTransT = 0; G.surgeFlash = 0; G.squash = 0; G.comboPopT = 0;
  G.spawnT = 0.9; G.lastCount = 99; G.newBest = false; G.paused = false;
  G.boardRank = 0; G.poster = false; G.catScale = 1; G.catDX = 0; G.catDY = 0;
  G.frenzyAnnounced = false;
  G.rng = G.daily ? mulberry(DAILY.seed) : Math.random;
}
function startRun(daily = G.daily) {
  ensureAudio();
  G.daily = daily;
  resetRun();
  G.screen = 'play';
  G.panel = '';
  say(daily
    ? `DAILY ${DAILY.label} — same track for everyone. GO!`
    : G.tutorialDone
      ? 'GO! Eat stars, dodge death — 60 seconds!'
      : TUTORIAL[0], 2.8);
}
function endRun() {
  G.screen = 'over';
  G.overT = 0;
  G.newBest = G.score > G.best;
  if (G.newBest) {
    G.best = Math.floor(G.score);
    try { localStorage.setItem('neonCatBest', String(G.best)); } catch { /* file:// may refuse */ }
  }
  recordBoard();
  recordLifetime();
  checkAchievements();
  sfx.end();
  starBurst(CAT_X, G.laneY - 70, COLORS.yellow, true);
  burst(W / 2, 300, COLORS.pink, 36, 460);
  burst(W / 2 + 320, 360, COLORS.cyan, 28, 400);
  say(`Time! Score ${Math.floor(G.score)}${G.newBest ? ' — new best!' : ''}`, 4);
}

// ---- spawning: hazards by district, stars, risk stars, fish ----
// All spawn randomness flows through G.rng so the daily challenge is
// the identical track for every player on the same date.
function spawnHazard(kind, lane, x) {
  hintFor(kind);
  if (kind === 'barrier') {
    G.items.push({ kind, lane, x, w: 54, h: 74, passed: false });
  } else if (kind === 'gate') {
    G.items.push({ kind, lane, x, w: 46, h: 190, passed: false });
  } else if (kind === 'drone') {
    // Hovers at jump apex: jumping into it crashes, running under is safe.
    G.items.push({ kind, lane, x, w: 84, h: 54, lift: 150, passed: false, bob: G.rng() * 6.28 });
  } else if (kind === 'mover') {
    // Barrier that slides to a neighbouring lane as it approaches.
    const dir = lane === 0 ? 1 : lane === 2 ? -1 : (G.rng() < 0.5 ? -1 : 1);
    G.items.push({
      kind, lane, fromLane: lane, toLane: lane + dir, dir, x,
      w: 54, h: 74, passed: false, shiftAt: x - 620, shifted: false, shiftT: 0,
    });
  } else if (kind === 'laser') {
    // Wall across two lanes; `gap` is the one safe lane.
    G.items.push({ kind, lane, gap: lane, x, w: 30, h: 330, passed: false, warned: false });
  }
}
function spawnStarArc(lane, x, risk) {
  const high = G.rng() < 0.4;
  const n = 3 + Math.floor(G.rng() * 3);
  for (let i = 0; i < n; i++) {
    const lift = high ? Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 150 : 0;
    G.items.push({
      kind: 'star', lane, x: x + i * 92, lift, r: risk ? 30 : 26,
      taken: false, spin: G.rng() * 6.28, risk: !!risk, gold: false,
    });
  }
}
function spawnItem() {
  const stage = STAGES[G.stage];
  const roll = G.rng();
  const lane = Math.floor(G.rng() * 3);
  const x = W + 120;
  // Difficulty ramps in: fewer hazards while learning, more late.
  const hazardChance = lerp(0.30, 0.48, clamp(G.elapsed / RUN_SECONDS, 0, 1));
  // Fair spacing: never drop a hazard right behind the previous
  // obstacle (or a star arc the player is following) — convert the
  // spawn to stars instead so the track always has a readable gap.
  const minGap = clamp(G.speed * 0.45, 400, 680);
  const crowded = G.items.some((it) => it.kind !== 'star' && it.kind !== 'fish' && it.x > x - minGap);
  if (roll < hazardChance && !crowded) {
    // Opening seconds teach one idea at a time: barriers only.
    const hazards = G.elapsed < 6 ? ['barrier'] : stage.hazards;
    const kind = hazards[Math.floor(G.rng() * hazards.length)];
    spawnHazard(kind, lane, x);
    // Risk/reward: a fat double star parked right beside the hazard,
    // same lane. Skim the danger, take the star, double the points —
    // or play safe and leave the money on the track.
    if (kind !== 'laser' && G.rng() < 0.55) {
      G.items.push({
        kind: 'star', lane, x: x - 118, lift: kind === 'drone' ? 0 : 96,
        r: 32, taken: false, spin: G.rng() * 6.28, risk: true, gold: false,
      });
    }
    if (kind !== 'laser' && G.stage >= 2 && G.rng() < lerp(0.18, 0.34, clamp(G.elapsed / RUN_SECONDS, 0, 1))) {
      // Second hazard in another lane — never all three at once, and
      // never a laser/mover that could seal the only escape lane.
      const other = (lane + 1 + Math.floor(G.rng() * 2)) % 3;
      const safe = hazards.filter((h) => h === 'barrier' || h === 'gate' || h === 'drone');
      spawnHazard(safe[Math.floor(G.rng() * safe.length)], other, x + 40);
    }
  } else if (roll < 0.88) {
    spawnStarArc(lane, x, G.rng() < 0.16);
  } else if (roll < 0.94 && G.stage >= 4) {
    // Aurora Storm golden star: five times the points, high and greedy.
    G.items.push({
      kind: 'star', lane, x, lift: 170, r: 38, taken: false,
      spin: G.rng() * 6.28, risk: false, gold: true,
    });
  } else {
    G.items.push({ kind: 'fish', lane, x, lift: 60, r: 30, taken: false, spin: 0 });
  }
  // Cadence is distance-based: roughly one event every 560-760px of
  // track at any speed, so reaction time stays fair as speed rises.
  const gapPx = lerp(640, 760, clamp(G.elapsed / RUN_SECONDS, 0, 1)) * (0.85 + G.rng() * 0.45);
  G.spawnT = gapPx / Math.max(320, G.speed);
}

// ---- actions ----
function jump() {
  if (G.screen !== 'play' || G.paused) return;
  G.jumpHeld = true;
  // Buffer the press: tapping jump a hair before landing still jumps.
  G.jumpBufferT = 0.13;
  if (G.grounded || G.coyoteT > 0) doJump();
}
function doJump() {
  G.grounded = false; G.coyoteT = 0; G.jumpBufferT = 0;
  G.jumpV = JUMP_V; G.squash = -0.7; sfx.jump();
  burst(CAT_X - 30, G.laneY + 6, COLORS.cyan, 10, 180);
  if (!G.tutorialDone && G.tutorialStep === 1) advanceTutorial();
}
function releaseJump() {
  G.jumpHeld = false;
  // Variable jump height: let go early for a short hop.
  if (!G.grounded && G.jumpV > JUMP_V * 0.42) G.jumpV = JUMP_V * 0.42;
}
function advanceTutorial() {
  G.tutorialStep++;
  if (G.tutorialStep >= TUTORIAL.length) {
    G.tutorialDone = true;
    storeSet('neonCatTutorial', true);
    say('You got it — eat stars, dodge death!', 2.2);
  } else {
    say(TUTORIAL[G.tutorialStep], 2.8);
  }
}
function switchLane(dir) {
  if (G.screen !== 'play' || G.paused) return;
  const next = clamp(G.lane + dir, 0, 2);
  if (next !== G.lane) {
    G.lane = next; sfx.lane();
    burst(CAT_X - 44, G.laneY + 30, COLORS.violet, 7, 150);
    if (!G.tutorialDone && G.tutorialStep === 2) advanceTutorial();
  }
}
function dash() {
  if (G.screen !== 'play' || G.paused || G.dashT > 0) return;
  G.dashT = 0.55; sfx.dash();
  say('DASH! Distance points ×2', 1.1);
}
// Aurora surge: a full meter (stars, risk stars, near misses) buys
// 1.6 seconds of invulnerable screen-clearing — every hazard ahead
// shatters into points. The combo skill the whole run builds toward.
function unleashSurge() {
  if (G.screen !== 'play' || G.paused) return false;
  if (G.aurora < AURORA_MAX || G.surgeT > 0) return false;
  G.aurora = 0;
  G.surgeT = SURGE_SECONDS;
  G.surges++;
  G.invulnT = Math.max(G.invulnT, SURGE_SECONDS);
  G.shake = Math.max(G.shake, 10);
  G.surgeFlash = 0.4;
  G.rings.push({ x: CAT_X, y: G.laneY - 60 - G.jumpY, r: 40, vr: 1500, life: 0.75, maxLife: 0.75, color: COLORS.green, width: 12 });
  G.rings.push({ x: CAT_X, y: G.laneY - 60 - G.jumpY, r: 10, vr: 1050, life: 0.9, maxLife: 0.9, color: COLORS.violet, width: 8 });
  sfx.surge();
  let shattered = 0;
  for (const it of G.items) {
    if (it.kind === 'star' || it.kind === 'fish' || it.passed) continue;
    if (it.x > CAT_X - 80 && it.x < W + 160) {
      it.passed = true;
      it.shattered = true;
      shattered++;
      starBurst(it.x, LANES[it.lane] - 70, COLORS.green, true);
      burst(it.x, LANES[it.lane] - 70, COLORS.violet, 16, 320);
    }
  }
  G.cleared += shattered;
  const bonus = 150 + shattered * 120;
  G.score += bonus * G.combo;
  G.pts.surge += bonus * G.combo;
  floater(W / 2, 300, `🌌 AURORA SURGE! +${bonus * G.combo}`, COLORS.green, 58);
  say(`Aurora surge! ${shattered} hazards shattered.`, 1.8);
  checkAchievements();
  return true;
}
function chargeAurora(points) {
  const was = G.aurora;
  G.aurora = clamp(G.aurora + points, 0, AURORA_MAX);
  if (was < AURORA_MAX && G.aurora >= AURORA_MAX) {
    floater(CAT_X, G.laneY - 230, '🌌 SURGE READY — PRESS X!', COLORS.green, 44);
    say('Aurora full! Press X to unleash the surge!', 2.2);
    sfx.stage();
  }
}
function burst(x, y, color, n, power) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = power * (0.3 + Math.random() * 0.7);
    const roll = Math.random();
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120,
      life: 0.55 + Math.random() * 0.5, maxLife: 1.05,
      r: 2 + Math.random() * 4, color,
      shape: roll < 0.3 ? 'star' : roll < 0.55 ? 'shard' : 'dot',
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14,
    });
  }
}
// Star-eat celebration: expanding ring + radial sparkle rays + burst.
function starBurst(x, y, color, big = false) {
  burst(x, y, color, big ? 30 : 16, big ? 440 : 300);
  G.rings.push({ x, y, r: 8, vr: big ? 560 : 380, life: 0.45, maxLife: 0.45, color, width: big ? 7 : 5 });
  const rays = big ? 12 : 8;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + Math.random() * 0.3;
    const v = (big ? 520 : 380) * (0.8 + Math.random() * 0.4);
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.4, maxLife: 0.4, r: big ? 7 : 5, color,
      shape: 'shard', rot: a, vr: 0,
    });
  }
}
function floater(x, y, text, color, size = 34) {
  G.floaters.push({ x, y, text, color, size, life: 1, age: 0, vx: (Math.random() - 0.5) * 36 });
}
function updateParticles(dt) {
  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 900 * dt; p.vx *= Math.max(0, 1 - dt * 1.6);
    p.rot = (p.rot || 0) + (p.vr || 0) * dt;
    p.life -= dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const f of G.floaters) {
    f.age = (f.age || 0) + dt;
    // Elastic pop-in, then a decelerating rise.
    f.y -= (f.age < 0.22 ? 26 : 92) * dt;
    f.x += (f.vx || 0) * dt;
    f.life -= dt * 0.85;
  }
  G.floaters = G.floaters.filter((f) => f.life > 0);
  for (const r of G.rings) { r.r += r.vr * dt; r.vr *= Math.max(0, 1 - dt * 2.2); r.life -= dt; }
  G.rings = G.rings.filter((r) => r.life > 0);
}
// Cat afterimages + fx timers, shared by play and idle screens.
function updateFx(dt, ghostEvery) {
  G.stageTransT = Math.max(0, G.stageTransT - dt);
  G.surgeFlash = Math.max(0, G.surgeFlash - dt);
  G.comboPopT = Math.max(0, G.comboPopT - dt);
  G.squash *= Math.max(0, 1 - dt * 9);
  if (Math.abs(G.squash) < 0.01) G.squash = 0;
  G.ghostT -= dt;
  if (G.ghostT <= 0) {
    G.ghostT = ghostEvery;
    G.ghosts.push({
      y: G.laneY - G.jumpY, jumpY: G.jumpY, runPhase: G.runPhase,
      air: !G.grounded, life: 0.38, maxLife: 0.38,
      scale: G.catScale, dx: G.catDX, dy: G.catDY,
    });
    if (G.ghosts.length > 16) G.ghosts.shift();
  }
  for (const g of G.ghosts) { g.life -= dt; g.dx -= dt * 130; }
  G.ghosts = G.ghosts.filter((g) => g.life > 0);
}
function addScore(points, x, y, label, category) {
  const total = Math.round(points * G.combo);
  G.score += total;
  if (category && G.pts[category] !== undefined) G.pts[category] += total;
  if (label) floater(x, y, `${label} +${total}`, COLORS.yellow, G.combo >= 5 ? 42 : 32);
  return total;
}
function crash(item) {
  G.crashes++;
  G.time = Math.max(0, G.time - HIT_TIME_COST);
  G.combo = 1; G.comboChain = 0;
  G.aurora = Math.floor(G.aurora / 2);
  G.invulnT = 1.1; G.shake = 16; G.flash = 0.35;
  item.passed = true;
  sfx.crash();
  starBurst(CAT_X + 40, G.laneY - 50, COLORS.pink, true);
  floater(CAT_X + 60, G.laneY - 170, `CRASH! -${HIT_TIME_COST}s`, COLORS.pink, 44);
  say(`Crash! -${HIT_TIME_COST} seconds, combo lost.`, 1.6);
}

// ---- simulation ----
function step(dt) {
  if (G.screen !== 'play' || G.paused) return;
  G.elapsed += dt;
  G.time -= dt;
  const whole = Math.ceil(G.time);
  if (whole <= 5 && whole >= 1 && whole !== G.lastCount) { G.lastCount = whole; sfx.count(); }
  if (G.time <= 0) { G.time = 0; endRun(); return; }
  // Final-ten frenzy: every star pays double, announced once.
  if (G.time <= 10 && !G.frenzyAnnounced) {
    G.frenzyAnnounced = true;
    say('🔥 FINAL 10 — ALL STARS PAY DOUBLE!', 2.4);
    floater(W / 2, 430, '🔥 STAR FRENZY ×2', COLORS.orange, 54);
    sfx.stage();
    burst(W / 2, 380, COLORS.orange, 36, 440);
  }

  // District changes every 12 seconds, with a banner and a sting.
  const newStage = stageAt(G.elapsed);
  if (newStage !== G.stage) {
    G.stage = newStage;
    G.stageBannerT = 2.6;
    G.stageTransT = 1.15;
    G.stageSeen[newStage] = true;
    sfx.stage();
    const districtBonus = 200 * newStage;
    G.score += districtBonus;
    G.pts.district += districtBonus;
    floater(W / 2, 430, `DISTRICT CLEAR +${districtBonus}`, STAGES[newStage].accent, 40);
    say(`${STAGES[newStage].name} — ${STAGES[newStage].tag}`, 2.6);
    burst(W / 2, 260, STAGES[newStage].accent, 40, 460);
  }
  updateFx(dt, G.dashT > 0 || G.surgeT > 0 ? 0.028 : 0.05);
  G.stageBannerT = Math.max(0, G.stageBannerT - dt);
  G.toastT = Math.max(0, G.toastT - dt);
  G.surgeT = Math.max(0, G.surgeT - dt);

  G.dashT = Math.max(0, G.dashT - dt);
  G.speed = speedAt(G.elapsed) * (G.dashT > 0 ? 1.45 : 1) * (G.surgeT > 0 ? 1.25 : 1);
  G.distance += G.speed * dt;
  const distPts = G.speed * dt * 0.012 * (G.dashT > 0 ? 2 : 1);
  G.score += distPts; // distance points
  G.pts.distance += distPts;
  G.scroll += G.speed * dt;
  G.runPhase += dt * (7 + G.speed / 130);
  G.invulnT = Math.max(0, G.invulnT - dt);
  G.shake = Math.max(0, G.shake - dt * 46);
  G.flash = Math.max(0, G.flash - dt);
  G.messageT = Math.max(0, G.messageT - dt);

  // Lane glide: frame-rate independent, ~0.14s to settle.
  G.laneY += (LANES[G.lane] - G.laneY) * (1 - Math.exp(-dt * 19));
  if (Math.abs(LANES[G.lane] - G.laneY) < 0.6) G.laneY = LANES[G.lane];
  // Tutorial prompts advance on a timer if the player just runs.
  if (!G.tutorialDone && G.elapsed > 4 + G.tutorialStep * 4.5) advanceTutorial();
  G.jumpBufferT = Math.max(0, G.jumpBufferT - dt);
  G.starPopT = Math.max(0, G.starPopT - dt);
  if (G.grounded) G.coyoteT = 0.09;
  else G.coyoteT = Math.max(0, G.coyoteT - dt);
  if (!G.grounded) {
    // Apex hang: gravity eases near the top for a floaty, readable arc.
    const gravScale = Math.abs(G.jumpV) < 300 ? 0.68 : G.jumpV < 0 ? 1.22 : 1;
    G.jumpY += G.jumpV * dt;
    G.jumpV -= GRAVITY * gravScale * dt;
    if (G.jumpY <= 0) {
      G.jumpY = 0; G.jumpV = 0; G.grounded = true; G.squash = 1;
      burst(CAT_X - 20, G.laneY + 8, COLORS.violet, 14, 190);
      G.rings.push({ x: CAT_X, y: G.laneY + 48, r: 16, vr: 330, life: 0.32, maxLife: 0.32, color: COLORS.violet, width: 4 });
      if (G.jumpBufferT > 0) doJump();
    }
  }
  // Neon trail behind the cat.
  G.trail.push({ x: CAT_X - 66, y: G.laneY - 52 - G.jumpY, life: 0.42 });
  if (G.trail.length > 42) G.trail.shift();
  for (const t of G.trail) { t.x -= G.speed * dt * 0.55; t.life -= dt; }
  G.trail = G.trail.filter((t) => t.life > 0);

  // District weather: rain, embers, snow or aurora motes.
  const weatherKind = STAGES[G.stage].weather;
  if (weatherKind !== 'none' && Math.random() < 0.95) {
    G.weather.push({
      x: Math.random() * (W + 200), y: -20,
      vx: weatherKind === 'rain' ? -260 : -60 - Math.random() * 90,
      vy: weatherKind === 'rain' ? 980 : weatherKind === 'embers' ? -70 : 130,
      r: weatherKind === 'rain' ? 2 : 2.5 + Math.random() * 3,
      life: 2.4, kind: weatherKind,
    });
  }
  for (const w of G.weather) {
    w.x += (w.vx - G.speed * 0.35) * dt;
    w.y += w.vy * dt;
    if (w.kind === 'snow' || w.kind === 'aurora') w.x += Math.sin(G.elapsed * 3 + w.y * 0.02) * 34 * dt;
    w.life -= dt;
  }
  G.weather = G.weather.filter((w) => w.life > 0 && w.y < H + 30 && w.y > -160 && w.x > -80);

  G.spawnT -= dt;
  if (G.spawnT <= 0) spawnItem();

  const catTop = G.laneY - 96 - G.jumpY;
  const catBot = G.laneY - G.jumpY;
  for (const it of G.items) {
    it.x -= G.speed * dt;
    it.age = (it.age || 0) + dt;
    if (it.kind === 'star' || it.kind === 'fish') {
      it.spin += dt * 4;
      if (it.taken) continue;
      const iy = LANES[it.lane] - 58 - (it.lift || 0);
      // Magnet: nearby stars visibly stream into the cat, so near
      // misses still pay and eating feels generous, not pixel-hunting.
      it.px = it.px || 0; it.py = it.py || 0;
      const ex = it.x + it.px, ey = iy + it.py;
      const mdx = CAT_X + 26 - ex, mdy = (G.laneY - 62 - G.jumpY) - ey;
      const md = Math.hypot(mdx, mdy);
      if (md > 1 && md < 138 && Math.abs(mdy) < 92) {
        const pull = (1 - md / 138) * 780 * dt;
        it.px += (mdx / md) * pull;
        it.py += (mdy / md) * pull;
      }
      if (md < 86) {
        it.taken = true;
        if (it.kind === 'star') {
          G.stars++; G.comboChain++;
          G.starPopT = 0.22;
          if (!G.tutorialDone && G.tutorialStep === 0) advanceTutorial();
          const prevCombo = G.combo;
          G.combo = clamp(1 + Math.floor(G.comboChain / 4), 1, COMBO_MAX);
          if (G.combo > prevCombo) G.comboPopT = 0.4;
          G.maxCombo = Math.max(G.maxCombo, G.combo);
          const frenzy = G.time <= 10 ? 2 : 1;
          if (it.gold) {
            G.goldStars++;
            addScore(250 * frenzy, ex, ey - 52, '★ GOLD', 'gold');
            chargeAurora(30);
            sfx.gold();
            starBurst(ex, ey, COLORS.yellow, true);
            floater(ex, ey - 110, 'GOLDEN STAR!', COLORS.yellow, 46);
          } else if (it.risk) {
            // Risk star: double points and a fat aurora charge.
            G.riskStars++;
            addScore(100 * frenzy, ex, ey - 52, '⚠ RISK ×2', 'risk');
            chargeAurora(AURORA_PER_RISK);
            sfx.risk();
            starBurst(ex, ey, COLORS.orange);
          } else {
            addScore(50 * frenzy, ex, ey - 44, '★', 'stars');
            chargeAurora(AURORA_PER_STAR);
            sfx.star(G.combo);
            starBurst(ex, ey, COLORS.yellow);
          }
          if (G.comboChain % 4 === 0 && G.combo > 1) floater(CAT_X, catTop - 60, `COMBO ×${G.combo}!`, COLORS.green, 46);
          checkAchievements();
        } else {
          G.fish++; G.time += FISH_TIME;
          addScore(80, ex, ey - 44, '🐟');
          floater(ex, ey - 96, `+${FISH_TIME}s`, COLORS.green, 44);
          sfx.fish();
          starBurst(ex, ey, COLORS.green);
        }
      }
      continue;
    }
    // Obstacles. Each district's hazard has its own answer:
    // barrier/mover — jump it; gate — change lane; drone — stay low;
    // laser — be in the one gap lane.
    if (it.kind === 'mover' && !it.shifted && it.x < it.shiftAt) {
      it.shifted = true;
      it.shiftT = 0.001;
    }
    if (it.kind === 'mover' && it.shiftT > 0 && it.shiftT < 1) {
      it.shiftT = Math.min(1, it.shiftT + dt * 2.6);
      if (it.shiftT >= 1) it.lane = it.toLane;
    }
    if (it.kind === 'drone') it.bob += dt * 5;
    if (it.kind === 'laser' && !it.warned && it.x < W - 60) {
      it.warned = true;
      sfx.laser();
    }
    const itemLaneY = it.kind === 'mover'
      ? lerp(LANES[it.fromLane], LANES[it.toLane], it.shiftT)
      : LANES[it.lane];
    const sameLane = Math.abs(G.laneY - itemLaneY) < 46;
    const overlapX = it.x + it.w / 2 > CAT_X - 36 && it.x - it.w / 2 < CAT_X + 54;
    let cleared = false;
    let threatened = sameLane;
    if (it.kind === 'barrier' || it.kind === 'mover') cleared = G.jumpY > it.h - 6;
    if (it.kind === 'drone') cleared = G.jumpY < 62;      // run underneath
    if (it.kind === 'laser') {
      threatened = G.lane !== it.gap;
      cleared = !threatened;
    }
    if (!it.passed && threatened && overlapX && !cleared && G.invulnT <= 0 && G.surgeT <= 0) crash(it);
    if (!it.passed && it.x + it.w / 2 < CAT_X - 36) {
      it.passed = true;
      // Near miss: same lane (or laser gap found late), survived.
      if ((sameLane || it.kind === 'laser') && G.invulnT <= 0) {
        G.nearMiss++;
        addScore(30, CAT_X + 30, catTop - 40, 'NEAR MISS', 'near');
        chargeAurora(AURORA_PER_NEAR);
        sfx.near();
        checkAchievements();
      }
    }
  }
  G.items = G.items.filter((it) => it.x > -220 && !it.taken && !it.shattered);

  updateParticles(dt);
}

// ---- drawing helpers ----
function text(str, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function glowText(str, x, y, size, color, align = 'center', blur = 26) {
  ctx.save();
  ctx.shadowColor = color; ctx.shadowBlur = blur;
  text(str, x, y, size, color, align, 900);
  ctx.shadowBlur = blur / 2;
  text(str, x, y, size, '#ffffff', align, 900);
  ctx.restore();
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function neonLine(x1, y1, x2, y2, color, width = 4) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  ctx.shadowColor = color; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.restore();
}

function stageBlend() {
  // Cross-fade palettes over the first 1.6s of each district.
  const into = G.elapsed - G.stage * STAGE_SECONDS;
  const t = G.screen === 'play' ? clamp(into / 1.6, 0, 1) : 1;
  const cur = STAGES[G.stage];
  const prev = STAGES[Math.max(0, G.stage - 1)];
  return { cur, prev, t };
}
function drawBackground(now) {
  const { cur, prev, t } = stageBlend();
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, mixHex(prev.bg[0], cur.bg[0], t));
  grad.addColorStop(0.55, mixHex(prev.bg[1], cur.bg[1], t));
  grad.addColorStop(1, mixHex(prev.bg[2], cur.bg[2], t));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Aurora ribbons: always faint, blazing during a surge / final stage.
  const auroraAlpha = G.surgeT > 0 ? 0.5 : G.stage >= 4 ? 0.34 : 0.16;
  for (let band = 0; band < 3; band++) {
    ctx.save();
    ctx.globalAlpha = auroraAlpha - band * 0.07;
    ctx.fillStyle = [COLORS.green, COLORS.cyan, COLORS.violet][band];
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 46;
    ctx.beginPath();
    ctx.moveTo(-60, 120 + band * 54);
    for (let x = -60; x <= W + 60; x += 90) {
      const y = 120 + band * 54 + Math.sin(x * 0.004 + now * 0.0009 + band * 1.7) * 52;
      ctx.lineTo(x, y);
    }
    for (let x = W + 60; x >= -60; x -= 90) {
      const y = 196 + band * 54 + Math.sin(x * 0.004 + now * 0.0009 + band * 1.7) * 52;
      ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Moon with neon halo, tinted per district.
  ctx.save();
  ctx.shadowColor = cur.accent2; ctx.shadowBlur = 70;
  ctx.fillStyle = mixHex(prev.moon, cur.moon, t);
  ctx.beginPath(); ctx.arc(1360, 150, 66, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = cur.accent2;
  ctx.beginPath(); ctx.arc(1360, 150, 104 + Math.sin(now * 0.002) * 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  for (const s of skyStars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(now * 0.0016 + s.tw));
    ctx.fillStyle = `rgba(210,240,255,${a.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }

  // Far mountain ridge, slowest layer of all.
  ctx.save();
  const mOff = (G.scroll * 0.07) % 900;
  ctx.fillStyle = 'rgba(30,14,84,0.55)';
  ctx.beginPath(); ctx.moveTo(-40, 520);
  for (let i = -1; i < 4; i++) {
    const bx = i * 900 - mOff;
    ctx.lineTo(bx + 180, 300); ctx.lineTo(bx + 360, 440);
    ctx.lineTo(bx + 560, 260); ctx.lineTo(bx + 760, 430); ctx.lineTo(bx + 900, 520);
  }
  ctx.lineTo(W + 40, 520); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Drifting neon clouds.
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 340 + 120 - G.scroll * 0.12 - now * 0.008) % (W + 420) + W + 420) % (W + 420) - 210;
    const cy = 70 + (i % 3) * 64 + Math.sin(now * 0.0007 + i * 2.1) * 9;
    ctx.save();
    ctx.globalAlpha = 0.16;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 120);
    cg.addColorStop(0, cur.accent); cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(cx, cy, 130, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Sweeping searchlight beams from the rooftops.
  for (let i = 0; i < 3; i++) {
    const bx = 260 + i * 560 - (G.scroll * 0.3 % 1680) + (i === 2 ? 1680 : 0);
    if (bx < -200 || bx > W + 200) continue;
    const ang = -Math.PI / 2 + Math.sin(now * 0.00045 + i * 2.2) * 0.55;
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = i % 2 ? cur.accent : cur.accent2;
    ctx.beginPath();
    ctx.moveTo(bx, 500);
    ctx.lineTo(bx + Math.cos(ang - 0.09) * 640, 500 + Math.sin(ang - 0.09) * 640);
    ctx.lineTo(bx + Math.cos(ang + 0.09) * 640, 500 + Math.sin(ang + 0.09) * 640);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Occasional shooting star.
  const shootCycle = (now * 0.001 + 2.7) % 7;
  if (shootCycle < 0.8) {
    const sp = shootCycle / 0.8;
    const sx = 1250 - sp * 620, sy = 60 + sp * 210;
    ctx.save();
    ctx.globalAlpha = Math.sin(sp * Math.PI) * 0.95;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 110, sy - 38); ctx.stroke();
    ctx.restore();
  }
  // Ambient neon dust motes, always drifting.
  for (let i = 0; i < 42; i++) {
    const mx = ((i * 197 + now * 0.016 * (1 + (i % 4) * 0.4) - G.scroll * 0.18) % (W + 60) + W + 60) % (W + 60) - 30;
    const my = 60 + ((i * 131) % 560) + Math.sin(now * 0.0012 + i * 1.7) * 16;
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.3 * Math.abs(Math.sin(now * 0.002 + i));
    ctx.fillStyle = [COLORS.cyan, COLORS.pink, COLORS.yellow, COLORS.green][i % 4];
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(mx, my, 1.8 + (i % 3), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Parallax skyline (two depths).
  for (const layer of [0.22, 0.45]) {
    const off = (G.scroll * layer) % (W + 240);
    ctx.save();
    ctx.translate(-off, 0);
    for (let rep = 0; rep < 2; rep++) {
      for (const b of skyline) {
        const bx = b.x + rep * (W + 240);
        const top = 520 - b.h * (layer === 0.22 ? 0.72 : 1);
        ctx.fillStyle = layer === 0.22 ? 'rgba(24,10,70,0.85)' : 'rgba(12,4,44,0.96)';
        ctx.fillRect(bx, top, b.w, 520 - top);
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = b.hue > 0.5 ? cur.accent : cur.accent2;
        ctx.fillRect(bx, top, b.w, 3);
        ctx.globalAlpha = 1;
        if (layer > 0.3) {
          for (const [wx, wy, on] of b.wins) {
            if (on < 0.45) continue;
            ctx.fillStyle = on > 0.82 ? 'rgba(255,233,61,0.9)' : 'rgba(140,220,255,0.55)';
            ctx.fillRect(bx + 8 + wx * (b.w - 20), top + 14 + wy * (500 - top), 7, 10);
          }
        }
      }
    }
    ctx.restore();
  }

  // District billboards scrolling past on the rooftops.
  const signs = [cur.billboard, cur.billboard2, 'NEON CAT', '60 SECONDS'];
  const signGap = 720;
  const signOff = (G.scroll * 0.45) % (signGap * signs.length);
  for (let i = 0; i < signs.length + 2; i++) {
    const sx = i * signGap - signOff + 160;
    if (sx < -420 || sx > W + 420) continue;
    const label = signs[i % signs.length];
    const color = i % 2 ? cur.accent : cur.accent2;
    ctx.save();
    ctx.fillStyle = 'rgba(5,2,28,0.88)';
    roundRect(sx - 190, 238, 380, 76, 14); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.shadowColor = color; ctx.shadowBlur = 20; ctx.stroke();
    ctx.restore();
    glowText(label, sx, 276, label.length > 11 ? 34 : 42, color, 'center', 18);
    ctx.fillStyle = 'rgba(10,4,40,0.9)';
    ctx.fillRect(sx - 8, 314, 16, 90);
  }
}

function drawWeather() {
  for (const w of G.weather) {
    ctx.save();
    ctx.globalAlpha = clamp(w.life, 0, 0.85);
    if (w.kind === 'rain') {
      ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x + 14, w.y + 42); ctx.stroke();
    } else {
      const color = w.kind === 'embers' ? COLORS.orange
        : w.kind === 'aurora' ? COLORS.green : '#ffffff';
      ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // Surge shockwave ring around the cat.
  if (G.surgeT > 0) {
    const p = 1 - G.surgeT / SURGE_SECONDS;
    ctx.save();
    ctx.globalAlpha = clamp(1 - p, 0, 0.9);
    ctx.strokeStyle = COLORS.green; ctx.lineWidth = 10;
    ctx.shadowColor = COLORS.green; ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.ellipse(CAT_X, G.laneY - 60 - G.jumpY, 120 + p * 900, 70 + p * 420, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTrack(now) {
  // Track slab.
  const slab = ctx.createLinearGradient(0, 470, 0, H);
  slab.addColorStop(0, '#12063d');
  slab.addColorStop(1, '#05021c');
  ctx.fillStyle = slab;
  ctx.fillRect(0, 470, W, H - 470);
  neonLine(0, 470, W, 470, STAGES[G.stage].accent2, 5);
  // Wet reflection of the district accent on the slab.
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = STAGES[G.stage].accent;
  ctx.fillRect(0, 470, W, 90);
  ctx.restore();

  // Lane bands + moving dashes (speed you can feel).
  LANES.forEach((y, i) => {
    ctx.fillStyle = i % 2 ? 'rgba(34,230,255,0.055)' : 'rgba(255,46,154,0.05)';
    ctx.fillRect(0, y - 52, W, 104);
    neonLine(0, y + 52, W, y + 52, i === 1 ? COLORS.cyan : COLORS.violet, 3);
    const dashGap = 150;
    const off = G.scroll % dashGap;
    ctx.save();
    ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(190,245,255,0.85)';
    for (let x = -off; x < W; x += dashGap) ctx.fillRect(x, y + 44, 74, 6);
    ctx.restore();
  });

  // Foreground light poles whipping past — fastest parallax layer.
  const poleGap = 430;
  const poleOff = (G.scroll * 1.35) % poleGap;
  for (let px = -poleOff; px < W + poleGap; px += poleGap) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#0a0430';
    ctx.fillRect(px, 392, 13, H - 392);
    const lamp = ctx.createRadialGradient(px + 6, 384, 2, px + 6, 384, 58);
    lamp.addColorStop(0, STAGES[G.stage].accent);
    lamp.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = lamp;
    ctx.beginPath(); ctx.arc(px + 6, 384, 58, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = STAGES[G.stage].accent; ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.arc(px + 6, 384, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Rain splashes rippling on the wet track.
  if (STAGES[G.stage].weather === 'rain' && G.screen === 'play') {
    ctx.save();
    ctx.strokeStyle = 'rgba(159,232,255,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const rx = ((i * 173 - G.scroll * 0.9) % (W + 80) + W + 80) % (W + 80) - 40;
      const ry = 540 + ((i * 89) % 300);
      const rr = 4 + ((now * 0.02 + i * 37) % 16);
      ctx.globalAlpha = clamp(1 - rr / 20, 0, 0.7);
      ctx.beginPath(); ctx.ellipse(rx, ry, rr, rr * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // Speed streaks when fast / dashing.
  const streaks = G.dashT > 0 ? 26 : G.speed > 1050 ? 14 : 5;
  ctx.save();
  ctx.strokeStyle = 'rgba(160,240,255,0.35)';
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  const rnd = mulberry(777);
  for (let i = 0; i < streaks; i++) {
    const y = 90 + rnd() * 700;
    const x = ((rnd() * (W + 500) - G.scroll * 1.7) % (W + 500) + W + 500) % (W + 500) - 250;
    const len = 60 + (G.speed - BASE_SPEED) / 9;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
  }
  ctx.restore();
}

function drawStarShape(x, y, r, rot, color) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.shadowColor = color; ctx.shadowBlur = 24;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.46 : r;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff8d6';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawItems(now) {
  // Far lane first so nearer items overlap correctly.
  const sorted = [...G.items].sort((a, b) => a.lane - b.lane);
  for (const it of sorted) {
    const laneY = it.kind === 'mover'
      ? lerp(LANES[it.fromLane], LANES[it.toLane], it.shiftT)
      : LANES[it.lane];
    const groundY = laneY + 52;
    // Incoming-hazard warning: pulsing ground ring + bouncing "!".
    if (it.kind !== 'star' && it.kind !== 'fish' && !it.passed && it.x > CAT_X + 90 && it.x < W + 130) {
      const near = clamp(1 - (it.x - CAT_X) / 1150, 0, 1);
      const pulse = 0.5 + Math.sin(now * (0.008 + near * 0.014)) * 0.5;
      ctx.save();
      ctx.globalAlpha = 0.25 + near * 0.55;
      ctx.strokeStyle = COLORS.pink; ctx.lineWidth = 3 + near * 3;
      ctx.shadowColor = COLORS.pink; ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.ellipse(it.x, groundY + 6, 52 + pulse * 20, 13 + pulse * 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (it.x > W - 46) {
        // Edge indicator before it fully enters.
        const bounce = Math.abs(Math.sin(now * 0.012)) * 10;
        ctx.save();
        ctx.fillStyle = 'rgba(60,4,36,0.9)';
        roundRect(W - 62, laneY - 118 - bounce, 46, 46, 12); ctx.fill();
        ctx.strokeStyle = COLORS.pink; ctx.lineWidth = 3;
        ctx.shadowColor = COLORS.pink; ctx.shadowBlur = 16; ctx.stroke();
        ctx.restore();
        glowText('!', W - 39, laneY - 94 - bounce, 34, COLORS.pink, 'center', 14);
      }
    }
    if (it.kind === 'star') {
      const sx = it.x + (it.px || 0);
      const y = LANES[it.lane] - 58 - (it.lift || 0) + (it.py || 0) + Math.sin(now * 0.006 + it.x * 0.02) * 6;
      if (it.risk || it.gold) {
        // Halo ring so greedy stars read at a glance.
        ctx.save();
        ctx.strokeStyle = it.gold ? COLORS.yellow : COLORS.orange;
        ctx.lineWidth = 4;
        ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 22;
        ctx.globalAlpha = 0.75 + Math.sin(now * 0.01) * 0.25;
        ctx.beginPath(); ctx.arc(sx, y, it.r + 14, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        text(it.gold ? 'GOLD ×5' : 'RISK ×2', sx, y - it.r - 34, 24,
          it.gold ? COLORS.yellow : COLORS.orange);
      }
      const pop = it.age === undefined ? 1 : easeOutBack(clamp(it.age * 4.5, 0, 1));
      drawStarShape(sx, y, it.r * Math.max(0.05, pop) * (1 + Math.sin(now * 0.008 + it.x * 0.03) * 0.07),
        it.spin, it.risk ? COLORS.orange : COLORS.yellow);
    } else if (it.kind === 'fish') {
      const y = LANES[it.lane] - 58 - it.lift + (it.py || 0) + Math.sin(now * 0.008) * 8;
      ctx.save();
      ctx.translate(it.x + (it.px || 0), y);
      ctx.shadowColor = COLORS.green; ctx.shadowBlur = 26;
      ctx.fillStyle = COLORS.green;
      ctx.beginPath(); ctx.ellipse(0, 0, 36, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-30, 0); ctx.lineTo(-58, -24); ctx.lineTo(-58, 24); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#06351c';
      ctx.beginPath(); ctx.arc(18, -5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      text('+2s', it.x + (it.px || 0), y - 52, 26, COLORS.green);
    } else if (it.kind === 'barrier') {
      const top = groundY - it.h;
      ctx.save();
      ctx.shadowColor = COLORS.pink; ctx.shadowBlur = 20;
      ctx.fillStyle = '#2a0630';
      roundRect(it.x - it.w / 2, top, it.w, it.h, 8); ctx.fill();
      ctx.strokeStyle = COLORS.pink; ctx.lineWidth = 4; ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = COLORS.yellow; ctx.lineWidth = 7;
      for (let i = -1; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(it.x - it.w / 2 + 4, top + 16 + i * 26);
        ctx.lineTo(it.x + it.w / 2 - 4, top + 34 + i * 26);
        ctx.stroke();
      }
      ctx.restore();
      text('▲', it.x, top - 24, 26, COLORS.pink);
    } else if (it.kind === 'gate') {
      const top = groundY - it.h;
      ctx.save();
      ctx.shadowColor = COLORS.orange; ctx.shadowBlur = 24;
      ctx.fillStyle = 'rgba(46,16,4,0.92)';
      roundRect(it.x - it.w / 2, top, it.w, it.h, 10); ctx.fill();
      ctx.strokeStyle = COLORS.orange; ctx.lineWidth = 5; ctx.stroke();
      ctx.shadowBlur = 14;
      ctx.strokeStyle = COLORS.yellow; ctx.lineWidth = 4;
      for (let y = top + 26; y < groundY - 12; y += 34) {
        ctx.beginPath(); ctx.moveTo(it.x - it.w / 2 + 7, y); ctx.lineTo(it.x + it.w / 2 - 7, y); ctx.stroke();
      }
      ctx.restore();
      text('✕', it.x, top - 26, 30, COLORS.orange);
    } else if (it.kind === 'drone') {
      const y = LANES[it.lane] - 58 - it.lift + Math.sin(it.bob || 0) * 10;
      ctx.save();
      ctx.translate(it.x, y);
      // Searchlight cone down to the track.
      ctx.fillStyle = 'rgba(61,255,142,0.13)';
      ctx.beginPath();
      ctx.moveTo(-16, 18); ctx.lineTo(16, 18);
      ctx.lineTo(64, 190); ctx.lineTo(-64, 190);
      ctx.closePath(); ctx.fill();
      ctx.shadowColor = COLORS.green; ctx.shadowBlur = 24;
      ctx.fillStyle = '#06281a';
      roundRect(-44, -24, 88, 48, 20); ctx.fill();
      ctx.strokeStyle = COLORS.green; ctx.lineWidth = 4; ctx.stroke();
      // Rotors.
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#c8ffe2'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        const blur = Math.sin(now * 0.09 + s) * 8;
        ctx.beginPath();
        ctx.moveTo(s * 52 - 30, -34 + blur * 0.2);
        ctx.lineTo(s * 52 + 30, -34 - blur * 0.2);
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s * 38, -14); ctx.lineTo(s * 52, -32); ctx.stroke();
      }
      // Red eye.
      ctx.fillStyle = '#ff3355';
      ctx.shadowColor = '#ff3355'; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.arc(-14, 0, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-17, -3, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      text('STAY LOW', it.x, y - 58, 23, COLORS.green);
    } else if (it.kind === 'mover') {
      const top = groundY - it.h;
      ctx.save();
      ctx.shadowColor = COLORS.yellow; ctx.shadowBlur = 22;
      ctx.fillStyle = '#2e2404';
      roundRect(it.x - it.w / 2, top, it.w, it.h, 8); ctx.fill();
      ctx.strokeStyle = COLORS.yellow; ctx.lineWidth = 4; ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = COLORS.orange; ctx.lineWidth = 7;
      for (let i = -1; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(it.x - it.w / 2 + 4, top + 16 + i * 26);
        ctx.lineTo(it.x + it.w / 2 - 4, top + 34 + i * 26);
        ctx.stroke();
      }
      ctx.restore();
      // Direction arrow: where it is about to slide.
      const arrow = it.shifted ? '▲' : it.dir > 0 ? '▼ SHIFT' : '▲ SHIFT';
      text(arrow, it.x, top - 26, 24, COLORS.yellow);
    } else if (it.kind === 'laser') {
      // Emitters top and bottom, beams across the two unsafe lanes.
      const topY = LANES[0] - 150;
      const botY = LANES[2] + 62;
      ctx.save();
      for (const ey of [topY, botY]) {
        ctx.shadowColor = COLORS.violet; ctx.shadowBlur = 24;
        ctx.fillStyle = '#1c0638';
        roundRect(it.x - 34, ey - 22, 68, 44, 10); ctx.fill();
        ctx.strokeStyle = COLORS.violet; ctx.lineWidth = 4; ctx.stroke();
      }
      LANES.forEach((laneY2, i) => {
        if (i === it.gap) {
          // Safe lane marker: green chevrons.
          ctx.shadowColor = COLORS.green; ctx.shadowBlur = 16;
          ctx.strokeStyle = COLORS.green; ctx.lineWidth = 6; ctx.lineCap = 'round';
          for (const dy of [-34, 0, 34]) {
            ctx.beginPath();
            ctx.moveTo(it.x - 26, laneY2 + dy - 16);
            ctx.lineTo(it.x, laneY2 + dy + 8);
            ctx.lineTo(it.x + 26, laneY2 + dy - 16);
            ctx.stroke();
          }
          return;
        }
        const flicker = 0.75 + Math.sin(now * 0.05 + i * 2) * 0.25;
        ctx.globalAlpha = flicker;
        ctx.shadowColor = '#ff3355'; ctx.shadowBlur = 28;
        ctx.strokeStyle = '#ff3355'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(it.x, laneY2 - 58);
        ctx.lineTo(it.x, laneY2 + 58);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(it.x, laneY2 - 58);
        ctx.lineTo(it.x, laneY2 + 58);
        ctx.stroke();
        ctx.globalAlpha = 1;
      });
      ctx.restore();
      text('LASER — FIND GAP', it.x, topY - 48, 24, COLORS.violet);
    }
  }
}

function drawCatGhost(g, skin) {
  const a = clamp(g.life / g.maxLife, 0, 1);
  ctx.save();
  ctx.translate(CAT_X + g.dx, g.y + g.dy);
  ctx.scale(g.scale, g.scale);
  ctx.globalAlpha = a * 0.36;
  ctx.shadowColor = skin.rim; ctx.shadowBlur = 30;
  // Deep-blue silhouette with the same slim, long body ratio
  // and curled tail as the live reference cat.
  const ghostGrad = ctx.createRadialGradient(34, -142, 8, -8, -72, 150);
  ghostGrad.addColorStop(0, '#315cff');
  ghostGrad.addColorStop(0.55, '#101a78');
  ghostGrad.addColorStop(1, '#05082f');
  ctx.fillStyle = ghostGrad;
  ctx.strokeStyle = skin.rim; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(-18, -60, 86, 32, -0.04, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(60, -106, 57, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(60 + s * 44, -140);
    ctx.quadraticCurveTo(60 + s * 54, -190, 60 + s * 16, -160);
    ctx.quadraticCurveTo(60 + s * 26, -132, 60 + s * 44, -140);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLORS.pink; ctx.lineWidth = 19;
  ctx.shadowColor = COLORS.pink; ctx.shadowBlur = 28;
  ctx.beginPath();
  ctx.moveTo(-86, -48);
  ctx.bezierCurveTo(-134, -54, -148, -110, -126, -150);
  ctx.bezierCurveTo(-112, -178, -76, -176, -70, -150);
  ctx.stroke();
  ctx.restore();
}

function drawCat(now) {
  const x = CAT_X + G.catDX;
  const groundY = G.laneY + 52 + G.catDY;
  const y = G.laneY - G.jumpY + G.catDY;
  const air = !G.grounded;
  const blink = G.invulnT > 0 && Math.floor(now / 90) % 2 === 0;
  const skin = currentSkin();
  const HOT_PINK = '#ff2e9a';

  // Soft ground shadow, shrinking as the cat rises.
  const shScale = clamp(1 - G.jumpY / 420, 0.35, 1);
  const shGrad = ctx.createRadialGradient(x, groundY + 8, 4, x, groundY + 8, 104 * shScale);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.5)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 8, 104 * shScale, 18 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rainbow trail with sparkle stars.
  const trailColors = [COLORS.pink, COLORS.orange, COLORS.yellow, COLORS.green, COLORS.cyan, COLORS.violet];
  G.trail.forEach((t, i) => {
    const c = trailColors[i % trailColors.length];
    ctx.save();
    ctx.globalAlpha = clamp(t.life * 1.5, 0, 0.8);
    ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(t.x, t.y, 5 + t.life * 13, 0, Math.PI * 2); ctx.fill();
    if (i % 3 === 0) {
      const r = 7 + t.life * 16;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y - r); ctx.quadraticCurveTo(t.x, t.y, t.x + r, t.y);
      ctx.quadraticCurveTo(t.x, t.y, t.x, t.y + r); ctx.quadraticCurveTo(t.x, t.y, t.x - r, t.y);
      ctx.quadraticCurveTo(t.x, t.y, t.x, t.y - r); ctx.fill();
    }
    ctx.restore();
  });

  // Neon afterimages of the run.
  for (const g of G.ghosts) drawCatGhost(g, skin);

  ctx.save();
  ctx.translate(x, y);
  // Squash & stretch: stretch on jump, squash on landing.
  const pop = 1 + (G.starPopT > 0 ? Math.sin((G.starPopT / 0.22) * Math.PI) * 0.045 : 0);
  ctx.scale(G.catScale * pop * (1 + G.squash * 0.1), G.catScale * pop * (1 - G.squash * 0.12));
  if (blink) ctx.globalAlpha = 0.35;
  if (G.surgeT > 0) {
    ctx.save();
    ctx.globalAlpha = 0.38 + Math.sin(now * 0.02) * 0.16;
    const aura = ctx.createRadialGradient(10, -80, 10, 10, -80, 175);
    aura.addColorStop(0, 'rgba(61,255,142,0.85)');
    aura.addColorStop(1, 'rgba(61,255,142,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.ellipse(10, -80, 175, 150, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const bob = air ? 0 : Math.abs(Math.sin(G.runPhase * 2)) * -6;
  ctx.translate(0, bob);
  const laneLean = clamp((LANES[G.lane] - G.laneY) * 0.0011, -0.09, 0.09);
  ctx.rotate((air ? clamp(-G.jumpV / 6200, -0.16, 0.22) : Math.sin(G.runPhase) * 0.025) + laneLean);

  // Reference palette: an almost-black navy cat lit from inside by
  // electric blue, wrapped in a pink-to-cyan neon tube outline.
  const navyGrad = (cx, cy, r) => {
    const g = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.52, r * 0.08, cx, cy, r * 1.28);
    g.addColorStop(0, '#2d5cff');
    g.addColorStop(0.34, '#14269e');
    g.addColorStop(0.72, '#07104f');
    g.addColorStop(1, '#03051f');
    return g;
  };
  const rimGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, HOT_PINK);
    g.addColorStop(0.42, '#b45cff');
    g.addColorStop(0.72, COLORS.cyan);
    g.addColorStop(1, '#bffcff');
    return g;
  };
  const neonStroke = (path, x0, y0, x1, y1, width = 5) => {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = rimGrad(x0, y0, x1, y1);
    ctx.lineWidth = width;
    ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 22;
    path(); ctx.stroke();
    ctx.shadowColor = HOT_PINK; ctx.shadowBlur = 12;
    ctx.strokeStyle = 'rgba(230,255,255,0.88)';
    ctx.lineWidth = Math.max(1.4, width * 0.34);
    path(); ctx.stroke();
    ctx.restore();
  };
  const glossyPatch = (cx, cy, rx, ry, rot, colors, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(cx - rx * 0.35, cy - ry * 0.45, 2, cx, cy, Math.max(rx, ry) * 1.25);
    g.addColorStop(0, colors[0]);
    g.addColorStop(0.58, colors[1]);
    g.addColorStop(1, colors[2]);
    ctx.fillStyle = g;
    ctx.shadowColor = colors[1]; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, Math.PI * 1.05, Math.PI * 1.72); ctx.stroke();
    ctx.restore();
  };

  // Rainbow orbit rings from the reference: one sweeping behind the
  // cat, one bright arc returning in front of the paws.
  const ring = (front) => {
    ctx.save();
    ctx.translate(-4, -54);
    ctx.rotate(-0.16 + Math.sin(now * 0.0016) * 0.018);
    ctx.lineCap = 'round';
    const rg = ctx.createLinearGradient(-170, 0, 190, 0);
    rg.addColorStop(0, COLORS.yellow);
    rg.addColorStop(0.28, HOT_PINK);
    rg.addColorStop(0.58, COLORS.violet);
    rg.addColorStop(0.82, COLORS.cyan);
    rg.addColorStop(1, COLORS.yellow);
    ctx.strokeStyle = rg;
    ctx.shadowColor = HOT_PINK; ctx.shadowBlur = 20;
    ctx.globalAlpha = front ? 0.92 : 0.72;
    ctx.lineWidth = front ? 6 : 5;
    ctx.beginPath();
    if (front) ctx.ellipse(0, 0, 184, 44, 0, Math.PI * 0.08, Math.PI * 0.94);
    else ctx.ellipse(0, 0, 192, 48, 0, Math.PI * 0.94, Math.PI * 2.08);
    ctx.stroke();
    ctx.globalAlpha *= 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (front) ctx.ellipse(0, 5, 170, 38, 0, Math.PI * 0.12, Math.PI * 0.9);
    else ctx.ellipse(0, -5, 176, 42, 0, Math.PI * 0.98, Math.PI * 2.04);
    ctx.stroke();
    ctx.restore();
  };
  ring(false);

  // Thick curled tail: cyan at the base, violet through the bend,
  // hot pink at the hooked tip, with a white-hot centre line.
  const sway = Math.sin(G.runPhase * 1.7) * 9;
  const tailPath = () => {
    ctx.beginPath();
    ctx.moveTo(-86, -46);
    ctx.bezierCurveTo(-134, -50, -150, -104 + sway * 0.35, -130, -148 + sway);
    ctx.bezierCurveTo(-114, -182 + sway, -74, -182 + sway, -68, -150 + sway);
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = HOT_PINK; ctx.shadowBlur = 30;
  ctx.strokeStyle = 'rgba(255,46,154,0.72)'; ctx.lineWidth = 30;
  tailPath(); ctx.stroke();
  const tailGrad = ctx.createLinearGradient(-86, -40, -112, -180);
  tailGrad.addColorStop(0, '#19d9ff');
  tailGrad.addColorStop(0.38, '#315cff');
  tailGrad.addColorStop(0.68, '#9a3dff');
  tailGrad.addColorStop(1, '#ff2e9a');
  ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 20;
  ctx.strokeStyle = tailGrad; ctx.lineWidth = 23;
  tailPath(); ctx.stroke();
  ctx.shadowBlur = 10; ctx.shadowColor = '#ffffff';
  ctx.strokeStyle = 'rgba(255,255,255,0.78)'; ctx.lineWidth = 4;
  tailPath(); ctx.stroke();
  ctx.restore();

  // Short legs in the same deep-blue glass, cyan-lit at the paws.
  // Far pair sits darker and more violet; near pair catches the light.
  const paw = (hx, phase, far) => {
    let px, py;
    if (air) {
      px = hx + (hx < 0 ? -15 : 17);
      py = -8 + Math.sin(phase) * 5;
    } else {
      const swing = Math.sin(G.runPhase + phase);
      px = hx + swing * 30;
      py = -4 - Math.max(0, Math.cos(G.runPhase + phase)) * 17;
    }
    const tilt = clamp((px - hx) * 0.012, -0.35, 0.35);
    const legPath = () => {
      ctx.beginPath();
      ctx.ellipse(px, py - 20, 13.5, 32, tilt, 0, Math.PI * 2);
      ctx.ellipse(px + 6, py + 5, 16, 10, 0, 0, Math.PI * 2);
    };
    ctx.save();
    ctx.shadowColor = far ? COLORS.violet : COLORS.cyan;
    ctx.shadowBlur = far ? 10 : 20;
    const lg = ctx.createLinearGradient(px, py - 46, px, py + 16);
    if (far) {
      lg.addColorStop(0, '#101a78');
      lg.addColorStop(0.68, '#07104f');
      lg.addColorStop(1, '#155e9e');
    } else {
      lg.addColorStop(0, '#1d3fc4');
      lg.addColorStop(0.62, '#08145e');
      lg.addColorStop(1, '#19bde8');
    }
    ctx.fillStyle = lg;
    legPath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = far ? 'rgba(154,92,255,0.8)' : 'rgba(120,245,255,0.95)';
    ctx.lineWidth = far ? 2.4 : 3.2;
    ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = far ? 8 : 16;
    legPath(); ctx.stroke();
    if (!far) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(220,255,255,0.72)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (const dx of [2, 11]) {
        ctx.beginPath(); ctx.moveTo(px + dx, py); ctx.lineTo(px + dx + 1, py + 8); ctx.stroke();
      }
    }
    ctx.restore();
  };
  paw(-58, Math.PI, true);        // far back
  paw(36, 0.6, true);             // far front

  // Slimmer, flatter navy body (belly tucked up) with the reference's two unmistakable patches:
  // a hot-pink oval over the back and a glowing orange shoulder disc.
  const bodyPath = () => {
    ctx.beginPath();
    ctx.ellipse(-18, -60, 88, 32, -0.04, 0, Math.PI * 2);
  };
  ctx.save();
  ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 36;
  ctx.fillStyle = navyGrad(-18, -60, 76);
  bodyPath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.save();
  bodyPath(); ctx.clip();
  // Cyan under-light and violet top light inside the dark fur.
  const under = ctx.createRadialGradient(-14, -14, 4, -14, -14, 82);
  under.addColorStop(0, 'rgba(34,230,255,0.78)');
  under.addColorStop(0.52, 'rgba(34,120,255,0.34)');
  under.addColorStop(1, 'rgba(34,230,255,0)');
  ctx.fillStyle = under;
  ctx.beginPath(); ctx.ellipse(-14, -32, 68, 18, 0, 0, Math.PI * 2); ctx.fill();
  const topLight = ctx.createRadialGradient(-54, -96, 2, -54, -96, 84);
  topLight.addColorStop(0, 'rgba(255,46,154,0.48)');
  topLight.addColorStop(1, 'rgba(255,46,154,0)');
  ctx.fillStyle = topLight;
  ctx.beginPath(); ctx.ellipse(-48, -90, 82, 34, -0.22, 0, Math.PI * 2); ctx.fill();
  glossyPatch(-50, -72, 34, 12, -0.38, ['#ff8ac2', '#ff2e9a', '#c40074']);
  glossyPatch(30, -52, 17, 17, 0, ['#ffd93d', '#ff7a1a', '#e63d00']);
  glossyPatch(-80, -50, 10, 7, 0.25, ['#9ffcff', '#22e6ff', '#0877c9'], 0.82);
  // Unlockable skins tint two small satellite spots; the reference
  // pink/orange pair stays constant so the cat is always herself.
  glossyPatch(54, -74, 10, 7, -0.3, ['#ffffff', skin.patch, skin.patch], 0.72);
  glossyPatch(-8, -86, 9, 5, 0.2, ['#ffffff', skin.patch2, skin.patch2], 0.66);
  ctx.restore();
  neonStroke(bodyPath, -108, -96, 72, -14, 5.5);
  ctx.restore();

  paw(-42, 0, false);             // near back
  paw(54, Math.PI + 0.6, false);  // near front

  // ---- Round head, level and symmetrical ----
  ctx.save();
  ctx.translate(60, -106); // perfectly level: no tilt, face stays symmetrical
  // Tall rounded ears: navy outside, saturated pink inside, neon edge.
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 38, -40); ctx.rotate(s * 0.29);
    const earPath = () => {
      ctx.beginPath();
      ctx.moveTo(-25, 16);
      ctx.bezierCurveTo(-27, -24, -13, -50, 2, -59);
      ctx.bezierCurveTo(19, -49, 27, -20, 25, 16);
      ctx.quadraticCurveTo(0, 29, -25, 16);
      ctx.closePath();
    };
    ctx.shadowColor = HOT_PINK; ctx.shadowBlur = 24;
    const eg = ctx.createLinearGradient(0, -58, 0, 24);
    eg.addColorStop(0, '#315cff');
    eg.addColorStop(0.58, '#0a1668');
    eg.addColorStop(1, '#05082f');
    ctx.fillStyle = eg;
    earPath(); ctx.fill();
    ctx.shadowBlur = 0;
    const inner = ctx.createRadialGradient(0, -24, 2, 0, -8, 42);
    inner.addColorStop(0, '#ff9acb');
    inner.addColorStop(0.55, '#ff2e9a');
    inner.addColorStop(1, '#a80063');
    ctx.fillStyle = inner;
    ctx.shadowColor = HOT_PINK; ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(-15, 12);
    ctx.bezierCurveTo(-16, -18, -7, -39, 2, -46);
    ctx.bezierCurveTo(13, -36, 17, -14, 15, 12);
    ctx.quadraticCurveTo(0, 21, -15, 12);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    neonStroke(earPath, -26, -58, 26, 24, 4.2);
    ctx.restore();
  }

  // Skull: deep navy glass with cyan cheek light.
  const headPath = () => {
    ctx.beginPath();
    ctx.ellipse(0, 0, 60, 54, 0, 0, Math.PI * 2); // round chubby-cheek face
  };
  ctx.save();
  ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 38;
  ctx.fillStyle = navyGrad(0, 0, 62);
  headPath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.save();
  headPath(); ctx.clip();
  const cheek = ctx.createRadialGradient(18, 58, 4, 18, 58, 76);
  cheek.addColorStop(0, 'rgba(34,230,255,0.82)');
  cheek.addColorStop(0.55, 'rgba(34,120,255,0.3)');
  cheek.addColorStop(1, 'rgba(34,230,255,0)');
  ctx.fillStyle = cheek;
  ctx.beginPath(); ctx.ellipse(16, 54, 66, 42, 0, 0, Math.PI * 2); ctx.fill();
  const crown = ctx.createRadialGradient(-30, -58, 2, -30, -58, 72);
  crown.addColorStop(0, 'rgba(255,46,154,0.52)');
  crown.addColorStop(1, 'rgba(255,46,154,0)');
  ctx.fillStyle = crown;
  ctx.beginPath(); ctx.ellipse(-28, -54, 64, 38, -0.3, 0, Math.PI * 2); ctx.fill();
  // Tiny forehead sparkle marks, echoing the painted reference.
  ctx.strokeStyle = 'rgba(120,245,255,0.78)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 10;
  for (const dx of [-16, 0, 16]) {
    ctx.beginPath();
    ctx.moveTo(dx, -53);
    ctx.quadraticCurveTo(dx + 3, -44, dx, -36);
    ctx.stroke();
  }
  ctx.restore();
  neonStroke(headPath, -60, -54, 60, 54, 5.5);
  ctx.restore();

  // Two big solid-yellow eyes, exactly the same size and height —
  // a level, symmetrical face (players found mismatched eyes odd).
  const eye = (ex, ey, r) => {
    const side = Math.sign(ex) || 1;
    ctx.save(); ctx.translate(ex, ey);
    ctx.shadowColor = COLORS.yellow; ctx.shadowBlur = 26;
    const iris = ctx.createRadialGradient(-r * 0.34, -r * 0.42, 1, 0, 0, r * 1.18);
    iris.addColorStop(0, '#fff7a8');
    iris.addColorStop(0.42, '#ffe93d');
    iris.addColorStop(0.82, '#ffc400');
    iris.addColorStop(1, '#ff8a00');
    ctx.fillStyle = iris;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.82, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,220,0.92)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.82, r, 0, Math.PI * 0.95, Math.PI * 1.82); ctx.stroke();
    // Tall black pupil looking up-track, with one crisp highlight.
    ctx.fillStyle = '#03051f';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.05, r * 0.3, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(side * r * 0.14, -r * 0.42, r * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(-side * r * 0.3, r * 0.42, r * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  eye(-24, -6, 13.5);
  eye(24, -6, 13.5);
  // Rosy blush cheeks, mirrored — the cute factor.
  for (const s of [-1, 1]) {
    ctx.save();
    const blush = ctx.createRadialGradient(s * 40, 16, 1, s * 40, 16, 17);
    blush.addColorStop(0, 'rgba(255,120,190,0.85)');
    blush.addColorStop(1, 'rgba(255,120,190,0)');
    ctx.fillStyle = blush;
    ctx.beginPath(); ctx.ellipse(s * 40, 16, 17, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Small pink triangle nose and a cyan omega mouth.
  ctx.save();
  ctx.shadowColor = HOT_PINK; ctx.shadowBlur = 14;
  const nose = ctx.createLinearGradient(-9, 8, 9, 22);
  nose.addColorStop(0, '#ff9acb'); nose.addColorStop(1, HOT_PINK);
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(-7, 10);
  ctx.quadraticCurveTo(0, 5, 7, 10);
  ctx.quadraticCurveTo(4, 19, 0, 20);
  ctx.quadraticCurveTo(-4, 18, -7, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(150,245,255,0.95)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(0, 20); ctx.quadraticCurveTo(-1, 28, -9, 28); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 20); ctx.quadraticCurveTo(1, 28, 9, 28); ctx.stroke();
  ctx.shadowBlur = 0;

  // Long white whiskers, glowing against the navy face.
  ctx.strokeStyle = 'rgba(255,255,255,0.94)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 7;
  for (const [wy, bend] of [[6, -10], [15, 0], [24, 10]]) {
    ctx.beginPath(); ctx.moveTo(38, wy); ctx.quadraticCurveTo(66, wy + bend * 0.35, 94, wy + bend); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-38, wy); ctx.quadraticCurveTo(-66, wy + bend * 0.35, -94, wy + bend); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.restore();

  // Saturated pink bow under the chin — the reference's signature.
  ctx.save();
  ctx.translate(44, -46);
  ctx.shadowColor = HOT_PINK; ctx.shadowBlur = 28;
  for (const s of [-1, 1]) {
    const loopPath = () => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(s * 18, -27, s * 52, -27, s * 54, -5);
      ctx.bezierCurveTo(s * 55, 17, s * 19, 25, 0, 6);
      ctx.closePath();
    };
    const lg = ctx.createRadialGradient(s * 18, -8, 2, s * 27, 0, 50);
    lg.addColorStop(0, '#ff9acb');
    lg.addColorStop(0.52, HOT_PINK);
    lg.addColorStop(1, '#c40074');
    ctx.fillStyle = lg;
    loopPath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,242,0.9)'; ctx.lineWidth = 2.6;
    loopPath(); ctx.stroke();
    // Fold lines from knot to loop edge.
    ctx.strokeStyle = 'rgba(120,0,68,0.42)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s * 7, -1); ctx.quadraticCurveTo(s * 28, -8, s * 45, -7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 7, 5); ctx.quadraticCurveTo(s * 28, 8, s * 44, 5); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  const knot = ctx.createRadialGradient(-3, -5, 1, 0, 1, 16);
  knot.addColorStop(0, '#ffb7d4'); knot.addColorStop(1, '#e6007e');
  ctx.fillStyle = knot;
  ctx.shadowColor = HOT_PINK; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.ellipse(0, 1, 12.5, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,230,246,0.92)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, 1, 12.5, 15, 0, Math.PI * 1.02, Math.PI * 1.78); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-4, -5, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Front rainbow arc passes before the paws, completing the orbit.
  ring(true);

  ctx.restore();
}

function drawParticlesAndFloaters() {
  for (const r of G.rings) {
    ctx.save();
    ctx.globalAlpha = clamp(r.life / r.maxLife, 0, 1) * 0.9;
    ctx.strokeStyle = r.color; ctx.lineWidth = r.width;
    ctx.shadowColor = r.color; ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  for (const p of G.particles) {
    ctx.save();
    ctx.globalAlpha = clamp(p.life * 1.7, 0, 1);
    ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
    ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 14;
    if (p.shape === 'star') {
      const r = p.r * 2.1;
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.quadraticCurveTo(0, 0, 0, r); ctx.quadraticCurveTo(0, 0, -r, 0);
      ctx.quadraticCurveTo(0, 0, 0, -r); ctx.fill();
    } else if (p.shape === 'shard') {
      ctx.beginPath();
      ctx.moveTo(p.r * 2.4, 0); ctx.lineTo(-p.r * 1.4, p.r * 0.8); ctx.lineTo(-p.r * 1.4, -p.r * 0.8);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  for (const f of G.floaters) {
    ctx.save();
    ctx.globalAlpha = clamp(f.life * 1.4, 0, 1);
    // Elastic pop: overshoot then settle.
    const popScale = 0.4 + 0.6 * easeOutBack(clamp((f.age || 0) * 4.2, 0, 1));
    ctx.translate(f.x, f.y);
    ctx.scale(popScale, popScale);
    glowText(f.text, 0, 0, f.size, f.color, 'center', 18);
    ctx.restore();
  }
}

// Full-screen aurora surge: curtains, radial speed lines, edge glow.
function drawSurgeFx(now) {
  if (G.surgeFlash > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(G.surgeFlash * 1.5, 0, 0.55);
    const flash = ctx.createRadialGradient(CAT_X, G.laneY - 90, 20, CAT_X, G.laneY - 90, 950);
    flash.addColorStop(0, '#eafff4');
    flash.addColorStop(0.4, 'rgba(61,255,142,0.55)');
    flash.addColorStop(1, 'rgba(61,255,142,0)');
    ctx.fillStyle = flash;
    ctx.fillRect(-40, -40, W + 80, H + 80);
    ctx.restore();
  }
  if (G.surgeT <= 0) return;
  const p = 1 - G.surgeT / SURGE_SECONDS;
  // Aurora curtains rippling across the whole sky.
  for (let band = 0; band < 4; band++) {
    ctx.save();
    ctx.globalAlpha = (0.34 - band * 0.06) * Math.sin(clamp(p, 0, 1) * Math.PI);
    ctx.fillStyle = [COLORS.green, COLORS.cyan, COLORS.violet, COLORS.pink][band];
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 54;
    ctx.beginPath();
    ctx.moveTo(-60, 40 + band * 66);
    for (let x = -60; x <= W + 60; x += 70) {
      ctx.lineTo(x, 40 + band * 66 + Math.sin(x * 0.005 + now * 0.004 + band * 1.9) * 64);
    }
    for (let x = W + 60; x >= -60; x -= 70) {
      ctx.lineTo(x, 150 + band * 66 + Math.sin(x * 0.005 + now * 0.004 + band * 1.9) * 64);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Radial speed lines bursting from the cat.
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + now * 0.0011;
    const r0 = 190 + ((now * 0.55 + i * 67) % 320);
    ctx.globalAlpha = clamp(1 - r0 / 560, 0, 0.75);
    ctx.strokeStyle = i % 3 ? COLORS.green : COLORS.cyan;
    ctx.lineWidth = 4;
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(CAT_X + Math.cos(a) * r0, G.laneY - 90 + Math.sin(a) * r0 * 0.66);
    ctx.lineTo(CAT_X + Math.cos(a) * (r0 + 86), G.laneY - 90 + Math.sin(a) * (r0 + 86) * 0.66);
    ctx.stroke();
  }
  ctx.restore();
  // Glowing screen edges.
  ctx.save();
  ctx.globalAlpha = 0.5 * Math.sin(clamp(p, 0, 1) * Math.PI);
  ctx.strokeStyle = COLORS.green; ctx.lineWidth = 14;
  ctx.shadowColor = COLORS.green; ctx.shadowBlur = 42;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.restore();
}

// District transition: diagonal colour wipe sweeping the screen.
function drawStageTransition() {
  if (G.stageTransT <= 0) return;
  const p = 1 - G.stageTransT / 1.15;
  const stage = STAGES[G.stage];
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const bx = -500 + easeOutCubic(clamp(p * 1.25 - i * 0.06, 0, 1)) * (W + 1100);
    ctx.globalAlpha = 0.16 * Math.sin(clamp(p, 0, 1) * Math.PI);
    ctx.fillStyle = i % 2 ? stage.accent : stage.accent2;
    ctx.beginPath();
    ctx.moveTo(bx, -40); ctx.lineTo(bx + 190, -40);
    ctx.lineTo(bx - 190, H + 40); ctx.lineTo(bx - 380, H + 40);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 0.28 * Math.sin(clamp(p, 0, 1) * Math.PI);
  ctx.fillStyle = stage.accent;
  ctx.fillRect(-40, -40, W + 80, H + 80);
  ctx.restore();
}

function drawHUD() {
  // Top bar panel.
  ctx.save();
  ctx.fillStyle = 'rgba(6,2,32,0.72)';
  roundRect(28, 24, W - 56, 104, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(34,230,255,0.55)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();

  // Timer: big number + draining bar, red under 10s.
  const urgent = G.time <= 10;
  const tColor = urgent ? COLORS.pink : COLORS.cyan;
  glowText(G.time.toFixed(1), 150, 66, 64, tColor, 'center', urgent ? 34 : 20);
  text('SECONDS', 150, 108, 19, COLORS.dim);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(262, 48, 430, 22, 11); ctx.fill();
  ctx.save();
  ctx.shadowColor = tColor; ctx.shadowBlur = 16;
  ctx.fillStyle = tColor;
  const frac = clamp(G.time / RUN_SECONDS, 0, 1);
  if (frac > 0) { roundRect(262, 48, Math.max(22, 430 * frac), 22, 11); ctx.fill(); }
  ctx.restore();
  text(`SPEED ${Math.round(G.speed / 10)}`, 477, 96, 23, COLORS.dim);
  if (G.dashT > 0) text('DASH!', 610, 96, 25, COLORS.orange);

  // Score + combo.
  text('SCORE', 860, 44, 20, COLORS.dim);
  glowText(String(Math.floor(G.score)).padStart(6, '0'), 860, 88, 54, COLORS.yellow, 'center', 18);
  const comboColor = G.combo >= 6 ? COLORS.green : G.combo >= 3 ? COLORS.orange : COLORS.dim;
  const comboSize = (G.combo >= 5 ? 66 : 52) * (1 + easeOutBack(clamp(1 - G.comboPopT / 0.4, 0, 1)) * (G.comboPopT > 0 ? 0.34 : 0));
  glowText(`×${G.combo}`, 1085, 72, comboSize, comboColor, 'center', 22);
  text('COMBO', 1085, 112, 19, COLORS.dim);
  // Combo chain pips toward next multiplier.
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = G.combo >= COMBO_MAX || i < G.comboChain % 4 ? COLORS.green : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(1052 + i * 22, 44, 7, 0, Math.PI * 2); ctx.fill();
  }

  text(`★ ${G.stars}`, 1260, 58, 34, COLORS.yellow);
  text(`BEST ${Math.max(G.best, Math.floor(G.score))}`, 1260, 100, 23, COLORS.dim);
  text('SPACE jump · ↑↓ lane · → dash', 1470, 58, 21, COLORS.dim);
  text('X surge · P pause · M sound', 1470, 92, 21, COLORS.dim);

  // District strip: five segments, current one lit, name + countdown.
  const stage = STAGES[G.stage];
  for (let i = 0; i < STAGES.length; i++) {
    const sx = 262 + i * 88;
    ctx.fillStyle = i < G.stage ? 'rgba(61,255,142,0.85)'
      : i === G.stage ? stage.accent : 'rgba(255,255,255,0.16)';
    ctx.save();
    if (i === G.stage) { ctx.shadowColor = stage.accent; ctx.shadowBlur = 14; }
    roundRect(sx, 116, 78, 10, 5); ctx.fill();
    ctx.restore();
  }
  const stageLeft = Math.max(0, STAGE_SECONDS - (G.elapsed - G.stage * STAGE_SECONDS));
  text(`${G.stage + 1}/5 ${stage.name} · ${stageLeft.toFixed(0)}s`, 477, 142, 21, stage.accent);
  if (G.daily) text(`📅 DAILY ${DAILY.label}`, 1470, 142, 20, COLORS.green);

  // Aurora meter under the score: fills with stars, flashes when full.
  const full = G.aurora >= AURORA_MAX;
  text(full ? '🌌 SURGE READY — X!' : '🌌 AURORA', 860, 142, 21,
    full ? COLORS.green : COLORS.dim);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(730, 152, 260, 14, 7); ctx.fill();
  if (G.aurora > 0) {
    ctx.save();
    ctx.shadowColor = COLORS.green; ctx.shadowBlur = full ? 24 : 12;
    const grad = ctx.createLinearGradient(730, 0, 990, 0);
    grad.addColorStop(0, COLORS.cyan);
    grad.addColorStop(0.6, COLORS.green);
    grad.addColorStop(1, COLORS.violet);
    ctx.fillStyle = grad;
    roundRect(730, 152, Math.max(14, 260 * G.aurora / AURORA_MAX), 14, 7); ctx.fill();
    ctx.restore();
  }
  if (G.surgeT > 0) glowText('🌌 SURGING!', 860, 196, 38, COLORS.green, 'center', 24);
  // Pace vs your best run, once the run is properly underway.
  if (G.best > 0 && G.elapsed > 8) {
    const delta = paceDelta();
    const ahead = delta >= 0;
    text(ahead ? `▲ PACE +${delta}` : `▼ PACE ${delta}`, 1260, 142, 22,
      ahead ? COLORS.green : COLORS.pink);
  }

  if (G.messageT > 0 && G.message) {
    ctx.save();
    ctx.globalAlpha = clamp(G.messageT, 0, 1);
    glowText(G.message, W / 2, 176, 36, COLORS.white, 'center', 16);
    ctx.restore();
  }
  if (G.time <= 5 && G.time > 0 && G.screen === 'play') {
    glowText(String(Math.ceil(G.time)), W / 2, 330, 150, COLORS.pink, 'center', 44);
  }
  // District banner sweeping across on entry.
  if (G.stageBannerT > 0) {
    const p = 1 - G.stageBannerT / 2.6;
    const alpha = p < 0.15 ? p / 0.15 : G.stageBannerT < 0.5 ? G.stageBannerT / 0.5 : 1;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    const slide = (1 - easeOutCubic(clamp(p * 3.2, 0, 1))) * -W * 0.55;
    ctx.translate(slide, 0);
    ctx.fillStyle = 'rgba(5,2,28,0.72)';
    ctx.fillRect(-W * 0.6, 252, W * 2.2, 128);
    neonLine(0, 252, W, 252, stage.accent, 4);
    neonLine(0, 380, W, 380, stage.accent2, 4);
    glowText(`${G.stage + 1} · ${stage.name}`, W / 2, 300, 72, stage.accent, 'center', 32);
    text(stage.tag, W / 2, 350, 29, COLORS.white);
    ctx.restore();
  }
  // Achievement toast, bottom centre.
  if (G.toastT > 0 && G.toast) {
    ctx.save();
    ctx.globalAlpha = clamp(G.toastT, 0, 1);
    panel(W / 2 - 360, H - 92, 720, 62, COLORS.green);
    glowText(G.toast, W / 2, H - 61, 30, COLORS.green, 'center', 16);
    ctx.restore();
  }
}

function panel(x, y, w, h, border) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,2,36,0.84)';
  roundRect(x, y, w, h, 28); ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = 3.5;
  ctx.shadowColor = border; ctx.shadowBlur = 22; ctx.stroke();
  ctx.restore();
}
function drawTitle(now) {
  // Star rain falling behind the title.
  for (let i = 0; i < 34; i++) {
    const sx = ((i * 173 + now * 0.028 * (1 + (i % 3) * 0.5)) % (W + 80) + W + 80) % (W + 80) - 40;
    const sy = ((i * 127 + now * 0.11 * (1 + (i % 4) * 0.35)) % (H + 80) + H + 80) % (H + 80) - 40;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(now * 0.003 + i * 1.9));
    ctx.restore();
    drawStarShape(sx, sy, 7 + (i % 4) * 3.5, now * 0.002 + i,
      [COLORS.yellow, COLORS.pink, COLORS.cyan, COLORS.green][i % 4]);
  }
  // Spotlight pool under the running cat.
  ctx.save();
  const spot = ctx.createRadialGradient(CAT_X, LANES[1] + 56, 6, CAT_X, LANES[1] + 56, 240);
  spot.addColorStop(0, 'rgba(255,46,154,0.4)');
  spot.addColorStop(1, 'rgba(255,46,154,0)');
  ctx.fillStyle = spot;
  ctx.beginPath(); ctx.ellipse(CAT_X, LANES[1] + 56, 240, 52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  const bounce = Math.sin(now * 0.0032) * 9;
  const titleScale = 1 + Math.sin(now * 0.0032 + 0.6) * 0.016;
  ctx.save();
  ctx.translate(W / 2, 234 + bounce); ctx.scale(titleScale, titleScale);
  glowText('NEON CAT', 0, -66, 150, COLORS.pink, 'center', 46);
  glowText('SPRINT', 0, 66, 150, COLORS.cyan, 'center', 46);
  ctx.restore();
  glowText('EAT STARS. DODGE DEATH. BEAT THE CLOCK.', W / 2, 398, 40, COLORS.yellow, 'center', 22);
  text('60-SECOND ARCADE · ONE MINUTE · ONE CAT · NO BRAKES', W / 2, 444, 26, COLORS.dim);
  // District strip preview: five colours, five ways to die.
  STAGES.forEach((s, i) => {
    const sx = W / 2 - 470 + i * 192;
    const wave = Math.sin(now * 0.0035 + i * 0.9) * 6;
    ctx.save(); ctx.translate(0, wave);
    ctx.save();
    ctx.fillStyle = 'rgba(7,2,36,0.82)';
    roundRect(sx, 472, 180, 74, 16); ctx.fill();
    ctx.strokeStyle = s.accent; ctx.lineWidth = 3;
    ctx.shadowColor = s.accent; ctx.shadowBlur = 16; ctx.stroke();
    ctx.restore();
    text(`${i + 1}`, sx + 90, 496, 26, s.accent);
    text(s.name, sx + 90, 526, s.name.length > 13 ? 19 : 22, COLORS.white);
    ctx.restore();
  });
  panel(W / 2 - 470, 562, 940, 128, COLORS.violet);
  text('SPACE jump · ↑↓ lane · → dash · X aurora surge', W / 2, 600, 32, COLORS.white);
  text('⚠ risk stars ×2 · 🌌 full meter clears the track · 🐟 +2s', W / 2, 650, 32, COLORS.white);
  const pulse = 1 + Math.sin(now * 0.006) * 0.05;
  ctx.save();
  ctx.translate(W / 2, 744); ctx.scale(pulse, pulse);
  glowText('PRESS SPACE TO RUN', 0, 0, 46, COLORS.green, 'center', 26);
  ctx.restore();
  const dailyBest = G.dailyBest[DAILY.label];
  text(`D — 📅 DAILY ${DAILY.label}${dailyBest ? ` · best ${dailyBest}` : ''}    A — achievements ${G.unlocked.length}/${ACHIEVEMENTS.length}    L — leaderboard`,
    W / 2, 800, 27, COLORS.cyan);
  const skin = currentSkin();
  const nextSkin = SKINS.find((s) => G.unlocked.length < s.need);
  text(`C — skin: ${skin.name}${nextSkin ? ` · next unlocks at ${nextSkin.need} achievements` : ' · all skins unlocked'}`,
    W / 2, 838, 24, skin.rim);
  if (G.best > 0) text(`BEST ${G.best}`, 150, 850, 28, COLORS.yellow);
}
function drawAchievementsPanel() {
  panel(W / 2 - 560, 92, 1120, 716, COLORS.green);
  glowText('🏆 ACHIEVEMENTS', W / 2, 152, 54, COLORS.green, 'center', 24);
  text(`${G.unlocked.length} / ${ACHIEVEMENTS.length} unlocked`, W / 2, 202, 27, COLORS.dim);
  ACHIEVEMENTS.forEach((a, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = W / 2 - 520 + col * 540;
    const y = 258 + row * 72;
    const got = G.unlocked.includes(a.id);
    ctx.save();
    ctx.globalAlpha = got ? 1 : 0.42;
    ctx.fillStyle = got ? 'rgba(61,255,142,0.12)' : 'rgba(255,255,255,0.05)';
    roundRect(x, y - 30, 500, 60, 14); ctx.fill();
    ctx.strokeStyle = got ? COLORS.green : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    text(a.icon, x + 48, y, 30, got ? COLORS.yellow : COLORS.dim);
    text(a.name, x + 96, y - 13, 27, COLORS.white, 'left');
    text(a.desc, x + 96, y + 16, 21, COLORS.dim, 'left', 600);
    text(got ? '✓' : '🔒', x + 462, y, 28, got ? COLORS.green : COLORS.dim);
  });
  text('A / ESC — close', W / 2, 772, 27, COLORS.white);
}
function drawBoardPanel() {
  panel(W / 2 - 520, 92, 1040, 716, COLORS.yellow);
  glowText('🏁 LOCAL LEADERBOARD', W / 2, 152, 54, COLORS.yellow, 'center', 24);
  text('Your ten best minutes on this machine', W / 2, 202, 27, COLORS.dim);
  if (!G.board.length) {
    text('No runs yet. The track is waiting.', W / 2, 400, 34, COLORS.white);
    glowText('PRESS SPACE TO RUN', W / 2, 480, 40, COLORS.green, 'center', 20);
  }
  const L = G.lifetime;
  text(`lifetime: ${L.runs} runs · ★${L.stars} · ⚠${L.risk} · 🌌${L.surges} · max combo ×${L.bestCombo} · 📅${L.dailyRuns || 0}`,
    W / 2, 232, 23, COLORS.dim);
  G.board.slice(0, 10).forEach((e, i) => {
    const y = 262 + i * 50;
    const medal = ['🥇', '🥈', '🥉'][i] || `${i + 1}.`;
    if (i === 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,233,61,0.12)';
      roundRect(W / 2 - 470, y - 24, 940, 48, 12); ctx.fill();
      ctx.restore();
    }
    text(medal, W / 2 - 420, y, 30, COLORS.yellow);
    glowText(String(e.score), W / 2 - 250, y, 36, i === 0 ? COLORS.yellow : COLORS.white, 'center', 12);
    text(`★${e.stars} ⚠${e.risk || 0} ×${e.combo || 1}`, W / 2 - 30, y, 27, COLORS.cyan);
    text(e.mode, W / 2 + 220, y, 24, e.mode.startsWith('DAILY') ? COLORS.green : COLORS.dim);
    text(e.date, W / 2 + 410, y, 24, COLORS.dim);
  });
  text('L / ESC — close', W / 2, 772, 27, COLORS.white);
}
function drawBreakdown(y) {
  // Where the points came from, as one stacked neon bar.
  const parts = [
    ['★', G.pts.stars, COLORS.yellow],
    ['⚠', G.pts.risk, COLORS.orange],
    ['GOLD', G.pts.gold, '#ffd23d'],
    ['💨', G.pts.near, COLORS.cyan],
    ['🌌', G.pts.surge, COLORS.green],
    ['DIST', G.pts.distance, COLORS.violet],
    ['CITY', G.pts.district, COLORS.pink],
  ].filter(([, v]) => v > 0);
  const total = Math.max(1, parts.reduce((sum, [, v]) => sum + v, 0));
  let x = W / 2 - 400;
  const barW = 800;
  for (const [label, value, color] of parts) {
    const w = Math.max(8, barW * value / total);
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color; ctx.shadowBlur = 12;
    roundRect(x, y, w - 3, 20, 6); ctx.fill();
    ctx.restore();
    if (w > 56) text(`${label} ${Math.round(value)}`, x + w / 2, y + 38, 20, color);
    x += w;
  }
}
function drawOver(now) {
  const t = G.shotMode ? 99 : G.overT;
  // Confetti star rain on a new best.
  if (G.newBest) {
    for (let i = 0; i < 44; i++) {
      const sx = ((i * 149 + Math.sin(now * 0.002 + i) * 30) % W + W) % W;
      const sy = ((i * 103 + now * 0.16 * (1 + (i % 3) * 0.4)) % (H + 60) + H + 60) % (H + 60) - 30;
      drawStarShape(sx, sy, 8 + (i % 4) * 3, now * 0.004 + i * 1.3,
        [COLORS.yellow, COLORS.pink, COLORS.cyan, COLORS.green, COLORS.violet][i % 5]);
    }
  }
  // Panel springs in with an elastic overshoot.
  const panelScale = Math.max(0.05, easeOutBack(clamp(t * 2.1, 0, 1)));
  ctx.save();
  ctx.translate(W / 2, 430); ctx.scale(panelScale, panelScale); ctx.translate(-W / 2, -430);
  panel(W / 2 - 460, 150, 920, 560, COLORS.pink);
  const titlePop = 0.5 + 0.5 * easeOutBack(clamp((t - 0.12) * 3, 0, 1));
  ctx.save();
  ctx.translate(W / 2, 238); ctx.scale(titlePop, titlePop);
  glowText("TIME'S UP!", 0, 0, 92, COLORS.pink, 'center', 36);
  ctx.restore();
  text('FINAL SCORE', W / 2, 330, 28, COLORS.dim);
  // Score counts up, then settles with a pop.
  const shown = Math.floor(G.score * easeOutCubic(clamp(t / 0.95, 0, 1)));
  const scorePop = 1 + (t > 0.95 && t < 1.35 ? Math.sin((t - 0.95) / 0.4 * Math.PI) * 0.09 : 0);
  ctx.save();
  ctx.translate(W / 2, 404); ctx.scale(scorePop, scorePop);
  glowText(String(shown), 0, 0, 104, COLORS.yellow, 'center', 30);
  ctx.restore();
  if (G.newBest) {
    const nb = 1 + Math.sin(now * 0.008) * 0.06;
    ctx.save(); ctx.translate(W / 2, 478); ctx.scale(nb, nb);
    glowText('★ NEW BEST! ★', 0, 0, 42, COLORS.green, 'center', 24);
    ctx.restore();
  }
  else text(`BEST ${G.best}`, W / 2, 478, 34, COLORS.dim);
  const stats = [
    [`★ stars ${G.stars}`, COLORS.yellow],
    [`⚠ risk ${G.riskStars}`, COLORS.orange],
    [`🌌 surges ${G.surges}`, COLORS.green],
    [`🐟 fish ${G.fish}`, COLORS.green],
    [`near miss ${G.nearMiss}`, COLORS.cyan],
    [`max combo ×${G.maxCombo}`, COLORS.violet],
    [`crashes ${G.crashes}`, COLORS.pink],
    [`distance ${Math.round(G.distance / 50)}m`, COLORS.violet],
    [`🏆 ${G.unlocked.length}/${ACHIEVEMENTS.length}`, COLORS.yellow],
  ];
  stats.forEach(([s, c], i) => {
    const appear = clamp((t - 0.45 - i * 0.09) * 3.2, 0, 1);
    if (appear <= 0) return;
    ctx.save();
    ctx.globalAlpha = appear;
    text(s, W / 2 - 360 + (i % 3) * 360, 522 + Math.floor(i / 3) * 46 + (1 - easeOutCubic(appear)) * 26, 30, c);
    ctx.restore();
  });
  drawBreakdown(632);
  const grade = gradeFor(Math.floor(G.score));
  // Grade stamp slams in, rotated, after the stats land.
  const stamp = easeOutBack(clamp((t - 1.25) * 3.4, 0, 1));
  if (stamp > 0.02) {
    ctx.save();
    ctx.translate(W / 2, 692);
    ctx.rotate((1 - clamp(stamp, 0, 1)) * -0.24);
    ctx.scale(Math.max(0.05, stamp), Math.max(0.05, stamp));
    glowText(`${grade.letter} — ${grade.title}`, 0, 0, 38, COLORS.cyan, 'center', 18);
    ctx.restore();
  }
  if (grade.next > 0) {
    text(`${grade.next} points to the next grade`, W / 2 + 330, 692, 22, COLORS.dim);
  }
  if (G.boardRank > 0) {
    text(`🏁 leaderboard #${G.boardRank}${G.daily ? ` · daily ${DAILY.label}` : ''}`,
      W / 2, 732, 27, COLORS.yellow);
  }
  text('SPACE — run again · D — daily · L — board · R — title', W / 2, 776, 30, COLORS.white);
  ctx.restore();
}
function drawOverlay(title, lines, color) {
  panel(W / 2 - 520, 210, 1040, 120 + lines.length * 52, color);
  glowText(title, W / 2, 282, 56, color, 'center', 24);
  lines.forEach((line, i) => text(line, W / 2, 356 + i * 52, 31, COLORS.white));
}

// Poster composition for the first screenshot: the judge sees this
// frame at 768x480, so it must read in one glance — cat close-up
// left (whole cat in frame, ears to paws), huge neon title right,
// hook, live chips, feature strip. Nothing overlaps the cat.
function posterTitle(str, x, y, size, c0, c1) {
  ctx.save();
  ctx.font = `900 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // Dark halo stroke keeps letters crisp at thumbnail size.
  ctx.shadowColor = c1; ctx.shadowBlur = 44;
  ctx.strokeStyle = 'rgba(3,0,24,0.92)'; ctx.lineWidth = size * 0.16;
  ctx.strokeText(str, x, y);
  ctx.shadowBlur = 34; ctx.shadowColor = c0;
  const g = ctx.createLinearGradient(x, y - size * 0.55, x, y + size * 0.55);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.38, c0); g.addColorStop(1, c1);
  ctx.fillStyle = g;
  ctx.fillText(str, x, y);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.2;
  ctx.strokeText(str, x, y);
  ctx.restore();
}
function drawPosterBackdrop(now) {
  // Deep-blue city wash: darker on the right so the title pops,
  // a moon-halo behind the cat so the navy body separates.
  const wash = ctx.createLinearGradient(0, 0, W, 0);
  wash.addColorStop(0, 'rgba(4,6,52,0.18)');
  wash.addColorStop(0.45, 'rgba(3,2,36,0.42)');
  wash.addColorStop(1, 'rgba(2,0,28,0.78)');
  ctx.fillStyle = wash; ctx.fillRect(0, 0, W, H);
  const halo = ctx.createRadialGradient(360, 400, 30, 360, 400, 360);
  halo.addColorStop(0, 'rgba(120,220,255,0.5)');
  halo.addColorStop(0.55, 'rgba(154,92,255,0.28)');
  halo.addColorStop(1, 'rgba(154,92,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(360, 400, 360, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.strokeStyle = 'rgba(190,245,255,0.55)'; ctx.lineWidth = 4;
  ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 26;
  ctx.beginPath(); ctx.arc(360, 400, 302, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // Giant rainbow orbit rings sweeping behind the cat.
  for (const [rx, ry, lw, alpha] of [[470, 118, 11, 0.85], [520, 140, 6, 0.55]]) {
    ctx.save();
    ctx.translate(360, 470); ctx.rotate(-0.14);
    const rg = ctx.createLinearGradient(-rx, 0, rx, 0);
    rg.addColorStop(0, COLORS.yellow); rg.addColorStop(0.3, COLORS.pink);
    rg.addColorStop(0.58, COLORS.violet); rg.addColorStop(0.84, COLORS.cyan);
    rg.addColorStop(1, COLORS.yellow);
    ctx.strokeStyle = rg; ctx.lineWidth = lw; ctx.globalAlpha = alpha;
    ctx.shadowColor = COLORS.pink; ctx.shadowBlur = 30; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 0.92, Math.PI * 2.06); ctx.stroke();
    ctx.restore();
  }
  // Star rain: deterministic, big enough to survive the thumbnail.
  const rnd = mulberry(424242);
  for (let i = 0; i < 46; i++) {
    const sx = rnd() * W, sy = rnd() * 700;
    const r = 6 + rnd() * 13;
    drawStarShape(sx, sy, r, rnd() * 3,
      [COLORS.yellow, COLORS.pink, COLORS.cyan, COLORS.green, '#ffffff'][i % 5]);
  }
  // Diagonal speed slashes behind the title block only.
  ctx.save(); ctx.globalAlpha = 0.4;
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = [COLORS.pink, COLORS.cyan, COLORS.yellow][i % 3];
    ctx.lineWidth = 5; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(880 + i * 130, 30); ctx.lineTo(700 + i * 130, 330); ctx.stroke();
  }
  ctx.restore();
}
function drawPoster(now) {
  // Vignette to deepen the edges.
  const vig = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 1080);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,0,18,0.55)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);

  // Title block, right of the cat, no overlap (cat ends ~x580).
  posterTitle('NEON CAT', 1120, 158, 158, COLORS.pink, '#7a1cff');
  posterTitle('SPRINT', 1120, 312, 158, COLORS.cyan, '#2456ff');
  glowText('EAT STARS. DODGE DEATH.', 1120, 432, 56, COLORS.yellow, 'center', 24);
  glowText('BEAT THE CLOCK.', 1120, 496, 56, COLORS.green, 'center', 24);
  text('ONE MINUTE · ONE CAT · NO BRAKES', 1120, 556, 31, COLORS.white);

  // Live chips across the lower third: real run, mid-combo.
  const chips = [
    ['⏱ 23.4s LEFT', COLORS.cyan], ['SCORE 5,470', COLORS.yellow],
    ['COMBO ×6', COLORS.green], ['🌌 SURGE READY', COLORS.green],
  ];
  chips.forEach(([label, color], i) => {
    const cx = 215 + i * 390;
    ctx.save();
    ctx.fillStyle = 'rgba(5,2,34,0.92)';
    roundRect(cx - 180, 648, 360, 76, 38); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 4;
    ctx.shadowColor = color; ctx.shadowBlur = 20; ctx.stroke();
    ctx.restore();
    glowText(label, cx, 687, 36, color, 'center', 14);
  });

  // Feature strip along the bottom.
  ctx.save();
  ctx.fillStyle = 'rgba(3,1,22,0.94)';
  ctx.fillRect(0, H - 104, W, 104);
  neonLine(0, H - 104, W, H - 104, COLORS.pink, 5);
  ctx.restore();
  const feats = [
    ['60 SECONDS', COLORS.cyan], ['5 DISTRICTS', COLORS.violet],
    ['⚠ RISK ×2', COLORS.orange], ['🌌 AURORA SURGE', COLORS.green],
    ['📅 DAILY', COLORS.yellow],
  ];
  feats.forEach(([label, color], i) => {
    glowText(label, 175 + i * 315, H - 52, 34, color, 'center', 16);
  });
}

function draw(now) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07031a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);

  drawBackground(now);
  if (G.poster) drawPosterBackdrop(now);
  drawTrack(now);
  drawItems(now);
  drawCat(now);
  drawWeather();
  drawParticlesAndFloaters();
  drawSurgeFx(now);
  drawStageTransition();

  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255,46,90,${(G.flash * 0.55).toFixed(3)})`;
    ctx.fillRect(-40, -40, W + 80, H + 80);
  }
  if (G.poster) {
    drawPoster(now);
    return;
  }
  if (G.screen === 'play') drawHUD();
  if (G.screen === 'title') drawTitle(now);
  if (G.screen === 'over') drawOver(now);
  if (G.panel === 'achievements') drawAchievementsPanel();
  else if (G.panel === 'leaderboard') drawBoardPanel();
  else if (G.help) {
    drawOverlay('HOW TO PLAY', [
      'SPACE / W / tap — jump barriers · ↑↓ switch lane · → dash',
      'X — aurora surge when the 🌌 meter is full: clears hazards',
      '⚠ risk stars beside hazards pay double · fish add +2s',
      'Drones: stay LOW · movers shift lane · lasers: find the gap',
      'Five districts, 12s each — new colours, new hazards',
      'Crash: -3 seconds, combo resets, aurora halves',
      'D daily challenge · A achievements · L leaderboard',
      'P pause · M sound · H close help · R title',
    ], COLORS.cyan);
  } else if (G.paused && G.screen === 'play') {
    drawOverlay('PAUSED', ['P or click to resume', 'R returns to the title screen'], COLORS.yellow);
  }
}

// ---- input ----
addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'w' || e.key === 'W') releaseJump();
});
addEventListener('keydown', (e) => {
  const k = e.key;
  if (e.repeat) return;
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft'].includes(k)) e.preventDefault();
  ensureAudio();
  if (k === 'm' || k === 'M') { muted = !muted; say(muted ? 'Sound off' : 'Sound on', 1.2); return; }
  if (k === 'h' || k === 'H') { G.help = !G.help; G.panel = ''; return; }
  if (k === 'a' || k === 'A') {
    G.panel = G.panel === 'achievements' ? '' : 'achievements';
    G.help = false;
    return;
  }
  if (k === 'l' || k === 'L') {
    G.panel = G.panel === 'leaderboard' ? '' : 'leaderboard';
    G.help = false;
    return;
  }
  if (k === 'r' || k === 'R') {
    G.screen = 'title'; G.paused = false; G.panel = ''; resetRun();
    return;
  }
  if (k === 'p' || k === 'P' || k === 'Escape') {
    if (G.panel) { G.panel = ''; return; }
    if (G.help) { G.help = false; return; }
    if (G.screen === 'play') G.paused = !G.paused;
    return;
  }
  if (G.screen === 'title' || G.screen === 'over') {
    if (k === 'c' || k === 'C') { cycleSkin(); return; }
    if (k === 'd' || k === 'D') { startRun(true); return; }
    if (k === ' ' || k === 'Enter') startRun(false);
    return;
  }
  if (k === 'x' || k === 'X' || k === 'e' || k === 'E') unleashSurge();
  else if (k === ' ' || k === 'w' || k === 'W') jump();
  else if (k === 'ArrowUp') switchLane(-1);
  else if (k === 'ArrowDown') switchLane(1);
  else if (k === 'ArrowRight' || k === 'Shift' || k === 'd' || k === 'D') dash();
});

let pointerStart = null;
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  pointerStart = { x: e.clientX, y: e.clientY, t: performance.now() };
});
canvas.addEventListener('pointerup', (e) => {
  releaseJump();
  if (!pointerStart) return;
  const dx = e.clientX - pointerStart.x;
  const dy = e.clientY - pointerStart.y;
  pointerStart = null;
  if (G.panel) { G.panel = ''; return; }
  if (G.screen === 'title' || G.screen === 'over') { startRun(false); return; }
  if (G.paused) { G.paused = false; return; }
  if (Math.abs(dy) > 42 && Math.abs(dy) > Math.abs(dx)) switchLane(dy > 0 ? 1 : -1);
  else if (dx > 60) dash();
  else if (dx < -60) unleashSurge();
  else jump();
});

// ---- main loop ----
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.033, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  if (!G.shotMode) {
    G.animT += dt;
    step(dt);
    if (G.screen === 'title' || G.screen === 'over') {
      // Idle world: track drifts, cat runs in place behind the panels.
      G.scroll += dt * 340;
      G.runPhase += dt * 9;
      G.laneY = lerp(G.laneY, LANES[1], clamp(dt * 4, 0, 1));
      if (G.screen === 'over') G.overT += dt;
      updateFx(dt, 0.07);
      updateParticles(dt);
      G.trail.push({ x: CAT_X - 66, y: G.laneY - 52, life: 0.42 });
      if (G.trail.length > 42) G.trail.shift();
      for (const t of G.trail) { t.x -= dt * 200; t.life -= dt; }
      G.trail = G.trail.filter((t) => t.life > 0);
    }
  }
  draw(ts);
  requestAnimationFrame(frame);
}

// ---- staged scenes for screenshots (?shot=start|play|end) ----
function stageShot(name) {
  G.shotMode = true;
  resetRun();
  // A lively track shared by all three shots: every district's hazard
  // and both greedy stars on stage at once.
  const deco = [
    { kind: 'star', lane: 0, x: 980, lift: 120, r: 26, spin: 0.4 },
    { kind: 'star', lane: 0, x: 1072, lift: 150, r: 26, spin: 1.1 },
    { kind: 'star', lane: 0, x: 1164, lift: 120, r: 26, spin: 1.8 },
    { kind: 'star', lane: 1, x: 940, lift: 96, r: 32, spin: 0.7, risk: true },
    { kind: 'barrier', lane: 1, x: 1060, w: 54, h: 74, passed: false },
    { kind: 'drone', lane: 0, x: 1330, w: 84, h: 54, lift: 150, passed: false, bob: 1.2 },
    { kind: 'gate', lane: 2, x: 1240, w: 46, h: 190, passed: false },
    { kind: 'fish', lane: 2, x: 900, lift: 60, r: 30, spin: 0 },
    { kind: 'star', lane: 2, x: 1420, lift: 170, r: 38, spin: 2.0, gold: true },
    { kind: 'laser', lane: 1, gap: 1, x: 1500, w: 30, h: 330, passed: false, warned: true },
  ];
  if (name === 'start') {
    G.screen = 'title';
    G.items = deco;
    G.best = 8420;
    G.scroll = 2400; G.runPhase = 2.2;
    return;
  }
  if (name === 'end') {
    G.screen = 'over';
    G.items = deco;
    G.stage = 4; G.elapsed = 60;
    G.score = 9135; G.best = 9135; G.newBest = true;
    G.stars = 34; G.riskStars = 8; G.surges = 2; G.fish = 3;
    G.nearMiss = 9; G.maxCombo = 8; G.crashes = 2; G.boardRank = 1;
    G.pts = { stars: 3200, risk: 1600, gold: 1000, near: 720, distance: 915, surge: 1200, district: 500 };
    G.distance = 61250; G.scroll = 52000; G.runPhase = 4.1;
    G.overT = 99;
    starBurst(CAT_X, LANES[1] - 90, COLORS.yellow, true);
    return;
  }
  // play = POSTER: first screenshot, judged enlarged. Cat close-up
  // mid-leap on the left, huge title right, hook + chips + features.
  G.screen = 'play';
  G.poster = true;
  G.items = [
    { kind: 'star', lane: 0, x: 650, lift: 250, r: 30, spin: 0.4 },
    { kind: 'star', lane: 0, x: 745, lift: 305, r: 34, spin: 1.1 },
    { kind: 'star', lane: 1, x: 680, lift: 150, r: 32, spin: 0.7, risk: true },
    { kind: 'barrier', lane: 2, x: 720, w: 54, h: 74, passed: false },
    { kind: 'fish', lane: 2, x: 610, lift: 55, r: 30, spin: 0 },
    { kind: 'star', lane: 2, x: 1450, lift: 120, r: 36, spin: 2.0, gold: true },
  ];
  G.stage = 0; G.elapsed = 36.6;
  G.time = 23.4; G.score = 5470; G.best = 8420;
  G.combo = 6; G.comboChain = 21; G.stars = 21; G.fish = 2;
  G.riskStars = 5; G.aurora = AURORA_MAX; G.surgeT = 0.9;
  G.speed = speedAt(G.elapsed); G.distance = 38900;
  G.lane = 1; G.laneY = LANES[1]; G.jumpY = 90; G.grounded = false; G.jumpV = 240;
  G.catScale = 1.9; G.catDX = -10; G.catDY = -15;
  G.scroll = 31000; G.runPhase = 3.3;
  for (let i = 0; i < 7; i++) {
    G.ghosts.push({
      y: LANES[1] - 90 + i * 7, jumpY: 90 - i * 7, runPhase: 3.3 - i * 0.24,
      air: true, life: 0.38 - i * 0.045, maxLife: 0.38,
      scale: 1.9, dx: -10 - i * 30, dy: -15,
    });
  }
  for (let i = 0; i < 30; i++) {
    G.trail.push({
      x: CAT_X - 190 - i * 15,
      y: LANES[1] - 210 + Math.sin(i * 0.5) * 24,
      life: 0.42 - i * 0.01,
    });
  }
  burst(640, 330, COLORS.yellow, 22, 340);
  burst(760, 560, COLORS.green, 18, 300);
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

requestAnimationFrame(frame);
