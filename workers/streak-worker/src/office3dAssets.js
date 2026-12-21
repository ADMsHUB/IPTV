/**
 * Compact 3D Office blueprint data (room layout, 18 workers across 4 departments,
 * desks, server racks, plants, windows, and floating telemetry anchors) serialized
 * cleanly into the ipxtv public Web View client script.
 */

export const OFFICE_STAFF_BLUEPRINT = [
  // Developers (8)
  { id: 'dev1', role: 'developer', dept: 'dev', post: 'seated', x: -5.2, z: -0.6, rot: 0, shirt: '#4f7a5a', hair: '#1d2638', skin: '#e2ab84', task: 'coding', label: 'Developer #1', headset: true },
  { id: 'dev2', role: 'developer', dept: 'dev', post: 'seated', x: -3.2, z: 0.7, rot: 0, shirt: '#2b4582', hair: '#171f2e', skin: '#d1936b', task: 'coding', label: 'Developer #2', headset: true },
  { id: 'dev3', role: 'developer', dept: 'dev', post: 'seated', x: -2.9, z: -2.7, rot: 0, shirt: '#233148', hair: '#1f283a', skin: '#e5b28b', task: 'coding', label: 'Developer #3', backLogo: true },
  { id: 'dev4', role: 'developer', dept: 'dev', post: 'seated', x: -1.1, z: 3.3, rot: Math.PI, shirt: '#1c2432', hair: '#151b26', skin: '#d89b72', task: 'coding', label: 'Developer #4', backLogo: true },
  { id: 'dev5', role: 'developer', dept: 'dev', post: 'seated', x: -0.9, z: -0.3, rot: Math.PI, shirt: '#9952a3', hair: '#202638', skin: '#e7b58f', task: 'coding', label: 'Developer #5' },
  { id: 'dev6', role: 'developer', dept: 'dev', post: 'seated', x: 5.9, z: -2.3, rot: -Math.PI / 2, shirt: '#9e2a3b', hair: '#1b2030', skin: '#cf926a', task: 'coding', label: 'Developer #6' },
  { id: 'dev7', role: 'developer', dept: 'ops', post: 'standing', x: -0.1, z: -5.2, rot: Math.PI, shirt: '#1a202c', hair: '#181e2c', skin: '#dfb089', task: 'server', label: 'Server Ops Eng', backLogo: true },
  { id: 'dev8', role: 'developer', dept: 'dev', post: 'walking', x: -7.1, z: 2.2, rot: 0.4, shirt: '#1f2633', hair: '#161b26', skin: '#dca079', task: 'walk_laptop', prop: 'laptop', walkPath: [[-7.2, 2.7], [-5.2, 3.8], [-3.8, 2.4], [-6.6, 0.8]], label: 'Lead Architect' },

  // Designers (4)
  { id: 'des1', role: 'designer', dept: 'dev', post: 'seated', x: 0.7, z: 3.3, rot: Math.PI, shirt: '#eab308', hair: '#271e1a', skin: '#e7b892', task: 'design', label: 'UI Designer #1' },
  { id: 'des2', role: 'designer', dept: 'dev', post: 'seated', x: -0.8, z: 1.9, rot: 0, shirt: '#d97706', hair: '#1e1b29', skin: '#d59970', task: 'design', label: 'UI Designer #2' },
  { id: 'des3', role: 'designer', dept: 'dev', post: 'seated', x: 0.9, z: 1.9, rot: 0, shirt: '#e11d48', hair: '#211c26', skin: '#e9baa0', task: 'design', label: 'Motion Designer' },
  { id: 'des4', role: 'designer', dept: 'ops', post: 'standing', x: -1.7, z: -3.4, rot: 0.7, shirt: '#4ade80', hair: '#1e2230', skin: '#e3ad87', task: 'sync', prop: 'tablet', label: 'Product Sync' },

  // Marketers (3)
  { id: 'mkt1', role: 'marketer', dept: 'sec', post: 'seated', x: -1.2, z: -1.5, rot: 0, shirt: '#ec4899', hair: '#1f1c29', skin: '#e2ab85', task: 'email', label: 'Campaign Ops' },
  { id: 'mkt2', role: 'marketer', dept: 'sec', post: 'seated', x: 3.1, z: 1.0, rot: Math.PI, shirt: '#3b82f6', hair: '#19202e', skin: '#d69971', task: 'email', label: 'Growth Analyst' },
  { id: 'mkt3', role: 'marketer', dept: 'support', post: 'walking', x: 6.4, z: 2.8, rot: -0.8, shirt: '#be123c', hair: '#231921', skin: '#e5b18a', task: 'walk_tablet', prop: 'tablet', walkPath: [[6.8, 3.2], [5.1, 3.7], [4.7, 1.5], [6.6, 1.0]], label: 'Community Lead' },

  // Support (3)
  { id: 'sup1', role: 'support', dept: 'support', post: 'seated', x: -7.5, z: -4.2, rot: 0, shirt: '#a855f7', hair: '#1d1824', skin: '#eab994', task: 'reception', label: 'Front Desk' },
  { id: 'sup2', role: 'support', dept: 'support', post: 'seated', x: 2.7, z: -2.0, rot: -Math.PI / 4, shirt: '#2563eb', hair: '#1a202c', skin: '#d99e75', task: 'calling', prop: 'phone', label: 'Voice Support' },
  { id: 'sup3', role: 'support', dept: 'support', post: 'seated', x: 3.4, z: 2.1, rot: 0, shirt: '#60a5fa', hair: '#171d29', skin: '#dfaa83', task: 'telegram', label: 'Telegram Desk' }
];

