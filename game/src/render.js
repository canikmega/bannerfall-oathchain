// Canvas rendering: readable grid, distinct unit silhouettes, oathchain
// links, range overlays that never hide the board, and a HUD that shows
// turn order, enemy intent and the damage forecast at a glance.
import { VIEW_W, VIEW_H, COLORS, layoutFor } from './config.js';
import { CLASSES } from './units.js';
import { key } from './board.js';

let TILE = 56, OX = 24, OY = 92;
const px = (x) => OX + x * TILE;
const py = (y) => OY + y * TILE;
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

export function draw(ctx, view) {
  const { battle } = view;
  const L = layoutFor(battle.board);
  TILE = L.tile; OX = L.ox; OY = L.oy;
  ctx.fillStyle = '#17141f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopBar(ctx, view);
  drawBoard(ctx, view);
  drawOverlays(ctx, view);
  drawChainLinks(ctx, view);
  for (const u of battle.units) if (u.alive) drawUnit(ctx, view, u);
  drawIntentLines(ctx, view);
  drawCursor(ctx, view);
  drawEffects(ctx, view);
  drawSidePanel(ctx, view);
  drawBottomBar(ctx, view);
  if (view.screen === 'title') drawTitle(ctx, view);
  if (view.screen === 'won' || view.screen === 'lost') drawEndScreen(ctx, view);
}

function text(ctx, s, x, y, size, color, align = 'left', font = 'Georgia, serif', weight = '') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function drawTopBar(ctx, view) {
  const b = view.battle;
  ctx.fillStyle = COLORS.panel; ctx.fillRect(0, 0, VIEW_W, 80);
  ctx.fillStyle = COLORS.gold; ctx.fillRect(0, 80, VIEW_W, 3);
  text(ctx, 'BANNERFALL', 24, 30, 30, COLORS.gold, 'left', 'Georgia, serif', 'bold');
  text(ctx, 'The Oathchain', 24, 58, 15, COLORS.muted, 'left', 'Georgia, serif', 'italic');
  text(ctx, b.mission.title, 300, 28, 19, COLORS.paper);
  text(ctx, 'Objective: ' + b.mission.objective, 300, 54, 15, COLORS.muted);
  // Turn order: phase banner + living unit pips in acting order.
  const phaseTxt = b.phase === 'player' ? 'PLAYER PHASE' : b.phase === 'enemy' ? 'ENEMY PHASE'
    : b.phase === 'won' ? 'VICTORY' : 'DEFEAT';
  text(ctx, `Turn ${b.turn}`, 1010, 28, 19, COLORS.paper, 'right');
  text(ctx, phaseTxt, 1010, 54, 16, b.phase === 'player' ? COLORS.playerLight : COLORS.enemyLight, 'right', 'Georgia, serif', 'bold');
  const pipCount = b.units.length;
  const pipStep = Math.min(23, Math.floor(238 / Math.max(1, pipCount)));
  let x = 1256 - pipCount * pipStep;
  for (const side of ['player', 'enemy'])
    for (const u of b.units.filter(u => u.side === side)) {
      ctx.beginPath(); ctx.arc(x + 9, 40, 9, 0, 7);
      ctx.fillStyle = !u.alive ? '#3a3548' : u.acted ? '#5a5470'
        : side === 'player' ? COLORS.player : COLORS.enemy;
      ctx.fill();
      ctx.strokeStyle = view.selected?.id === u.id ? '#fff' : 'rgba(0,0,0,0.4)';
      ctx.lineWidth = view.selected?.id === u.id ? 2.5 : 1; ctx.stroke();
      x += pipStep;
    }
}

