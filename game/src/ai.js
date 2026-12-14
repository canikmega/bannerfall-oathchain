// Enemy AI with visible intent: every enemy telegraphs its target before
// the enemy phase, so the player plans against known threats. Enemies also
// value the Oathchain — they drift toward allies to stay linked.
import { movementRange, attackTilesFrom, oathChains, manhattan, key } from './board.js';
import { forecast } from './combat.js';

// Score every (destination, target) an enemy could reach this turn.
export function planEnemy(board, units, enemy) {
  const { stop } = movementRange(board, enemy, units);
  const foes = units.filter(u => u.alive && u.side !== enemy.side);
  let best = null;
  for (const tile of stop.values()) {
    const ghost = { ...enemy, x: tile.x, y: tile.y, movedTiles: tile.cost };
    const reach = new Set(attackTilesFrom(board, ghost, tile.x, tile.y).map(t => key(t.x, t.y)));
    // Chain value of standing here: adjacent living allies on chainable ground.
    let links = 0;
    if (board.terrainAt(tile.x, tile.y).chain)
      for (const u of units)
        if (u.alive && u.side === enemy.side && u.id !== enemy.id
          && manhattan(u, tile) === 1 && board.terrainAt(u.x, u.y).chain) links++;
    for (const foe of foes) {
      if (!reach.has(key(foe.x, foe.y))) continue;
      const trial = units.map(u => u.id === enemy.id ? ghost : u);
      const f = forecast(board, trial, ghost, foe);
      let score = f.dmg * (f.hit / 100) + links * 2.5;
      if (f.dmg >= foe.hp) score += 30;                       // secure the kill
      if (f.counter) score -= f.counter.dmg * (f.counter.hit / 100) * 0.7;
      score -= board.terrainAt(tile.x, tile.y).avoid * 0.02;   // prefer cover, mildly
      if (!best || score > best.score)
        best = { enemy, to: { x: tile.x, y: tile.y }, cost: tile.cost, target: foe, score, forecast: f };
    }
    // No attack from here: value closing distance while staying linked.
    const nearest = Math.min(...foes.map(f => manhattan(f, tile)));
    const score = -nearest * 2 + links * 3 + board.terrainAt(tile.x, tile.y).def;
    if (!best || (best.target === null && score > best.score))
      best = { enemy, to: { x: tile.x, y: tile.y }, cost: tile.cost, target: null, score };
  }
  return best;
}

// Intent for the HUD: one plan per living enemy, computed on current state.
export function enemyIntents(board, units) {
  return units.filter(u => u.alive && u.side === 'enemy')
    .map(e => planEnemy(board, units, e));
}
