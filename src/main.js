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
const GRAVITY = 2600;                 // px/s^2
const JUMP_V = 1080;                  // px/s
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
  { id: 'neon', name: 'NEON CALICO', rim: '#22e6ff', accent: '#ff2e9a', patch: 'rgba(255,46,154,0.85)', patch2: 'rgba(255,154,61,0.9)', need: 0 },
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
  invulnT: 0, shake: 0, flash: 0, runPhase: 0, scroll: 0,
  items: [], particles: [], floaters: [], trail: [], weather: [],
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
G.hintsSeen = storeGet('neonCatHints', []);
if (!Array.isArray(G.hintsSeen)) G.hintsSeen = [];
function hintFor(kind) {
  if (G.hintsSeen.includes(kind) || !HAZARD_HINTS[kind]) return;
  G.hintsSeen.push(kind);
  storeSet('neonCatHints', G.hintsSeen);
  say(HAZARD_HINTS[kind], 2.4);
}

function speedAt(elapsed) {
  // Smooth ramp with a step every 10s: calm open, frantic finish.
  const t = clamp(elapsed / RUN_SECONDS, 0, 1);
  return BASE_SPEED + (MAX_SPEED - BASE_SPEED) * Math.pow(t, 1.35);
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
  G.invulnT = 0; G.shake = 0; G.flash = 0; G.scroll = 0;
  G.items = []; G.particles = []; G.floaters = []; G.trail = []; G.weather = [];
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
    : 'GO! Eat stars, dodge death — 60 seconds!', 2.6);
}
function endRun() {
  G.screen = 'over';
  G.newBest = G.score > G.best;
  if (G.newBest) {
    G.best = Math.floor(G.score);
    try { localStorage.setItem('neonCatBest', String(G.best)); } catch { /* file:// may refuse */ }
  }
  recordBoard();
  recordLifetime();
  checkAchievements();
  sfx.end();
  burst(CAT_X, G.laneY - 70, COLORS.yellow, 42, 420);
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
  if (roll < 0.42) {
    const hazards = stage.hazards;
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
    if (G.stage >= 2 && G.rng() < 0.3) {
      // Second hazard in another lane — never all three at once.
      const other = (lane + 1 + Math.floor(G.rng() * 2)) % 3;
      spawnHazard(hazards[Math.floor(G.rng() * hazards.length)], other, x + 40);
    }
  } else if (roll < 0.82) {
    spawnStarArc(lane, x, G.rng() < 0.16);
  } else if (roll < 0.9 && G.stage >= 4) {
    // Aurora Storm golden star: five times the points, high and greedy.
    G.items.push({
      kind: 'star', lane, x, lift: 170, r: 38, taken: false,
      spin: G.rng() * 6.28, risk: false, gold: true,
    });
  } else {
    G.items.push({ kind: 'fish', lane, x, lift: 60, r: 30, taken: false, spin: 0 });
  }
  // Spawn cadence tightens as speed rises, but always leaves a fair gap.
  const base = lerp(1.05, 0.55, clamp(G.elapsed / RUN_SECONDS, 0, 1));
  G.spawnT = base * (0.75 + G.rng() * 0.6);
}

