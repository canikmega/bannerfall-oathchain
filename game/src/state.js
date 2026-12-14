// Battle state machine: phases, objectives, XP and level-ups.
// Pure logic (no DOM) so the headless simulation can play whole battles.
import { Board, oathChains } from './board.js';
import { MISSIONS } from './terrain.js';
import { makeUnit, resetUnitIds } from './units.js';
import { makeRng } from './random.js';

export class Battle {
  constructor(missionIndex = 0, seed = 20261214) {
    const m = MISSIONS[missionIndex];
    this.mission = m;
    this.missionIndex = missionIndex;
    this.board = new Board(m.map);
    this.rng = makeRng(seed);
    resetUnitIds();
    this.units = [
      ...m.player.map((c, i) => makeUnit(c, 'player', m.playerAt[i][0], m.playerAt[i][1],
        ['Serah', 'Bram', 'Wren', 'Ilya', 'Noor', 'Garr'][i])),
      ...m.enemy.map((c, i) => makeUnit(c, 'enemy', m.enemyAt[i][0], m.enemyAt[i][1])),
    ];
    this.turn = 1;
    this.phase = 'player';        // player | enemy | won | lost
    this.log = [`${m.title} — ${m.objective}.`];
  }
  get players() { return this.units.filter(u => u.side === 'player'); }
  get enemies() { return this.units.filter(u => u.side === 'enemy'); }
  unitAt(x, y) { return this.units.find(u => u.alive && u.x === x && u.y === y); }
  chains(side) { return oathChains(this.board, this.units, side); }

  gainXp(unit, amount, events) {
    if (unit.side !== 'player' || !unit.alive) return;
    unit.xp += amount;
    while (unit.xp >= 100) {
      unit.xp -= 100; unit.level++;
      unit.maxHp += 2; unit.hp = Math.min(unit.maxHp, unit.hp + 2);
      unit.atk += 1; if (unit.level % 2 === 0) unit.def += 1;
      events.push({ type: 'levelup', unit });
    }
  }

  // Fort/banner healing at the start of a side's phase.
  phaseUpkeep(side, events) {
    for (const u of this.units) {
      if (!u.alive || u.side !== side) continue;
      const heal = this.board.terrainAt(u.x, u.y).heal;
      if (heal && u.hp < u.maxHp) {
        const amount = Math.min(heal, u.maxHp - u.hp);
        u.hp += amount;
        events.push({ type: 'heal', unit: u, amount, by: null });
      }
      u.acted = false; u.movedTiles = 0;
    }
  }

  checkEnd() {
    if (this.phase === 'won' || this.phase === 'lost') return this.phase;
    const kind = this.mission.kind;
    if (kind === 'rout' && this.enemies.every(u => !u.alive)) this.phase = 'won';
    if (kind === 'boss' && this.enemies.every(u => u.classId !== 'warlord' || !u.alive)) this.phase = 'won';
    if (kind === 'seize') {
      const b = this.board.bannerTile();
      if (b && this.players.some(u => u.alive && u.x === b.x && u.y === b.y)) this.phase = 'won';
      if (this.enemies.every(u => !u.alive)) this.phase = 'won';
    }
    if (this.players.every(u => !u.alive)) this.phase = 'lost';
    return this.phase;
  }
}