function drawBoard(ctx, view) {
  const b = view.battle, board = b.board;
  for (let y = 0; y < board.h; y++) for (let x = 0; x < board.w; x++) {
    const t = board.terrainAt(x, y), ch = board.charAt(x, y);
    ctx.fillStyle = t.base; ctx.fillRect(px(x), py(y), TILE, TILE);
    // deterministic speckles so the ground has texture, not flat colour
    ctx.fillStyle = t.speck;
    for (let i = 0; i < 5; i++) {
      const h = hash(x * 7 + i, y * 13 + i);
      ctx.fillRect(px(x) + 4 + (h % 46), py(y) + 4 + ((h >> 6) % 46), 3, 3);
    }
    if ((x + y) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(px(x), py(y), TILE, TILE); }
    ctx.strokeStyle = 'rgba(20,16,28,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(px(x) + 0.5, py(y) + 0.5, TILE - 1, TILE - 1);
    drawTerrainMark(ctx, ch, px(x), py(y));
  }
  ctx.strokeStyle = COLORS.goldDim; ctx.lineWidth = 3;
  ctx.strokeRect(OX - 2, OY - 2, board.w * TILE + 4, board.h * TILE + 4);
}

function drawTerrainMark(ctx, ch, x, y) {
  const cx = x + TILE / 2, cy = y + TILE / 2;
  if (ch === 'F') { // pines
    for (const [ox, oy, s] of [[-13, 8, 15], [11, 10, 18], [0, -8, 20]]) {
      ctx.fillStyle = '#33502a';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s); ctx.lineTo(cx + ox - s * 0.55, cy + oy + s * 0.6);
      ctx.lineTo(cx + ox + s * 0.55, cy + oy + s * 0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a4028'; ctx.fillRect(cx + ox - 2, cy + oy + s * 0.6, 4, 5);
    }
  } else if (ch === 'H') { // hill chevrons
    ctx.strokeStyle = 'rgba(90,72,40,0.8)'; ctx.lineWidth = 3;
    for (const oy of [-6, 8]) {
      ctx.beginPath(); ctx.moveTo(cx - 16, cy + oy + 8); ctx.lineTo(cx, cy + oy - 6);
      ctx.lineTo(cx + 16, cy + oy + 8); ctx.stroke();
    }
  } else if (ch === '~') { // river waves — the chain cannot cross
    ctx.strokeStyle = 'rgba(220,240,255,0.75)'; ctx.lineWidth = 2.5;
    for (const oy of [-12, 2, 16]) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const wx = x + 6 + i * 11, wy = cy + oy + (i % 2 ? -3 : 3);
        i === 0 ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
  } else if (ch === 'T') { // fort crenellations
    ctx.fillStyle = '#7d7260';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 6 + i * 12, y + 6, 8, 9);
    ctx.fillRect(x + 6, y + 13, 44, 5);
    ctx.fillStyle = 'rgba(60,52,40,0.6)'; ctx.fillRect(cx - 5, cy + 4, 10, 16);
  } else if (ch === '#') { // wall bricks
    ctx.strokeStyle = 'rgba(30,26,38,0.7)'; ctx.lineWidth = 2;
    for (const oy of [14, 28, 42]) { ctx.beginPath(); ctx.moveTo(x + 3, y + oy); ctx.lineTo(x + TILE - 3, y + oy); ctx.stroke(); }
    for (const [ox, oy] of [[16, 7], [38, 21], [16, 35], [38, 49]]) {
      ctx.beginPath(); ctx.moveTo(x + ox, y + oy - 7); ctx.lineTo(x + ox, y + oy + 7); ctx.stroke();
    }
  } else if (ch === 'B') { // the banner to seize
    ctx.strokeStyle = '#4a3a1a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, y + 8); ctx.lineTo(cx, y + TILE - 6); ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.moveTo(cx, y + 9); ctx.lineTo(cx + 20, y + 15); ctx.lineTo(cx, y + 22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,215,106,0.9)'; ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
  }
}

function drawOverlays(ctx, view) {
  const tile = (t, fill, edge) => {
    ctx.fillStyle = fill; ctx.fillRect(px(t.x) + 2, py(t.y) + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = edge; ctx.lineWidth = 2;
    ctx.strokeRect(px(t.x) + 2, py(t.y) + 2, TILE - 4, TILE - 4);
  };
  if (view.showThreat && view.threatSet)
    for (const k of view.threatSet) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(255,60,40,0.16)';
      ctx.beginPath(); ctx.arc(px(x) + TILE / 2, py(y) + TILE / 2, 5, 0, 7); ctx.fill();
    }
  if (view.moveTiles) for (const t of view.moveTiles.values()) tile(t, COLORS.move, COLORS.moveEdge);
  if (view.attackTiles) for (const t of view.attackTiles) tile(t, COLORS.attack, COLORS.attackEdge);
  if (view.healTiles) for (const t of view.healTiles) tile(t, 'rgba(90,220,130,0.38)', 'rgba(160,255,190,0.95)');
}

