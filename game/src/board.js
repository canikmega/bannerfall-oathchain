// Board geometry: terrain lookup, movement ranges, attack ranges and
// THE OATHCHAIN — allied units standing orthogonally adjacent link into
// a chain (never across a river or wall). Chained units hit harder and
// share the damage they take.
import { TERRAIN } from './config.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export class Board {
  constructor(mapRows) {
    this.rows = mapRows;
    this.h = mapRows.length;
    this.w = mapRows[0].length;
  }
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  terrainAt(x, y) { return TERRAIN[this.rows[y][x]]; }
  charAt(x, y) { return this.rows[y][x]; }
  bannerTile() {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (this.rows[y][x] === 'B') return { x, y };
    return null;
  }
}

// Dijkstra over terrain costs. Enemies block; allies can be passed through
// but not stopped on. Returns Map key -> {x, y, cost, from} for stoppable tiles.
export function movementRange(board, unit, units) {
  const occupied = new Map();
  for (const u of units) if (u.alive && u.id !== unit.id) occupied.set(key(u.x, u.y), u);
  const dist = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > dist.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!board.inBounds(nx, ny)) continue;
      const t = board.terrainAt(nx, ny);
      if (t.wall) continue;
      const occ = occupied.get(key(nx, ny));
      if (occ && occ.side !== unit.side) continue; // enemies block the path
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!dist.has(k) || cost < dist.get(k).cost) {
        dist.set(k, { x: nx, y: ny, cost, from: key(cur.x, cur.y) });
        queue.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Stoppable tiles: reachable and not held by an ally.
  const stop = new Map();
  for (const [k, v] of dist) {
    const occ = occupied.get(k);
    if (!occ || occ.id === unit.id) stop.set(k, v);
  }
  return { reach: dist, stop };
}

// Tiles a unit could attack from a given position (range ring, hill bonus).
export function attackTilesFrom(board, unit, x, y) {
  const bonus = board.terrainAt(x, y).rangeBonus && unit.range[1] > 1 ? 1 : 0;
  const [lo, hi] = [unit.range[0], unit.range[1] + bonus];
  const tiles = [];
  for (let ty = y - hi; ty <= y + hi; ty++)
    for (let tx = x - hi; tx <= x + hi; tx++) {
      if (!board.inBounds(tx, ty)) continue;
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= lo && d <= hi) tiles.push({ x: tx, y: ty });
    }
  return tiles;
}

// Threat union: every tile any living unit of `side` could attack next turn
// (move, then strike). Used for the danger overlay and enemy intent.
export function threatTiles(board, units, side) {
  const set = new Set();
  for (const u of units) {
    if (!u.alive || u.side !== side) continue;
    const { stop } = movementRange(board, u, units);
    for (const tile of stop.values())
      for (const t of attackTilesFrom(board, u, tile.x, tile.y)) set.add(key(t.x, t.y));
  }
  return set;
}

// THE OATHCHAIN. Returns Map unitId -> { links: [unitIds], size } for one side.
// A link needs orthogonal adjacency and chainable terrain under both units.
export function oathChains(board, units, side) {
  const mine = units.filter(u => u.alive && u.side === side);
  const byPos = new Map(mine.map(u => [key(u.x, u.y), u]));
  const links = new Map(mine.map(u => [u.id, []]));
  for (const u of mine) {
    if (!board.terrainAt(u.x, u.y).chain) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const v = byPos.get(key(u.x + dx, u.y + dy));
      if (v && board.terrainAt(v.x, v.y).chain) {
        links.get(u.id).push(v.id);
        links.get(v.id).push(u.id);
      }
    }
  }
  // Connected components give each chain's size.
  const size = new Map();
  const seen = new Set();
  for (const u of mine) {
    if (seen.has(u.id)) continue;
    const comp = [], stack = [u.id];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id); comp.push(id);
      for (const n of links.get(id)) stack.push(n);
    }
    for (const id of comp) size.set(id, comp.length);
  }
  const out = new Map();
  for (const u of mine) out.set(u.id, { links: links.get(u.id), size: size.get(u.id) || 1 });
  return out;
}
export const chainBonus = (chain) => Math.min(3, Math.max(0, (chain?.size || 1) - 1));
