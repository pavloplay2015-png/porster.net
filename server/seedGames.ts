import { writeSeedBundleIfMissing } from './storage.ts';

export interface CatalogGameSeed {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  genre: 'Action' | 'Adventure' | 'Puzzle' | 'Strategy' | 'Racing' | 'Arcade' | 'RPG' | 'Simulation';
  tags: string[];
  developerUid: string;
  developerName: string;
  coverUrl: string;
  iconCode: string;
  bundleId: string;
  entryUrl: string;
  archiveKey: string;
  fileCount: number;
  totalBytes: number;
  version: string;
  priceCents: number;
  ratingAvg: number;
  ratingCount: number;
  playCount: number;
  featured: boolean;
  trending: boolean;
}

const orbitalDriftHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Orbital Drift</title>
<style>
  html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#07090e;font-family:system-ui,-apple-system,sans-serif;color:#f2f4f8;}
  canvas{display:block;width:100%;height:100%;}
  #overlay{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(7,9,14,0.78);backdrop-filter:blur(4px);text-align:center;padding:24px;}
  #overlay.hidden{display:none;}
  h1{margin:0 0 8px;font-size:36px;letter-spacing:-0.02em;}
  p{margin:0 0 20px;color:#9aa4b8;max-width:440px;line-height:1.5;font-size:15px;}
  button{background:#ff5a36;color:#fff;border:0;padding:12px 28px;border-radius:8px;font-size:15px;font-weight:600;cursor:pointer;}
  button:hover{background:#ff7152;}
  .keys{margin-top:14px;font-size:12px;color:#78839b;}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div id="overlay">
  <h1>Orbital Drift</h1>
  <p id="sub">Pilot your interceptor through dense asteroid belts. Fracture incoming boulders and survive escalating orbital waves.</p>
  <button id="startBtn">Launch Sortie</button>
  <div class="keys">WASD / Arrow Keys to thrust &amp; steer · Space or Click to fire plasma</div>
</div>
<script>
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const sub = document.getElementById('sub');
const startBtn = document.getElementById('startBtn');

let W = 0, H = 0;
function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
window.addEventListener('resize', resize); resize();

const keys = {};
let mouseDown = false;
window.addEventListener('keydown', e => { keys[e.code] = true; if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault(); });
window.addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('mousedown', () => mouseDown = true);
window.addEventListener('mouseup', () => mouseDown = false);

let stars = Array.from({length: 110}, () => ({ x: Math.random(), y: Math.random(), r: Math.random()*1.6+0.4, s: Math.random()*0.4+0.1 }));
let state = null;

function spawnAsteroid(x, y, radius, wave) {
  const angle = Math.random() * Math.PI * 2;
  const speed = (0.9 + Math.random() * 1.4 + wave * 0.14) * (42 / radius);
  const verts = 8 + Math.floor(Math.random() * 5);
  const shape = Array.from({length: verts}, () => 0.72 + Math.random() * 0.35);
  return { x, y, vx: Math.cos(angle)*speed, vy: Math.sin(angle)*speed, r: radius, rot: Math.random()*6, vrot: (Math.random()-0.5)*0.04, shape };
}

function spawnWave(wave) {
  const count = 4 + wave * 2;
  for (let i = 0; i < count; i++) {
    let x = Math.random() * W, y = Math.random() * H;
    if (Math.hypot(x - state.ship.x, y - state.ship.y) < 200) {
      x = (state.ship.x + W * 0.5) % W;
    }
    state.asteroids.push(spawnAsteroid(x, y, 36 + Math.random() * 14, wave));
  }
}

function initGame() {
  state = {
    running: true,
    score: 0,
    wave: 1,
    lives: 3,
    invuln: 90,
    fireCd: 0,
    ship: { x: W/2, y: H/2, vx: 0, vy: 0, angle: -Math.PI/2 },
    bullets: [],
    asteroids: [],
    particles: []
  };
  spawnWave(1);
  overlay.classList.add('hidden');
}

startBtn.addEventListener('click', initGame);

function emitParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1 + Math.random() * 3.8;
    state.particles.push({ x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, life: 22 + Math.random()*18, color });
  }
}

function update() {
  if (!state || !state.running) return;
  const s = state.ship;
  if (keys['ArrowLeft'] || keys['KeyA']) s.angle -= 0.068;
  if (keys['ArrowRight'] || keys['KeyD']) s.angle += 0.068;
  if (keys['ArrowUp'] || keys['KeyW']) {
    s.vx += Math.cos(s.angle) * 0.22;
    s.vy += Math.sin(s.angle) * 0.22;
    if (Math.random() < 0.7) {
      state.particles.push({
        x: s.x - Math.cos(s.angle)*14,
        y: s.y - Math.sin(s.angle)*14,
        vx: -Math.cos(s.angle)*2.2 + (Math.random()-0.5),
        vy: -Math.sin(s.angle)*2.2 + (Math.random()-0.5),
        life: 14,
        color: '#ff6f42'
      });
    }
  }
  s.vx *= 0.988; s.vy *= 0.988;
  s.x = (s.x + s.vx + W) % W;
  s.y = (s.y + s.vy + H) % H;
  if (state.invuln > 0) state.invuln--;
  if (state.fireCd > 0) state.fireCd--;

  if ((keys['Space'] || mouseDown) && state.fireCd <= 0) {
    state.bullets.push({
      x: s.x + Math.cos(s.angle)*16,
      y: s.y + Math.sin(s.angle)*16,
      vx: Math.cos(s.angle)*10 + s.vx*0.3,
      vy: Math.sin(s.angle)*10 + s.vy*0.3,
      life: 52
    });
    state.fireCd = 10;
  }

  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.x = (b.x + b.vx + W) % W;
    b.y = (b.y + b.vy + H) % H;
    b.life--;
    if (b.life <= 0) state.bullets.splice(i, 1);
  }

  for (let i = state.asteroids.length - 1; i >= 0; i--) {
    const a = state.asteroids[i];
    a.x = (a.x + a.vx + W) % W;
    a.y = (a.y + a.vy + H) % H;
    a.rot += a.vrot;

    let hit = false;
    for (let j = state.bullets.length - 1; j >= 0; j--) {
      const b = state.bullets[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < a.r) {
        state.bullets.splice(j, 1);
        hit = true;
        break;
      }
    }
    if (hit) {
      emitParticles(a.x, a.y, '#ffb380', 10);
      state.score += Math.round(120 / (a.r / 20));
      state.asteroids.splice(i, 1);
      if (a.r > 22) {
        state.asteroids.push(spawnAsteroid(a.x, a.y, a.r * 0.56, state.wave));
        state.asteroids.push(spawnAsteroid(a.x, a.y, a.r * 0.56, state.wave));
      }
      continue;
    }

    if (state.invuln <= 0 && Math.hypot(a.x - s.x, a.y - s.y) < a.r + 11) {
      emitParticles(s.x, s.y, '#ff5a36', 24);
      state.lives--;
      state.invuln = 110;
      s.x = W/2; s.y = H/2; s.vx = 0; s.vy = 0;
      if (state.lives <= 0) {
        state.running = false;
        sub.textContent = 'Hull destroyed on Wave ' + state.wave + ' · Final Score: ' + state.score.toLocaleString();
        startBtn.textContent = 'Play Again';
        overlay.classList.remove('hidden');
      }
    }
  }

  if (state.asteroids.length === 0 && state.running) {
    state.wave++;
    spawnWave(state.wave);
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx; p.y += p.vy; p.life--;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}

function draw() {
  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, W, H);
  for (const st of stars) {
    ctx.fillStyle = 'rgba(210,222,245,' + (0.25 + st.s * 0.6) + ')';
    ctx.fillRect(st.x * W, st.y * H, st.r, st.r);
  }
  if (!state) return;

  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / 32);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 2.5, 2.5);
  }
  ctx.globalAlpha = 1;

  for (const b of state.bullets) {
    ctx.fillStyle = '#ff815e';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const a of state.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.beginPath();
    a.shape.forEach((mult, idx) => {
      const ang = (idx / a.shape.length) * Math.PI * 2;
      const rx = Math.cos(ang) * a.r * mult;
      const ry = Math.sin(ang) * a.r * mult;
      if (idx === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
    });
    ctx.closePath();
    ctx.fillStyle = '#141923';
    ctx.fill();
    ctx.strokeStyle = '#6c7a96';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  if (state.running && (state.invuln === 0 || Math.floor(state.invuln / 6) % 2 === 0)) {
    const s = state.ship;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.fillStyle = '#f2f4f8';
    ctx.fill();
    ctx.strokeStyle = '#ff5a36';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = '#f2f4f8';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('SCORE  ' + state.score.toLocaleString(), 20, 30);
  ctx.fillText('WAVE  ' + state.wave, 20, 52);
  ctx.fillStyle = '#ff5a36';
  ctx.fillText('HULL  ' + '♦ '.repeat(Math.max(0, state.lives)), W - 140, 30);
}

function loop() { update(); draw(); requestAnimationFrame(loop); }
loop();
</script>
</body>
</html>`;

const cryptEchoesHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Crypt of Echoes</title>
<style>
  html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0c0a09;font-family:system-ui,-apple-system,sans-serif;color:#f5f0eb;display:flex;align-items:center;justify-content:center;}
  canvas{display:block;max-width:100%;max-height:100%;image-rendering:pixelated;}
  #hud{position:fixed;top:14px;left:18px;right:18px;display:flex;justify-content:space-between;font-size:14px;font-weight:600;pointer-events:none;color:#f5d0a9;}
  #overlay{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(12,10,9,0.85);text-align:center;padding:24px;}
  #overlay.hidden{display:none;}
  h1{margin:0 0 8px;font-size:34px;}
  p{margin:0 0 20px;color:#b8aa9c;max-width:420px;line-height:1.5;font-size:14px;}
  button{background:#d97706;color:#fff;border:0;padding:12px 26px;border-radius:8px;font-size:15px;font-weight:600;cursor:pointer;}
  button:hover{background:#f59e0b;}
</style>
</head>
<body>
<div id="hud"><span id="stats">FLOOR 1 · RELICS 0 · KEYS 0/1</span><span id="hp">HP 3/3</span></div>
<canvas id="c" width="672" height="480"></canvas>
<div id="overlay">
  <h1>Crypt of Echoes</h1>
  <p id="msg">Navigate the torchlit catacombs. Collect the bronze key, gather gold relics, evade patrolling stone sentinels, and reach the staircase.</p>
  <button id="btn">Enter Catacomb</button>
</div>
<script>
const c = document.getElementById('c');
const ctx = c.getContext('2d');
const overlay = document.getElementById('overlay');
const msg = document.getElementById('msg');
const btn = document.getElementById('btn');
const statsEl = document.getElementById('stats');
const hpEl = document.getElementById('hp');

const COLS = 21, ROWS = 15, TILE = 32;
let floor = 1, score = 0, hp = 3, hasKey = false;
let grid = [], player = {x:1, y:1}, exitPos = {x:19, y:13}, keyPos = {x:10, y:7}, relics = [], guards = [], active = false;

function buildFloor() {
  grid = Array.from({length: ROWS}, (_, r) => Array.from({length: COLS}, (_, col) => (r===0||col===0||r===ROWS-1||col===COLS-1) ? 1 : 0));
  for (let r = 2; r < ROWS - 2; r += 2) {
    for (let col = 2; col < COLS - 2; col += 2) {
      grid[r][col] = 1;
      const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
      const [dr, dc] = dirs[Math.floor(Math.random()*dirs.length)];
      if (Math.random() < 0.72) grid[r+dr][col+dc] = 1;
    }
  }
  grid[1][1] = 0; grid[1][2] = 0; grid[2][1] = 0;
  grid[ROWS-2][COLS-2] = 0; grid[ROWS-2][COLS-3] = 0; grid[ROWS-3][COLS-2] = 0;
  player = {x: 1, y: 1};
  exitPos = {x: COLS - 2, y: ROWS - 2};
  hasKey = false;
  const openCells = [];
  for (let r=1;r<ROWS-1;r++) for (let col=1;col<COLS-1;col++) {
    if (grid[r][col]===0 && (r+col>4) && !(r===exitPos.y && col===exitPos.x)) openCells.push({x:col, y:r});
  }
  openCells.sort(() => Math.random() - 0.5);
  keyPos = openCells.pop() || {x:10, y:7};
  relics = openCells.slice(0, 6 + floor);
  guards = [];
  for (let i = 0; i < Math.min(7, 2 + floor); i++) {
    const pos = openCells[10 + i];
    if (pos) guards.push({ x: pos.x, y: pos.y, dx: Math.random()<0.5?1:-1, dy: 0 });
  }
  updateHud();
}

function updateHud() {
  statsEl.textContent = 'FLOOR ' + floor + ' · RELICS ' + score + ' · KEY ' + (hasKey ? '1/1' : '0/1');
  hpEl.textContent = 'HP ' + hp + '/3';
}

function stepTurn(dx, dy) {
  if (!active) return;
  const nx = player.x + dx, ny = player.y + dy;
  if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && grid[ny][nx] === 0) {
    player.x = nx; player.y = ny;
  }
  if (!hasKey && player.x === keyPos.x && player.y === keyPos.y) {
    hasKey = true; score += 50;
  }
  for (let i = relics.length - 1; i >= 0; i--) {
    if (relics[i].x === player.x && relics[i].y === player.y) {
      relics.splice(i, 1); score += 100;
    }
  }
  if (hasKey && player.x === exitPos.x && player.y === exitPos.y) {
    floor++; score += 250;
    buildFloor();
    return;
  }
  for (const g of guards) {
    if (g.x === player.x && g.y === player.y) { damage(); continue; }
    let gx = g.x + g.dx, gy = g.y + g.dy;
    if (grid[gy]?.[gx] !== 0) {
      const opts = [[1,0],[-1,0],[0,1],[0,-1]].filter(([ox,oy]) => grid[g.y+oy]?.[g.x+ox] === 0);
      if (opts.length) {
        const pick = opts[Math.floor(Math.random()*opts.length)];
        g.dx = pick[0]; g.dy = pick[1];
        gx = g.x + g.dx; gy = g.y + g.dy;
      } else { gx = g.x; gy = g.y; }
    }
    g.x = gx; g.y = gy;
    if (g.x === player.x && g.y === player.y) damage();
  }
  updateHud();
}

function damage() {
  hp--;
  player = {x:1, y:1};
  if (hp <= 0) {
    active = false;
    msg.textContent = 'Fallen on Floor ' + floor + ' · Total Score: ' + score;
    btn.textContent = 'Descend Again';
    overlay.classList.remove('hidden');
  }
}

window.addEventListener('keydown', e => {
  if (!active) return;
  if (['ArrowUp','KeyW'].includes(e.code)) { e.preventDefault(); stepTurn(0,-1); }
  if (['ArrowDown','KeyS'].includes(e.code)) { e.preventDefault(); stepTurn(0,1); }
  if (['ArrowLeft','KeyA'].includes(e.code)) { e.preventDefault(); stepTurn(-1,0); }
  if (['ArrowRight','KeyD'].includes(e.code)) { e.preventDefault(); stepTurn(1,0); }
});

c.addEventListener('click', e => {
  if (!active) return;
  const rect = c.getBoundingClientRect();
  const cx = Math.floor(((e.clientX - rect.left) / rect.width) * COLS);
  const cy = Math.floor(((e.clientY - rect.top) / rect.height) * ROWS);
  const dx = cx - player.x, dy = cy - player.y;
  if (Math.abs(dx) > Math.abs(dy)) stepTurn(Math.sign(dx), 0);
  else if (dy !== 0) stepTurn(0, Math.sign(dy));
});

btn.addEventListener('click', () => {
  floor = 1; score = 0; hp = 3; active = true;
  buildFloor();
  overlay.classList.add('hidden');
});

function draw() {
  ctx.fillStyle = '#0c0a09';
  ctx.fillRect(0, 0, c.width, c.height);
  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) {
      const dist = Math.hypot(col - player.x, r - player.y);
      const light = Math.max(0.14, 1 - dist / 7.5);
      if (grid[r][col] === 1) {
        ctx.fillStyle = 'rgba(42,36,33,' + light + ')';
        ctx.fillRect(col*TILE, r*TILE, TILE-1, TILE-1);
      } else {
        ctx.fillStyle = 'rgba(22,19,17,' + light + ')';
        ctx.fillRect(col*TILE, r*TILE, TILE-1, TILE-1);
      }
    }
  }
  // Exit
  ctx.fillStyle = hasKey ? '#22c55e' : '#57534e';
  ctx.fillRect(exitPos.x*TILE+6, exitPos.y*TILE+6, TILE-12, TILE-12);
  // Key
  if (!hasKey) {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(keyPos.x*TILE+16, keyPos.y*TILE+16, 7, 0, Math.PI*2); ctx.fill();
  }
  // Relics
  ctx.fillStyle = '#fbbf24';
  for (const rel of relics) {
    ctx.fillRect(rel.x*TILE+11, rel.y*TILE+11, 10, 10);
  }
  // Guards
  ctx.fillStyle = '#ef4444';
  for (const g of guards) {
    ctx.fillRect(g.x*TILE+6, g.y*TILE+6, TILE-12, TILE-12);
  }
  // Player
  ctx.fillStyle = '#f5f0eb';
  ctx.beginPath(); ctx.arc(player.x*TILE+16, player.y*TILE+16, 10, 0, Math.PI*2); ctx.fill();
  requestAnimationFrame(draw);
}
buildFloor();
draw();
</script>
</body>
</html>`;

const prismLogicHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Prism Logic</title>
<style>
  html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0e1117;font-family:system-ui,-apple-system,sans-serif;color:#eef2f7;display:flex;flex-direction:column;align-items:center;justify-content:center;}
  #bar{display:flex;gap:18px;align-items:center;margin-bottom:14px;font-size:14px;font-weight:600;}
  button{background:#1e2433;color:#eef2f7;border:1px solid rgba(255,255,255,0.12);padding:7px 14px;border-radius:6px;cursor:pointer;font-weight:600;}
  button:hover{border-color:#ff8a3d;}
  canvas{background:#141923;border:1px solid rgba(255,255,255,0.1);border-radius:10px;cursor:pointer;max-width:94vw;}
  #banner{margin-top:12px;font-size:13px;color:#9aa4b8;}
</style>
</head>
<body>
<div id="bar">
  <span id="lvl">Level 1 / 5</span>
  <span id="moves">Rotations: 0</span>
  <button id="reset">Reset Board</button>
  <button id="next" style="display:none;background:#ff5a36;border-color:#ff5a36;">Next Level</button>
</div>
<canvas id="c" width="560" height="400"></canvas>
<div id="banner">Click any angled mirror tile to rotate it 90° and guide the warm beam into the target receiver.</div>
<script>
const c = document.getElementById('c');
const ctx = c.getContext('2d');
const lvlEl = document.getElementById('lvl');
const movesEl = document.getElementById('moves');
const resetBtn = document.getElementById('reset');
const nextBtn = document.getElementById('next');
const banner = document.getElementById('banner');

const COLS = 7, ROWS = 5, SIZE = 80;
// types: 0 empty, 1 block, 2 mirror (/=0, \=1), 3 emitter (right), 4 target
const LEVELS = [
  { emitter:{x:0,y:2,dx:1,dy:0}, target:{x:5,y:0}, blocks:[[3,2]], mirrors:[[2,2,1],[2,0,0],[5,1,1]] },
  { emitter:{x:0,y:4,dx:1,dy:0}, target:{x:6,y:1}, blocks:[[2,4],[4,2]], mirrors:[[1,4,0],[1,1,1],[3,1,0],[3,3,1],[6,3,1]] },
  { emitter:{x:0,y:0,dx:1,dy:0}, target:{x:0,y:4}, blocks:[[2,2],[4,1]], mirrors:[[5,0,0],[5,2,1],[3,2,0],[3,4,1]] },
  { emitter:{x:0,y:2,dx:1,dy:0}, target:{x:6,y:4}, blocks:[[2,1],[4,2]], mirrors:[[1,2,0],[1,0,0],[5,0,0],[5,4,1]] },
  { emitter:{x:0,y:3,dx:1,dy:0}, target:{x:6,y:0}, blocks:[[3,3],[2,1],[5,2]], mirrors:[[1,3,1],[1,0,0],[4,0,0],[4,4,1],[6,4,1]] }
];

let levelIdx = 0, board = [], moves = 0, solved = false, beamPath = [];

function loadLevel(idx) {
  levelIdx = idx % LEVELS.length;
  const def = LEVELS[levelIdx];
  board = Array.from({length:ROWS}, () => Array.from({length:COLS}, () => ({type:0, rot:0})));
  board[def.emitter.y][def.emitter.x] = {type:3, rot:0};
  board[def.target.y][def.target.x] = {type:4, rot:0};
  for (const [bx,by] of def.blocks) board[by][bx] = {type:1, rot:0};
  for (const [mx,my,mr] of def.mirrors) board[my][mx] = {type:2, rot:mr};
  moves = 0; solved = false;
  nextBtn.style.display = 'none';
  banner.textContent = 'Click any angled mirror tile to rotate it 90° and illuminate the target.';
  traceBeam();
  updateUI();
}

function traceBeam() {
  const def = LEVELS[levelIdx];
  let x = def.emitter.x, y = def.emitter.y, dx = def.emitter.dx, dy = def.emitter.dy;
  beamPath = [{x: x*SIZE+SIZE/2, y: y*SIZE+SIZE/2}];
  solved = false;
  for (let steps = 0; steps < 60; steps++) {
    x += dx; y += dy;
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) {
      beamPath.push({x: (x - dx*0.5)*SIZE + SIZE/2, y: (y - dy*0.5)*SIZE + SIZE/2});
      break;
    }
    beamPath.push({x: x*SIZE+SIZE/2, y: y*SIZE+SIZE/2});
    const cell = board[y][x];
    if (cell.type === 1) break;
    if (cell.type === 4) { solved = true; break; }
    if (cell.type === 2) {
      if (cell.rot === 0) { const ndx = -dy, ndy = -dx; dx = ndx; dy = ndy; }
      else { const ndx = dy, ndy = dx; dx = ndx; dy = ndy; }
    }
  }
  if (solved) {
    nextBtn.style.display = 'inline-block';
    banner.textContent = 'Target aligned in ' + moves + ' rotations!';
  }
}

function updateUI() {
  lvlEl.textContent = 'Level ' + (levelIdx+1) + ' / ' + LEVELS.length;
  movesEl.textContent = 'Rotations: ' + moves;
}

c.addEventListener('click', e => {
  const r = c.getBoundingClientRect();
  const gx = Math.floor(((e.clientX - r.left)/r.width)*COLS);
  const gy = Math.floor(((e.clientY - r.top)/r.height)*ROWS);
  if (board[gy]?.[gx]?.type === 2) {
    board[gy][gx].rot = (board[gy][gx].rot + 1) % 2;
    moves++;
    traceBeam();
    updateUI();
  }
});
resetBtn.addEventListener('click', () => loadLevel(levelIdx));
nextBtn.addEventListener('click', () => loadLevel(levelIdx + 1));

function draw() {
  ctx.clearRect(0,0,c.width,c.height);
  for (let y=0;y<ROWS;y++) for (let x=0;x<COLS;x++) {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.strokeRect(x*SIZE, y*SIZE, SIZE, SIZE);
    const cell = board[y][x];
    const cx = x*SIZE+SIZE/2, cy = y*SIZE+SIZE/2;
    if (cell.type === 1) {
      ctx.fillStyle = '#252c3d';
      ctx.fillRect(x*SIZE+10, y*SIZE+10, SIZE-20, SIZE-20);
    } else if (cell.type === 2) {
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (cell.rot === 0) { ctx.moveTo(x*SIZE+18, y*SIZE+SIZE-18); ctx.lineTo(x*SIZE+SIZE-18, y*SIZE+18); }
      else { ctx.moveTo(x*SIZE+18, y*SIZE+18); ctx.lineTo(x*SIZE+SIZE-18, y*SIZE+SIZE-18); }
      ctx.stroke();
    } else if (cell.type === 3) {
      ctx.fillStyle = '#ff8a3d';
      ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI*2); ctx.fill();
    } else if (cell.type === 4) {
      ctx.strokeStyle = solved ? '#22c55e' : '#64748b';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI*2); ctx.stroke();
      if (solved) { ctx.fillStyle = 'rgba(34,197,94,0.3)'; ctx.fill(); }
    }
  }
  ctx.strokeStyle = solved ? '#fde047' : '#ff8a3d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  beamPath.forEach((p,i) => i===0 ? ctx.moveTo(p.x,p.y) : ctx.lineTo(p.x,p.y));
  ctx.stroke();
  requestAnimationFrame(draw);
}
loadLevel(0);
draw();
</script>
</body>
</html>`;

const chronoBastionHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Chrono Bastion</title>
<style>
  html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0b0e14;font-family:system-ui,-apple-system,sans-serif;color:#eef2f7;display:flex;flex-direction:column;align-items:center;justify-content:center;}
  #top{display:flex;gap:16px;align-items:center;margin-bottom:10px;font-size:14px;font-weight:600;}
  button{background:#ff5a36;color:#fff;border:0;padding:8px 16px;border-radius:6px;cursor:pointer;font-weight:600;}
  button.sec{background:#1f2736;}
  canvas{background:#121722;border:1px solid rgba(255,255,255,0.1);border-radius:10px;cursor:crosshair;max-width:95vw;}
</style>
</head>
<body>
<div id="top">
  <span id="info">CREDITS: 120 · WAVE: 0 · CITADEL: 10/10</span>
  <button id="waveBtn">Launch Wave</button>
  <button id="resetBtn" class="sec">Restart</button>
</div>
<canvas id="c" width="700" height="420"></canvas>
<script>
const c = document.getElementById('c');
const ctx = c.getContext('2d');
const info = document.getElementById('info');
const waveBtn = document.getElementById('waveBtn');
const resetBtn = document.getElementById('resetBtn');

const PATH = [{x:0,y:90},{x:220,y:90},{x:220,y:310},{x:480,y:310},{x:480,y:130},{x:700,y:130}];
let credits = 120, wave = 0, hp = 10, towers = [], enemies = [], shots = [], spawnLeft = 0, spawnTick = 0;

function reset() { credits = 120; wave = 0; hp = 10; towers = []; enemies = []; shots = []; spawnLeft = 0; updateUI(); }
function updateUI() { info.textContent = 'CREDITS: ' + credits + ' · WAVE: ' + wave + ' · CITADEL: ' + hp + '/10'; }

waveBtn.addEventListener('click', () => {
  if (hp <= 0) return;
  wave++;
  spawnLeft += 5 + wave * 3;
  updateUI();
});
resetBtn.addEventListener('click', reset);

c.addEventListener('click', e => {
  if (hp <= 0 || credits < 50) return;
  const r = c.getBoundingClientRect();
  const x = ((e.clientX - r.left)/r.width)*c.width;
  const y = ((e.clientY - r.top)/r.height)*c.height;
  if (towers.some(t => Math.hypot(t.x - x, t.y - y) < 34)) return;
  towers.push({ x, y, range: 125, cd: 0 });
  credits -= 50;
  updateUI();
});

function loop() {
  if (hp > 0) {
    if (spawnLeft > 0) {
      spawnTick--;
      if (spawnTick <= 0) {
        enemies.push({ x: PATH[0].x, y: PATH[0].y, wp: 1, hp: 25 + wave * 12, maxHp: 25 + wave * 12, speed: 1.25 + wave * 0.08 });
        spawnLeft--;
        spawnTick = 32;
      }
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const target = PATH[e.wp];
      const dx = target.x - e.x, dy = target.y - e.y;
      const dist = Math.hypot(dx, dy);
      if (dist < e.speed) {
        e.x = target.x; e.y = target.y; e.wp++;
        if (e.wp >= PATH.length) {
          enemies.splice(i, 1);
          hp = Math.max(0, hp - 1);
          updateUI();
          continue;
        }
      } else {
        e.x += (dx/dist)*e.speed; e.y += (dy/dist)*e.speed;
      }
    }
    for (const t of towers) {
      if (t.cd > 0) { t.cd--; continue; }
      const target = enemies.find(e => Math.hypot(e.x - t.x, e.y - t.y) <= t.range);
      if (target) {
        target.hp -= 12;
        shots.push({ x1: t.x, y1: t.y, x2: target.x, y2: target.y, life: 6 });
        t.cd = 22;
        if (target.hp <= 0) {
          const idx = enemies.indexOf(target);
          if (idx >= 0) enemies.splice(idx, 1);
          credits += 15;
          updateUI();
        }
      }
    }
    for (let i = shots.length - 1; i >= 0; i--) { shots[i].life--; if (shots[i].life <= 0) shots.splice(i, 1); }
  }

  ctx.clearRect(0,0,c.width,c.height);
  ctx.strokeStyle = '#242d40'; ctx.lineWidth = 34; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); PATH.forEach((p,i) => i===0 ? ctx.moveTo(p.x,p.y) : ctx.lineTo(p.x,p.y)); ctx.stroke();

  for (const t of towers) {
    ctx.strokeStyle = 'rgba(255,90,54,0.12)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(t.x, t.y, t.range, 0, Math.PI*2); ctx.stroke();
    ctx.fillStyle = '#d97706';
    ctx.beginPath(); ctx.arc(t.x, t.y, 12, 0, Math.PI*2); ctx.fill();
  }
  for (const s of shots) {
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.x1,s.y1); ctx.lineTo(s.x2,s.y2); ctx.stroke();
  }
  for (const e of enemies) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(e.x, e.y, 9, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(e.x - 10, e.y - 16, 20 * (e.hp / e.maxHp), 3);
  }
  if (hp <= 0) {
    ctx.fillStyle = 'rgba(11,14,20,0.82)'; ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle = '#fff'; ctx.font = '700 28px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Bastion Breached on Wave ' + wave, c.width/2, c.height/2);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = '#9aa4b8'; ctx.font = '500 12px system-ui';
  ctx.fillText('Click anywhere off-road to build a Brass Turret (50 Credits)', 16, c.height - 14);
  requestAnimationFrame(loop);
}
updateUI();
loop();
</script>
</body>
</html>`;

const velocityHorizonHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Velocity Horizon</title>
<style>
  html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0a0b10;font-family:system-ui,-apple-system,sans-serif;color:#f2f4f8;}
  canvas{display:block;width:100%;height:100%;}
  #overlay{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(10,11,16,0.8);text-align:center;}
  #overlay.hidden{display:none;}
  button{background:#ff5a36;color:#fff;border:0;padding:12px 28px;border-radius:8px;font-size:15px;font-weight:600;cursor:pointer;margin-top:16px;}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div id="overlay">
  <h1 style="margin:0 0 8px;font-size:36px;">Velocity Horizon</h1>
  <p id="sub" style="margin:0;color:#9aa4b8;">Weave through coastal viaduct traffic at 300 km/h. Left/Right to steer · Up/W to accelerate · Space for Nitro.</p>
  <button id="btn">Start Race</button>
</div>
<script>
const c = document.getElementById('c');
const ctx = c.getContext('2d');
const overlay = document.getElementById('overlay');
const sub = document.getElementById('sub');
const btn = document.getElementById('btn');

let W=0,H=0; function resize(){W=c.width=window.innerWidth;H=c.height=window.innerHeight;}
window.addEventListener('resize', resize); resize();
const keys = {};
window.addEventListener('keydown', e => { keys[e.code]=true; if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault(); });
window.addEventListener('keyup', e => { keys[e.code]=false; });

let running = false, playerX = 0, speed = 0, dist = 0, timeLeft = 45, traffic = [];
function start() {
  running = true; playerX = 0; speed = 120; dist = 0; timeLeft = 45;
  traffic = Array.from({length: 7}, (_, i) => ({ x: (Math.random()-0.5)*1.4, z: 250 + i * 240, col: i%2===0?'#3b82f6':'#eab308' }));
  overlay.classList.add('hidden');
}
btn.addEventListener('click', start);

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (running) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      running = false;
      sub.textContent = 'Finish! Distance covered: ' + Math.round(dist) + ' m';
      btn.textContent = 'Race Again';
      overlay.classList.remove('hidden');
    }
    const maxSpd = keys['Space'] ? 330 : 250;
    if (keys['ArrowUp'] || keys['KeyW']) speed = Math.min(maxSpd, speed + 160 * dt);
    else speed = Math.max(90, speed - 70 * dt);
    if (keys['ArrowLeft'] || keys['KeyA']) playerX = Math.max(-0.95, playerX - 1.6 * dt);
    if (keys['ArrowRight'] || keys['KeyD']) playerX = Math.min(0.95, playerX + 1.6 * dt);
    dist += speed * dt * 0.4;

    for (const car of traffic) {
      car.z -= (speed - 85) * dt * 2.4;
      if (car.z < 12) {
        if (Math.abs(car.x - playerX) < 0.28) {
          speed = 70;
          car.z = 1650;
        } else {
          car.z = 1650;
          car.x = (Math.random()-0.5)*1.45;
        }
      }
    }
  }

  // Sky
  const grad = ctx.createLinearGradient(0,0,0,H*0.48);
  grad.addColorStop(0,'#0f172a'); grad.addColorStop(1,'#ea580c');
  ctx.fillStyle = grad; ctx.fillRect(0,0,W,H*0.48);
  ctx.fillStyle = '#0f131b'; ctx.fillRect(0,H*0.48,W,H*0.52);

  const horizonY = H * 0.48;
  const curve = Math.sin(dist * 0.008) * 140;
  for (let i = 0; i < 40; i++) {
    const t1 = i / 40, t2 = (i+1) / 40;
    const y1 = horizonY + Math.pow(t1, 1.8) * (H - horizonY);
    const y2 = horizonY + Math.pow(t2, 1.8) * (H - horizonY);
    const w1 = 40 + t1 * W * 0.88, w2 = 40 + t2 * W * 0.88;
    const cx1 = W/2 + (1-t1)*curve - playerX*t1*180;
    const cx2 = W/2 + (1-t2)*curve - playerX*t2*180;
    const stripe = Math.floor((i + dist * 0.18)) % 2 === 0;
    ctx.fillStyle = stripe ? '#1e2430' : '#191e29';
    ctx.beginPath();
    ctx.moveTo(cx1 - w1/2, y1); ctx.lineTo(cx1 + w1/2, y1);
    ctx.lineTo(cx2 + w2/2, y2); ctx.lineTo(cx2 - w2/2, y2);
    ctx.closePath(); ctx.fill();
  }

  for (const car of traffic.slice().sort((a,b) => b.z - a.z)) {
    const t = Math.max(0.02, Math.min(1, 1 - car.z / 1650));
    const py = horizonY + Math.pow(t, 1.8) * (H - horizonY);
    const rw = 40 + t * W * 0.88;
    const cx = W/2 + (1-t)*curve - playerX*t*180 + car.x * rw * 0.36;
    const cw = 18 + t * 88, ch = 10 + t * 44;
    ctx.fillStyle = car.col;
    ctx.fillRect(cx - cw/2, py - ch, cw, ch);
  }

  // Player prototype car
  ctx.fillStyle = '#ff5a36';
  ctx.fillRect(W/2 - 46, H - 72, 92, 38);
  ctx.fillStyle = '#111827';
  ctx.fillRect(W/2 - 30, H - 84, 60, 18);

  ctx.fillStyle = '#f2f4f8'; ctx.font = '700 18px system-ui';
  ctx.fillText(Math.round(speed) + ' KM/H', 24, 34);
  ctx.fillText('DIST ' + Math.round(dist) + ' m', 24, 58);
  ctx.fillText('TIME ' + Math.max(0, timeLeft).toFixed(1) + 's', W - 130, 34);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;

const valkyrieProtocolHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Valkyrie Protocol</title>
<style>
  html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#080b12;font-family:system-ui,-apple-system,sans-serif;color:#eef2f7;}
  canvas{display:block;width:100%;height:100%;}
  #overlay{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(8,11,18,0.82);text-align:center;}
  #overlay.hidden{display:none;}
  button{background:#ff5a36;color:#fff;border:0;padding:12px 28px;border-radius:8px;font-size:15px;font-weight:600;cursor:pointer;margin-top:16px;}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div id="overlay">
  <h1 style="margin:0 0 8px;font-size:36px;">Valkyrie Protocol</h1>
  <p id="sub" style="margin:0;color:#9aa4b8;">Move with Mouse or Arrow/WASD keys. Interceptor weapons auto-fire.</p>
  <button id="btn">Engage Squadron</button>
</div>
<script>
const c = document.getElementById('c');
const ctx = c.getContext('2d');
const overlay = document.getElementById('overlay');
const sub = document.getElementById('sub');
const btn = document.getElementById('btn');

let W=0,H=0; function resize(){W=c.width=window.innerWidth;H=c.height=window.innerHeight;}
window.addEventListener('resize', resize); resize();

let running = false, px = W/2, py = H*0.8, score = 0, hp = 4, tick = 0;
let bullets = [], enemies = [], eBullets = [];
const keys = {};
window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);
c.addEventListener('mousemove', e => { if(running){ px = e.clientX; py = e.clientY; } });

btn.addEventListener('click', () => {
  running = true; px = W/2; py = H*0.8; score = 0; hp = 4; tick = 0;
  bullets = []; enemies = []; eBullets = [];
  overlay.classList.add('hidden');
});

function loop() {
  if (running) {
    tick++;
    if (keys['ArrowLeft']||keys['KeyA']) px -= 6;
    if (keys['ArrowRight']||keys['KeyD']) px += 6;
    if (keys['ArrowUp']||keys['KeyW']) py -= 6;
    if (keys['ArrowDown']||keys['KeyS']) py += 6;
    px = Math.max(20, Math.min(W-20, px));
    py = Math.max(20, Math.min(H-20, py));

    if (tick % 8 === 0) {
      bullets.push({x:px-10, y:py-12, vx:-0.8, vy:-11});
      bullets.push({x:px, y:py-16, vx:0, vy:-12});
      bullets.push({x:px+10, y:py-12, vx:0.8, vy:-11});
    }
    if (tick % 34 === 0) {
      enemies.push({x: 40 + Math.random()*(W-80), y: -20, vy: 2 + Math.random()*1.5, hp: 3, fire: 40});
    }
    for (let i=bullets.length-1;i>=0;i--) {
      const b=bullets[i]; b.x+=b.vx; b.y+=b.vy;
      if (b.y<-10) bullets.splice(i,1);
    }
    for (let i=enemies.length-1;i>=0;i--) {
      const e=enemies[i]; e.y+=e.vy; e.fire--;
      if (e.fire <= 0) {
        const ang = Math.atan2(py - e.y, px - e.x);
        eBullets.push({x:e.x, y:e.y, vx:Math.cos(ang)*4.5, vy:Math.sin(ang)*4.5});
        e.fire = 65;
      }
      for (let j=bullets.length-1;j>=0;j--) {
        if (Math.hypot(bullets[j].x-e.x, bullets[j].y-e.y) < 18) {
          bullets.splice(j,1); e.hp--;
          if (e.hp<=0) { score+=100; enemies.splice(i,1); break; }
        }
      }
      if (e.y > H+30) enemies.splice(i,1);
    }
    for (let i=eBullets.length-1;i>=0;i--) {
      const b=eBullets[i]; b.x+=b.vx; b.y+=b.vy;
      if (Math.hypot(b.x-px, b.y-py) < 12) {
        eBullets.splice(i,1); hp--;
        if (hp <= 0) {
          running = false;
          sub.textContent = 'Interceptor lost · Final Score: ' + score.toLocaleString();
          btn.textContent = 'Re-deploy';
          overlay.classList.remove('hidden');
        }
      } else if (b.y > H+20 || b.x < -20 || b.x > W+20) eBullets.splice(i,1);
    }
  }

  ctx.fillStyle = '#080b12'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle = '#ff8a3d';
  for (const b of bullets) ctx.fillRect(b.x-2, b.y-6, 4, 10);
  ctx.fillStyle = '#38bdf8';
  for (const b of eBullets) { ctx.beginPath(); ctx.arc(b.x,b.y,4,0,Math.PI*2); ctx.fill(); }
  ctx.fillStyle = '#94a3b8';
  for (const e of enemies) {
    ctx.beginPath(); ctx.moveTo(e.x, e.y+14); ctx.lineTo(e.x-14, e.y-10); ctx.lineTo(e.x+14, e.y-10); ctx.closePath(); ctx.fill();
  }
  if (running) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(px, py-16); ctx.lineTo(px-14, py+12); ctx.lineTo(px+14, py+12); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#f2f4f8'; ctx.font = '700 16px system-ui';
  ctx.fillText('SCORE ' + score.toLocaleString(), 20, 32);
  ctx.fillText('SHIELD ' + '■ '.repeat(Math.max(0,hp)), W - 150, 32);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;

export const BUILTIN_GAMES: Array<CatalogGameSeed & { html: string }> = [
  {
    id: 'orbital-drift',
    title: 'Orbital Drift',
    slug: 'orbital-drift',
    shortDescription: 'High-inertia vector space combat through dense asteroid sectors with fracturing physics.',
    description: 'Pilot an agile orbital interceptor through relentless asteroid belts. Master zero-gravity momentum, manage plasma fire cadence, and survive escalating waves in a crisp 60fps HTML5 Canvas engine.',
    genre: 'Action',
    tags: ['space', 'arcade', 'physics', 'shooter'],
    developerUid: 'porster_studio_north',
    developerName: 'Northstar Interactive',
    coverUrl: '/src/assets/images/cover_orbital_drift_1795719941961.jpg',
    iconCode: 'OD',
    bundleId: 'orbital-drift',
    entryUrl: '/play-assets/orbital-drift/index.html',
    archiveKey: 'archives/orbital-drift/orbital-drift.zip',
    fileCount: 1,
    totalBytes: Buffer.byteLength(orbitalDriftHtml, 'utf-8'),
    version: '1.4.0',
    priceCents: 0,
    ratingAvg: 4.8,
    ratingCount: 142,
    playCount: 18420,
    featured: true,
    trending: true,
    html: orbitalDriftHtml,
  },
  {
    id: 'crypt-of-echoes',
    title: 'Crypt of Echoes',
    slug: 'crypt-of-echoes',
    shortDescription: 'Turn-based torchlit dungeon crawler with patrolling stone sentinels and procedural catacombs.',
    description: 'Descend into procedurally carved subterranean vaults. Outmaneuver patrolling stone sentinels, locate the bronze gate key, and extract ancient relics before your lantern fades.',
    genre: 'Adventure',
    tags: ['roguelike', 'dungeon', 'turn-based', 'indie'],
    developerUid: 'porster_studio_kestrel',
    developerName: 'Kestrel Forge',
    coverUrl: '/src/assets/images/cover_crypt_echoes_1795719941669.jpg',
    iconCode: 'CE',
    bundleId: 'crypt-of-echoes',
    entryUrl: '/play-assets/crypt-of-echoes/index.html',
    archiveKey: 'archives/crypt-of-echoes/crypt-of-echoes.zip',
    fileCount: 1,
    totalBytes: Buffer.byteLength(cryptEchoesHtml, 'utf-8'),
    version: '1.2.1',
    priceCents: 0,
    ratingAvg: 4.7,
    ratingCount: 98,
    playCount: 12350,
    featured: true,
    trending: true,
    html: cryptEchoesHtml,
  },
  {
    id: 'prism-logic',
    title: 'Prism Logic',
    slug: 'prism-logic',
    shortDescription: 'Minimalist optical refraction puzzle where rotated glass mirrors guide amber beams.',
    description: 'Align precision mirrors across basalt slate boards to route a continuous beam of warm light around obsidian blockers and energize each stage receiver in minimal rotations.',
    genre: 'Puzzle',
    tags: ['puzzle', 'optics', 'minimalist', 'logic'],
    developerUid: 'porster_studio_verge',
    developerName: 'Verge Atelier',
    coverUrl: '/src/assets/images/cover_prism_logic_1795719943028.jpg',
    iconCode: 'PL',
    bundleId: 'prism-logic',
    entryUrl: '/play-assets/prism-logic/index.html',
    archiveKey: 'archives/prism-logic/prism-logic.zip',
    fileCount: 1,
    totalBytes: Buffer.byteLength(prismLogicHtml, 'utf-8'),
    version: '2.0.0',
    priceCents: 0,
    ratingAvg: 4.9,
    ratingCount: 215,
    playCount: 24910,
    featured: true,
    trending: false,
    html: prismLogicHtml,
  },
  {
    id: 'chrono-bastion',
    title: 'Chrono Bastion',
    slug: 'chrono-bastion',
    shortDescription: 'Tactical canyon defense where brass artillery turrets guard winding fortress approaches.',
    description: 'Construct an interlocking grid of brass defense turrets along fortified canyon switchbacks. Balance placement economics against escalating armored waves.',
    genre: 'Strategy',
    tags: ['tower-defense', 'tactical', 'strategy'],
    developerUid: 'porster_studio_kestrel',
    developerName: 'Kestrel Forge',
    coverUrl: '/src/assets/images/cover_chrono_bastion_1795719943234.jpg',
    iconCode: 'CB',
    bundleId: 'chrono-bastion',
    entryUrl: '/play-assets/chrono-bastion/index.html',
    archiveKey: 'archives/chrono-bastion/chrono-bastion.zip',
    fileCount: 1,
    totalBytes: Buffer.byteLength(chronoBastionHtml, 'utf-8'),
    version: '1.1.0',
    priceCents: 0,
    ratingAvg: 4.6,
    ratingCount: 74,
    playCount: 9840,
    featured: false,
    trending: true,
    html: chronoBastionHtml,
  },
  {
    id: 'velocity-horizon',
    title: 'Velocity Horizon',
    slug: 'velocity-horizon',
    shortDescription: 'Pseudo-3D coastal viaduct endurance racer with high-speed overtaking and nitro boost.',
    description: 'Push a prototype endurance chassis across elevated coastal highways at dusk. Thread past rival traffic at 300 km/h and stretch your distance before the clock hits zero.',
    genre: 'Racing',
    tags: ['racing', 'arcade', 'retro-3d', 'speed'],
    developerUid: 'porster_studio_apex',
    developerName: 'Apex Motorworks',
    coverUrl: '/src/assets/images/cover_velocity_horizon_1795719944647.jpg',
    iconCode: 'VH',
    bundleId: 'velocity-horizon',
    entryUrl: '/play-assets/velocity-horizon/index.html',
    archiveKey: 'archives/velocity-horizon/velocity-horizon.zip',
    fileCount: 1,
    totalBytes: Buffer.byteLength(velocityHorizonHtml, 'utf-8'),
    version: '1.0.4',
    priceCents: 0,
    ratingAvg: 4.5,
    ratingCount: 63,
    playCount: 11200,
    featured: false,
    trending: true,
    html: velocityHorizonHtml,
  },
  {
    id: 'valkyrie-protocol',
    title: 'Valkyrie Protocol',
    slug: 'valkyrie-protocol',
    shortDescription: 'High-altitude aerial interceptor weaving through targeted energy volleys above storm clouds.',
    description: 'Take command of a delta-wing interceptor in an intense vertical bullet-pattern skirmish. Track enemy formations and weave cleanly through aimed volleys.',
    genre: 'Arcade',
    tags: ['shmup', 'arcade', 'flight', 'action'],
    developerUid: 'porster_studio_north',
    developerName: 'Northstar Interactive',
    coverUrl: '/src/assets/images/cover_valkyrie_protocol_1795719944499.jpg',
    iconCode: 'VP',
    bundleId: 'valkyrie-protocol',
    entryUrl: '/play-assets/valkyrie-protocol/index.html',
    archiveKey: 'archives/valkyrie-protocol/valkyrie-protocol.zip',
    fileCount: 1,
    totalBytes: Buffer.byteLength(valkyrieProtocolHtml, 'utf-8'),
    version: '1.3.2',
    priceCents: 0,
    ratingAvg: 4.8,
    ratingCount: 119,
    playCount: 15670,
    featured: false,
    trending: true,
    html: valkyrieProtocolHtml,
  },
];

export function ensureSeedGamesExtracted(): CatalogGameSeed[] {
  return BUILTIN_GAMES.map(({ html, ...meta }) => {
    const bundle = writeSeedBundleIfMissing(meta.bundleId, html);
    return {
      ...meta,
      entryUrl: bundle.entryUrl,
      archiveKey: bundle.archiveKey,
      fileCount: bundle.fileCount,
      totalBytes: bundle.totalBytes,
    };
  });
}
