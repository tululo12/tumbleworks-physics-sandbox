// materials.js: what things are made of — density, bounce, grip, looks.
// Every material has a gameplay personality: rubber bounces, steel is heavy,
// glass shatters, TNT explodes. The palette is the player's vocabulary.

export const MATERIALS = {
  wood: {
    label: 'Wood',
    density: 0.0016,
    restitution: 0.12,
    friction: 0.55,
    fill: '#b07a3f',
    edge: '#7d5222',
    detail: '#8a5f2c',
    breakImpulse: Infinity,
  },
  steel: {
    label: 'Steel',
    density: 0.0042,
    restitution: 0.08,
    friction: 0.35,
    fill: '#9aa7b5',
    edge: '#5d6b7c',
    detail: '#c7d2de',
    breakImpulse: Infinity,
  },
  rubber: {
    label: 'Rubber',
    density: 0.0011,
    restitution: 0.82,
    friction: 0.9,
    fill: '#d84a4a',
    edge: '#8f2323',
    detail: '#f28b8b',
    breakImpulse: Infinity,
  },
  glass: {
    label: 'Glass',
    density: 0.0012,
    restitution: 0.25,
    friction: 0.2,
    fill: 'rgba(150, 210, 235, 0.72)',
    edge: '#5f9db8',
    detail: 'rgba(255,255,255,0.85)',
    breakImpulse: 260,
  },
  stone: {
    label: 'Stone',
    density: 0.0035,
    restitution: 0.05,
    friction: 0.7,
    fill: '#8d8d94',
    edge: '#55555c',
    detail: '#a9a9b0',
    breakImpulse: Infinity,
  },
  tnt: {
    label: 'TNT',
    density: 0.0014,
    restitution: 0.1,
    friction: 0.5,
    fill: '#c22f2f',
    edge: '#6e1414',
    detail: '#f5e6c8',
    breakImpulse: 200,
  },
};

export const MATERIAL_IDS = ['wood', 'steel', 'rubber', 'glass', 'stone', 'tnt'];

export function materialOf(id) {
  return MATERIALS[id] || MATERIALS.wood;
}
