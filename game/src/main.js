// Bannerfall — The Oathchain. Controller: selection flow, phases, input.
// Logic lives in board/combat/ai/state; this file only wires it to the
// canvas, mouse and keyboard.
import { layoutFor } from './config.js';
import { Battle } from './state.js';
import { movementRange, attackTilesFrom, threatTiles, key } from './board.js';
import { forecast, resolveAttack, healAlly } from './combat.js';
import { planEnemy, enemyIntents } from './ai.js';
import { draw } from './render.js';
import { initSound, sfx } from './sound.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

let view;
if (params.get('shot')) {
  view = stageShot(params.get('shot'));
} else {
  view = freshView(0);
}
function freshView(mission) {
  const battle = new Battle(mission, 20261214 + mission);
  return {
    screen: mission === 0 ? 'title' : 'battle', battle,
    selected: null, inspect: battle.players[0], cursor: { x: 1, y: 4 },
    moveTiles: null, attackTiles: null, healTiles: null, forecast: null,
    intents: enemyIntents(battle.board, battle.units),
    showThreat: false, threatSet: null, effects: [], message: battle.mission.brief,
    stage: 'pick', origin: null, now: performance.now(),
  };
}

function refreshIntents() {
  view.intents = enemyIntents(view.battle.board, view.battle.units);
  if (view.showThreat) view.threatSet = threatTiles(view.battle.board, view.battle.units, 'enemy');
}
function fx(unit, text, color, big = false) {
  view.effects.push({ x: unit.x, y: unit.y, text, color, big, at: performance.now() });
}
function logEvent(e) {
  const b = view.battle;
  if (e.type === 'strike') {
    fx(e.defender, `-${e.amount}${e.crit ? ' CRIT' : ''}`, e.crit ? '#ffd76a' : '#ff8a7a', e.crit);
    b.log.push(`${e.attacker.name} hits ${e.defender.name} for ${e.amount}${e.crit ? ' (critical)' : ''}.`);
    sfx[e.attacker.classId === 'longbow' || e.attacker.classId === 'crossbow' ? 'bow'
      : e.attacker.classId === 'embermage' || e.attacker.classId === 'cultist' ? 'ember' : 'sword']();
  } else if (e.type === 'miss') {
    fx(e.defender, 'MISS', '#cfd8e3');
    b.log.push(`${e.attacker.name} misses ${e.defender.name} — ${e.reason}.`);
    sfx.miss();
  } else if (e.type === 'chainSplit') {
    fx(e.unit, `chain shares ${e.amount}`, '#ffd76a');
    b.log.push(`The Oathchain splits ${e.amount} damage across ${e.parts} allies.`);
    sfx.chain();
  } else if (e.type === 'oathHolds') {
    fx(e.unit, 'OATH HOLDS!', '#ffd76a', true);
    b.log.push(`${e.unit.name} should have fallen — the chain holds at 1 HP.`);
  } else if (e.type === 'death') {
    fx(e.unit, 'FALLEN', '#ff5a4a', true);
    b.log.push(`${e.unit.name} falls.`);
    sfx.death();
  } else if (e.type === 'heal' && e.amount > 0) {
    fx(e.unit, `+${e.amount}`, '#7dd87d');
    if (e.by) { b.log.push(`${e.by.name} mends ${e.unit.name} for ${e.amount}.`); sfx.heal(); }
  } else if (e.type === 'levelup') {
    fx(e.unit, `LEVEL ${e.unit.level}!`, '#ffd76a', true);
    b.log.push(`${e.unit.name} reaches level ${e.unit.level}.`);
  } else if (e.type === 'splash') {
    fx(e.unit, `-${e.amount} ember`, '#ff9a3c');
  }
}
function playEvents(events) { for (const e of events) logEvent(e); }

function select(unit) {
  const b = view.battle;
  view.selected = unit; view.inspect = unit; view.stage = 'move';
  view.moveTiles = movementRange(b.board, unit, b.units).stop;
  view.attackTiles = attackTilesFrom(b.board, unit, unit.x, unit.y);
  view.healTiles = null; view.forecast = null;
  view.message = `${unit.name}: blue tiles move, then strike a red-ringed foe.`;
  sfx.select();
}
function deselect() {
  view.selected = null; view.stage = 'pick';
  view.moveTiles = view.attackTiles = view.healTiles = view.forecast = null;
  view.message = '';
}
function afterAction(unit) {
  unit.acted = true;
  deselect(); refreshIntents();
  const end = view.battle.checkEnd();
  if (end === 'won' || end === 'lost') {
    view.screen = end;
    (end === 'won' ? sfx.victory : sfx.defeat)();
  }
}

