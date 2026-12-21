/**
 * Isometric 3D Architectural Diorama blueprint for ipxtv.xup.workers.dev.
 * Coordinates span a 15m x 15m square cutaway cube [-7.5 .. +7.5] viewed from (+X, +Y, +Z)
 * toward (-X, -Z) back corner (left wall x=-7.5, right/back wall z=-7.5).
 */

export const OFFICE_STAFF_BLUEPRINT = [
  // Developers (8)
  { id: 'dev1', role: 'developer', dept: 'dev', post: 'seated', x: -1.4, z: 4.3, rot: Math.PI, shirt: '#2563eb', hair: '#1e293b', skin: '#e6b18a', task: 'coding', label: 'Dev #1', headset: true },
  { id: 'dev2', role: 'developer', dept: 'dev', post: 'seated', x: 0.4, z: 4.3, rot: Math.PI, shirt: '#1e3a8a', hair: '#182030', skin: '#d89b72', task: 'coding', label: 'Dev #2', headset: true },
  { id: 'dev3', role: 'developer', dept: 'dev', post: 'seated', x: -1.4, z: 2.6, rot: 0, shirt: '#334155', hair: '#1f2636', skin: '#e5b28b', task: 'coding', label: 'Dev #3' },
  { id: 'dev4', role: 'developer', dept: 'dev', post: 'seated', x: 0.4, z: 2.6, rot: 0, shirt: '#0f766e', hair: '#171d29', skin: '#d6976e', task: 'coding', label: 'Dev #4' },
  { id: 'dev5', role: 'developer', dept: 'dev', post: 'seated', x: 2.1, z: 2.1, rot: Math.PI, shirt: '#4f46e5', hair: '#202638', skin: '#e7b58f', task: 'coding', label: 'Dev #5' },
  { id: 'dev6', role: 'developer', dept: 'dev', post: 'seated', x: 3.8, z: 2.1, rot: Math.PI, shirt: '#1d4ed8', hair: '#1a202c', skin: '#cf926a', task: 'coding', label: 'Dev #6' },
  { id: 'dev7', role: 'developer', dept: 'ops', post: 'standing', x: -4.2, z: -2.4, rot: -1.1, shirt: '#1e293b', hair: '#181e2c', skin: '#dfb089', task: 'server', label: 'Server Ops Eng' },
  { id: 'dev8', role: 'developer', dept: 'dev', post: 'walking', x: -2.2, z: 5.5, rot: 0.4, shirt: '#0f172a', hair: '#161b26', skin: '#dca079', task: 'walk_laptop', prop: 'laptop', walkPath: [[-2.5, 5.8], [0.8, 5.9], [1.8, 4.6], [-1.9, 4.9]], label: 'Lead Architect' },

  // Designers (4)
  { id: 'des1', role: 'designer', dept: 'dev', post: 'seated', x: 2.1, z: 0.4, rot: 0, shirt: '#eab308', hair: '#271e1a', skin: '#e7b892', task: 'design', label: 'UI Designer #1' },
  { id: 'des2', role: 'designer', dept: 'dev', post: 'seated', x: -0.3, z: -5.1, rot: Math.PI, shirt: '#d97706', hair: '#1e1b29', skin: '#d59970', task: 'design', label: 'UI Designer #2' },
  { id: 'des3', role: 'designer', dept: 'dev', post: 'seated', x: 5.0, z: -2.8, rot: 0.8, shirt: '#e11d48', hair: '#211c26', skin: '#e9baa0', task: 'design', label: 'Motion Designer' },
  { id: 'des4', role: 'designer', dept: 'ops', post: 'seated', x: 2.1, z: -4.4, rot: 0.15, shirt: '#16a34a', hair: '#1e2230', skin: '#e3ad87', task: 'sync', prop: 'tablet', label: 'Product Sync' },

  // Marketers (3)
  { id: 'mkt1', role: 'marketer', dept: 'sec', post: 'seated', x: 3.8, z: 0.4, rot: 0, shirt: '#ec4899', hair: '#1f1c29', skin: '#e2ab85', task: 'email', label: 'Campaign Ops' },
  { id: 'mkt2', role: 'marketer', dept: 'sec', post: 'seated', x: 3.1, z: -4.4, rot: -0.25, shirt: '#0284c7', hair: '#19202e', skin: '#d69971', task: 'sync', label: 'Growth Lead' },
  { id: 'mkt3', role: 'marketer', dept: 'support', post: 'walking', x: 5.3, z: 3.1, rot: -0.8, shirt: '#be123c', hair: '#231921', skin: '#e5b18a', task: 'walk_tablet', prop: 'tablet', walkPath: [[5.6, 3.3], [5.8, 1.2], [4.5, 3.8], [3.6, 4.9]], label: 'Community Lead' },

  // Support (3)
  { id: 'sup1', role: 'support', dept: 'ops', post: 'seated', x: -3.6, z: 1.5, rot: -Math.PI / 2, shirt: '#7c3aed', hair: '#1d1824', skin: '#eab994', task: 'ops', label: 'Network Desk' },
  { id: 'sup2', role: 'support', dept: 'support', post: 'seated', x: 5.3, z: -1.6, rot: 1.57, shirt: '#2563eb', hair: '#1a202c', skin: '#d99e75', task: 'calling', prop: 'phone', label: 'Voice Support' },
  { id: 'sup3', role: 'support', dept: 'support', post: 'seated', x: -4.9, z: 1.5, rot: Math.PI / 2, shirt: '#0ea5e9', hair: '#171d29', skin: '#dfaa83', task: 'telegram', label: 'Telegram Desk' }
];