// Golden links between chained allies — the signature mechanic, always visible.
function drawChainLinks(ctx, view) {
  const b = view.battle;
  for (const side of ['player', 'enemy']) {
    const chains = b.chains(side);
    const drawn = new Set();
    for (const u of b.units) {
      if (!u.alive || u.side !== side) continue;
      for (const id of chains.get(u.id)?.links || []) {
        const k = [Math.min(u.id, id), Math.max(u.id, id)].join('-');
        if (drawn.has(k)) continue;
        drawn.add(k);
        const v = b.units.find(w => w.id === id);
        const x1 = px(u.x) + TILE / 2, y1 = py(u.y) + TILE / 2;
        const x2 = px(v.x) + TILE / 2, y2 = py(v.y) + TILE / 2;
        ctx.strokeStyle = COLORS.chainGlow; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = COLORS.chain; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        // pennant at the midpoint
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        ctx.fillStyle = side === 'player' ? COLORS.playerLight : COLORS.enemyLight;
        ctx.beginPath(); ctx.moveTo(mx - 5, my - 7); ctx.lineTo(mx + 7, my - 3); ctx.lineTo(mx - 5, my + 1);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

const GLYPH_DRAW = {
  sword: (ctx, x, y, c) => { line(ctx, x, y + 10, x + 12, y - 14, c, 4); line(ctx, x + 2, y + 2, x + 10, y + 8, COLORS.gold, 3); },
  lance: (ctx, x, y, c) => { line(ctx, x - 4, y + 14, x + 16, y - 18, c, 3.5); tri(ctx, x + 16, y - 18, x + 10, y - 10, x + 18, y - 8, COLORS.paper); },
  bow: (ctx, x, y, c) => { ctx.strokeStyle = c; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x + 2, y, 15, -1.25, 1.25); ctx.stroke();
    line(ctx, x + 8, y - 14, x + 8, y + 14, COLORS.paper, 1.5); },
  staff: (ctx, x, y, c) => { line(ctx, x, y + 14, x + 8, y - 12, '#7a5a34', 3.5);
    ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.arc(x + 9, y - 15, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(x + 9, y - 15, 3, 0, 7); ctx.fill(); },
  cross: (ctx, x, y, c) => { ctx.fillStyle = '#eaffea'; ctx.fillRect(x + 3, y - 13, 6, 24); ctx.fillRect(x - 5, y - 5, 22, 6); },
  shield: (ctx, x, y, c) => { ctx.fillStyle = c; ctx.beginPath();
    ctx.moveTo(x - 2, y - 14); ctx.lineTo(x + 15, y - 10); ctx.lineTo(x + 15, y + 6);
    ctx.lineTo(x + 6, y + 16); ctx.lineTo(x - 2, y + 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2; ctx.stroke(); },
  axe: (ctx, x, y, c) => { line(ctx, x, y + 14, x + 10, y - 12, '#7a5a34', 3.5);
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + 12, y - 10, 9, -1.4, 1.2); ctx.lineTo(x + 8, y - 4); ctx.closePath(); ctx.fill(); },
  pike: (ctx, x, y, c) => { line(ctx, x - 6, y + 16, x + 14, y - 20, c, 3); tri(ctx, x + 14, y - 20, x + 7, y - 11, x + 16, y - 10, COLORS.paper); },
  xbow: (ctx, x, y, c) => { line(ctx, x - 8, y - 8, x + 16, y - 8, c, 3.5); line(ctx, x + 4, y - 12, x + 4, y + 10, '#7a5a34', 4); },
  flame: (ctx, x, y, c) => { ctx.fillStyle = '#ff7a3c'; ctx.beginPath();
    ctx.moveTo(x + 6, y - 18); ctx.quadraticCurveTo(x + 16, y - 2, x + 10, y + 8);
    ctx.quadraticCurveTo(x + 6, y + 13, x + 1, y + 8); ctx.quadraticCurveTo(x - 3, y - 4, x + 6, y - 18); ctx.fill();
    ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(x + 6, y + 4, 4, 0, 7); ctx.fill(); },
  maul: (ctx, x, y, c) => { line(ctx, x, y + 14, x + 10, y - 8, '#7a5a34', 4);
    ctx.fillStyle = c; ctx.fillRect(x + 2, y - 19, 17, 12); },
  brand: (ctx, x, y, c) => { line(ctx, x, y + 12, x + 13, y - 16, '#3a2a2a', 4.5);
    ctx.fillStyle = '#ff5a3c'; ctx.beginPath(); ctx.arc(x + 14, y - 17, 6, 0, 7); ctx.fill(); },
};
function line(ctx, x1, y1, x2, y2, color, w) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function tri(ctx, x1, y1, x2, y2, x3, y3, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill();
}

function drawUnit(ctx, view, u) {
  const cx = px(u.x) + TILE / 2, cy = py(u.y) + TILE / 2;
  const boss = CLASSES[u.classId].boss;
  const s = boss ? 1.22 : 1;
  const main = u.side === 'player' ? COLORS.player : COLORS.enemy;
  const dark = u.side === 'player' ? COLORS.playerDark : COLORS.enemyDark;
  const light = u.side === 'player' ? COLORS.playerLight : COLORS.enemyLight;
  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 20 * s, 17 * s, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = view.selected?.id === u.id ? '#fff' : main;
  ctx.lineWidth = view.selected?.id === u.id ? 3.5 : 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 20 * s, 19 * s, 7.5, 0, 0, 7); ctx.stroke();
  // cloak body (distinct width per class bulk)
  const bulk = u.classId === 'warden' || u.classId === 'brute' || boss ? 17 : 13;
  ctx.fillStyle = u.acted && u.side === 'player' ? '#5a6a7a' : main;
  ctx.beginPath();
  ctx.moveTo(cx - bulk * s, cy + 19 * s);
  ctx.quadraticCurveTo(cx - bulk * s, cy - 8 * s, cx, cy - 12 * s);
  ctx.quadraticCurveTo(cx + bulk * s, cy - 8 * s, cx + bulk * s, cy + 19 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
  // sash in team light colour
  ctx.strokeStyle = light; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - bulk * s + 3, cy + 12 * s); ctx.lineTo(cx + bulk * s - 3, cy + 2 * s); ctx.stroke();
  // head + helm crest
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(cx, cy - 17 * s, 8.5 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = boss ? '#ff5a3c' : light;
  ctx.beginPath(); ctx.arc(cx, cy - 20 * s, 8.5 * s, Math.PI, 0); ctx.fill();
  if (boss) { // crown spikes
    ctx.fillStyle = COLORS.gold;
    for (const ox of [-7, 0, 7]) tri(ctx, cx + ox - 3, cy - 26 * s, cx + ox + 3, cy - 26 * s, cx + ox, cy - 34 * s, COLORS.gold);
  }
  GLYPH_DRAW[CLASSES[u.classId].glyph]?.(ctx, cx + 8 * s, cy + 2, light);
  // HP bar + number
  const w = 40, frac = u.hp / u.maxHp;
  ctx.fillStyle = 'rgba(10,8,16,0.75)'; ctx.fillRect(cx - w / 2 - 1, py(u.y) + 3, w + 2, 8);
  ctx.fillStyle = frac > 0.5 ? COLORS.good : frac > 0.25 ? COLORS.gold : COLORS.bad;
  ctx.fillRect(cx - w / 2, py(u.y) + 4, w * frac, 6);
  text(ctx, String(u.hp), cx + w / 2 + 3, py(u.y) + 7, 11, '#fff', 'left', 'Verdana, sans-serif', 'bold');
  if (u.acted && u.side === 'player') text(ctx, '✓', cx - 20, py(u.y) + 9, 14, COLORS.good, 'center', 'Verdana, sans-serif', 'bold');
}

function drawIntentLines(ctx, view) {
  if (!view.intents || view.battle.phase !== 'player') return;
  ctx.save();
  ctx.setLineDash([5, 5]);
  for (const plan of view.intents) {
    if (!plan.target) continue;
    const x1 = px(plan.enemy.x) + TILE / 2, y1 = py(plan.enemy.y) + TILE / 2;
    const x2 = px(plan.target.x) + TILE / 2, y2 = py(plan.target.y) + TILE / 2;
    ctx.strokeStyle = 'rgba(255,90,70,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    text(ctx, '⚔', x2 + 16, y2 - 16, 15, COLORS.bad, 'center');
  }
  ctx.restore();
}

function drawCursor(ctx, view) {
  if (!view.cursor || view.screen !== 'battle') return;
  const x = px(view.cursor.x), y = py(view.cursor.y), L = 13;
  ctx.strokeStyle = COLORS.cursor; ctx.lineWidth = 3;
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + TILE, y, -1, 1], [x, y + TILE, 1, -1], [x + TILE, y + TILE, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 2, cy + dy * L); ctx.lineTo(cx + dx * 2, cy + dy * 2); ctx.lineTo(cx + dx * L, cy + dy * 2);
    ctx.stroke();
  }
}

function drawEffects(ctx, view) {
  const now = view.now || 0;
  for (const e of view.effects || []) {
    const age = (now - e.at) / 1000;
    if (age < 0 || age > 1.4) continue;
    const x = px(e.x) + TILE / 2, y = py(e.y) + 14 - age * 34;
    ctx.globalAlpha = Math.max(0, 1 - age / 1.4);
    text(ctx, e.text, x, y, e.big ? 26 : 19, e.color, 'center', 'Verdana, sans-serif', 'bold');
    ctx.globalAlpha = 1;
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
}

function drawSidePanel(ctx, view) {
  const b = view.battle;
  const X = 832, W = VIEW_W - X - 16;
  panel(ctx, X, 92, W, 560);
  let y = 118;
  // Oathchain explainer — the signature mechanic, always on screen.
  text(ctx, 'THE OATHCHAIN', X + 16, y, 17, COLORS.gold, 'left', 'Georgia, serif', 'bold'); y += 22;
  for (const s of ['Allies side by side link up:', '+1 damage per link (max +3),', 'damage taken is shared, and a', 'chain of 3+ holds at 1 HP.'])
    { text(ctx, s, X + 16, y, 13.5, COLORS.paper, 'left', 'Verdana, sans-serif'); y += 18; }
  y += 6;
  const chains = b.chains('player');
  const linked = b.players.filter(u => u.alive && (chains.get(u.id)?.size || 1) > 1).length;
  text(ctx, `Your chain: ${linked}/${b.players.filter(u => u.alive).length} linked`, X + 16, y, 14,
    linked ? COLORS.chain : COLORS.muted, 'left', 'Verdana, sans-serif', 'bold'); y += 30;

  const u = view.inspect || view.selected;
  if (u) {
    const c = CLASSES[u.classId];
    text(ctx, `${u.name} — ${c.name}`, X + 16, y, 18, u.side === 'player' ? COLORS.playerLight : COLORS.enemyLight,
      'left', 'Georgia, serif', 'bold'); y += 24;
    const rows = [
      [`HP ${u.hp}/${u.maxHp}`, `Lv ${u.level}`],
      [`ATK ${u.atk}`, `DEF ${u.def}`],
      [`SPD ${u.spd}`, `Move ${u.move}`],
      [`Range ${u.range[0]}–${u.range[1]}`, `XP ${u.xp}`],
    ];
    for (const [a, bb] of rows) {
      text(ctx, a, X + 16, y, 14, COLORS.paper, 'left', 'Verdana, sans-serif');
      text(ctx, bb, X + 170, y, 14, COLORS.paper, 'left', 'Verdana, sans-serif');
      y += 20;
    }
    const t = b.board.terrainAt(u.x, u.y);
    text(ctx, `On ${t.name}${t.def ? ` (DEF +${t.def})` : ''}${t.avoid ? ` (avoid +${t.avoid})` : ''}`,
      X + 16, y, 13.5, COLORS.muted, 'left', 'Verdana, sans-serif'); y += 20;
    if (c.ability) { wrapText(ctx, c.ability, X + 16, y, W - 32, 13.5, COLORS.chain); y += 40; }
    const ch = (u.side === 'player' ? chains : b.chains('enemy')).get(u.id);
    text(ctx, ch && ch.size > 1 ? `Chained ×${ch.size} (+${Math.min(3, ch.size - 1)} dmg)` : 'Not chained',
      X + 16, y, 14, ch && ch.size > 1 ? COLORS.chain : COLORS.bad, 'left', 'Verdana, sans-serif', 'bold');
    y += 34;
  }

  if (view.forecast) {
    const f = view.forecast;
    panel(ctx, X + 10, y, W - 20, f.counter ? 128 : 92);
    text(ctx, 'FORECAST', X + 22, y + 20, 15, COLORS.gold, 'left', 'Georgia, serif', 'bold');
    text(ctx, `${f.attacker.name} → ${f.defender.name}`, X + 22, y + 44, 15, COLORS.paper, 'left', 'Verdana, sans-serif', 'bold');
    text(ctx, `${f.dmg} dmg · ${f.hit}% hit${f.crit ? ` · ${f.crit}% crit` : ''}`,
      X + 22, y + 66, 15, COLORS.good, 'left', 'Verdana, sans-serif', 'bold');
    if (f.notes.length) text(ctx, f.notes.join(' · '), X + 22, y + 86, 12.5, COLORS.chain, 'left', 'Verdana, sans-serif');
    if (f.counter)
      text(ctx, `Counter: ${f.counter.dmg} dmg · ${f.counter.hit}% hit`,
        X + 22, y + 108, 14, COLORS.bad, 'left', 'Verdana, sans-serif', 'bold');
    y += (f.counter ? 128 : 92) + 14;
  }

  if (!view.forecast) {
    text(ctx, 'THE LINE', X + 16, y, 14, COLORS.playerLight, 'left', 'Georgia, serif', 'bold');
    text(ctx, 'THE ENEMY', X + 216, y, 14, COLORS.enemyLight, 'left', 'Georgia, serif', 'bold');
    y += 20;
    const rows = Math.max(b.players.length, b.enemies.length);
    for (let i = 0; i < rows; i++) {
      if (b.players[i]) rosterRow(ctx, X + 16, y, b.players[i]);
      if (b.enemies[i]) rosterRow(ctx, X + 216, y, b.enemies[i]);
      y += 17;
    }
    y += 10;
  }

  // Enemy intent summary.
  const plans = (view.intents || []).filter(p => p.target);
  if (b.phase === 'player' && plans.length) {
    const intentY = Math.max(y, 560);
    if (intentY < 624) text(ctx, 'ENEMY INTENT', X + 16, intentY, 15, COLORS.enemyLight, 'left', 'Georgia, serif', 'bold');
    let iy = intentY + 22;
    const maxLines = Math.max(0, Math.floor((646 - iy) / 19));
    for (const p of plans.slice(0, Math.min(4, maxLines))) {
      text(ctx, `${p.enemy.name} ⚔ ${p.target.name} (${p.forecast.dmg} dmg, ${p.forecast.hit}%)`,
        X + 16, iy, 13, COLORS.paper, 'left', 'Verdana, sans-serif');
      iy += 19;
    }
  }
}

function rosterRow(ctx, x, y, u) {
  const frac = u.alive ? u.hp / u.maxHp : 0;
  const short = u.name.replace('Ash Warlord', 'Warlord').replace('Pyre Cultist', 'Cultist');
  text(ctx, u.alive ? short : short + ' ✝', x, y, 12,
    u.alive ? COLORS.paper : COLORS.muted, 'left', 'Verdana, sans-serif');
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 86, y - 4, 72, 8);
  ctx.fillStyle = frac > 0.5 ? COLORS.good : frac > 0.25 ? COLORS.gold : COLORS.bad;
  ctx.fillRect(x + 86, y - 4, 72 * frac, 8);
  text(ctx, `${u.hp}`, x + 162, y, 11, COLORS.muted, 'left', 'Verdana, sans-serif');
}

function wrapText(ctx, s, x, y, maxW, size, color) {
  ctx.font = `${size}px Verdana, sans-serif`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color, 'left', 'Verdana, sans-serif');
      line = ''; yy += size + 5;
    }
    line += w + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color, 'left', 'Verdana, sans-serif');
}

