const viewport = document.getElementById('stage');
import * as THREE from 'three';

/**
 * Scene 01 — Brutalismus-Megastruktur
 * Endless procedural brutalist concrete megastructure (cantilevers, monoliths,
 * monumental staircases, pilotis & raking struts) built with InstancedMesh,
 * dense atmospheric fog, hard directional sunlight with PCFSoftShadowMap,
 * and slow continuous camera flight.
 */

const CHUNK_LENGTH = 36;
const NUM_CHUNKS = 10;
const CHUNKS_BEHIND = 2;

const MAX_MONOLITHS_PER_CHUNK = 36;
const MAX_CANTILEVERS_PER_CHUNK = 34;
const MAX_COLUMNS_PER_CHUNK = 58;
const MAX_STAIRS_PER_CHUNK = 16;
const MAX_DECKS_PER_CHUNK = 24;

// Deterministic PRNG (Mulberry32)
function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashChunk(chunkIndex, salt = 0) {
  let h = Math.imul(chunkIndex ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 17, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Merges an array of non-indexed BufferGeometries (position, normal, uv) into one.
 */
function mergeGeometries(geometries) {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVertices = 0;
  for (const g of nonIndexed) {
    totalVertices += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const uvs = new Float32Array(totalVertices * 2);

  let vOffset = 0;
  for (const g of nonIndexed) {
    const pos = g.attributes.position.array;
    const norm = g.attributes.normal.array;
    const uv = g.attributes.uv.array;
    const count = g.attributes.position.count;

    positions.set(pos, vOffset * 3);
    normals.set(norm, vOffset * 3);
    uvs.set(uv, vOffset * 2);
    vOffset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Procedural brutalist staircase geometry:
 * 16 solid steps + monolithic stepped under-slab + heavy concrete side parapets.
 * Unit bounding box roughly: X in [-0.5, 0.5], Y in [0, 1], Z in [-0.5, 0.5]
 * climbing from Z = +0.5 (Y = 0) to Z = -0.5 (Y = 1).
 */
function createStaircaseGeometry(steps = 16) {
  const parts = [];
  const stepRise = 1 / steps;
  const stepRun = 1 / steps;

  for (let i = 0; i < steps; i++) {
    const height = (i + 1) * stepRise;
    const box = new THREE.BoxGeometry(0.84, height, stepRun + 0.004);
    box.translate(0, height * 0.5, 0.5 - (i + 0.5) * stepRun);
    parts.push(box);
  }

  // Stepped solid brutalist cheek / parapet walls on left & right
  const wallSections = 6;
  const secRun = 1 / wallSections;
  for (let s = 0; s < wallSections; s++) {
    const wallH = ((s + 1) / wallSections) + 0.16;
    const zPos = 0.5 - (s + 0.5) * secRun;

    const leftWall = new THREE.BoxGeometry(0.085, wallH, secRun + 0.005);
    leftWall.translate(-0.4575, wallH * 0.5, zPos);
    parts.push(leftWall);

    const rightWall = new THREE.BoxGeometry(0.085, wallH, secRun + 0.005);
    rightWall.translate(0.4575, wallH * 0.5, zPos);
    parts.push(rightWall);
  }

  return mergeGeometries(parts);
}

/**
 * Procedural Béton Brut (board-formed architectural concrete) texture suite:
 * albedo map + bump map + roughness map, generated purely on offscreen canvases.
 */
function createConcreteTextures() {
  const size = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const rng = createRng(404917);

  // Base concrete fill
  aCtx.fillStyle = '#c8cac7';
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#dadada';
  rCtx.fillRect(0, 0, size, size);

  // Horizontal formwork shuttering panels (8 pours)
  const panels = 8;
  const panelH = size / panels;
  for (let i = 0; i < panels; i++) {
    const y = i * panelH;
    const shade = Math.round(188 + (rng() - 0.5) * 20);
    aCtx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade - 1})`;
    aCtx.fillRect(0, y, size, panelH);

    const rShade = Math.round(212 + (rng() - 0.5) * 24);
    rCtx.fillStyle = `rgb(${rShade}, ${rShade}, ${rShade})`;
    rCtx.fillRect(0, y, size, panelH);

    // Subtle vertical formwork panel joints
    const cols = 2;
    for (let c = 0; c < cols; c++) {
      const x = Math.round((c * size) / cols + (i % 2 === 0 ? 0 : size / 4)) % size;
      aCtx.fillStyle = 'rgba(70, 72, 74, 0.24)';
      aCtx.fillRect(x, y, 2, panelH);
      bCtx.fillStyle = '#3c3c3c';
      bCtx.fillRect(x, y, 2, panelH);
    }

    // Crisp horizontal shuttering seam
    aCtx.fillStyle = 'rgba(56, 58, 60, 0.36)';
    aCtx.fillRect(0, y, size, 2);
    aCtx.fillStyle = 'rgba(236, 238, 234, 0.22)';
    aCtx.fillRect(0, y + 2, size, 1);

    bCtx.fillStyle = '#282828';
    bCtx.fillRect(0, y, size, 2);
    bCtx.fillStyle = '#a4a4a4';
    bCtx.fillRect(0, y + 2, size, 1);

    // Architectural tie-rod cone holes (Béton Brut signature)
    const tieY = y + panelH * 0.5;
    for (let t = 0; t < 4; t++) {
      const tieX = (t + 0.5) * (size / 4);
      aCtx.fillStyle = 'rgba(54, 56, 58, 0.52)';
      aCtx.beginPath();
      aCtx.arc(tieX, tieY, 3.2, 0, Math.PI * 2);
      aCtx.fill();

      aCtx.strokeStyle = 'rgba(225, 227, 224, 0.25)';
      aCtx.lineWidth = 1;
      aCtx.beginPath();
      aCtx.arc(tieX, tieY, 4.4, 0, Math.PI * 2);
      aCtx.stroke();

      bCtx.fillStyle = '#181818';
      bCtx.beginPath();
      bCtx.arc(tieX, tieY, 3.6, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Subtle vertical rain-weathering streaks
  for (let s = 0; s < 48; s++) {
    const sx = rng() * size;
    const sw = 2 + rng() * 14;
    const sh = 70 + rng() * 260;
    const sy = rng() * size;
    const alpha = 0.03 + rng() * 0.06;
    const grad = aCtx.createLinearGradient(0, sy, 0, sy + sh);
    grad.addColorStop(0, `rgba(48, 50, 52, ${alpha})`);
    grad.addColorStop(1, 'rgba(48, 50, 52, 0)');
    aCtx.fillStyle = grad;
    aCtx.fillRect(sx, sy, sw, sh);
  }

  // Fine mineral aggregate speckle & porous micro-pitting
  for (let p = 0; p < 5500; p++) {
    const px = rng() * size;
    const py = rng() * size;
    const ps = 1 + (rng() > 0.85 ? 1.5 : 0);
    const dark = rng() > 0.45;
    aCtx.fillStyle = dark
      ? `rgba(60, 62, 64, ${0.05 + rng() * 0.09})`
      : `rgba(240, 240, 236, ${0.04 + rng() * 0.08})`;
    aCtx.fillRect(px, py, ps, ps);

    bCtx.fillStyle = dark ? 'rgba(40,40,40,0.18)' : 'rgba(200,200,200,0.14)';
    bCtx.fillRect(px, py, ps, ps);
  }

  const configureTex = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = 4;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configureTex(albedoCanvas, true),
    bumpMap: configureTex(bumpCanvas, false),
    roughnessMap: configureTex(roughCanvas, false),
  };
}

/**
 * Subtle vertical atmosphere dome so the sky above the brutalist canyon
 * blends seamlessly into the exponential distance fog.
 */
function createSkyDome() {
  const geo = new THREE.SphereGeometry(420, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x7c848a) },
      uHorizonColor: { value: new THREE.Color(0xb8bcb9) },
      uBottomColor: { value: new THREE.Color(0x52565a) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.5, 0.5).normalize() },
      uSunGlow: { value: new THREE.Color(0xfff1dc) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlow;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = d.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.65))
          : mix(uHorizonColor, uBottomColor, pow(clamp(-h, 0.0, 1.0), 0.55));
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunGlow * pow(sunAmt, 14.0) * 0.22;
        col += uSunGlow * pow(sunAmt, 96.0) * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Procedural generator for one modular Z-chunk of the brutalist megastructure.
 * Returns normalized instance lists with deterministic density thresholds so
 * the Density slider scales structural layering cleanly with zero popping.
 */
function buildChunkData(chunkIndex) {
  const rng = createRng(hashChunk(chunkIndex, 101));
  const zCenter = chunkIndex * CHUNK_LENGTH;

  const monoliths = [];
  const cantilevers = [];
  const columns = [];
  const stairs = [];
  const decks = [];

  const pushIfSpace = (arr, limit, item) => {
    if (arr.length < limit) arr.push(item);
  };

  // Concrete tonal palette (subtle mineral limestone / Portland grey values)
  const concreteShade = (base = 0.72, spread = 0.14) => {
    const v = base + (rng() - 0.5) * spread;
    const warm = (rng() - 0.5) * 0.025;
    return [
      THREE.MathUtils.clamp(v + warm, 0.34, 0.96),
      THREE.MathUtils.clamp(v + warm * 0.3, 0.34, 0.96),
      THREE.MathUtils.clamp(v - warm * 0.8, 0.34, 0.96),
    ];
  };

  // ── 1. LOWER VIADUCT / ABYSSAL DATUM DECKS ───────────────────────
  for (const side of [-1, 1]) {
    const deckY = -7.5 + (rng() - 0.5) * 2.4;
    const deckW = 14 + rng() * 14;
    const deckX = side * (12.5 + deckW * 0.5);
    pushIfSpace(decks, MAX_DECKS_PER_CHUNK, {
      pos: [deckX, deckY, zCenter],
      scale: [deckW, 2.2, CHUNK_LENGTH + 0.6],
      rot: [0, 0, 0],
      color: concreteShade(0.62, 0.1),
      threshold: 0.0,
    });

    // Edge parapet wall along the viaduct chasm
    pushIfSpace(decks, MAX_DECKS_PER_CHUNK, {
      pos: [side * 12.6, deckY + 1.85, zCenter],
      scale: [1.1, 1.8, CHUNK_LENGTH + 0.4],
      rot: [0, 0, 0],
      color: concreteShade(0.74, 0.1),
      threshold: 0.1,
    });

    // Deep sunken cross-viaduct spine in the chasm below
    if (rng() > 0.35) {
      pushIfSpace(decks, MAX_DECKS_PER_CHUNK, {
        pos: [side * (3.2 + rng() * 3.5), -16 - rng() * 10, zCenter + (rng() - 0.5) * 14],
        scale: [3.2 + rng() * 3.5, 2.4, CHUNK_LENGTH * 0.95],
        rot: [0, 0, 0],
        color: concreteShade(0.52, 0.1),
        threshold: 0.28,
      });
    }
  }

  // ── 2. MONOLITHS (Primary Shear Walls, Stepped Brutalist Towers) ─
  for (const side of [-1, 1]) {
    const primaryCount = 3;
    for (let i = 0; i < primaryCount; i++) {
      const zLocal = (i - 1) * (CHUNK_LENGTH / primaryCount) + (rng() - 0.5) * 4.5;
      const z = zCenter + zLocal;
      const w = 8 + rng() * 11;
      const d = 7 + rng() * 11;
      const h = 44 + rng() * 58;
      const canyonOffset = 14.5 + rng() * 6.5;
      const x = side * (canyonOffset + w * 0.5);
      const baseY = -28;
      const threshold = i === 1 ? 0.0 : 0.14 + rng() * 0.36;

      // Primary monolith core
      pushIfSpace(monoliths, MAX_MONOLITHS_PER_CHUNK, {
        pos: [x, baseY + h * 0.5, z],
        scale: [w, h, d],
        rot: [0, 0, 0],
        color: concreteShade(0.73, 0.14),
        threshold,
      });

      // Brutalist stepped crown / upper setback volume
      if (rng() > 0.3) {
        const crownW = w * (0.58 + rng() * 0.32);
        const crownD = d * (0.58 + rng() * 0.32);
        const crownH = 10 + rng() * 20;
        const shiftX = -side * (w * 0.14);
        pushIfSpace(monoliths, MAX_MONOLITHS_PER_CHUNK, {
          pos: [x + shiftX, baseY + h + crownH * 0.5 - 1.5, z],
          scale: [crownW, crownH, crownD],
          rot: [0, 0, 0],
          color: concreteShade(0.8, 0.12),
          threshold: Math.min(0.95, threshold + 0.18),
        });
      }

      // Recessed vertical shadow-slot fin / buttress shear wall
      if (rng() > 0.35) {
        const finW = 2.2 + rng() * 2.4;
        const finH = h * (0.55 + rng() * 0.35);
        pushIfSpace(monoliths, MAX_MONOLITHS_PER_CHUNK, {
          pos: [side * (canyonOffset - finW * 0.3), baseY + finH * 0.5 + 8, z + (rng() - 0.5) * d * 0.5],
          scale: [finW, finH, 2.0 + rng() * 2.6],
          rot: [0, 0, 0],
          color: concreteShade(0.66, 0.12),
          threshold: 0.25 + rng() * 0.45,
        });
      }

      // ── 3. CANTILEVERS (Kragarme) projecting boldly from monoliths ─
      const cantileverLevels = 1 + Math.floor(rng() * 3);
      for (let k = 0; k < cantileverLevels; k++) {
        const cantY = 4 + k * (9 + rng() * 6) + rng() * 7;
        // Keep central flight corridor clear around Y=7..15, X=[-9..+9]
        const inFlightBand = cantY > 5.5 && cantY < 17.5;
        const reach = inFlightBand
          ? 4.5 + rng() * 4.2
          : 8.5 + rng() * 14.0;
        const cantThickness = 2.1 + rng() * 3.4;
        const cantDepth = 3.2 + rng() * 6.5;
        const cantX = side * (canyonOffset + 2.5 - reach * 0.5);
        const cantThresh = k === 0 ? 0.08 + rng() * 0.24 : 0.32 + rng() * 0.56;

        pushIfSpace(cantilevers, MAX_CANTILEVERS_PER_CHUNK, {
          pos: [cantX, cantY, z + (rng() - 0.5) * 4],
          scale: [reach, cantThickness, cantDepth],
          rot: [0, 0, 0],
          color: concreteShade(0.78, 0.12),
          threshold: cantThresh,
        });

        // Bold top parapet / coffer lip on the cantilever
        if (rng() > 0.42) {
          pushIfSpace(cantilevers, MAX_CANTILEVERS_PER_CHUNK, {
            pos: [cantX - side * (reach * 0.44), cantY + cantThickness * 0.5 + 0.75, z],
            scale: [1.1, 1.5, cantDepth + 0.3],
            rot: [0, 0, 0],
            color: concreteShade(0.84, 0.1),
            threshold: Math.min(0.95, cantThresh + 0.16),
          });
        }

        // Angled raking concrete strut bracing the cantilever underside
        if (reach > 6.5 && rng() > 0.32) {
          const strutLen = 8.5 + rng() * 6.5;
          const tilt = side * (0.34 + rng() * 0.16);
          pushIfSpace(columns, MAX_COLUMNS_PER_CHUNK, {
            pos: [side * (canyonOffset - reach * 0.22), cantY - cantThickness * 0.5 - strutLen * 0.42, z],
            scale: [1.25, strutLen, 1.55],
            rot: [0, 0, tilt],
            color: concreteShade(0.68, 0.12),
            threshold: Math.min(0.94, cantThresh + 0.12),
          });
        }
      }
    }

    // Distant second-row monolithic skyline (builds immense megastructure scale in fog)
    for (let b = 0; b < 3; b++) {
      const bz = zCenter + (b - 1) * 12 + (rng() - 0.5) * 6;
      const bw = 14 + rng() * 20;
      const bd = 12 + rng() * 18;
      const bh = 68 + rng() * 78;
      const bx = side * (36 + rng() * 34);
      pushIfSpace(monoliths, MAX_MONOLITHS_PER_CHUNK, {
        pos: [bx, -32 + bh * 0.5, bz],
        scale: [bw, bh, bd],
        rot: [0, 0, 0],
        color: concreteShade(0.65, 0.12),
        threshold: 0.12 + rng() * 0.65,
      });
    }

    // ── 4. STÜTZEN (Colonnades of Heavy Pilotis & Abyssal Piers) ────
    const colCount = 6;
    for (let c = 0; c < colCount; c++) {
      const cz = zCenter - CHUNK_LENGTH * 0.5 + (c + 0.5) * (CHUNK_LENGTH / colCount);
      const cx = side * (13.2 + (c % 2) * 1.4);
      const colH = 26 + rng() * 26;
      const colW = 1.25 + rng() * 1.1;
      const colD = 1.25 + rng() * 1.3;
      const colThresh = c % 2 === 0 ? 0.05 + rng() * 0.2 : 0.3 + rng() * 0.55;

      pushIfSpace(columns, MAX_COLUMNS_PER_CHUNK, {
        pos: [cx, -24 + colH * 0.5, cz],
        scale: [colW, colH, colD],
        rot: [0, 0, 0],
        color: concreteShade(0.71, 0.12),
        threshold: colThresh,
      });

      // Secondary outer tall pilotis extending downward into the misty void
      if (c % 2 === 0) {
        pushIfSpace(columns, MAX_COLUMNS_PER_CHUNK, {
          pos: [side * (21 + rng() * 5), -32, cz],
          scale: [2.2, 54, 2.2],
          rot: [0, 0, 0],
          color: concreteShade(0.58, 0.1),
          threshold: 0.2 + rng() * 0.5,
        });
      }
    }

    // ── 5. TREPPEN (Monumental Brutalist Staircases) ───────────────
    // Cascading concrete stair flights along side galleries & monolith faces
    const stairSlots = 3;
    for (let s = 0; s < stairSlots; s++) {
      const sz = zCenter + (s - 1) * 11.5 + (rng() - 0.5) * 3;
      const tier = s % 2 === 0 ? -6.4 : 4.2 + rng() * 10;
      const sx = side * (13.4 + rng() * 3.8);
      const stairWidth = 2.6 + rng() * 1.8;
      const stairRise = 6.2 + rng() * 5.2;
      const stairRun = 8.5 + rng() * 5.5;
      // Alternate longitudinal and transverse stair orientations
      const dirChoice = rng();
      let yaw = 0;
      if (dirChoice < 0.42) {
        yaw = 0; // climbing forward along -Z
      } else if (dirChoice < 0.84) {
        yaw = Math.PI; // climbing backward along +Z
      } else {
        yaw = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5; // jutting inward from monolith
      }

      pushIfSpace(stairs, MAX_STAIRS_PER_CHUNK, {
        pos: [sx, tier, sz],
        scale: [stairWidth, stairRise, stairRun],
        rot: [0, yaw, 0],
        color: concreteShade(0.81, 0.1),
        threshold: s === 0 ? 0.08 : 0.28 + rng() * 0.58,
      });

      // Landing slab at top of staircase for authentic tectonic grounding
      pushIfSpace(decks, MAX_DECKS_PER_CHUNK, {
        pos: [sx, tier + stairRise - 0.45, sz + (yaw === 0 ? -stairRun * 0.55 : yaw === Math.PI ? stairRun * 0.55 : 0)],
        scale: [stairWidth + 1.6, 0.9, 3.6],
        rot: [0, 0, 0],
        color: concreteShade(0.75, 0.08),
        threshold: s === 0 ? 0.08 : 0.28 + rng() * 0.58,
      });
    }
  }

  // ── 6. MONUMENTAL OVERHEAD SKYBRIDGES & PORTAL LINTELS ───────────
  // Dramatic spanning concrete beams overhead (Y = 20..44) slicing the sunlight
  const bridgeCount = rng() > 0.22 ? (rng() > 0.55 ? 2 : 1) : 0;
  for (let b = 0; b < bridgeCount; b++) {
    const by = 21 + b * 11 + rng() * 8;
    const bz = zCenter + (b === 0 ? -5 : 9) + (rng() - 0.5) * 6;
    const bh = 2.6 + rng() * 4.2;
    const bd = 3.4 + rng() * 6.2;
    const span = 34 + rng() * 14;
    const bThresh = b === 0 ? 0.05 : 0.45;

    pushIfSpace(cantilevers, MAX_CANTILEVERS_PER_CHUNK, {
      pos: [(rng() - 0.5) * 4, by, bz],
      scale: [span, bh, bd],
      rot: [0, 0, 0],
      color: concreteShade(0.76, 0.1),
      threshold: bThresh,
    });

    // Dramatic suspended concrete staircase descending beneath selected skybridges
    if (b === 0 && rng() > 0.48) {
      const side = rng() > 0.5 ? 1 : -1;
      pushIfSpace(stairs, MAX_STAIRS_PER_CHUNK, {
        pos: [side * 9.8, by - 9.2, bz + bd * 0.55],
        scale: [2.8, 8.6, 10.5],
        rot: [0, side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, 0],
        color: concreteShade(0.82, 0.08),
        threshold: 0.34,
      });
    }
  }

  // Low chasm cross-struts far below flight path (Y = -12..-22)
  if (rng() > 0.28) {
    pushIfSpace(cantilevers, MAX_CANTILEVERS_PER_CHUNK, {
      pos: [0, -13.5 - rng() * 7, zCenter + (rng() - 0.5) * 14],
      scale: [30, 2.2 + rng() * 1.8, 3.2 + rng() * 3.5],
      rot: [0, 0, 0],
      color: concreteShade(0.56, 0.1),
      threshold: 0.22,
    });
  }

  return { monoliths, cantilevers, columns, stairs, decks };
}

export const scene01 = {
  id: '01',
  title: 'BRUTALISMUS-MEGASTRUKTUR',
  controls: [
    {
      key: 'density',
      label: 'DICHTE',
      min: 0.2,
      max: 1.0,
      step: 0.01,
      defaultValue: 0.78,
      format: (v) => `${Math.round(v * 100)}%`,
    },
    {
      key: 'sunAngle',
      label: 'SONNENWINKEL',
      min: 8,
      max: 78,
      step: 1,
      defaultValue: 28,
      format: (v) => `${Math.round(v)}°`,
    },
    {
      key: 'cameraSpeed',
      label: 'KAMERA',
      min: 0.0,
      max: 2.5,
      step: 0.05,
      defaultValue: 0.55,
      format: (v) => `${v.toFixed(2)}×`,
    },
  ],

  create() {
    let scene = null;
    let camera = null;
    let rendererRef = null;

    let sunLight = null;
    let rimLight = null;
    let hemiLight = null;
    let skyDome = null;

    let concreteTextures = null;
    let concreteMaterial = null;
    let stairMaterial = null;

    let boxGeo = null;
    let stairGeo = null;

    let instanced = null; // { monoliths, cantilevers, columns, stairs, decks }
    let chunkSlots = []; // Array of { chunkIndex, data }
    let leadingChunkIndex = 0;

    // Camera flight & subtle mouse parallax state
    let flightZ = 0;
    let swayPhase = 0;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;

    // Reusable scratch objects (zero per-frame allocations)
    const dummy = new THREE.Object3D();
    const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    const tmpColor = new THREE.Color();
    const sunDir = new THREE.Vector3();
    const sunAnchor = new THREE.Vector3();
    const lightRight = new THREE.Vector3();
    const lightUp = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);

    let currentParams = {
      density: 0.78,
      sunAngle: 28,
      cameraSpeed: 0.55,
    };

    function createInstancedPool(geometry, material, capacity) {
      const mesh = new THREE.InstancedMesh(geometry, material, capacity);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false; // Endless streaming chunks manage visibility via fog & recycling

      for (let i = 0; i < capacity; i++) {
        mesh.setMatrixAt(i, zeroMatrix);
        mesh.setColorAt(i, tmpColor.setRGB(0.75, 0.75, 0.74));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      return mesh;
    }

    function writePoolSlice(mesh, slotIndex, perChunkMax, items, density) {
      const base = slotIndex * perChunkMax;
      for (let i = 0; i < perChunkMax; i++) {
        const idx = base + i;
        const item = items[i];
        if (!item || item.threshold > density) {
          mesh.setMatrixAt(idx, zeroMatrix);
        } else {
          dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
          dummy.rotation.set(item.rot[0], item.rot[1], item.rot[2]);
          dummy.scale.set(item.scale[0], item.scale[1], item.scale[2]);
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);
          tmpColor.setRGB(item.color[0], item.color[1], item.color[2]);
          mesh.setColorAt(idx, tmpColor);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    function uploadChunkSlot(slotIndex) {
      const slot = chunkSlots[slotIndex];
      const density = currentParams.density;
      writePoolSlice(instanced.monoliths, slotIndex, MAX_MONOLITHS_PER_CHUNK, slot.data.monoliths, density);
      writePoolSlice(instanced.cantilevers, slotIndex, MAX_CANTILEVERS_PER_CHUNK, slot.data.cantilevers, density);
      writePoolSlice(instanced.columns, slotIndex, MAX_COLUMNS_PER_CHUNK, slot.data.columns, density);
      writePoolSlice(instanced.stairs, slotIndex, MAX_STAIRS_PER_CHUNK, slot.data.stairs, density);
      writePoolSlice(instanced.decks, slotIndex, MAX_DECKS_PER_CHUNK, slot.data.decks, density);
    }

    function uploadAllChunks() {
      for (let s = 0; s < NUM_CHUNKS; s++) {
        uploadChunkSlot(s);
      }
    }

    function updateAtmosphereAndSun() {
      const angleDeg = currentParams.sunAngle;
      const density = currentParams.density;

      const elev = THREE.MathUtils.degToRad(angleDeg);
      // Azimuth sweeps subtly as elevation rises so hard light slashes diagonally across the canyon
      const azim = THREE.MathUtils.degToRad(34 + (angleDeg - 8) * 0.42);

      const cosE = Math.cos(elev);
      sunDir.set(
        Math.sin(azim) * cosE,
        Math.sin(elev),
        Math.cos(azim) * cosE * 0.72
      ).normalize();

      // Normalized elevation [0..1] drives color temperature & atmospheric mist luminosity
      const t = THREE.MathUtils.clamp((angleDeg - 8) / 70, 0, 1);

      const lowSunColor = new THREE.Color(0xffdfba);
      const highSunColor = new THREE.Color(0xfffaf0);
      sunLight.color.lerpColors(lowSunColor, highSunColor, Math.pow(t, 0.7));
      sunLight.intensity = THREE.MathUtils.lerp(3.1, 4.1, Math.pow(t, 0.6));

      // Dense mineral-grey architectural fog harmonized with sun angle & density
      const lowFog = new THREE.Color(0x8c8d8b);
      const highFog = new THREE.Color(0xb6bab8);
      const fogColor = lowFog.clone().lerp(highFog, Math.pow(t, 0.65));

      scene.background.copy(fogColor);
      scene.fog.color.copy(fogColor);
      scene.fog.density = THREE.MathUtils.lerp(0.0082, 0.0138, (density - 0.2) / 0.8);

      // Update sky dome gradient to lock seamlessly into the fog horizon
      if (skyDome) {
        const u = skyDome.material.uniforms;
        u.uHorizonColor.value.copy(fogColor);
        u.uTopColor.value.copy(fogColor).multiplyScalar(0.72);
        u.uBottomColor.value.copy(fogColor).multiplyScalar(0.48);
        u.uSunDir.value.copy(sunDir);
        u.uSunGlow.value.copy(sunLight.color);
      }

      hemiLight.color.copy(fogColor).lerp(new THREE.Color(0xdce2e6), 0.35);
      hemiLight.groundColor.setHex(0x282b2e);
      hemiLight.intensity = THREE.MathUtils.lerp(0.55, 0.72, t);

      rimLight.position.set(-sunDir.x * 80, 35, -sunDir.z * 80);
    }

    function updateShadowAnchor() {
      // Anchor shadow frustum 42 units ahead of camera, snapped to exact texel grid
      // in light space to eliminate shadow-edge shimmer during continuous flight.
      const frustumSize = 190;
      const mapSize = sunLight.shadow.mapSize.width;
      const texelSize = frustumSize / mapSize;

      sunAnchor.set(camera.position.x * 0.4, 8, camera.position.z - 46);

      lightRight.crossVectors(worldUp, sunDir).normalize();
      lightUp.crossVectors(sunDir, lightRight).normalize();

      const projR = Math.floor(sunAnchor.dot(lightRight) / texelSize) * texelSize;
      const projU = Math.floor(sunAnchor.dot(lightUp) / texelSize) * texelSize;
      const projD = sunAnchor.dot(sunDir);

      sunAnchor
        .set(0, 0, 0)
        .addScaledVector(lightRight, projR)
        .addScaledVector(lightUp, projU)
        .addScaledVector(sunDir, projD);

      sunLight.target.position.copy(sunAnchor);
      sunLight.position.copy(sunAnchor).addScaledVector(sunDir, 155);
      sunLight.target.updateMatrixWorld();
    }

    function onPointerMove(e) {
      pointerTargetX = ((e.clientX - viewport.getBoundingClientRect().left) / viewport.clientWidth - 0.5) * 2;
      pointerTargetY = ((e.clientY - viewport.getBoundingClientRect().top) / viewport.clientHeight - 0.5) * 2;
    }

    return {
      get scene() {
        return scene;
      },
      get camera() {
        return camera;
      },

      init({ renderer, width, height, params }) {
        rendererRef = renderer;
        currentParams = { ...currentParams, ...params };

        // Enforce PCFSoftShadowMap and ACES filmic rolloff
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.04;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0xa2a6a4);
        scene.fog = new THREE.FogExp2(0xa2a6a4, 0.0118);

        camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 520);
        flightZ = 0;
        swayPhase = 0;
        camera.position.set(0, 10.2, 0);

        // Procedural Béton Brut concrete materials
        concreteTextures = createConcreteTextures();

        concreteMaterial = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: concreteTextures.map,
          bumpMap: concreteTextures.bumpMap,
          bumpScale: 0.16,
          roughnessMap: concreteTextures.roughnessMap,
          roughness: 0.92,
          metalness: 0.04,
        });

        stairMaterial = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: concreteTextures.map,
          bumpMap: concreteTextures.bumpMap,
          bumpScale: 0.11,
          roughnessMap: concreteTextures.roughnessMap,
          roughness: 0.88,
          metalness: 0.05,
        });

        // Geometries
        boxGeo = new THREE.BoxGeometry(1, 1, 1);
        stairGeo = createStaircaseGeometry(16);

        // InstancedMesh pools for all megastructure archetypes
        instanced = {
          monoliths: createInstancedPool(boxGeo, concreteMaterial, NUM_CHUNKS * MAX_MONOLITHS_PER_CHUNK),
          cantilevers: createInstancedPool(boxGeo, concreteMaterial, NUM_CHUNKS * MAX_CANTILEVERS_PER_CHUNK),
          columns: createInstancedPool(boxGeo, concreteMaterial, NUM_CHUNKS * MAX_COLUMNS_PER_CHUNK),
          stairs: createInstancedPool(stairGeo, stairMaterial, NUM_CHUNKS * MAX_STAIRS_PER_CHUNK),
          decks: createInstancedPool(boxGeo, concreteMaterial, NUM_CHUNKS * MAX_DECKS_PER_CHUNK),
        };

        scene.add(
          instanced.monoliths,
          instanced.cantilevers,
          instanced.columns,
          instanced.stairs,
          instanced.decks
        );

        // Populate initial endless corridor chunks: [+2, +1, 0, -1, ..., -7]
        chunkSlots = [];
        for (let s = 0; s < NUM_CHUNKS; s++) {
          const chunkIndex = CHUNKS_BEHIND - s;
          chunkSlots.push({
            chunkIndex,
            data: buildChunkData(chunkIndex),
          });
        }
        leadingChunkIndex = CHUNKS_BEHIND - (NUM_CHUNKS - 1);
        uploadAllChunks();

        // Sky haze dome
        skyDome = createSkyDome();
        scene.add(skyDome);

        // Hard directional sunlight + soft shadows (PCFSoftShadowMap)
        sunLight = new THREE.DirectionalLight(0xfff0d8, 3.6);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(2048, 2048);
        sunLight.shadow.camera.near = 20;
        sunLight.shadow.camera.far = 360;
        const halfF = 95;
        sunLight.shadow.camera.left = -halfF;
        sunLight.shadow.camera.right = halfF;
        sunLight.shadow.camera.top = halfF;
        sunLight.shadow.camera.bottom = -halfF;
        sunLight.shadow.bias = -0.00035;
        sunLight.shadow.normalBias = 0.06;
        sunLight.shadow.radius = 2.4;
        scene.add(sunLight);
        scene.add(sunLight.target);

        // Subtle misty atmospheric hemisphere fill
        hemiLight = new THREE.HemisphereLight(0xc8cfd4, 0x26282b, 0.62);
        scene.add(hemiLight);

        // Restrained cool architectural bounce light on shadow faces
        rimLight = new THREE.DirectionalLight(0x9fb0bd, 0.34);
        scene.add(rimLight);

        updateAtmosphereAndSun();
        updateShadowAnchor();

        window.addEventListener('pointermove', onPointerMove, { passive: true });
      },

      setParam(key, value) {
        currentParams[key] = value;
        if (key === 'density') {
          uploadAllChunks();
          updateAtmosphereAndSun();
        } else if (key === 'sunAngle') {
          updateAtmosphereAndSun();
          updateShadowAnchor();
        }
      },

      update(dt) {
        if (!scene || !camera) return;

        const speed = currentParams.cameraSpeed;

        // Smooth continuous forward camera flight along -Z
        flightZ -= dt * 7.5 * speed;
        swayPhase += dt * (0.22 + speed * 0.28);

        // Smooth damped mouse parallax
        pointerX += (pointerTargetX - pointerX) * Math.min(1, dt * 3.0);
        pointerY += (pointerTargetY - pointerY) * Math.min(1, dt * 3.0);

        const camX = Math.sin(swayPhase * 0.55) * 2.35 + pointerX * 1.6;
        const camY = 10.2 + Math.sin(swayPhase * 0.37 + 0.9) * 1.95 - pointerY * 1.1;

        camera.position.set(camX, camY, flightZ);

        // Stately cinematic gaze slightly ahead & subtly drifting toward upper cantilevers
        const lookX = Math.sin(swayPhase * 0.42 + 0.5) * 2.1 + pointerX * 4.2;
        const lookY = 11.4 + Math.cos(swayPhase * 0.31) * 2.6 - pointerY * 3.2;
        camera.lookAt(lookX, lookY, flightZ - 58);

        // Keep sky dome centered on camera
        if (skyDome) {
          skyDome.position.copy(camera.position);
        }

        // Recycle any chunk that has fallen far behind the camera to the front horizon
        const rearCutoff = flightZ + CHUNK_LENGTH * (CHUNKS_BEHIND + 0.6);
        for (let s = 0; s < NUM_CHUNKS; s++) {
          const slot = chunkSlots[s];
          const chunkZ = slot.chunkIndex * CHUNK_LENGTH;
          if (chunkZ > rearCutoff) {
            leadingChunkIndex -= 1;
            slot.chunkIndex = leadingChunkIndex;
            slot.data = buildChunkData(leadingChunkIndex);
            uploadChunkSlot(s);
          }
        }

        // Keep texel-snapped shadow frustum tracking the advancing camera
        updateShadowAnchor();
      },

      resize(width, height) {
        if (!camera) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      },

      dispose() {
        window.removeEventListener('pointermove', onPointerMove);

        if (instanced) {
          for (const mesh of Object.values(instanced)) {
            if (scene) scene.remove(mesh);
            mesh.dispose();
          }
          instanced = null;
        }

        if (skyDome) {
          if (scene) scene.remove(skyDome);
          skyDome.geometry.dispose();
          skyDome.material.dispose();
          skyDome = null;
        }

        if (sunLight) {
          if (sunLight.shadow?.map) sunLight.shadow.map.dispose();
          if (scene) {
            scene.remove(sunLight.target);
            scene.remove(sunLight);
          }
          sunLight = null;
        }

        if (hemiLight) {
          if (scene) scene.remove(hemiLight);
          hemiLight = null;
        }

        if (rimLight) {
          if (scene) scene.remove(rimLight);
          rimLight = null;
        }

        if (boxGeo) {
          boxGeo.dispose();
          boxGeo = null;
        }

        if (stairGeo) {
          stairGeo.dispose();
          stairGeo = null;
        }

        if (concreteMaterial) {
          concreteMaterial.dispose();
          concreteMaterial = null;
        }

        if (stairMaterial) {
          stairMaterial.dispose();
          stairMaterial = null;
        }

        if (concreteTextures) {
          concreteTextures.map.dispose();
          concreteTextures.bumpMap.dispose();
          concreteTextures.roughnessMap.dispose();
          concreteTextures = null;
        }

        chunkSlots = [];
        scene = null;
        camera = null;
        rendererRef = null;
      },
    };
  },
};
