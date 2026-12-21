/**
 * Modular WebGL scene builder for the isometric architectural IPXTV 3D Office diorama.
 * Emits self-contained browser JS functions injected into office3dScript.js so every
 * file stays clean, modular, and under 500 lines.
 */

export function renderDioramaTexturesSnippet() {
  return `
  function makeParquetTex(THREE) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dcb98e'; ctx.fillRect(0, 0, 512, 512);
    const tones = ['#e5c59c', '#d8b487', '#e0be95', '#cfa97b'];
    const step = 64;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        ctx.fillStyle = tones[((x / step) * 3 + (y / step)) % tones.length];
        ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
        ctx.strokeStyle = 'rgba(130,86,44,0.22)'; ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, step - 1, step - 1);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  function makeWindowSkyTex(THREE) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#c2d9ec'); g.addColorStop(0.65, '#dfeaf5'); g.addColorStop(1, '#f4f7fb');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
    // Crisp architectural skyline silhouette outside corner glass
    const blds = [[15,240,65,272],[90,185,78,327],[180,275,62,237],[252,155,88,357],[355,220,74,292],[440,260,65,252]];
    blds.forEach((b) => {
      ctx.fillStyle = 'rgba(130,158,186,0.34)';
      ctx.fillRect(b[0], b[1], b[2], b[3]);
    });
    return new THREE.CanvasTexture(c);
  }

  function makeScreenTex(THREE, kind) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 512, 256);
    g.addColorStop(0, '#072244'); g.addColorStop(1, '#0ea5e9');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
    if (kind === 'brand') {
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(256, 128, 72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#071b36'; ctx.beginPath(); ctx.moveTo(234, 92); ctx.lineTo(298, 128); ctx.lineTo(234, 164); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('IPXTV CORE', 256, 232);
    } else if (kind === 'chart') {
      ctx.fillStyle = 'rgba(6,18,36,0.72)'; ctx.fillRect(20, 20, 472, 216);
      [68, 118, 92, 160, 140, 182].forEach((val, idx) => {
        ctx.fillStyle = idx % 2 ? '#38bdf8' : '#43e0a0';
        ctx.fillRect(54 + idx * 68, 220 - val, 42, val);
      });
    } else {
      ctx.fillStyle = 'rgba(5,16,32,0.76)'; ctx.fillRect(18, 18, 476, 220);
      ctx.fillStyle = kind === 'telegram' ? '#38bdf8' : kind === 'email' ? '#43e0a0' : '#a994ff';
      for (let y = 40; y < 220; y += 26) ctx.fillRect(42, y, 140 + ((y * 41) % 270), 12);
    }
    return new THREE.CanvasTexture(c);
  }

  function makeArtTex(THREE, idx) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8f5ef'; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 246, 246);
    ctx.fillStyle = idx % 2 === 0 ? '#1e3a5f' : '#2c5364';
    ctx.fillRect(38, 42, 180, 115);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(38, 174, 120, 10);
    ctx.fillRect(38, 194, 85, 8);
    return new THREE.CanvasTexture(c);
  }
  `;
}

