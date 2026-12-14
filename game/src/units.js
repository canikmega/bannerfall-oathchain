// Unit classes for both armies. Distinct silhouettes, weapons and roles;
// every class has one named ability so combinations matter.
export const CLASSES = {
  oathblade: { name: 'Oathblade', side: 'player', hp: 24, atk: 9,  def: 5, spd: 7, move: 5, range: [1, 1], weapon: 'sword',
    ability: 'Oathstrike: +2 damage while chained', glyph: 'sword' },
  lancer:    { name: 'Lancer',    side: 'player', hp: 22, atk: 8,  def: 4, spd: 9, move: 6, range: [1, 1], weapon: 'lance',
    ability: 'Charge: +3 damage after moving 3+ tiles', glyph: 'lance' },
  longbow:   { name: 'Longbow',   side: 'player', hp: 18, atk: 8,  def: 3, spd: 8, move: 5, range: [2, 3], weapon: 'bow',
    ability: 'High Ground: +1 range from a hill', glyph: 'bow' },
  embermage: { name: 'Embermage', side: 'player', hp: 17, atk: 10, def: 2, spd: 6, move: 5, range: [1, 2], weapon: 'ember',
    ability: 'Emberburst: splash 3 to enemies beside the target', glyph: 'staff' },
  mender:    { name: 'Mender',    side: 'player', hp: 19, atk: 5,  def: 3, spd: 7, move: 5, range: [1, 2], weapon: 'mend',
    ability: 'Mend: heal an ally for 10 instead of attacking', glyph: 'cross' },
  warden:    { name: 'Warden',    side: 'player', hp: 30, atk: 7,  def: 8, spd: 4, move: 4, range: [1, 1], weapon: 'shield',
    ability: 'Bulwark: chained allies take 1 less damage', glyph: 'shield' },

  raider:    { name: 'Raider',    side: 'enemy', hp: 18, atk: 7,  def: 3, spd: 8, move: 6, range: [1, 1], weapon: 'axe', glyph: 'axe' },
  pikeman:   { name: 'Pikeman',   side: 'enemy', hp: 24, atk: 7,  def: 6, spd: 5, move: 4, range: [1, 1], weapon: 'pike', glyph: 'pike' },
  crossbow:  { name: 'Crossbow',  side: 'enemy', hp: 17, atk: 7,  def: 3, spd: 6, move: 5, range: [2, 3], weapon: 'xbow', glyph: 'xbow' },
  cultist:   { name: 'Pyre Cultist', side: 'enemy', hp: 16, atk: 9, def: 2, spd: 6, move: 5, range: [1, 2], weapon: 'ember', glyph: 'flame' },
  brute:     { name: 'Brute',     side: 'enemy', hp: 30, atk: 10, def: 4, spd: 3, move: 4, range: [1, 1], weapon: 'maul', glyph: 'maul' },
  warlord:   { name: 'Ash Warlord', side: 'enemy', hp: 34, atk: 11, def: 6, spd: 6, move: 5, range: [1, 2], weapon: 'brand', glyph: 'brand', boss: true },
};

let nextId = 1;
export function makeUnit(classId, side, x, y, name) {
  const c = CLASSES[classId];
  return {
    id: nextId++, classId, side, x, y,
    name: name || c.name,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, spd: c.spd,
    move: c.move, range: [...c.range], level: 1, xp: 0,
    acted: false, movedTiles: 0, alive: true,
  };
}
export function resetUnitIds() { nextId = 1; }