function drawBottomBar(ctx, view) {
  ctx.fillStyle = COLORS.panel; ctx.fillRect(0, 664, VIEW_W, 56);
  ctx.fillStyle = COLORS.goldDim; ctx.fillRect(0, 664, VIEW_W, 2);
  const last = view.battle.log[view.battle.log.length - 1] || '';
  text(ctx, view.message || last, 24, 684, 15, COLORS.paper, 'left', 'Verdana, sans-serif');
  text(ctx, 'Click unit → blue tile moves · red tile attacks · Tab next unit · E end turn · T danger · Esc cancel',
    24, 706, 12.5, COLORS.muted, 'left', 'Verdana, sans-serif');
  if (view.battle.phase === 'player' && view.screen === 'battle' && view.stage === 'act') {
    ctx.fillStyle = '#3a3350'; ctx.fillRect(952, 676, 128, 34);
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 1.5; ctx.strokeRect(952, 676, 128, 34);
    text(ctx, '↩ UNDO', 1016, 693, 15, COLORS.chain, 'center', 'Georgia, serif', 'bold');
  }
  if (view.battle.phase === 'player' && view.screen === 'battle') {
    ctx.fillStyle = COLORS.gold; ctx.fillRect(1096, 676, 160, 34);
    text(ctx, 'END TURN ▸', 1176, 693, 16, COLORS.ink, 'center', 'Georgia, serif', 'bold');
  }
}