export const OFFICE_DESK_ISLANDS = [
  // Central Coding Island (left-mid)
  { id: 'd_coding', x: -4.2, z: 0.0, w: 3.6, d: 1.9, screens: [{ x: -5.1, z: -0.1, r: 0, theme: 'code' }, { x: -3.2, z: 0.1, r: 0, theme: 'code' }], plant: true },
  // Mid Sync & Email Island
  { id: 'd_sync_email', x: -1.6, z: -2.1, w: 3.6, d: 1.7, screens: [{ x: -2.8, z: -2.1, r: 0, theme: 'code' }, { x: -1.1, z: -2.0, r: 0, theme: 'email' }], plant: true },
  // Front Main Branded Dual-Desk Island
  { id: 'd_front_brand', x: -0.1, z: 2.6, w: 4.0, d: 1.9, screens: [{ x: -1.0, z: 2.55, r: 0, theme: 'brand' }, { x: 0.8, z: 2.55, r: 0, theme: 'brand' }], plant: true },
  // Calling Desk
  { id: 'd_calling', x: 2.9, z: -1.8, w: 2.3, d: 1.4, screens: [{ x: 2.9, z: -1.75, r: -0.35, theme: 'code' }], plant: false },
  // Telegram & Analytics Island
  { id: 'd_telegram', x: 3.3, z: 1.5, w: 2.8, d: 1.6, screens: [{ x: 3.3, z: 1.45, r: 0, theme: 'telegram' }, { x: 4.0, z: 1.45, r: Math.PI, theme: 'chart' }], plant: true },
  // Window Dev Desk (right back)
  { id: 'd_window', x: 6.4, z: -2.3, w: 1.8, d: 2.6, screens: [{ x: 6.5, z: -2.3, r: -Math.PI / 2, theme: 'code' }], plant: true }
];

export const OFFICE_PLANTS = [
  { x: -9.0, z: 1.0, s: 1.35 },
  { x: -4.2, z: -5.4, s: 1.25 },
  { x: 1.9, z: -5.4, s: 1.15 },
  { x: 5.5, z: -4.4, s: 1.1 },
  { x: 8.6, z: -1.2, s: 1.25 },
  { x: 8.8, z: 3.8, s: 1.2 },
  { x: -8.8, z: -3.2, s: 1.05 }
];

export const OFFICE_BADGE_ANCHORS = [
  { id: 'server', x: 0.6, y: 3.25, z: -5.4, team: 'ops', kind: 'server', label: 'Server Online', sub: '' },
  { id: 'sync', x: -2.2, y: 2.35, z: -3.3, team: 'ops', kind: 'sync', label: 'Team Sync', sub: '' },
  { id: 'coding', x: -4.9, y: 2.05, z: -0.2, team: 'dev', kind: 'coding', label: 'Coding...', sub: '' },
  { id: 'email', x: -0.6, y: 2.15, z: -1.5, team: 'sec', kind: 'email', label: 'Email Sent ✓', sub: '' },
  { id: 'calling', x: 3.2, y: 2.25, z: -2.0, team: 'support', kind: 'calling', label: 'Calling...', sub: '' },
  { id: 'telegram', x: 3.5, y: 2.05, z: 1.9, team: 'support', kind: 'telegram', label: 'Telegram Reply', sub: '' }
];

export const DEPARTMENT_CAMERA_PRESETS = {
  all: { az: 0.0, el: 0.48, dist: 16.5, tx: 0.0, tz: -0.5 },
  ops: { az: 0.08, el: 0.42, dist: 10.5, tx: -0.2, tz: -4.5 },
  dev: { az: -0.35, el: 0.46, dist: 11.2, tx: -2.8, tz: 0.8 },
  sec: { az: 0.15, el: 0.48, dist: 11.0, tx: 0.5, tz: -0.8 },
  support: { az: 0.42, el: 0.44, dist: 11.2, tx: 3.0, tz: 0.5 }
};