function moveSelectedTo(x, y) {
  const u = view.selected, b = view.battle;
  const tile = view.moveTiles.get(key(x, y));
  view.origin = { x: u.x, y: u.y };
  u.x = x; u.y = y; u.movedTiles = tile.cost;
  view.stage = 'act'; view.moveTiles = null;
  if (u.classId === 'mender') {
    view.healTiles = attackTilesFrom(b.board, u, x, y);
    view.attackTiles = null;
    view.message = 'Noor: click a wounded ally in the green ring to mend, or Space to wait.';
  } else {
    view.attackTiles = attackTilesFrom(b.board, u, x, y);
    view.message = 'Hover a foe for the forecast, click to strike. Space waits, Esc undoes the move.';
  }
  sfx.move(); refreshIntents();
}

function attackWith(attacker, defender) {
  const b = view.battle;
  const events = resolveAttack(b.board, b.units, attacker, defender, b.rng);
  playEvents(events);
  const xpEvents = [];
  b.gainXp(attacker, defender.alive ? 30 : 60, xpEvents);
  if (defender.alive) b.gainXp(defender, 15, xpEvents);
  playEvents(xpEvents);
  afterAction(attacker);
}

function undoMove() {
  if (view.stage !== 'act' || !view.selected || !view.origin) return;
  view.selected.x = view.origin.x; view.selected.y = view.origin.y;
  view.selected.movedTiles = 0;
  select(view.selected);
  refreshIntents();
}

function endPlayerTurn() {
  const b = view.battle;
  if (b.phase !== 'player') return;
  deselect();
  b.phase = 'enemy';
  view.message = 'Enemy phase — watch the chains.';
  sfx.horn();
  const queue = b.enemies.filter(u => u.alive);
  const step = () => {
    if (b.checkEnd() !== 'enemy' && b.phase !== 'enemy') return;
    const enemy = queue.shift();
    if (!enemy) {
      b.turn++;
      b.phase = 'player';
      const events = [];
      b.phaseUpkeep('player', events);
      playEvents(events);
      view.message = `Turn ${b.turn} — your move. Keep the chain linked.`;
      refreshIntents();
      if (b.checkEnd() === 'lost') { view.screen = 'lost'; sfx.defeat(); }
      return;
    }
    if (enemy.alive) {
      const plan = planEnemy(b.board, b.units, enemy);
      enemy.x = plan.to.x; enemy.y = plan.to.y; enemy.movedTiles = plan.cost;
      if (plan.target && plan.target.alive) {
        const events = resolveAttack(b.board, b.units, enemy, plan.target, b.rng);
        playEvents(events);
        const xpEvents = [];
        if (plan.target.alive) b.gainXp(plan.target, 15, xpEvents);
        playEvents(xpEvents);
      }
      enemy.acted = true;
      refreshIntents();
      if (b.checkEnd() === 'lost') { view.screen = 'lost'; sfx.defeat(); return; }
    }
    setTimeout(step, 620);
  };
  setTimeout(step, 500);
}

function tileFromEvent(ev) {
  const r = canvas.getBoundingClientRect();
  const mx = (ev.clientX - r.left) * (1280 / r.width);
  const my = (ev.clientY - r.top) * (720 / r.height);
  const L = layoutFor(view.battle.board);
  return {
    mx, my,
    x: Math.floor((mx - L.ox) / L.tile),
    y: Math.floor((my - L.oy) / L.tile),
  };
}

canvas.addEventListener('mousemove', (ev) => {
  if (params.get('shot')) return;
  const { x, y } = tileFromEvent(ev);
  const b = view.battle;
  if (!b.board.inBounds(x, y)) return;
  view.cursor = { x, y };
  const u = b.unitAt(x, y);
  if (u) view.inspect = u;
  view.forecast = null;
  if (view.stage === 'act' && view.selected && u && u.side === 'enemy'
    && view.attackTiles?.some(t => t.x === x && t.y === y))
    view.forecast = forecast(b.board, b.units, view.selected, u);
});