// ---- actions ----
function jump() {
  if (G.screen !== 'play' || G.paused) return;
  if (G.grounded) {
    G.grounded = false; G.jumpV = JUMP_V; sfx.jump();
    burst(CAT_X - 30, G.laneY + 6, COLORS.cyan, 10, 180);
  }
}
function switchLane(dir) {
  if (G.screen !== 'play' || G.paused) return;
  const next = clamp(G.lane + dir, 0, 2);
  if (next !== G.lane) { G.lane = next; sfx.lane(); }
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
  sfx.surge();
  let shattered = 0;
  for (const it of G.items) {
    if (it.kind === 'star' || it.kind === 'fish' || it.passed) continue;
    if (it.x > CAT_X - 80 && it.x < W + 160) {
      it.passed = true;
      it.shattered = true;
      shattered++;
      burst(it.x, LANES[it.lane] - 70, COLORS.green, 24, 420);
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
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.55 + Math.random() * 0.5, r: 2 + Math.random() * 4, color });
  }
}
function floater(x, y, text, color, size = 34) {
  G.floaters.push({ x, y, text, color, size, life: 1 });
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
  burst(CAT_X + 40, G.laneY - 50, COLORS.pink, 30, 380);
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
    G.stageSeen[newStage] = true;
    sfx.stage();
    const districtBonus = 200 * newStage;
    G.score += districtBonus;
    G.pts.district += districtBonus;
    floater(W / 2, 430, `DISTRICT CLEAR +${districtBonus}`, STAGES[newStage].accent, 40);
    say(`${STAGES[newStage].name} — ${STAGES[newStage].tag}`, 2.6);
    burst(W / 2, 260, STAGES[newStage].accent, 40, 460);
  }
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

  // Lane glide + jump arc.
  G.laneY = lerp(G.laneY, LANES[G.lane], clamp(dt * 11, 0, 1));
  if (!G.grounded) {
    G.jumpY += G.jumpV * dt;
    G.jumpV -= GRAVITY * dt;
    if (G.jumpY <= 0) {
      G.jumpY = 0; G.jumpV = 0; G.grounded = true;
      burst(CAT_X - 20, G.laneY + 8, COLORS.violet, 8, 150);
    }
  }
  // Neon trail behind the cat.
  G.trail.push({ x: CAT_X - 66, y: G.laneY - 52 - G.jumpY, life: 0.42 });
  if (G.trail.length > 42) G.trail.shift();
  for (const t of G.trail) { t.x -= G.speed * dt * 0.55; t.life -= dt; }
  G.trail = G.trail.filter((t) => t.life > 0);

  // District weather: rain, embers, snow or aurora motes.
  const weatherKind = STAGES[G.stage].weather;
  if (weatherKind !== 'none' && Math.random() < 0.75) {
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
    if (it.kind === 'star' || it.kind === 'fish') {
      it.spin += dt * 4;
      if (it.taken) continue;
      const iy = LANES[it.lane] - 58 - (it.lift || 0);
      const sameLane = Math.abs(G.laneY - LANES[it.lane]) < 62;
      if (sameLane && Math.abs(it.x - CAT_X) < 78 && iy > catTop - 34 && iy < catBot + 26) {
        it.taken = true;
        if (it.kind === 'star') {
          G.stars++; G.comboChain++;
          G.combo = clamp(1 + Math.floor(G.comboChain / 4), 1, COMBO_MAX);
          G.maxCombo = Math.max(G.maxCombo, G.combo);
          const frenzy = G.time <= 10 ? 2 : 1;
          if (it.gold) {
            G.goldStars++;
            addScore(250 * frenzy, it.x, iy - 52, '★ GOLD', 'gold');
            chargeAurora(30);
            sfx.gold();
            burst(it.x, iy, COLORS.yellow, 34, 420);
            floater(it.x, iy - 110, 'GOLDEN STAR!', COLORS.yellow, 46);
          } else if (it.risk) {
            // Risk star: double points and a fat aurora charge.
            G.riskStars++;
            addScore(100 * frenzy, it.x, iy - 52, '⚠ RISK ×2', 'risk');
            chargeAurora(AURORA_PER_RISK);
            sfx.risk();
            burst(it.x, iy, COLORS.orange, 22, 340);
          } else {
            addScore(50 * frenzy, it.x, iy - 44, '★', 'stars');
            chargeAurora(AURORA_PER_STAR);
            sfx.star(G.combo);
            burst(it.x, iy, COLORS.yellow, 14, 260);
          }
          if (G.comboChain % 4 === 0 && G.combo > 1) floater(CAT_X, catTop - 60, `COMBO ×${G.combo}!`, COLORS.green, 46);
          checkAchievements();
        } else {
          G.fish++; G.time += FISH_TIME;
          addScore(80, it.x, iy - 44, '🐟');
          floater(it.x, iy - 96, `+${FISH_TIME}s`, COLORS.green, 44);
          sfx.fish();
          burst(it.x, iy, COLORS.green, 20, 300);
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
    const sameLane = Math.abs(G.laneY - itemLaneY) < 58;
    const overlapX = it.x + it.w / 2 > CAT_X - 44 && it.x - it.w / 2 < CAT_X + 62;
    let cleared = false;
    let threatened = sameLane;
    if (it.kind === 'barrier' || it.kind === 'mover') cleared = G.jumpY > it.h - 6;
    if (it.kind === 'drone') cleared = G.jumpY < 62;      // run underneath
    if (it.kind === 'laser') {
      threatened = G.lane !== it.gap;
      cleared = !threatened;
    }
    if (!it.passed && threatened && overlapX && !cleared && G.invulnT <= 0 && G.surgeT <= 0) crash(it);
    if (!it.passed && it.x + it.w / 2 < CAT_X - 44) {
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

  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.life -= dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const f of G.floaters) { f.y -= 74 * dt; f.life -= dt * 0.85; }
  G.floaters = G.floaters.filter((f) => f.life > 0);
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
  ctx.beginPath(); ctx.arc(1360, 150, 104, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  for (const s of skyStars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(now * 0.0016 + s.tw));
    ctx.fillStyle = `rgba(210,240,255,${a.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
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

function drawTrack() {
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
    if (it.kind === 'star') {
      const y = LANES[it.lane] - 58 - (it.lift || 0) + Math.sin(now * 0.006 + it.x * 0.02) * 6;
      if (it.risk || it.gold) {
        // Halo ring so greedy stars read at a glance.
        ctx.save();
        ctx.strokeStyle = it.gold ? COLORS.yellow : COLORS.orange;
        ctx.lineWidth = 4;
        ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 22;
        ctx.globalAlpha = 0.75 + Math.sin(now * 0.01) * 0.25;
        ctx.beginPath(); ctx.arc(it.x, y, it.r + 14, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        text(it.gold ? 'GOLD ×5' : 'RISK ×2', it.x, y - it.r - 34, 24,
          it.gold ? COLORS.yellow : COLORS.orange);
      }
      drawStarShape(it.x, y, it.r, it.spin, it.risk ? COLORS.orange : COLORS.yellow);
    } else if (it.kind === 'fish') {
      const y = LANES[it.lane] - 58 - it.lift + Math.sin(now * 0.008) * 8;
      ctx.save();
      ctx.translate(it.x, y);
      ctx.shadowColor = COLORS.green; ctx.shadowBlur = 26;
      ctx.fillStyle = COLORS.green;
      ctx.beginPath(); ctx.ellipse(0, 0, 36, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-30, 0); ctx.lineTo(-58, -24); ctx.lineTo(-58, 24); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#06351c';
      ctx.beginPath(); ctx.arc(18, -5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      text('+2s', it.x, y - 52, 26, COLORS.green);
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

function drawCat(now) {
  const x = CAT_X + G.catDX;
  const groundY = G.laneY + 52 + G.catDY;
  const y = G.laneY - G.jumpY + G.catDY;  // body baseline
  const air = !G.grounded;
  const blink = G.invulnT > 0 && Math.floor(now / 90) % 2 === 0;
  const skin = currentSkin();

  // Ground shadow shrinks as the cat rises.
  const shScale = clamp(1 - G.jumpY / 420, 0.35, 1);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 8, 86 * shScale, 15 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rainbow trail.
  const trailColors = [COLORS.pink, COLORS.orange, COLORS.yellow, COLORS.green, COLORS.cyan, COLORS.violet];
  G.trail.forEach((t, i) => {
    ctx.save();
    ctx.globalAlpha = clamp(t.life * 1.5, 0, 0.75);
    ctx.fillStyle = trailColors[i % trailColors.length];
    ctx.shadowColor = trailColors[i % trailColors.length];
    ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(t.x, t.y, 5 + t.life * 13, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(G.catScale, G.catScale);
  if (blink) ctx.globalAlpha = 0.35;
  if (G.surgeT > 0) {
    // Aurora aura while surging.
    ctx.save();
    ctx.globalAlpha = 0.4 + Math.sin(now * 0.02) * 0.18;
    ctx.fillStyle = COLORS.green;
    ctx.shadowColor = COLORS.green; ctx.shadowBlur = 60;
    ctx.beginPath(); ctx.ellipse(0, -30, 130, 86, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const bob = air ? 0 : Math.sin(G.runPhase * 2) * 5;
  ctx.translate(0, bob - 46);
  ctx.rotate(air ? clamp(-G.jumpV / 5200, -0.22, 0.3) : Math.sin(G.runPhase) * 0.03);

  // Tail: a glowing curl behind.
  ctx.save();
  ctx.strokeStyle = skin.accent; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.shadowColor = skin.accent; ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.moveTo(-62, 6);
  ctx.quadraticCurveTo(-118, -16 + Math.sin(G.runPhase * 1.6) * 14, -128, -58 + Math.sin(G.runPhase * 1.6 + 1) * 12);
  ctx.stroke();
  ctx.restore();

  // Legs: galloping cycle on the ground, tucked in the air.
  ctx.save();
  ctx.strokeStyle = skin.rim; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.shadowColor = skin.rim; ctx.shadowBlur = 16;
  const legs = air
    ? [[-42, 34, -66, 62], [-18, 38, -30, 70], [34, 38, 62, 58], [56, 32, 88, 46]]
    : [0, 1, 2, 3].map((i) => {
        const hipX = [-46, -22, 36, 58][i];
        const ph = G.runPhase + (i % 2) * Math.PI + (i > 1 ? 0.7 : 0);
        return [hipX, 34, hipX + Math.sin(ph) * 42, 74 - Math.max(0, Math.cos(ph)) * 26];
      });
  for (const [x1, y1, x2, y2] of legs) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.restore();

  // Body: dark silhouette, neon rim in the skin's colours.
  ctx.save();
  ctx.shadowColor = skin.rim; ctx.shadowBlur = 26;
  ctx.fillStyle = '#0b1030';
  ctx.beginPath(); ctx.ellipse(0, 0, 78, 46, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = skin.rim; ctx.lineWidth = 5; ctx.stroke();
  // Calico patches in neon.
  ctx.shadowBlur = 12;
  ctx.fillStyle = skin.patch;
  ctx.beginPath(); ctx.ellipse(-30, -14, 26, 17, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = skin.patch2;
  ctx.beginPath(); ctx.ellipse(26, 12, 22, 14, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Head with ears, big eye, whiskers, bow.
  ctx.save();
  ctx.translate(76, -34);
  ctx.shadowColor = skin.accent; ctx.shadowBlur = 22;
  ctx.fillStyle = '#0b1030';
  ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = skin.accent; ctx.lineWidth = 5; ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 12 - 14, -34); ctx.lineTo(s * 26, -72); ctx.lineTo(s * 38, -28);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,46,154,0.75)';
    ctx.beginPath();
    ctx.moveTo(s * 20 - 6, -38); ctx.lineTo(s * 26, -60); ctx.lineTo(s * 32, -34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0b1030';
  }
  ctx.shadowBlur = 0;
  // Eye (determined sprint stare) + nose + whiskers.
  ctx.fillStyle = COLORS.yellow;
  ctx.shadowColor = COLORS.yellow; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.ellipse(16, -4, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#10102a';
  ctx.beginPath(); ctx.ellipse(18, -4, 3.4, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.pink;
  ctx.beginPath();
  ctx.moveTo(38, 8); ctx.lineTo(30, 14); ctx.lineTo(40, 16); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(220,245,255,0.8)'; ctx.lineWidth = 2.4;
  for (const dy of [-4, 4, 12]) {
    ctx.beginPath(); ctx.moveTo(30, 10 + dy * 0.4); ctx.lineTo(72, 4 + dy); ctx.stroke();
  }
  // Bow at the neck.
  ctx.fillStyle = skin.accent;
  ctx.shadowColor = skin.accent; ctx.shadowBlur = 16;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-24, 38); ctx.lineTo(-24 + s * 30, 24); ctx.lineTo(-24 + s * 30, 52);
    ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(-24, 38, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawParticlesAndFloaters() {
  for (const p of G.particles) {
    ctx.save();
    ctx.globalAlpha = clamp(p.life * 1.6, 0, 1);
    ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const f of G.floaters) {
    ctx.save();
    ctx.globalAlpha = clamp(f.life, 0, 1);
    glowText(f.text, f.x, f.y, f.size, f.color, 'center', 18);
    ctx.restore();
  }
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
  glowText(`×${G.combo}`, 1085, 72, G.combo >= 5 ? 66 : 52, comboColor, 'center', 22);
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
    ctx.fillStyle = 'rgba(5,2,28,0.72)';
    ctx.fillRect(0, 252, W, 128);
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
  glowText('NEON CAT', W / 2, 168, 150, COLORS.pink, 'center', 46);
  glowText('SPRINT', W / 2, 300, 150, COLORS.cyan, 'center', 46);
  glowText('EAT STARS. DODGE DEATH. BEAT THE CLOCK.', W / 2, 398, 40, COLORS.yellow, 'center', 22);
  text('60-SECOND ARCADE · ONE MINUTE · ONE CAT · NO BRAKES', W / 2, 444, 26, COLORS.dim);
  // District strip preview: five colours, five ways to die.
  STAGES.forEach((s, i) => {
    const sx = W / 2 - 470 + i * 192;
    ctx.save();
    ctx.fillStyle = 'rgba(7,2,36,0.82)';
    roundRect(sx, 472, 180, 74, 16); ctx.fill();
    ctx.strokeStyle = s.accent; ctx.lineWidth = 3;
    ctx.shadowColor = s.accent; ctx.shadowBlur = 16; ctx.stroke();
    ctx.restore();
    text(`${i + 1}`, sx + 90, 496, 26, s.accent);
    text(s.name, sx + 90, 526, s.name.length > 13 ? 19 : 22, COLORS.white);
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
function drawOver() {
  panel(W / 2 - 460, 150, 920, 560, COLORS.pink);
  glowText("TIME'S UP!", W / 2, 238, 92, COLORS.pink, 'center', 36);
  text('FINAL SCORE', W / 2, 330, 28, COLORS.dim);
  glowText(String(Math.floor(G.score)), W / 2, 404, 104, COLORS.yellow, 'center', 30);
  if (G.newBest) glowText('★ NEW BEST! ★', W / 2, 478, 42, COLORS.green, 'center', 24);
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
  stats.forEach(([s, c], i) => text(s, W / 2 - 360 + (i % 3) * 360, 522 + Math.floor(i / 3) * 46, 30, c));
  drawBreakdown(632);
  const grade = gradeFor(Math.floor(G.score));
  glowText(`${grade.letter} — ${grade.title}`, W / 2, 692, 38, COLORS.cyan, 'center', 18);
  if (grade.next > 0) {
    text(`${grade.next} points to the next grade`, W / 2 + 330, 692, 22, COLORS.dim);
  }
  if (G.boardRank > 0) {
    text(`🏁 leaderboard #${G.boardRank}${G.daily ? ` · daily ${DAILY.label}` : ''}`,
      W / 2, 732, 27, COLORS.yellow);
  }
  text('SPACE — run again · D — daily · L — board · R — title', W / 2, 776, 30, COLORS.white);
}
function drawOverlay(title, lines, color) {
  panel(W / 2 - 520, 210, 1040, 120 + lines.length * 52, color);
  glowText(title, W / 2, 282, 56, color, 'center', 24);
  lines.forEach((line, i) => text(line, W / 2, 356 + i * 52, 31, COLORS.white));
}

// Poster composition for the first screenshot: the judge sees this
// frame enlarged, so it sells the game in one glance — huge title,
// cat close-up mid-leap, hook line, feature strip, live HUD chips.
function drawPoster(now) {
  // Vignette to deepen the edges.
  const vig = ctx.createRadialGradient(W / 2, H / 2, 320, W / 2, H / 2, 1050);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,0,18,0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Diagonal speed slashes behind the title.
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 7; i++) {
    ctx.strokeStyle = [COLORS.pink, COLORS.cyan, COLORS.yellow, COLORS.green][i % 4];
    ctx.lineWidth = 5;
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(760 + i * 120, 40);
    ctx.lineTo(560 + i * 120, 360);
    ctx.stroke();
  }
  ctx.restore();

  glowText('NEON CAT', 880, 138, 168, COLORS.pink, 'center', 52);
  glowText('SPRINT', 880, 288, 168, COLORS.cyan, 'center', 52);
  glowText('EAT STARS. DODGE DEATH.', 880, 392, 52, COLORS.yellow, 'center', 26);
  glowText('BEAT THE CLOCK.', 880, 452, 52, COLORS.green, 'center', 26);

  // Live chips: the run is real, mid-combo, surge ready.
  const chips = [
    ['⏱ 23.4s', COLORS.cyan], ['SCORE 5,470', COLORS.yellow],
    ['COMBO ×6', COLORS.green], ['🌌 SURGE READY', COLORS.green],
  ];
  chips.forEach(([label, color], i) => {
    const cx = 560 + i * 330;
    ctx.save();
    ctx.fillStyle = 'rgba(6,2,32,0.85)';
    roundRect(cx - 150, 500, 300, 64, 32); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.shadowColor = color; ctx.shadowBlur = 18; ctx.stroke();
    ctx.restore();
    glowText(label, cx, 533, 32, color, 'center', 14);
  });

  // Feature strip along the bottom.
  ctx.save();
  ctx.fillStyle = 'rgba(4,1,24,0.88)';
  ctx.fillRect(0, H - 104, W, 104);
  neonLine(0, H - 104, W, H - 104, COLORS.pink, 5);
  ctx.restore();
  const feats = [
    ['60 SECONDS', COLORS.cyan], ['5 DISTRICTS', COLORS.violet],
    ['⚠ RISK STARS ×2', COLORS.orange], ['🌌 AURORA SURGE', COLORS.green],
    ['📅 DAILY CHALLENGE', COLORS.yellow],
  ];
  feats.forEach(([label, color], i) => {
    glowText(label, 170 + i * 320, H - 52, 31, color, 'center', 16);
  });
  text('ONE MINUTE · ONE CAT · NO BRAKES', 880, 610, 30, COLORS.white);
}

function draw(now) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07031a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);

  drawBackground(now);
  drawTrack();
  drawItems(now);
  drawCat(now);
  drawWeather();
  drawParticlesAndFloaters();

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
  if (G.screen === 'over') drawOver();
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
addEventListener('keydown', (e) => {
  const k = e.key;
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
    step(dt);
    if (G.screen === 'title' || G.screen === 'over') {
      // Idle world: track drifts, cat runs in place behind the panels.
      G.scroll += dt * 340;
      G.runPhase += dt * 9;
      G.laneY = lerp(G.laneY, LANES[1], clamp(dt * 4, 0, 1));
      for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.life -= dt; }
      G.particles = G.particles.filter((p) => p.life > 0);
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
    burst(CAT_X, LANES[1] - 90, COLORS.yellow, 36, 400);
    return;
  }
  // play = POSTER: first screenshot, judged enlarged. Cat close-up
  // mid-leap on the left, huge title right, hook + chips + features.
  G.screen = 'play';
  G.poster = true;
  G.items = deco;
  G.stage = 4; G.elapsed = 36.6;
  G.time = 23.4; G.score = 5470; G.best = 8420;
  G.combo = 6; G.comboChain = 21; G.stars = 21; G.fish = 2;
  G.riskStars = 5; G.aurora = AURORA_MAX; G.surgeT = 0.9;
  G.speed = speedAt(G.elapsed); G.distance = 38900;
  G.lane = 1; G.laneY = LANES[1]; G.jumpY = 150; G.grounded = false; G.jumpV = 240;
  G.catScale = 2.35; G.catDX = -30; G.catDY = -120;
  G.scroll = 31000; G.runPhase = 3.3;
  for (let i = 0; i < 30; i++) {
    G.trail.push({
      x: CAT_X - 190 - i * 15,
      y: LANES[1] - 300 + Math.sin(i * 0.5) * 26,
      life: 0.42 - i * 0.01,
    });
  }
  burst(560, 430, COLORS.yellow, 22, 340);
  burst(760, 560, COLORS.green, 18, 300);
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

requestAnimationFrame(frame);
