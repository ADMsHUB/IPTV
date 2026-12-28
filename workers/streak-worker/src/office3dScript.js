/**
 * Client-side interactive 3D Tech Office script generator for ipxtv.xup.workers.dev.
 * Features hardware-accelerated Three.js WebGL isometric architectural diorama
 * with automatic 3D perspective Canvas fallback (zero dependency failure risk).
 */
import {
  OFFICE_STAFF_BLUEPRINT,
  OFFICE_DESK_ISLANDS,
  OFFICE_PLANTS,
  OFFICE_BADGE_ANCHORS,
  DEPARTMENT_CAMERA_PRESETS
} from './office3dAssets.js';
import {
  renderDioramaTexturesSnippet,
  renderDioramaArchitectureSnippet
} from './office3dDiorama.js';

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

  function computeCameraBasis() {
    const sinAz = Math.sin(cam.az), cosAz = Math.cos(cam.az);
    const cosEl = Math.cos(cam.el), sinEl = Math.sin(cam.el);
    const ex = cam.tx + cam.dist * cosEl * sinAz;
    const ey = 1.45 + cam.dist * sinEl;
    const ez = cam.tz + cam.dist * cosEl * cosAz;
    let fx = cam.tx - ex, fy = 1.45 - ey, fz = cam.tz - ez;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    let rx = -fz, ry = 0, rz = fx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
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
    const fovScale = Math.min(w * 0.92, h * 1.42) * 1.15;
    return { x: w * 0.5 + (cx / cz) * fovScale, y: h * 0.5 - (cy / cz) * fovScale, depth: cz, scale: fovScale / cz };
  }

  const badgeEls = {};
  BADGES.forEach((b) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'act-badge kind-' + b.kind;
    btn.dataset.team = b.team;
    const ico = document.createElement('span');
    ico.className = 'ab-ico';
    const txt = document.createElement('span');
    txt.className = 'ab-txt';
    txt.textContent = b.label;
    btn.append(ico, txt);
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
      if (!pt || pt.x < 12 || pt.x > w - 12 || pt.y < 14 || pt.y > h - 54) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      } else {
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = 'translate(' + Math.round(pt.x) + 'px,' + Math.round(pt.y) + 'px) translate(-50%,-100%)';
      }
    }
  }

  ${renderDioramaTexturesSnippet()}

  function buildThreeScene(THREE) {
    glRenderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    glRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    glRenderer.shadowMap.enabled = true;
    glRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

    glScene = new THREE.Scene();
    const w = vp.clientWidth || 800, h = vp.clientHeight || 420;
    glCamera = new THREE.PerspectiveCamera(36, w / h, 0.2, 90);
    glRenderer.setSize(w, h, false);

    // Crisp architectural daylight + soft studio fill matching diorama look
    glScene.add(new THREE.AmbientLight('#f1f5f9', 1.15));
    const keyLight = new THREE.DirectionalLight('#fffaf0', 1.35);
    keyLight.position.set(10, 16, 11);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    glScene.add(keyLight);
    const fillSky = new THREE.DirectionalLight('#bae6fd', 0.65);
    fillSky.position.set(-12, 10, -8);
    glScene.add(fillSky);
    const serverGlow = new THREE.PointLight('#38bdf8', 0.9, 11);
    serverGlow.position.set(-4.2, 2.5, -2.5);
    glScene.add(serverGlow);

    ${renderDioramaArchitectureSnippet()}

    // Modern Desks (White Workbenches + Warm Oak Executive Desks) & iMac-style Displays
    const whiteTop = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.38 });
    const oakTop = new THREE.MeshStandardMaterial({ color: '#d4a373', roughness: 0.55 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.45 });
    const monFrame = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3 });
    const aluStand = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.65 });
    const screenTexs = {
      code: makeScreenTex(THREE, 'code'), brand: makeScreenTex(THREE, 'brand'),
      email: makeScreenTex(THREE, 'email'), telegram: makeScreenTex(THREE, 'telegram'),
      chart: makeScreenTex(THREE, 'chart')
    };

    DESKS.forEach((d) => {
      const top = new THREE.Mesh(new THREE.BoxGeometry(d.w, 0.08, d.d), d.tone === 'white' ? whiteTop : oakTop);
      top.position.set(d.x, 0.78, d.z); top.castShadow = true; top.receiveShadow = true; glScene.add(top);
      [[-d.w / 2 + 0.14, -d.d / 2 + 0.14], [d.w / 2 - 0.14, d.d / 2 - 0.14], [-d.w / 2 + 0.14, d.d / 2 - 0.14], [d.w / 2 - 0.14, -d.d / 2 + 0.14]].forEach((p) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.07), legMat);
        leg.position.set(d.x + p[0], 0.38, d.z + p[1]); glScene.add(leg);
      });
      if (d.tone === 'white' || d.tone === 'oak') {
        const ped = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.68, 0.55), new THREE.MeshStandardMaterial({ color: d.tone === 'white' ? '#64748b' : '#b88655', roughness: 0.5 }));
        ped.position.set(d.x + d.w * 0.25, 0.35, d.z); glScene.add(ped);
      }
      (d.screens || []).forEach((s) => {
        const mon = new THREE.Group();
        mon.position.set(s.x, 1.15, s.z); mon.rotation.y = s.r || 0;
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.045), monFrame);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.46), new THREE.MeshBasicMaterial({ map: screenTexs[s.theme] || screenTexs.brand }));
        face.position.z = 0.026;
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.06), aluStand);
        stand.position.y = -0.22;
        mon.add(body, face, stand);
        glScene.add(mon);
      });
    });

    // Stylized Indoor Potted Plants (Topiary Balls, Tall Ficus, Snake Plants)
    const potMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5 });
    const leafGreen = new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.6 });
    const leafLight = new THREE.MeshStandardMaterial({ color: '#65a30d', roughness: 0.6 });
    PLANTS.forEach((p) => {
      const grp = new THREE.Group(); grp.position.set(p.x, 0, p.z); grp.scale.setScalar(p.s || 1);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 14), potMat); pot.position.y = 0.21; grp.add(pot);
      if (p.style === 'topiary') {
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), leafLight);
        globe.position.y = 0.68; globe.castShadow = true; grp.add(globe);
      } else {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), new THREE.MeshStandardMaterial({ color: '#78350f' }));
        stem.position.y = 0.72; grp.add(stem);
        for (let i = 0; i < 6; i++) {
          const lf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), i % 2 ? leafGreen : leafLight);
          lf.position.set(Math.cos(i * 1.05) * 0.22, 0.95 + (i % 3) * 0.18, Math.sin(i * 1.05) * 0.22);
          lf.castShadow = true; grp.add(lf);
        }
      }
      glScene.add(grp);
    });

    // Build all 18 Articulated 3D Staff
    const pantMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 });
    const chairMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45 });
    STAFF.forEach((w, idx) => {
      const root = new THREE.Group();
      root.position.set(w.x, 0, w.z);
      root.rotation.y = w.rot || 0;

      if (w.post === 'seated' && w.task !== 'sync') {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.4), chairMat);
        seat.position.set(0, 0.44, -0.04); root.add(seat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.54, 0.07), chairMat);
        back.position.set(0, 0.74, -0.22); root.add(back);
      }

      const bodyGrp = new THREE.Group();
      const baseY = w.post === 'seated' ? 0.48 : 0.0;
      const shirtMat = new THREE.MeshStandardMaterial({ color: w.shirt, roughness: 0.65 });
      const skinMat = new THREE.MeshStandardMaterial({ color: w.skin, roughness: 0.55 });
      const hairMat = new THREE.MeshStandardMaterial({ color: w.hair, roughness: 0.8 });

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.22), shirtMat);
      torso.position.y = baseY + (w.post === 'seated' ? 0.26 : 0.94); torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), skinMat);
      head.position.y = torso.position.y + 0.36; head.castShadow = true;
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.158, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
      hair.position.copy(head.position); hair.position.y += 0.02;

      const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 0.09), shirtMat);
      lArm.position.set(-0.23, torso.position.y + 0.02, w.post === 'seated' ? 0.11 : 0);
      if (w.post === 'seated') lArm.rotation.x = -0.8;
      const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 0.09), shirtMat);
      rArm.position.set(0.23, torso.position.y + 0.02, w.post === 'seated' ? 0.11 : 0);
      if (w.post === 'seated') rArm.rotation.x = -0.8;
      if (w.task === 'calling') { rArm.rotation.x = -1.9; rArm.rotation.z = -0.4; }

      bodyGrp.add(torso, head, hair, lArm, rArm);
      if (w.post !== 'seated') {
        const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.7, 0.14), pantMat); lLeg.position.set(-0.1, 0.35, 0);
        const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.7, 0.14), pantMat); rLeg.position.set(0.1, 0.35, 0);
        bodyGrp.add(lLeg, rLeg);
        w._legs = [lLeg, rLeg];
      }
      if (w.prop === 'laptop' || w.prop === 'tablet') {
        const dev = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.22), aluStand);
        dev.position.set(0.16, torso.position.y - 0.1, 0.2); bodyGrp.add(dev);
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

  // Automatic 3D Perspective Canvas Fallback Renderer (Architectural Diorama Style)
  function renderFallback3D(t, basis) {
    const w = vp.clientWidth || 800, h = vp.clientHeight || 420;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (fbCanvas.width !== Math.round(w * dpr) || fbCanvas.height !== Math.round(h * dpr)) {
      fbCanvas.width = Math.round(w * dpr); fbCanvas.height = Math.round(h * dpr);
    }
    const ctx = fbCanvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    function drawQuad(pts, fill, stroke, lw) {
      const scr = pts.map((p) => projectPoint(p[0], p[1], p[2], w, h, basis));
      if (scr.some((s) => !s)) return;
      ctx.beginPath(); ctx.moveTo(scr[0].x, scr[0].y);
      for (let i = 1; i < scr.length; i++) ctx.lineTo(scr[i].x, scr[i].y);
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
    }

    // Soft studio drop reflection under cube
    drawQuad([[-8.4,-0.55,-8.4],[8.4,-0.55,-8.4],[8.4,-0.55,8.4],[-8.4,-0.55,8.4]], 'rgba(51,65,85,0.16)');
    // Cutaway Plinth thickness & Warm Oak Parquet Floor
    drawQuad([[-7.6,0,7.6],[7.6,0,7.6],[7.6,-0.52,7.6],[-7.6,-0.52,7.6]], '#334155', '#1e293b');
    drawQuad([[7.6,0,-7.6],[7.6,0,7.6],[7.6,-0.52,7.6],[7.6,-0.52,-7.6]], '#1e293b', '#0f172a');
    drawQuad([[-7.5,0,-7.5],[7.5,0,-7.5],[7.5,0,7.5],[-7.5,0,7.5]], '#dfc096', '#b89262');

    // Light Plaster Architectural Corner Walls + Corner Windows
    drawQuad([[-7.5,0,-7.5],[-7.5,0,7.5],[-7.5,4.9,7.5],[-7.5,4.9,-7.5]], '#ebe8e1', '#cbd5e1');
    drawQuad([[-7.5,0,-7.5],[7.5,0,-7.5],[7.5,4.9,-7.5],[-7.5,4.9,-7.5]], '#f3f0e9', '#cbd5e1');
    drawQuad([[-7.46,0.55,-6.8],[-7.46,0.55,-2.0],[-7.46,4.25,-2.0],[-7.46,4.25,-6.8]], '#cfe2f2', '#1e293b', 2);
    drawQuad([[-6.8,0.55,-7.46],[-2.0,0.55,-7.46],[-2.0,4.25,-7.46],[-6.8,4.25,-7.46]], '#d9e8f5', '#1e293b', 2);

    // Glass-Walled Server Room Outline
    drawQuad([[-6.0,0,-0.8],[-1.2,0,-0.8],[-1.2,4.2,-0.8],[-6.0,4.2,-0.8]], 'rgba(186,230,253,0.16)', '#1e293b', 2);
    drawQuad([[-1.2,0,-5.8],[-1.2,0,-0.8],[-1.2,4.2,-0.8],[-1.2,4.2,-5.8]], 'rgba(186,230,253,0.14)', '#1e293b', 2);

    // Sofa in Lounge
    drawQuad([[1.3,0.48,-5.1],[3.9,0.48,-5.1],[3.9,0.48,-4.15],[1.3,0.48,-4.15]], '#94a3b8', '#64748b');

    // Depth-sorted Racks, Desks, Plants, and 18 Staff
    const drawables = [];
    [{ x: -6.8, z: 0.25 }, { x: -6.8, z: -0.95 }, { x: -6.8, z: -2.15 }, { x: -5.1, z: -3.55 }, { x: -2.4, z: -3.55 }].forEach((rk) => {
      drawables.push({ type: 'rack', x: rk.x, z: rk.z });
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
      const sc = Math.max(0.25, Math.min(2.2, (item._pt.scale || 420) / 42));
      if (item.type === 'rack') {
        const base = projectPoint(item.x, 0, item.z, w, h, basis);
        if (!base) return;
        const rw = 0.95 * sc, rh = 3.1 * sc;
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#334155';
        ctx.fillRect(base.x - rw / 2, base.y - rh, rw, rh); ctx.strokeRect(base.x - rw / 2, base.y - rh, rw, rh);
        const ledCol = healthState.overall === 'offline' ? '#ff6d83' : healthState.overall === 'degraded' ? '#ffc86b' : '#43e0a0';
        for (let r = 0; r < 8; r++) {
          const on = !cam.playing || Math.sin(t * 4.5 + r * 0.9 + item.x) > -0.2;
          ctx.fillStyle = on ? (r % 2 === 0 ? '#38bdf8' : ledCol) : '#1e293b';
          ctx.fillRect(base.x - rw * 0.34, base.y - rh + (0.28 + r * 0.33) * sc, rw * 0.68, Math.max(2, 0.08 * sc));
        }
      } else if (item.type === 'desk') {
        const d = item.d;
        drawQuad(
          [[d.x - d.w / 2, 0.78, d.z - d.d / 2], [d.x + d.w / 2, 0.78, d.z - d.d / 2], [d.x + d.w / 2, 0.78, d.z + d.d / 2], [d.x - d.w / 2, 0.78, d.z + d.d / 2]],
          d.tone === 'white' ? '#f8fafc' : '#d4a373',
          '#64748b'
        );
        (d.screens || []).forEach((s) => {
          const mp = projectPoint(s.x, 1.15, s.z, w, h, basis);
          if (mp) {
            const ms = Math.max(0.25, (mp.scale || 420) / 42);
            ctx.fillStyle = '#0c4a6e'; ctx.strokeStyle = '#38bdf8';
            ctx.fillRect(mp.x - 0.38 * ms, mp.y - 0.22 * ms, 0.76 * ms, 0.44 * ms);
            ctx.strokeRect(mp.x - 0.38 * ms, mp.y - 0.22 * ms, 0.76 * ms, 0.44 * ms);
          }
        });
      } else if (item.type === 'plant') {
        const gp = projectPoint(item.p.x, 0, item.p.z, w, h, basis);
        if (gp) {
          const ps = (item.p.s || 1) * Math.max(0.25, (gp.scale || 420) / 42);
          ctx.fillStyle = '#cbd5e1'; ctx.fillRect(gp.x - 0.18 * ps, gp.y - 0.35 * ps, 0.36 * ps, 0.35 * ps);
          ctx.fillStyle = '#65a30d'; ctx.beginPath(); ctx.arc(gp.x, gp.y - 0.56 * ps, 0.36 * ps, 0, Math.PI * 2); ctx.fill();
        }
      } else if (item.type === 'worker') {
        const s = item.s;
        const foot = projectPoint(item.x, 0, item.z, w, h, basis);
        if (!foot) return;
        const breath = cam.playing ? Math.sin(t * 2.2 + item.idx * 0.7) * 0.03 * sc : 0;
        const cy = foot.y - (s.post === 'seated' ? 0.65 * sc : 0.9 * sc) + breath;
        ctx.fillStyle = s.shirt;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(foot.x - 0.2 * sc, cy, 0.4 * sc, 0.46 * sc, 4);
        else ctx.rect(foot.x - 0.2 * sc, cy, 0.4 * sc, 0.46 * sc);
        ctx.fill();
        ctx.fillStyle = s.skin;
        ctx.beginPath(); ctx.arc(foot.x, cy - 0.17 * sc, 0.15 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = s.hair;
        ctx.beginPath(); ctx.arc(foot.x, cy - 0.2 * sc, 0.155 * sc, Math.PI, Math.PI * 2); ctx.fill();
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
      cam.tTx = Math.max(-6.5, Math.min(6.5, drag.tx - dx * 0.02));
      cam.tTz = Math.max(-6.5, Math.min(6.5, drag.tz - dy * 0.02));
    } else {
      cam.tAz = Math.max(-0.2, Math.min(1.75, drag.az - dx * 0.0055));
      cam.tEl = Math.max(0.24, Math.min(1.05, drag.el + dy * 0.0045));
    }
  });
  vp.addEventListener('pointerup', () => { drag = null; });
  vp.addEventListener('pointercancel', () => { drag = null; });
  vp.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.tDist = Math.max(8.5, Math.min(26.0, cam.tDist + e.deltaY * 0.012));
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
  bindBtn('dock-rotate', () => { cam.mode = 'rotate'; cam.tAz = cam.tAz > 1.05 ? 0.5 : cam.tAz + 0.25; syncDockUI(); });
  bindBtn('dock-zoom', () => { cam.tDist = cam.tDist < 13.5 ? PRESETS.all.dist : Math.max(11.0, cam.tDist - 4.0); });
  bindBtn('dock-pan', () => {
    cam.mode = cam.mode === 'pan' ? 'rotate' : 'pan';
    if (cam.mode === 'rotate') { cam.tTx = PRESETS.all.tx; cam.tTz = PRESETS.all.tz; }
    syncDockUI();
  });
  const autoEl = document.getElementById('dock-auto');
  if (autoEl) autoEl.addEventListener('change', (e) => {
    cam.autoAnimate = Boolean(e.target.checked);
    if (cam.autoAnimate) cam.playing = true;
    syncDockUI();
  });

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

  function handleResize() {
    if (!useWebGL || !glRenderer || !glCamera) return;
    const w = vp.clientWidth || 800, h = vp.clientHeight || 420;
    glCamera.aspect = w / h;
    glCamera.updateProjectionMatrix();
    glRenderer.setSize(w, h, false);
  }
  window.addEventListener('resize', handleResize);

  import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js')
    .then((THREE) => {
      threeRef = THREE;
      buildThreeScene(THREE);
    })
    .catch(() => { /* Keep automatic 3D perspective Canvas fallback active */ });

  let animTime = 0, lastTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (cam.playing) animTime += dt;
    if (cam.playing && cam.autoAnimate && !drag && cam.activeTeam === 'all') {
      cam.tAz = PRESETS.all.az + Math.sin(animTime * 0.22) * 0.16;
    }

    cam.az += (cam.tAz - cam.az) * 0.1;
    cam.el += (cam.tEl - cam.el) * 0.1;
    cam.dist += (cam.tDist - cam.dist) * 0.1;
    cam.tx += (cam.tTx - cam.tx) * 0.1;
    cam.tz += (cam.tTz - cam.tz) * 0.1;

    const basis = computeCameraBasis();

    if (useWebGL && glRenderer && glScene && glCamera) {
      glCamera.position.set(basis.ex, basis.ey, basis.ez);
      glCamera.lookAt(cam.tx, 1.45, cam.tz);

      const ledHealthy = healthState.overall === 'operational' ? '#43e0a0' : healthState.overall === 'offline' ? '#ff6d83' : '#ffc86b';
      for (let i = 0; i < glLedRefs.length; i++) {
        const l = glLedRefs[i];
        const pulse = Math.sin(animTime * 5.2 + l.phase);
        if (pulse > 0.25) l.mat.color.set(i % 3 === 0 ? '#38bdf8' : ledHealthy);
        else if (pulse < -0.55) l.mat.color.set('#142438');
        else l.mat.color.set('#22607d');
      }

      for (let i = 0; i < glStaffRefs.length; i++) {
        const ref = glStaffRefs[i];
        const w = ref.spec;
        if (cam.playing) {
          const breath = Math.sin(animTime * 2.3 + ref.phase);
          ref.torso.scale.y = 1 + breath * 0.025;
          ref.torso.position.y = ref.baseTorsoY + breath * 0.014;
          ref.head.position.y = ref.torso.position.y + 0.36;
          if (w.post === 'seated' && w.task !== 'calling' && w.task !== 'sync') {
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

  function updateHudClock() {
    const c = document.getElementById('hud-clock');
    if (c) c.textContent = new Date().toLocaleTimeString();
  }
  updateHudClock();
  setInterval(updateHudClock, 1000);
})();
`;
}
