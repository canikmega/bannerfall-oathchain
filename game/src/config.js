// Bannerfall — The Oathchain. Shared constants and palette.
export const TILE = 56;                 // nominal board tile size in px
export const VIEW_W = 1280, VIEW_H = 720;
export const BOARD_X = 24, BOARD_Y = 92; // board area origin; HUD wraps around it
// Fit the board into the area left of the side panel, centred.
export function layoutFor(board) {
  const tile = Math.floor(Math.min(792 / board.w, 560 / board.h));
  return {
    tile,
    ox: BOARD_X + Math.floor((792 - board.w * tile) / 2),
    oy: BOARD_Y + Math.floor((560 - board.h * tile) / 2),
  };
}

export const COLORS = {
  ink: '#1d1a24', paper: '#f3ead8', gold: '#e8b64c', goldDim: '#a97e2f',
  player: '#3e7cb1', playerDark: '#26506e', playerLight: '#9fd0f2',
  enemy: '#b14a3e', enemyDark: '#6e2a22', enemyLight: '#f2a79d',
  move: 'rgba(84,160,255,0.42)', moveEdge: 'rgba(160,210,255,0.9)',
  attack: 'rgba(255,84,64,0.40)', attackEdge: 'rgba(255,150,130,0.95)',
  chain: '#ffd76a', chainGlow: 'rgba(255,215,106,0.55)',
  cursor: '#ffffff', panel: 'rgba(24,20,32,0.92)', panelEdge: '#574a33',
  good: '#7dd87d', bad: '#ff7a6a', muted: '#b8ab90',
};

// Terrain: move cost per class-group, defence/avoid bonuses, chain behaviour.
export const TERRAIN = {
  '.': { name: 'Plain',    cost: 1, def: 0, avoid: 0,  chain: true,  base: '#8fae5d', speck: '#7c9a4e' },
  'F': { name: 'Forest',   cost: 2, def: 1, avoid: 20, chain: true,  base: '#5d7f43', speck: '#466233' },
  'H': { name: 'Hill',     cost: 2, def: 1, avoid: 10, chain: true,  base: '#b3a06b', speck: '#97854f', rangeBonus: 1 },
  '~': { name: 'River',    cost: 3, def: 0, avoid: 0,  chain: false, base: '#4a7fa5', speck: '#3a6a8c' },
  'T': { name: 'Fort',     cost: 1, def: 2, avoid: 10, chain: true,  base: '#9a8f7d', speck: '#7d7260', heal: 4 },
  '#': { name: 'Wall',     cost: 99, def: 0, avoid: 0, chain: false, base: '#6b6472', speck: '#554e5e', wall: true },
  'B': { name: 'Banner',   cost: 1, def: 1, avoid: 10, chain: true,  base: '#c9b458', speck: '#a8943f', banner: true },
};