canvas.addEventListener('click', (ev) => {
  initSound();
  if (params.get('shot')) return;
  const { mx, my, x, y } = tileFromEvent(ev);
  const b = view.battle;
  if (view.screen === 'title') { view.screen = 'battle'; sfx.horn(); return; }
  if (view.screen === 'won' || view.screen === 'lost') {
    const next = view.screen === 'won' ? Math.min(2, b.missionIndex + 1) : b.missionIndex;
    view = freshView(next); view.screen = 'battle'; refreshIntents(); return;
  }
  if (b.phase !== 'player') return;
  if (mx >= 1096 && mx <= 1256 && my >= 676 && my <= 710) { endPlayerTurn(); return; }
  if (view.stage === 'act' && mx >= 952 && mx <= 1080 && my >= 676 && my <= 710) { undoMove(); return; }
  if (!b.board.inBounds(x, y)) return;
  const u = b.unitAt(x, y);

  if (view.stage === 'act' && view.selected) {
    if (u && u.side === 'enemy' && view.attackTiles?.some(t => t.x === x && t.y === y)) {
      attackWith(view.selected, u); return;
    }
    if (u && u.side === 'player' && view.healTiles?.some(t => t.x === x && t.y === y) && u.hp < u.maxHp) {
      const events = [];
      healAlly(view.selected, u, events);
      playEvents(events);
      const xpEvents = []; b.gainXp(view.selected, 25, xpEvents); playEvents(xpEvents);
      afterAction(view.selected); return;
    }
    if (u && u.id === view.selected.id) { afterAction(view.selected); return; }
  }
  if (view.stage === 'move' && view.selected && view.moveTiles?.has(key(x, y))
    && !(u && u.id !== view.selected.id)) {
    moveSelectedTo(x, y); return;
  }
  if (u && u.side === 'player' && !u.acted) { select(u); return; }
  if (u) { view.inspect = u; return; }
  deselect();
});

window.addEventListener('keydown', (ev) => {
  if (params.get('shot')) return;
  initSound();
  const b = view.battle;
  const k = ev.key.toLowerCase();
  if (view.screen === 'title' && (k === 'enter' || k === ' ')) { view.screen = 'battle'; sfx.horn(); return; }
  if ((view.screen === 'won' || view.screen === 'lost') && k === 'enter') {
    const next = view.screen === 'won' ? Math.min(2, b.missionIndex + 1) : b.missionIndex;
    view = freshView(next); view.screen = 'battle'; refreshIntents(); return;
  }
  if (view.screen !== 'battle' || b.phase !== 'player') return;
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (dirs[k]) {
    view.cursor.x = Math.max(0, Math.min(b.board.w - 1, view.cursor.x + dirs[k][0]));
    view.cursor.y = Math.max(0, Math.min(b.board.h - 1, view.cursor.y + dirs[k][1]));
    const u = b.unitAt(view.cursor.x, view.cursor.y);
    if (u) view.inspect = u;
    ev.preventDefault(); return;
  }
  if (k === 'enter') {
    const r = canvas.getBoundingClientRect();
    const L = layoutFor(b.board);
    canvas.dispatchEvent(new MouseEvent('click', {
      clientX: r.left + (L.ox + view.cursor.x * L.tile + L.tile / 2) * (r.width / 1280),
      clientY: r.top + (L.oy + view.cursor.y * L.tile + L.tile / 2) * (r.height / 720),
    }));
  } else if (k === 'tab') {
    ev.preventDefault();
    const ready = b.players.filter(u => u.alive && !u.acted);
    if (ready.length) {
      const i = ready.findIndex(u => u.id === view.selected?.id);
      const next = ready[(i + 1) % ready.length];
      view.cursor = { x: next.x, y: next.y };
      select(next);
    }
  } else if (k === 'e') endPlayerTurn();
  else if (k === ' ') {
    ev.preventDefault();
    if (view.stage === 'act' && view.selected) afterAction(view.selected);
    else if (view.stage === 'move' && view.selected) moveSelectedTo(view.selected.x, view.selected.y);
  } else if (k === 'escape' || (k === 'z' && (ev.ctrlKey || ev.metaKey))) {
    if (view.stage === 'act') undoMove(); else deselect();
  } else if (k === 't') {
    view.showThreat = !view.showThreat;
    refreshIntents();
  }
});

function frame() {
  if (!params.get('shot')) view.now = performance.now();
  draw(ctx, view);
  requestAnimationFrame(frame);
}
refreshIntents();
frame();
