// Deterministic staged battles for screenshots (?shot=cover|move|forecast|boss).
// Real game state, real rendering — just placed mid-battle so each shot
// shows the grid, ranges, turn order, chains and intent at a glance.
import { Battle } from './state.js';
import { movementRange, attackTilesFrom, threatTiles, key } from './board.js';
import { forecast } from './combat.js';
import { enemyIntents } from './ai.js';

function place(battle, id, x, y, hp) {
  const u = battle.units.find(w => w.id === id);
  u.x = x; u.y = y; if (hp) u.hp = hp;
  return u;
}

export function stageShot(name) {
  const view = { screen: 'battle', effects: [], now: 1000, showThreat: false, message: '' };
  if (name === 'boss') {
    const b = new Battle(2, 7);
    b.turn = 6;
    // Player line linked west of the river forts; warlord chained east.
    place(b, 1, 5, 4); place(b, 2, 5, 3); place(b, 3, 4, 5); place(b, 4, 4, 4);
    place(b, 5, 4, 3); place(b, 6, 6, 4, 24);
    place(b, 7, 8, 4); place(b, 8, 9, 3); place(b, 9, 11, 5); place(b, 10, 10, 3);
    place(b, 11, 10, 5, 24); place(b, 12, 10, 6); place(b, 13, 11, 4, 30);
    view.battle = b;
    view.selected = b.units[0];
    view.inspect = b.units[12];
    view.cursor = { x: 11, y: 4 };
    view.intents = enemyIntents(b.board, b.units);
    view.message = 'The Ash Warlord holds his chain. Break the links, then break him.';
    return view;
  }
  const b = new Battle(name === 'forecast' ? 1 : 0, 7);
  b.turn = name === 'cover' ? 3 : 2;
  if (b.missionIndex === 0) {
    // Mid-battle at the ford: player chain on the west bank, raiders closing.
    place(b, 1, 5, 4); place(b, 2, 5, 3); place(b, 3, 4, 5); place(b, 4, 4, 3); place(b, 5, 5, 5, 26);
    place(b, 6, 8, 4, 14); place(b, 7, 9, 3); place(b, 8, 8, 5); place(b, 9, 10, 4);
    place(b, 10, 9, 6, 11); place(b, 11, 8, 3);
  } else {
    // At the fort gate: oathblade chained, striking the pikeman on the fort.
    place(b, 1, 7, 4); place(b, 2, 7, 3); place(b, 3, 7, 6); place(b, 4, 7, 5);
    place(b, 5, 6, 3); place(b, 6, 5, 3, 24);
    place(b, 7, 8, 4, 18); place(b, 8, 9, 3); place(b, 9, 10, 5); place(b, 10, 9, 2);
    place(b, 11, 8, 5); place(b, 12, 10, 6); place(b, 13, 11, 4, 30);
  }
  view.battle = b;
  view.intents = enemyIntents(b.board, b.units);
  if (name === 'cover') {
    const sel = b.units[0];
    view.selected = sel; view.inspect = sel; view.cursor = { x: sel.x, y: sel.y };
    view.moveTiles = movementRange(b.board, sel, b.units).stop;
    view.attackTiles = attackTilesFrom(b.board, sel, sel.x, sel.y);
    view.message = 'Serah holds the ford — her Oathchain is linked. Blue: move · Red: strike range.';
  } else if (name === 'move') {
    const sel = b.units[1]; // lancer, wide move range
    view.selected = sel; view.inspect = sel; view.cursor = { x: 7, y: 3 };
    view.moveTiles = movementRange(b.board, sel, b.units).stop;
    view.showThreat = true;
    view.threatSet = threatTiles(b.board, b.units, 'enemy');
    view.message = 'Bram the Lancer: blue is his move, red dots are enemy threat. Charge 3+ tiles for +3.';
  } else if (name === 'forecast') {
    const atk = b.units[0]; // oathblade, chained, facing the pikeman
    const def = b.units[6];
    view.selected = atk; view.inspect = atk; view.cursor = { x: def.x, y: def.y };
    view.attackTiles = attackTilesFrom(b.board, atk, atk.x, atk.y);
    view.forecast = forecast(b.board, b.units, atk, def);
    view.stage = 'act';
    view.message = 'Forecast before you commit: damage, hit chance, counter — and the chain bonus.';
  }
  return view;
}