export function renderDioramaArchitectureSnippet() {
  return `
  // Cutaway Plinth, Studio Reflection Base & Warm Oak Parquet Floor (15m x 15m)
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55, metalness: 0.15 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(15.76, 0.52, 15.76), plinthMat);
  plinth.position.set(0, -0.28, 0); plinth.receiveShadow = true;
  glScene.add(plinth);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(15.0, 15.0),
    new THREE.MeshStandardMaterial({ map: makeParquetTex(THREE), roughness: 0.62 })
  );
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  glScene.add(floor);

  // Architectural Cutaway L-Corner Plaster Walls (Left x=-7.65, Back z=-7.65)
  const wallPlaster = new THREE.MeshStandardMaterial({ color: '#edeae3', roughness: 0.85 });
  const wallTrim = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5 });

  // Left Wall segments around corner window (x = -7.65)
  const leftBackPillar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 4.9, 1.1), wallPlaster);
  leftBackPillar.position.set(-7.68, 2.45, -7.15); glScene.add(leftBackPillar);
  const leftFrontWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 4.9, 9.7), wallPlaster);
  leftFrontWall.position.set(-7.68, 2.45, 2.85); leftFrontWall.receiveShadow = true; glScene.add(leftFrontWall);
  const leftWinTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.65, 4.8), wallPlaster);
  leftWinTop.position.set(-7.68, 4.58, -4.4); glScene.add(leftWinTop);
  const leftWinBot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.55, 4.8), wallPlaster);
  leftWinBot.position.set(-7.68, 0.28, -4.4); glScene.add(leftWinBot);

  // Back-Right Wall segments around corner window (z = -7.65)
  const rightBackPillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.9, 0.36), wallPlaster);
  rightBackPillar.position.set(-7.15, 2.45, -7.68); glScene.add(rightBackPillar);
  const rightMainWall = new THREE.Mesh(new THREE.BoxGeometry(9.7, 4.9, 0.36), wallPlaster);
  rightMainWall.position.set(2.85, 2.45, -7.68); rightMainWall.receiveShadow = true; glScene.add(rightMainWall);
  const rightWinTop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.65, 0.36), wallPlaster);
  rightWinTop.position.set(-4.4, 4.58, -7.68); glScene.add(rightWinTop);
  const rightWinBot = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.55, 0.36), wallPlaster);
  rightWinBot.position.set(-4.4, 0.28, -7.68); glScene.add(rightWinBot);

  // Crisp Top Wall Cutaway Trim + Ceiling Beam Lights
  const topLeftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 15.72), wallTrim);
  topLeftTrim.position.set(-7.68, 4.96, 0); glScene.add(topLeftTrim);
  const topRightTrim = new THREE.Mesh(new THREE.BoxGeometry(15.72, 0.14, 0.42), wallTrim);
  topRightTrim.position.set(0, 4.96, -7.68); glScene.add(topRightTrim);

  // Corner Steel-Grid Curtain Windows
  const skyTex = makeWindowSkyTex(THREE);
  const winMat = new THREE.MeshBasicMaterial({ map: skyTex });
  const winL = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.75), winMat);
  winL.rotation.y = Math.PI / 2; winL.position.set(-7.48, 2.42, -4.4); glScene.add(winL);
  const winR = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.75), winMat);
  winR.position.set(-4.4, 2.42, -7.48); glScene.add(winR);

  const steelMat = new THREE.MeshStandardMaterial({ color: '#18202c', metalness: 0.55, roughness: 0.35 });
  for (let i = 0; i <= 3; i++) {
    const ml = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.8, 0.08), steelMat);
    ml.position.set(-7.46, 2.42, -6.7 + i * 1.53); glScene.add(ml);
    const mr = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.8, 0.08), steelMat);
    mr.position.set(-6.7 + i * 1.53, 2.42, -7.46); glScene.add(mr);
  }
  [1.45, 2.45, 3.45].forEach((hy) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 4.85), steelMat);
    hl.position.set(-7.46, hy, -4.4); glScene.add(hl);
    const hr = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.07, 0.07), steelMat);
    hr.position.set(-4.4, hy, -7.46); glScene.add(hr);
  });

  // Glass-Walled Central Server Enclosure (Steel Frame + Architectural Glass)
  const glassPaneMat = new THREE.MeshStandardMaterial({ color: '#c7e3ff', transparent: true, opacity: 0.16, roughness: 0.1, side: THREE.DoubleSide });
  [[-6.0, -5.8], [-1.2, -5.8], [-1.2, -0.8], [-6.0, -0.8]].forEach((p) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 4.2, 0.11), steelMat);
    post.position.set(p[0], 2.1, p[1]); glScene.add(post);
  });
  // Ceiling beams & perimeter frame of glass cube
  const gTopFront = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.11, 0.11), steelMat);
  gTopFront.position.set(-3.6, 4.2, -0.8); glScene.add(gTopFront);
  const gTopSide = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 5.1), steelMat);
  gTopSide.position.set(-1.2, 4.2, -3.3); glScene.add(gTopSide);
  const gCross1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.08, 0.08), steelMat);
  gCross1.position.set(-3.6, 4.2, -3.3); glScene.add(gCross1);
  const gCross2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 5.0), steelMat);
  gCross2.position.set(-3.6, 4.2, -3.3); glScene.add(gCross2);

  const glassFront = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.15), glassPaneMat);
  glassFront.position.set(-3.6, 2.08, -0.8); glScene.add(glassFront);
  const glassRight = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 4.15), glassPaneMat);
  glassRight.rotation.y = Math.PI / 2; glassRight.position.set(-1.2, 2.08, -3.3); glScene.add(glassRight);

  // 5 Server Racks (3 along left wall + 2 inside glass server cube) with glowing LEDs
  const rackMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.55, roughness: 0.35 });
  const rackGlassMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', transparent: true, opacity: 0.32 });
  const rackSpots = [
    { x: -6.82, z: 0.25, ry: Math.PI / 2 },
    { x: -6.82, z: -0.95, ry: Math.PI / 2 },
    { x: -6.82, z: -2.15, ry: Math.PI / 2 },
    { x: -5.1, z: -3.55, ry: 0 },
    { x: -2.4, z: -3.55, ry: 0 }
  ];
  rackSpots.forEach((rk, ri) => {
    const grp = new THREE.Group();
    grp.position.set(rk.x, 0, rk.z); grp.rotation.y = rk.ry;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 3.35, 0.92), rackMat);
    body.position.y = 1.68; body.castShadow = true; grp.add(body);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.96, 3.15, 0.04), rackGlassMat);
    door.position.set(0, 1.68, 0.47); grp.add(door);
    for (let row = 0; row < 11; row++) {
      const ledMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.065, 0.05), ledMat);
      led.position.set(0, 0.48 + row * 0.24, 0.48);
      grp.add(led);
      glLedRefs.push({ mesh: led, mat: ledMat, phase: row * 0.65 + ri * 1.15 });
    }
    glScene.add(grp);
  });

  // Framed Wall Artworks (above left server racks & along back-right lounge wall)
  [-2.1, -0.9, 0.3].forEach((az, ai) => {
    const art = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.92), new THREE.MeshBasicMaterial({ map: makeArtTex(THREE, ai) }));
    art.position.set(-7.44, 4.05, az); glScene.add(art);
  });
  [0.8, 2.5, 4.2, 5.9].forEach((ax, ai) => {
    const art = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 0.05), new THREE.MeshBasicMaterial({ map: makeArtTex(THREE, ai + 1) }));
    art.position.set(ax, 3.15, -7.44); glScene.add(art);
  });

  // Modern Grey Lounge Sofa + Coffee Table (Right Wing Team Sync Zone)
  const sofaMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.78 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85 });
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 0.98), sofaMat);
  sofaBase.position.set(2.6, 0.28, -4.65); sofaBase.castShadow = true; glScene.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.22), sofaMat);
  sofaBack.position.set(2.6, 0.72, -5.03); sofaBack.castShadow = true; glScene.add(sofaBack);
  [-1.22, 1.22].forEach((sx) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.98), sofaMat);
    arm.position.set(2.6 + sx, 0.44, -4.65); glScene.add(arm);
  });
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.16), pillowMat);
  pillow.position.set(1.8, 0.64, -4.75); pillow.rotation.z = 0.18; glScene.add(pillow);
  const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.34, 0.72), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 }));
  coffeeTbl.position.set(2.5, 0.22, -3.2); coffeeTbl.castShadow = true; glScene.add(coffeeTbl);

  // Subtle Printer & Archive Files (Matching Foreground Corner Accessories)
  const printer = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.68), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 }));
  printer.position.set(-2.65, 0.45, 3.2); printer.castShadow = true; glScene.add(printer);
  const credenza = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 1.45), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45 }));
  credenza.position.set(-5.9, 0.44, 4.15); credenza.castShadow = true; glScene.add(credenza);
  `;
}
