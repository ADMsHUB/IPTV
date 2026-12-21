/**
 * Client-side interactive 3D Tech Office script generator for ipxtv.xup.workers.dev.
 * Supports hardware-accelerated Three.js WebGL with an automatic built-in
 * 3D perspective Canvas fallback engine (zero external dependency failure risk).
 */
import {
  OFFICE_STAFF_BLUEPRINT,
  OFFICE_DESK_ISLANDS,
  OFFICE_PLANTS,
  OFFICE_BADGE_ANCHORS,
  DEPARTMENT_CAMERA_PRESETS
} from './office3dAssets.js';

export function renderOffice3dClientScript() {
  const staffJson = JSON.stringify(OFFICE_STAFF_BLUEPRINT);
  const desksJson = JSON.stringify(OFFICE_DESK_ISLANDS);
  const plantsJson = JSON.stringify(OFFICE_PLANTS);
  const badgesJson = JSON.stringify(OFFICE_BADGE_ANCHORS);
  const presetsJson = JSON.stringify(DEPARTMENT_CAMERA_PRESETS);

  return `
(function initIpxtvOffice3D() {
  const vp = document.getElementById('office-viewport');
  const glCanvas = document.getElementById('office-gl');
  const fbCanvas = document.getElementById('office-fb');
  const overlay = document.getElementById('office-badges');
  if (!vp || !glCanvas || !fbCanvas || !overlay) return;

  const STAFF = ${staffJson};
  const DESKS = ${desksJson};
  const PLANTS = ${plantsJson};
  const BADGES = ${badgesJson};
  const PRESETS = ${presetsJson};
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const cam = {
    az: PRESETS.all.az, el: PRESETS.all.el, dist: PRESETS.all.dist, tx: PRESETS.all.tx, tz: PRESETS.all.tz,
    tAz: PRESETS.all.az, tEl: PRESETS.all.el, tDist: PRESETS.all.dist, tTx: PRESETS.all.tx, tTz: PRESETS.all.tz,
    mode: 'rotate', playing: !reducedMotion, autoAnimate: !reducedMotion, activeTeam: 'all'
  };

  let healthState = {
    overall: 'operational',
    api: 'operational', db: 'operational', kv: 'operational',
    auth: 'operational', storage: 'operational', edge: 'operational'
  };
  let useWebGL = false;
  let glRenderer = null, glScene = null, glCamera = null, threeRef = null;
  const glStaffRefs = [];
  const glLedRefs = [];
  const glGlobeRef = { mesh: null };

  // Project world point using active WebGL camera or matching spherical perspective math
  function computeCameraBasis() {
    const sinAz = Math.sin(cam.az), cosAz = Math.cos(cam.az);
    const cosEl = Math.cos(cam.el), sinEl = Math.sin(cam.el);
    const ex = cam.tx + cam.dist * cosEl * sinAz;
    const ey = 1.4 + cam.dist * sinEl;
    const ez = cam.tz + cam.dist * cosEl * cosAz;
    // Forward vector from eye to target (tx, 1.4, tz)
    let fx = cam.tx - ex, fy = 1.4 - ey, fz = cam.tz - ez;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    // Right = normalize(forward x up(0,1,0))
    let rx = -fz, ry = 0, rz = fx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    // True up = right x forward
    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;
    return { ex, ey, ez, fx, fy, fz, rx, ry, rz, ux, uy, uz };
  }

  function projectPoint(wx, wy, wz, w, h, basis) {
    if (useWebGL && threeRef && glCamera) {
      const v = new threeRef.Vector3(wx, wy, wz);
      v.project(glCamera);
      if (v.z > 1) return null;
      return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, depth: v.z };
    }
    const dx = wx - basis.ex, dy = wy - basis.ey, dz = wz - basis.ez;
    const cx = dx * basis.rx + dy * basis.ry + dz * basis.rz;
    const cy = dx * basis.ux + dy * basis.uy + dz * basis.uz;
    const cz = dx * basis.fx + dy * basis.fy + dz * basis.fz;
    if (cz < 0.8) return null;
    const fovScale = Math.min(w, h * 1.35) * 1.08;
    return { x: w * 0.5 + (cx / cz) * fovScale, y: h * 0.5 - (cy / cz) * fovScale, depth: cz, scale: fovScale / cz };
  }

  // Create Floating DOM Activity Labels
  const badgeEls = {};
  BADGES.forEach((b) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'act-badge kind-' + b.kind;
    btn.dataset.team = b.team;
    btn.innerHTML = '<span class="ab-ico"></span><span class="ab-txt">' + b.label + '</span>';
    btn.addEventListener('click', () => {
      if (typeof window.__focusOfficeDept === 'function') window.__focusOfficeDept(b.team);
    });
    overlay.appendChild(btn);
    badgeEls[b.id] = btn;
  });

  function updateBadgeCopy() {
    const srv = badgeEls.server;
    if (srv) {
      const st = healthState.overall;
      const txt = srv.querySelector('.ab-txt');
      srv.classList.remove('st-ok', 'st-warn', 'st-down');
      if (st === 'offline' || st === 'down') {
        srv.classList.add('st-down');
        if (txt) txt.textContent = 'Server Offline ●';
      } else if (st === 'degraded' || st === 'warn') {
        srv.classList.add('st-warn');
        if (txt) txt.textContent = 'Server Degraded ●';
      } else {
        srv.classList.add('st-ok');
        if (txt) txt.textContent = 'Server Online ●';
      }
    }
    const tg = badgeEls.telegram;
    if (tg) {
      const txt = tg.querySelector('.ab-txt');
      if (txt) txt.textContent = healthState.storage === 'operational' ? 'Telegram Reply' : 'Telegram Vault Wait';
    }
    const em = badgeEls.email;
    if (em) {
      const txt = em.querySelector('.ab-txt');
      if (txt) txt.textContent = healthState.auth === 'operational' ? 'Email Sent ✓' : 'Auth Check Pending';
    }
  }

  function updateFloatingLabels(basis) {
    const w = vp.clientWidth || 800;
    const h = vp.clientHeight || 420;
    for (let i = 0; i < BADGES.length; i++) {
      const b = BADGES[i];
      const el = badgeEls[b.id];
      if (!el) continue;
      const pt = projectPoint(b.x, b.y, b.z, w, h, basis);
      if (!pt || pt.x < 10 || pt.x > w - 10 || pt.y < 14 || pt.y > h - 54) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      } else {
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = 'translate(' + Math.round(pt.x) + 'px,' + Math.round(pt.y) + 'px) translate(-50%,-100%)';
      }
    }
  }

  // Procedural Canvas Textures for Three.js WebGL
  function makeBrickTex(THREE) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c3127'; ctx.fillRect(0, 0, 512, 256);
    const cols = ['#7f3e2e', '#924837', '#6d3529', '#a1533f', '#733b2e'];
    for (let r = 0; r < 16; r++) {
      const off = (r % 2) * 24;
      for (let x = -48; x < 520; x += 48) {
        ctx.fillStyle = cols[(r * 7 + Math.abs(x)) % cols.length];
        ctx.fillRect(x + off + 2, r * 16 + 2, 44, 13);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    return tex;
  }

  function makeWoodTex(THREE) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8b5a34'; ctx.fillRect(0, 0, 512, 512);
    const tones = ['#9d683d', '#84532e', '#a97246', '#7b4c28'];
    for (let y = 0; y < 512; y += 32) {
      for (let x = 0; x < 512; x += 128) {
        ctx.fillStyle = tones[((y / 32) + (x / 128)) % tones.length];
        ctx.fillRect(x + 1, y + 1, 126, 30);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 4);
    return tex;
  }

  function makeSignTex(THREE, kind) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    if (kind === 'logo') {
      ctx.fillStyle = '#121c2c'; ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#ff9f43'; ctx.lineWidth = 4; ctx.strokeRect(8, 8, 496, 240);
      ctx.fillStyle = '#ff8c2b';
      ctx.beginPath(); ctx.moveTo(74, 72); ctx.lineTo(146, 115); ctx.lineTo(74, 158); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eaf6ff'; ctx.font = 'bold 74px sans-serif'; ctx.fillText('IPXTV', 168, 136);
      ctx.fillStyle = '#9ac0de'; ctx.font = '600 22px sans-serif'; ctx.fillText('Innovate • Stream • Grow', 164, 182);
    } else if (kind === 'globe') {
      const g = ctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0, '#07152e'); g.addColorStop(1, '#0b2d62');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#55d8ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(385, 135, 72, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(385, 135, 36, 72, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(313, 135); ctx.lineTo(457, 135); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px sans-serif';
      ctx.fillText('Building', 32, 95); ctx.fillText('Next Generation', 32, 135);
      ctx.fillStyle = '#55d8ff'; ctx.fillText('Streaming Platform', 32, 175);
    } else if (kind === 'coffee') {
      ctx.fillStyle = '#1b2028'; ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#9a683a'; ctx.lineWidth = 14; ctx.strokeRect(7, 7, 498, 242);
      ctx.fillStyle = '#f8ecd7'; ctx.font = 'italic bold 56px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('Coffee', 256, 114); ctx.fillText('Corner', 256, 180);
    } else if (kind === 'skyline') {
      const sg = ctx.createLinearGradient(0, 0, 0, 256);
      sg.addColorStop(0, '#0f2757'); sg.addColorStop(1, '#265396');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, 512, 256);
      const blds = [[20,90,55,166],[85,55,62,201],[158,108,46,148],[215,38,72,218],[300,76,58,180],[370,48,66,208],[445,95,55,161]];
      blds.forEach((b) => {
        ctx.fillStyle = '#13213c'; ctx.fillRect(b[0], b[1], b[2], b[3]);
        ctx.fillStyle = '#ffd97d';
        for (let wy = b[1] + 10; wy < 245; wy += 16) {
          for (let wx = b[0] + 8; wx < b[0] + b[2] - 10; wx += 14) {
            if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 7, 9);
          }
        }
      });
    } else {
      ctx.fillStyle = '#09182b'; ctx.fillRect(0, 0, 512, 256);
      if (kind === 'brand') {
        ctx.fillStyle = '#ff9233'; ctx.beginPath(); ctx.moveTo(120, 88); ctx.lineTo(185, 128); ctx.lineTo(120, 168); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#eef8ff'; ctx.font = 'bold 68px sans-serif'; ctx.fillText('IPXTV', 205, 152);
      } else if (kind === 'chart') {
        [60, 110, 85, 150, 130, 175].forEach((val, idx) => {
          ctx.fillStyle = idx % 2 ? '#55d8ff' : '#43e0a0';
          ctx.fillRect(55 + idx * 68, 215 - val, 42, val);
        });
      } else {
        ctx.fillStyle = kind === 'telegram' ? '#38bdf8' : kind === 'email' ? '#43e0a0' : '#a994ff';
        for (let y = 38; y < 220; y += 26) ctx.fillRect(42, y, 160 + ((y * 37) % 240), 12);
      }
    }
    return new THREE.CanvasTexture(c);
  }

  function buildThreeScene(THREE) {
    glRenderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
    glRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    glRenderer.shadowMap.enabled = true;
    glRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

    glScene = new THREE.Scene();
    glScene.background = new THREE.Color('#091322');
    glScene.fog = new THREE.Fog('#091322', 22, 42);

    const w = vp.clientWidth || 800, h = vp.clientHeight || 420;
    glCamera = new THREE.PerspectiveCamera(42, w / h, 0.2, 80);
    glRenderer.setSize(w, h, false);

    // Warm office ceiling + skylight lighting
    glScene.add(new THREE.AmbientLight('#b8d2f0', 0.85));
    const mainSun = new THREE.DirectionalLight('#fff2dd', 1.25);
    mainSun.position.set(6, 12, 8);
    mainSun.castShadow = true;
    mainSun.shadow.mapSize.set(1024, 1024);
    glScene.add(mainSun);
    const coolSky = new THREE.PointLight('#55d8ff', 0.9, 20); coolSky.position.set(7, 4, -5); glScene.add(coolSky);
    const warmCoffee = new THREE.PointLight('#ffb56b', 1.1, 14); warmCoffee.position.set(7.5, 4.2, -1); glScene.add(warmCoffee);
    const neonGlow = new THREE.PointLight('#ff9440', 0.8, 12); neonGlow.position.set(-6.5, 3.5, -4.5); glScene.add(neonGlow);

    // Floor & Brick Walls
    const floorMat = new THREE.MeshStandardMaterial({ map: makeWoodTex(THREE), roughness: 0.72 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(21, 14), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    glScene.add(floor);

    const brickMat = new THREE.MeshStandardMaterial({ map: makeBrickTex(THREE), roughness: 0.88 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(21, 6.2, 0.35), brickMat);
    backWall.position.set(0, 3.1, -6.7); glScene.add(backWall);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.2, 14), brickMat);
    leftWall.position.set(-10.3, 3.1, 0); glScene.add(leftWall);

    // City Skyline Windows (back-right wall)
    const skyTex = makeSignTex(THREE, 'skyline');
    const winMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.2), new THREE.MeshBasicMaterial({ map: skyTex }));
    winMesh.position.set(4.6, 3.4, -6.5); glScene.add(winMesh);
    const mullionMat = new THREE.MeshStandardMaterial({ color: '#141d2b' });
    [-2.8, 0, 2.8].forEach((mx) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 3.3, 0.1), mullionMat);
      bar.position.set(4.6 + mx, 3.4, -6.47); glScene.add(bar);
    });
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.09, 0.1), mullionMat);
    hBar.position.set(4.6, 3.4, -6.47); glScene.add(hBar);

    // IPXTV Illuminated Brand Wall + Next-Gen Globe Display + Reception Counter
    const logoBoard = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.9, 0.14), new THREE.MeshBasicMaterial({ map: makeSignTex(THREE, 'logo') }));
    logoBoard.position.set(-7.1, 3.9, -6.45); glScene.add(logoBoard);

    const globeScreen = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.65, 0.12), new THREE.MeshBasicMaterial({ map: makeSignTex(THREE, 'globe') }));
    globeScreen.position.set(-4.3, 2.1, -6.42); glScene.add(globeScreen);

    const recCounter = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.05, 0.9), new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.4 }));
    recCounter.position.set(-7.5, 0.53, -3.5); recCounter.castShadow = true; glScene.add(recCounter);
    const recGlow = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.08, 0.94), new THREE.MeshBasicMaterial({ color: '#ff9440' }));
    recGlow.position.set(-7.5, 0.06, -3.5); glScene.add(recGlow);

    // Network Server Room (3 racks + glass frame + 36 animated LEDs)
    const rackMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5, roughness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', transparent: true, opacity: 0.28 });
    [-1.4, 0.0, 1.4].forEach((rx) => {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.6, 1.05), rackMat);
      rack.position.set(rx, 1.8, -5.85); rack.castShadow = true; glScene.add(rack);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.06, 3.4, 0.04), glassMat);
      door.position.set(rx, 1.8, -5.3); glScene.add(door);
      for (let row = 0; row < 12; row++) {
        const ledMat = new THREE.MeshBasicMaterial({ color: '#43e0a0' });
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 0.05), ledMat);
        led.position.set(rx, 0.55 + row * 0.24, -5.31);
        glScene.add(led);
        glLedRefs.push({ mesh: led, mat: ledMat, phase: row * 0.65 + rx * 1.3 });
      }
    });

    // Coffee Corner Counter + Chalkboard + Espresso Machine
    const cCounter = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.95, 1.0), new THREE.MeshStandardMaterial({ color: '#9a683a', roughness: 0.6 }));
    cCounter.position.set(8.2, 0.48, -2.5); cCounter.castShadow = true; glScene.add(cCounter);
    const espresso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.45), new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7 }));
    espresso.position.set(8.0, 1.2, -2.5); glScene.add(espresso);
    const chalk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.45, 2.2), new THREE.MeshBasicMaterial({ map: makeSignTex(THREE, 'coffee') }));
    chalk.position.set(9.8, 3.1, -2.4); glScene.add(chalk);

    // Hanging Industrial Lamps
    [-5.5, -1.6, 3.1, 8.0].forEach((lx) => {
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.35, 14), new THREE.MeshStandardMaterial({ color: '#1f2937' }));
      shade.position.set(lx, 5.2, -1.5); glScene.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffd89b' }));
      bulb.position.set(lx, 5.02, -1.5); glScene.add(bulb);
    });

    // Office Desks & Monitors
    const deskWood = new THREE.MeshStandardMaterial({ color: '#c48a54', roughness: 0.55 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.4 });
    const monFrame = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 });
    const screenTexs = {
      code: makeSignTex(THREE, 'code'), brand: makeSignTex(THREE, 'brand'),
      email: makeSignTex(THREE, 'email'), telegram: makeSignTex(THREE, 'telegram'),
      chart: makeSignTex(THREE, 'chart')
    };
    DESKS.forEach((d) => {
      const top = new THREE.Mesh(new THREE.BoxGeometry(d.w, 0.08, d.d), deskWood);
      top.position.set(d.x, 0.82, d.z); top.castShadow = true; top.receiveShadow = true; glScene.add(top);
      [[-d.w / 2 + 0.14, -d.d / 2 + 0.14], [d.w / 2 - 0.14, d.d / 2 - 0.14], [-d.w / 2 + 0.14, d.d / 2 - 0.14], [d.w / 2 - 0.14, -d.d / 2 + 0.14]].forEach((p) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), legMat);
        leg.position.set(d.x + p[0], 0.4, d.z + p[1]); glScene.add(leg);
      });
      (d.screens || []).forEach((s) => {
        const mon = new THREE.Group();
        mon.position.set(s.x, 1.18, s.z); mon.rotation.y = s.r || 0;
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.05), monFrame);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.48), new THREE.MeshBasicMaterial({ map: screenTexs[s.theme] || screenTexs.code }));
        face.position.z = 0.03;
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.08), legMat);
        stand.position.y = -0.22;
        mon.add(body, face, stand);
        glScene.add(mon);
      });
      if (d.plant) {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 10), new THREE.MeshStandardMaterial({ color: '#e2e8f0' }));
        pot.position.set(d.x + d.w * 0.35, 0.94, d.z); glScene.add(pot);
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshStandardMaterial({ color: '#22c55e' }));
        leaf.position.set(d.x + d.w * 0.35, 1.09, d.z); glScene.add(leaf);
      }
    });

    // Potted Floor Plants
    const potMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.7 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.6 });
    PLANTS.forEach((p) => {
      const grp = new THREE.Group(); grp.position.set(p.x, 0, p.z); grp.scale.setScalar(p.s || 1);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.45, 12), potMat); pot.position.y = 0.22; grp.add(pot);
      for (let i = 0; i < 4; i++) {
        const lf = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 7), leafMat);
        lf.position.set(Math.cos(i * 1.57) * 0.14, 0.68 + (i % 2) * 0.12, Math.sin(i * 1.57) * 0.14);
        lf.rotation.z = Math.cos(i * 1.57) * 0.35;
        grp.add(lf);
      }
      glScene.add(grp);
    });

    // Build all 18 Articulated 3D Workers
    const pantMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 });
    const chairMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 });
    STAFF.forEach((w, idx) => {
      const root = new THREE.Group();
      root.position.set(w.x, 0, w.z);
      root.rotation.y = w.rot || 0;

      if (w.post === 'seated') {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.44), chairMat);
        seat.position.set(0, 0.46, -0.04); root.add(seat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.08), chairMat);
        back.position.set(0, 0.76, -0.24); root.add(back);
      }

      const bodyGrp = new THREE.Group();
      const baseY = w.post === 'seated' ? 0.5 : 0.0;
      const shirtMat = new THREE.MeshStandardMaterial({ color: w.shirt, roughness: 0.65 });
      const skinMat = new THREE.MeshStandardMaterial({ color: w.skin, roughness: 0.55 });
      const hairMat = new THREE.MeshStandardMaterial({ color: w.hair, roughness: 0.8 });

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.24), shirtMat);
      torso.position.y = baseY + (w.post === 'seated' ? 0.28 : 0.96); torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), skinMat);
      head.position.y = torso.position.y + 0.39; head.castShadow = true;
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
      hair.position.copy(head.position); hair.position.y += 0.02;

      const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.1), shirtMat);
      lArm.position.set(-0.26, torso.position.y + 0.02, w.post === 'seated' ? 0.12 : 0);
      if (w.post === 'seated') lArm.rotation.x = -0.8;
      const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.1), shirtMat);
      rArm.position.set(0.26, torso.position.y + 0.02, w.post === 'seated' ? 0.12 : 0);
      if (w.post === 'seated') rArm.rotation.x = -0.8;
      if (w.task === 'calling') { rArm.rotation.x = -1.9; rArm.rotation.z = -0.4; }

      bodyGrp.add(torso, head, hair, lArm, rArm);
      if (w.post !== 'seated') {
        const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.15), pantMat); lLeg.position.set(-0.11, 0.36, 0);
        const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.15), pantMat); rLeg.position.set(0.11, 0.36, 0);
        bodyGrp.add(lLeg, rLeg);
        w._legs = [lLeg, rLeg];
      }
      if (w.prop === 'laptop' || w.prop === 'tablet') {
        const dev = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.24), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.6 }));
        dev.position.set(0.18, torso.position.y - 0.1, 0.22); bodyGrp.add(dev);
      }

      root.add(bodyGrp);
      glScene.add(root);
      glStaffRefs.push({
        spec: w, root, bodyGrp, torso, head, lArm, rArm,
        baseTorsoY: torso.position.y,
        phase: idx * 0.73,
        walkT: idx * 1.4
      });
    });

    glCanvas.style.display = 'block';
    fbCanvas.style.display = 'none';
    useWebGL = true;
  }

  // Automatic 3D Perspective Canvas Fallback Renderer (zero external dependencies)
  function renderFallback3D(t, basis) {
    const w = vp.clientWidth || 800, h = vp.clientHeight || 420;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (fbCanvas.width !== Math.round(w * dpr) || fbCanvas.height !== Math.round(h * dpr)) {
      fbCanvas.width = Math.round(w * dpr); fbCanvas.height = Math.round(h * dpr);
    }
    const ctx = fbCanvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    // Rich room sky gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a1628'); bg.addColorStop(0.55, '#11223b'); bg.addColorStop(1, '#1d1612');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    function drawQuad(pts, fill, stroke) {
      const scr = pts.map((p) => projectPoint(p[0], p[1], p[2], w, h, basis));
      if (scr.some((s) => !s)) return;
      ctx.beginPath(); ctx.moveTo(scr[0].x, scr[0].y);
      for (let i = 1; i < scr.length; i++) ctx.lineTo(scr[i].x, scr[i].y);
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    }

    // Hardwood floor planks
    drawQuad([[-10,0,-6.5],[10,0,-6.5],[10,0,5.5],[-10,0,5.5]], '#6e4729', '#4a2e18');
    // Brick Back & Left Walls
    drawQuad([[-10,0,-6.5],[10,0,-6.5],[10,5.8,-6.5],[-10,5.8,-6.5]], '#592e25', '#3d1e17');
    drawQuad([[-10,0,5.5],[-10,0,-6.5],[-10,5.8,-6.5],[-10,5.8,5.5]], '#4a251d', '#331812');

    // Illuminated Night Skyline Window
    drawQuad([[1.8,1.8,-6.42],[7.4,1.8,-6.42],[7.4,5.0,-6.42],[1.8,5.0,-6.42]], '#17386e', '#0d192b');
    // IPXTV Brand Wall Sign + Reception
    drawQuad([[-9.3,2.9,-6.4],[-4.9,2.9,-6.4],[-4.9,4.8,-6.4],[-9.3,4.8,-6.4]], '#121d2f', '#ff9233');
    const brandPt = projectPoint(-7.1, 3.85, -6.35, w, h, basis);
    if (brandPt) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.max(11, Math.round(18 * (brandPt.scale / 450))) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.fillText('▶ IPXTV', brandPt.x, brandPt.y);
    }

    // Depth-sorted 3D items (Server Racks, Desks, Plants, 18 Workers)
    const drawables = [];
    [-1.4, 0, 1.4].forEach((rx) => {
      drawables.push({ type: 'rack', x: rx, z: -5.85 });
    });
    DESKS.forEach((d) => drawables.push({ type: 'desk', d, x: d.x, z: d.z }));
    PLANTS.forEach((p) => drawables.push({ type: 'plant', p, x: p.x, z: p.z }));
    STAFF.forEach((s, idx) => {
      let px = s.x, pz = s.z;
      if (s.post === 'walking' && Array.isArray(s.walkPath) && cam.playing) {
        const path = s.walkPath;
        const cyc = ((t * 0.25 + idx) % path.length);
        const i0 = Math.floor(cyc), i1 = (i0 + 1) % path.length, f = cyc - i0;
        px = path[i0][0] + (path[i1][0] - path[i0][0]) * f;
        pz = path[i0][1] + (path[i1][1] - path[i0][1]) * f;
      }
      drawables.push({ type: 'worker', s, x: px, z: pz, idx });
    });

    drawables.forEach((item) => {
      const p = projectPoint(item.x, 0.8, item.z, w, h, basis);
      item._pt = p;
      item._depth = p ? p.depth : 999;
    });
    drawables.sort((a, b) => b._depth - a._depth);

    drawables.forEach((item) => {
      if (!item._pt) return;
      const sc = Math.max(0.25, Math.min(2.2, (item._pt.scale || 400) / 42));
      if (item.type === 'rack') {
        const base = projectPoint(item.x, 0, item.z, w, h, basis);
        if (!base) return;
        const rw = 1.05 * sc, rh = 3.2 * sc;
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#334155';
        ctx.fillRect(base.x - rw / 2, base.y - rh, rw, rh); ctx.strokeRect(base.x - rw / 2, base.y - rh, rw, rh);
        const ledColor = healthState.overall === 'offline' ? '#ff6d83' : healthState.overall === 'degraded' ? '#ffc86b' : '#43e0a0';
        for (let r = 0; r < 8; r++) {
          const on = !cam.playing || Math.sin(t * 4.5 + r * 0.9 + item.x) > -0.2;
          ctx.fillStyle = on ? (r % 3 === 0 ? '#55d8ff' : ledColor) : '#1e293b';
          ctx.fillRect(base.x - rw * 0.34, base.y - rh + (0.28 + r * 0.34) * sc, rw * 0.68, Math.max(2, 0.09 * sc));
        }
      } else if (item.type === 'desk') {
        const d = item.d;
        drawQuad([[d.x-d.w/2,0.82,d.z-d.d/2],[d.x+d.w/2,0.82,d.z-d.d/2],[d.x+d.w/2,0.82,d.z+d.d/2],[d.x-d.w/2,0.82,d.z+d.d/2]], '#c48a54', '#7c4d26');
        (d.screens || []).forEach((s) => {
          const mp = projectPoint(s.x, 1.15, s.z, w, h, basis);
          if (mp) {
            const ms = Math.max(0.25, (mp.scale || 400) / 42);
            ctx.fillStyle = '#071525'; ctx.strokeStyle = '#55d8ff';
            ctx.fillRect(mp.x - 0.42 * ms, mp.y - 0.24 * ms, 0.84 * ms, 0.48 * ms);
            ctx.strokeRect(mp.x - 0.42 * ms, mp.y - 0.24 * ms, 0.84 * ms, 0.48 * ms);
          }
        });
      } else if (item.type === 'plant') {
        const gp = projectPoint(item.p.x, 0, item.p.z, w, h, basis);
        if (gp) {
          const ps = (item.p.s || 1) * Math.max(0.25, (gp.scale || 400) / 42);
          ctx.fillStyle = '#94a3b8'; ctx.fillRect(gp.x - 0.18 * ps, gp.y - 0.35 * ps, 0.36 * ps, 0.35 * ps);
          ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(gp.x, gp.y - 0.55 * ps, 0.36 * ps, 0, Math.PI * 2); ctx.fill();
        }
      } else if (item.type === 'worker') {
        const s = item.s;
        const foot = projectPoint(item.x, 0, item.z, w, h, basis);
        if (!foot) return;
        const breath = cam.playing ? Math.sin(t * 2.2 + item.idx * 0.7) * 0.03 * sc : 0;
        const cy = foot.y - (s.post === 'seated' ? 0.65 * sc : 0.9 * sc) + breath;
        ctx.fillStyle = s.shirt;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(foot.x - 0.22 * sc, cy, 0.44 * sc, 0.5 * sc, 4);
        else ctx.rect(foot.x - 0.22 * sc, cy, 0.44 * sc, 0.5 * sc);
        ctx.fill();
        ctx.fillStyle = s.skin;
        ctx.beginPath(); ctx.arc(foot.x, cy - 0.18 * sc, 0.16 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = s.hair;
        ctx.beginPath(); ctx.arc(foot.x, cy - 0.22 * sc, 0.165 * sc, Math.PI, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();
  }

  // Dock & Pointer Gestures (Rotate, Zoom, Pan, Play, Pause, Auto Animation)
  let drag = null;
  vp.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.office-dock, .office-hud, .act-badge')) return;
    drag = { x: e.clientX, y: e.clientY, az: cam.tAz, el: cam.tEl, tx: cam.tTx, tz: cam.tTz, button: e.button };
    vp.setPointerCapture(e.pointerId);
  });
  vp.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const panActive = cam.mode === 'pan' || e.shiftKey || drag.button === 2;
    if (panActive) {
      cam.tTx = Math.max(-7.5, Math.min(7.5, drag.tx - dx * 0.02));
      cam.tTz = Math.max(-5.5, Math.min(4.5, drag.tz - dy * 0.02));
    } else {
      cam.tAz = Math.max(-1.25, Math.min(1.25, drag.az - dx * 0.0055));
      cam.tEl = Math.max(0.22, Math.min(1.05, drag.el + dy * 0.0045));
    }
  });
  vp.addEventListener('pointerup', () => { drag = null; });
  vp.addEventListener('pointercancel', () => { drag = null; });
  vp.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.tDist = Math.max(7.0, Math.min(22.0, cam.tDist + e.deltaY * 0.012));
  }, { passive: false });

  function syncDockUI() {
    const map = { play: 'dock-play', pause: 'dock-pause', rotate: 'dock-rotate', zoom: 'dock-zoom', pan: 'dock-pan' };
    Object.values(map).forEach((id) => { const el = document.getElementById(id); if (el) el.classList.remove('active'); });
    const playEl = document.getElementById(cam.playing ? 'dock-play' : 'dock-pause');
    if (playEl) playEl.classList.add('active');
    const modeEl = document.getElementById(cam.mode === 'pan' ? 'dock-pan' : 'dock-rotate');
    if (modeEl) modeEl.classList.add('active');
    const autoInp = document.getElementById('dock-auto');
    if (autoInp) autoInp.checked = cam.autoAnimate;
  }

  const bindBtn = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
  bindBtn('dock-play', () => { cam.playing = true; syncDockUI(); });
  bindBtn('dock-pause', () => { cam.playing = false; cam.autoAnimate = false; syncDockUI(); });
  bindBtn('dock-rotate', () => { cam.mode = 'rotate'; cam.tAz = cam.tAz > 0.25 ? -0.35 : cam.tAz + 0.35; syncDockUI(); });
  bindBtn('dock-zoom', () => { cam.tDist = cam.tDist < 10.5 ? 16.5 : Math.max(8.5, cam.tDist - 3.5); });
  bindBtn('dock-pan', () => {
    cam.mode = cam.mode === 'pan' ? 'rotate' : 'pan';
    if (cam.mode === 'rotate') { cam.tTx = 0; cam.tTz = -0.5; }
    syncDockUI();
  });
  const autoEl = document.getElementById('dock-auto');
  if (autoEl) autoEl.addEventListener('change', (e) => {
    cam.autoAnimate = Boolean(e.target.checked);
    if (cam.autoAnimate) cam.playing = true;
    syncDockUI();
  });

  // Expose live hooks for Status Header / Department Pills
  window.__IPXTV_OFFICE__ = {
    focusTeam(team) {
      const p = PRESETS[team] || PRESETS.all;
      cam.activeTeam = team || 'all';
      cam.tAz = p.az; cam.tEl = p.el; cam.tDist = p.dist; cam.tTx = p.tx; cam.tTz = p.tz;
    },
    syncHealth(data) {
      if (!data) return;
      const st = String(data.status || 'operational').toLowerCase();
      healthState.overall = ['ok','online','healthy','operational','up'].includes(st) ? 'operational' : (st === 'offline' ? 'offline' : 'degraded');
      const s = data.services || {};
      ['api','db','kv','auth','storage','edge'].forEach((k) => { if (s[k]) healthState[k] = String(s[k]).toLowerCase(); });
      updateBadgeCopy();
    }
  };

  syncDockUI();
  updateBadgeCopy();

  // Resize observer keeps WebGL projection crisp on mobile & desktop resize
  function handleResize() {
    if (!useWebGL || !glRenderer || !glCamera) return;
    const w = vp.clientWidth || 800, h = vp.clientHeight || 420;
    glCamera.aspect = w / h;
    glCamera.updateProjectionMatrix();
    glRenderer.setSize(w, h, false);
  }
  window.addEventListener('resize', handleResize);

  // Attempt hardware Three.js load cleanly with instant fallback already active
  import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js')
    .then((THREE) => {
      threeRef = THREE;
      buildThreeScene(THREE);
    })
    .catch(() => { /* Keep automatic 3D perspective Canvas fallback running silently */ });

  // Main Animation Loop (breathing movement, blinking server LEDs, walking aisles, camera lerp)
  let animTime = 0, lastTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (cam.playing) animTime += dt;
    if (cam.playing && cam.autoAnimate && !drag && cam.activeTeam === 'all') {
      cam.tAz = Math.sin(animTime * 0.22) * 0.24;
    }

    cam.az += (cam.tAz - cam.az) * 0.1;
    cam.el += (cam.tEl - cam.el) * 0.1;
    cam.dist += (cam.tDist - cam.dist) * 0.1;
    cam.tx += (cam.tTx - cam.tx) * 0.1;
    cam.tz += (cam.tTz - cam.tz) * 0.1;

    const basis = computeCameraBasis();

    if (useWebGL && glRenderer && glScene && glCamera) {
      glCamera.position.set(basis.ex, basis.ey, basis.ez);
      glCamera.lookAt(cam.tx, 1.4, cam.tz);

      // Animate 36+ Server Rack LEDs based on live server health
      const ledHealthy = healthState.overall === 'operational' ? '#43e0a0' : healthState.overall === 'offline' ? '#ff6d83' : '#ffc86b';
      for (let i = 0; i < glLedRefs.length; i++) {
        const l = glLedRefs[i];
        const pulse = Math.sin(animTime * 5.2 + l.phase);
        if (pulse > 0.25) l.mat.color.set(i % 4 === 0 ? '#55d8ff' : ledHealthy);
        else if (pulse < -0.55) l.mat.color.set('#142438');
        else l.mat.color.set('#22607d');
      }

      // Animate all 18 3D Workers (Breathing + Typing + Aisle Walking)
      for (let i = 0; i < glStaffRefs.length; i++) {
        const ref = glStaffRefs[i];
        const w = ref.spec;
        if (cam.playing) {
          const breath = Math.sin(animTime * 2.3 + ref.phase);
          ref.torso.scale.y = 1 + breath * 0.025;
          ref.torso.position.y = ref.baseTorsoY + breath * 0.015;
          ref.head.position.y = ref.torso.position.y + 0.39;
          if (w.post === 'seated' && w.task !== 'calling') {
            ref.lArm.rotation.x = -0.82 + Math.sin(animTime * 7.5 + ref.phase) * 0.12;
            ref.rArm.rotation.x = -0.82 + Math.cos(animTime * 7.5 + ref.phase) * 0.12;
          } else if (w.post === 'walking' && Array.isArray(w.walkPath)) {
            const path = w.walkPath;
            const cyc = (animTime * 0.28 + ref.walkT) % path.length;
            const i0 = Math.floor(cyc), i1 = (i0 + 1) % path.length, f = cyc - i0;
            const nx = path[i0][0] + (path[i1][0] - path[i0][0]) * f;
            const nz = path[i0][1] + (path[i1][1] - path[i0][1]) * f;
            ref.root.position.set(nx, 0, nz);
            ref.root.rotation.y = Math.atan2(path[i1][0] - path[i0][0], path[i1][1] - path[i0][1]);
            if (w._legs) {
              const sw = Math.sin(animTime * 6.5 + ref.phase) * 0.38;
              w._legs[0].rotation.x = sw; w._legs[1].rotation.x = -sw;
            }
          }
        }
      }
      glRenderer.render(glScene, glCamera);
    } else {
      renderFallback3D(animTime, basis);
    }

    updateFloatingLabels(basis);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // Update top-right Live Office clock immediately and every second
  function updateHudClock() {
    const c = document.getElementById('hud-clock');
    if (c) c.textContent = new Date().toLocaleTimeString();
  }
  updateHudClock();
  setInterval(updateHudClock, 1000);
})();
`;
}