export const OFFICE_DESK_ISLANDS = [
  // Front-Left White Multi-Monitor Workbench
  {
    id: 'd_front_left', x: -0.5, z: 3.45, w: 3.7, d: 1.65, tone: 'white',
    screens: [
      { x: -1.4, z: 3.65, r: 0, theme: 'code' },
      { x: 0.4, z: 3.65, r: 0, theme: 'brand' },
      { x: -1.4, z: 3.25, r: Math.PI, theme: 'code' },
      { x: 0.4, z: 3.25, r: Math.PI, theme: 'chart' }
    ]
  },
  // Front-Right White Multi-Monitor Workbench
  {
    id: 'd_front_right', x: 2.95, z: 1.25, w: 3.7, d: 1.65, tone: 'white',
    screens: [
      { x: 2.1, z: 1.45, r: 0, theme: 'brand' },
      { x: 3.8, z: 1.45, r: 0, theme: 'telegram' },
      { x: 2.1, z: 1.05, r: Math.PI, theme: 'chart' },
      { x: 3.8, z: 1.05, r: Math.PI, theme: 'email' }
    ]
  },
  // Server Ops Oak Desk (left-mid, in front of server racks)
  {
    id: 'd_ops_oak', x: -4.3, z: 1.5, w: 1.55, d: 2.4, tone: 'oak',
    screens: [
      { x: -4.15, z: 1.5, r: -Math.PI / 2, theme: 'chart' },
      { x: -4.45, z: 1.5, r: Math.PI / 2, theme: 'telegram' }
    ]
  },
  // Back-Right Executive Warm Oak Desk
  {
    id: 'd_exec_oak', x: 5.7, z: -2.2, w: 1.5, d: 2.7, tone: 'oak',
    screens: [
      { x: 5.75, z: -2.6, r: -Math.PI / 2, theme: 'brand' },
      { x: 5.75, z: -1.55, r: -Math.PI / 2, theme: 'code' }
    ]
  },
  // Corner Window Creative Desk
  {
    id: 'd_corner_oak', x: -0.3, z: -5.9, w: 2.1, d: 1.15, tone: 'oak',
    screens: [
      { x: -0.3, z: -6.05, r: 0, theme: 'code' }
    ]
  }
];

export const OFFICE_PLANTS = [
  { x: -3.2, z: 5.6, s: 1.1, style: 'topiary' },
  { x: -6.6, z: 5.2, s: 0.9, style: 'snake' },
  { x: 1.05, z: -5.7, s: 1.35, style: 'ficus' },
  { x: 6.2, z: 0.15, s: 1.15, style: 'topiary' },
  { x: 4.9, z: -4.4, s: 0.85, style: 'fern' }
];

export const OFFICE_BADGE_ANCHORS = [
  { id: 'server', x: -5.0, y: 3.9, z: -2.2, team: 'ops', kind: 'server', label: 'Server Online', sub: '' },
  { id: 'sync', x: 2.6, y: 2.25, z: -4.4, team: 'ops', kind: 'sync', label: 'Team Sync', sub: '' },
  { id: 'coding', x: -0.5, y: 2.15, z: 3.45, team: 'dev', kind: 'coding', label: 'Coding...', sub: '' },
  { id: 'email', x: 3.8, y: 2.15, z: 0.7, team: 'sec', kind: 'email', label: 'Email Sent ✓', sub: '' },
  { id: 'calling', x: 5.6, y: 2.25, z: -1.6, team: 'support', kind: 'calling', label: 'Calling...', sub: '' },
  { id: 'telegram', x: -4.5, y: 2.15, z: 1.5, team: 'support', kind: 'telegram', label: 'Telegram Reply', sub: '' }
];

// Isometric 45-degree diorama angle (+0.76 rad looks from front-right corner into L-shaped back walls)
export const DEPARTMENT_CAMERA_PRESETS = {
  all: { az: 0.76, el: 0.56, dist: 20.6, tx: -0.25, tz: -0.25 },
  ops: { az: 0.92, el: 0.50, dist: 12.2, tx: -3.6, tz: -1.8 },
  dev: { az: 0.58, el: 0.52, dist: 12.4, tx: 0.6, tz: 2.5 },
  sec: { az: 0.70, el: 0.50, dist: 12.0, tx: 2.9, tz: -1.5 },
  support: { az: 0.85, el: 0.48, dist: 12.4, tx: 3.4, tz: -0.8 }
};