function drawTitle(ctx, view) {
  ctx.fillStyle = 'rgba(16,13,24,0.72)'; ctx.fillRect(0, 83, 816, 581);
  text(ctx, 'BANNERFALL', 420, 210, 64, COLORS.gold, 'center', 'Georgia, serif', 'bold');
  text(ctx, '— The Oathchain —', 420, 256, 24, COLORS.paper, 'center', 'Georgia, serif', 'italic');
  const lines = [
    '3 missions · 6 classes · 6 enemy kinds · 7 terrains',
    'Link your line: chained allies hit harder, share every blow,',
    'and a chain of three refuses to fall.',
  ];
  lines.forEach((s, i) => text(ctx, s, 420, 306 + i * 26, 17, COLORS.paper, 'center', 'Verdana, sans-serif'));
  const arc = ['Mission 1 — The Broken Ford: learn the chain',
    'Mission 2 — Raise the Banner: terrain breaks it',
    'Mission 3 — The Ash Warlord: break his'];
  arc.forEach((s, i) => text(ctx, s, 420, 404 + i * 24, 15, COLORS.muted, 'center', 'Verdana, sans-serif'));
  text(ctx, 'Press Enter or click to begin Mission 1', 420, 492, 19, COLORS.chain, 'center', 'Georgia, serif', 'bold');
  text(ctx, 'Mouse + keyboard · sound on for the horns', 420, 522, 14, COLORS.muted, 'center', 'Verdana, sans-serif');
}

function drawEndScreen(ctx, view) {
  const won = view.screen === 'won';
  ctx.fillStyle = 'rgba(16,13,24,0.78)'; ctx.fillRect(0, 83, 816, 581);
  text(ctx, won ? 'VICTORY' : 'THE LINE BREAKS', 420, 250, 56, won ? COLORS.gold : COLORS.bad, 'center', 'Georgia, serif', 'bold');
  text(ctx, won ? view.battle.mission.objective + ' — done.' : 'Your oathchain is scattered.',
    420, 300, 19, COLORS.paper, 'center', 'Verdana, sans-serif');
  const alive = view.battle.players.filter(u => u.alive).length;
  text(ctx, `Turns: ${view.battle.turn} · Survivors: ${alive}/${view.battle.players.length}`,
    420, 336, 16, COLORS.muted, 'center', 'Verdana, sans-serif');
  text(ctx, won && view.battle.missionIndex < 2 ? 'Press Enter for the next mission'
    : 'Press Enter to play again', 420, 396, 19, COLORS.chain, 'center', 'Georgia, serif', 'bold');
}
