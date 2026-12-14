// Combat: a forecast the player can trust, then a resolution that explains
// itself — every miss names its reason, every chain split is shown.
import { oathChains, chainBonus, manhattan } from './board.js';
import { chance } from './random.js';

export function hitChance(board, attacker, defender) {
  const cover = board.terrainAt(defender.x, defender.y).avoid;
  const skill = 85 + (attacker.spd - defender.spd) * 2;
  return Math.max(35, Math.min(98, skill - cover));
}

export function strikeDamage(board, units, attacker, defender) {
  const chain = oathChains(board, units, attacker.side).get(attacker.id);
  let dmg = attacker.atk + chainBonus(chain) - defender.def
    - board.terrainAt(defender.x, defender.y).def;
  const notes = [];
  if (chainBonus(chain) > 0) notes.push(`Oathchain +${chainBonus(chain)}`);
  if (attacker.classId === 'oathblade' && chain.size > 1) { dmg += 2; notes.push('Oathstrike +2'); }
  if (attacker.classId === 'lancer' && attacker.movedTiles >= 3) { dmg += 3; notes.push('Charge +3'); }
  if (board.terrainAt(defender.x, defender.y).def > 0)
    notes.push(`${board.terrainAt(defender.x, defender.y).name} −${board.terrainAt(defender.x, defender.y).def}`);
  return { dmg: Math.max(1, dmg), notes, chain };
}

// Full forecast for the panel: attacker strike, defender counter if in range.
export function forecast(board, units, attacker, defender) {
  const a = strikeDamage(board, units, attacker, defender);
  const dist = manhattan(attacker, defender);
  const counterRange = defender.range[0] <= dist && dist <= defender.range[1]
    + (board.terrainAt(defender.x, defender.y).rangeBonus && defender.range[1] > 1 ? 1 : 0);
  const f = {
    attacker, defender,
    hit: hitChance(board, attacker, defender), dmg: a.dmg, notes: a.notes,
    crit: Math.max(0, (attacker.spd - defender.spd) * 2),
    counter: null,
  };
  if (counterRange && defender.classId !== 'mender') {
    const c = strikeDamage(board, units, defender, attacker);
    f.counter = { hit: hitChance(board, defender, attacker), dmg: c.dmg, notes: c.notes };
  }
  return f;
}

// Apply damage through the Oathchain: a chained unit shares the blow with
// its linked allies; a chain of 3+ holds a member at 1 HP instead of death.
export function applyDamage(board, units, target, amount, events) {
  const chain = oathChains(board, units, target.side).get(target.id);
  const members = [target, ...chain.links.map(id => units.find(u => u.id === id)).filter(u => u && u.alive)];
  let remaining = amount;
  if (members.length > 1) {
    const share = Math.floor(amount / members.length);
    remaining = amount - share * (members.length - 1);
    for (const m of members.slice(1)) hurt(m, share, events, 'chain share');
    events.push({ type: 'chainSplit', unit: target, amount, parts: members.length });
  }
  const wardenGuard = members.some(m => m.classId === 'warden') && target.classId !== 'warden' ? 1 : 0;
  remaining = Math.max(0, remaining - wardenGuard);
  if (wardenGuard) events.push({ type: 'bulwark', unit: target });
  hurt(target, remaining, events, 'hit', chain.size >= 3);
  return remaining;
}
function hurt(unit, amount, events, why, oathHolds = false) {
  if (amount <= 0) return;
  unit.hp -= amount;
  if (unit.hp <= 0 && oathHolds && why === 'hit') {
    unit.hp = 1;
    events.push({ type: 'oathHolds', unit });
  }
  if (unit.hp <= 0) { unit.hp = 0; unit.alive = false; events.push({ type: 'death', unit }); }
  else events.push({ type: 'damage', unit, amount, why });
}

// Resolve one attack (and counter). Returns an event list for animation/log.
export function resolveAttack(board, units, attacker, defender, rng) {
  const events = [];
  const f = forecast(board, units, attacker, defender);
  strike(board, units, attacker, defender, f.hit, f.dmg, f.crit, rng, events, false);
  if (defender.alive && f.counter)
    strike(board, units, defender, attacker, f.counter.hit, f.counter.dmg, 0, rng, events, true);
  // Emberburst splash.
  if (attacker.classId === 'embermage' || attacker.classId === 'cultist') {
    for (const u of units) {
      if (u.alive && u.side === defender.side && u.id !== defender.id && manhattan(u, defender) === 1) {
        events.push({ type: 'splash', unit: u, amount: 3 });
        applyDamage(board, units, u, 3, events);
      }
    }
  }
  return events;
}
function strike(board, units, atk, def, hit, dmg, crit, rng, events, isCounter) {
  if (!chance(rng, hit)) {
    const cover = board.terrainAt(def.x, def.y).avoid;
    events.push({ type: 'miss', attacker: atk, defender: def, isCounter,
      reason: cover > 0 ? `${board.terrainAt(def.x, def.y).name} cover` : 'dodged' });
    return;
  }
  const isCrit = crit > 0 && chance(rng, crit);
  const total = isCrit ? Math.floor(dmg * 1.5) : dmg;
  events.push({ type: 'strike', attacker: atk, defender: def, amount: total, crit: isCrit, isCounter });
  applyDamage(board, units, def, total, events);
}

export function healAlly(mender, ally, events) {
  const amount = Math.min(10, ally.maxHp - ally.hp);
  ally.hp += amount;
  events.push({ type: 'heal', unit: ally, amount, by: mender });
  return amount;
}
