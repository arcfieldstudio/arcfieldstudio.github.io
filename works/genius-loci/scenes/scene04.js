const viewport = document.getElementById('stage');
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * Scene 04 — Tadao-Ando-Lichtraum
 * Minimalist architectural Sichtbeton (béton brut) sanctuary inspired by
 * Tadao Ando's Church of the Light, Chichu Art Museum, and Koshino House.
 *
 * Focus: 100% real-time lighting mood, razor-sharp volumetric light shafts,
 * soft architectural shadows (PCFSoftShadowMap), procedural 180x90 cm formwork
 * concrete with P-Con tie-rod holes, reflective dark water strip, and a single
 * solar clock slider (06:00–20:00) driving azimuth, elevation, color temperature
 * (cold morning blue -> neutral zenith white -> warm amber evening), sky dome,
 * and dynamic interior radiosity bounce light.
 */

// Room interior clear dimensions (aligned to Ando's 1.80m x 0.90m formwork grid)
const ROOM = {
  xMin: -5.7,
  xMax: 5.7,
  yMin: 0.0,
  yMax: 8.1,
  zMin: -9.0,
  zMax: 9.0,
};

// Format decimal hours (6.0 .. 20.0) as "HH:MM UHR"
function formatSunTime(hours) {
  const clamped = Math.max(6, Math.min(20, Number(hours) || 9.5));
  const totalMinutes = Math.round(clamped * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} UHR`;
}

// Deterministic Mulberry32 PRNG for reproducible concrete mineral grain & dust
function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates authentic Tadao Ando Sichtbeton (180x90 cm formwork panel) textures:
 * - Crisp panel perimeter seam
 * - 6 recessed circular P-Con tie-rod cone holes (3x2 grid)
 * - Silky mineral hydration mottling & micro-pores
 * Returns { map, bumpMap, roughnessMap }
 */
function createAndoConcreteTextures() {
  const w = 1024;
  const h = 512;
  const rng = createRng(40418090);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');

  // Base darker architectural mineral Sichtbeton midtone (#969590) for high-contrast sunlit blades
  cCtx.fillStyle = '#969590';
  cCtx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#828282';
  bCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#e2e2e2'; // ~0.885 matte mineral concrete baseline (effective 0.84–0.92)
  rCtx.fillRect(0, 0, w, h);

  // Broad soft hydration clouds (velvety tonal variation across the formwork sheet)
  for (let i = 0; i < 72; i++) {
    const cx = rng() * w;
    const cy = rng() * h;
    const rad = 55 + rng() * 195;
    const light = rng() > 0.48;
    const alpha = 0.032 + rng() * 0.052;

    const grad = cCtx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
    grad.addColorStop(0, light ? `rgba(192,190,184,${alpha})` : `rgba(88,88,84,${alpha})`);
    grad.addColorStop(1, 'rgba(150,149,144,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    const rGrad = rCtx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    const rVal = light ? 214 : 242;
    rGrad.addColorStop(0, `rgba(${rVal},${rVal},${rVal},0.18)`);
    rGrad.addColorStop(1, 'rgba(226,226,226,0)');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  // Faint horizontal formwork wood-sheen micro-streaks
  for (let i = 0; i < 150; i++) {
    const y = rng() * h;
    const thickness = 1 + rng() * 3.5;
    const alpha = 0.016 + rng() * 0.026;
    cCtx.fillStyle = rng() > 0.5 ? `rgba(216,214,208,${alpha})` : `rgba(68,68,64,${alpha})`;
    cCtx.fillRect(0, y, w, thickness);
  }

  // Fine mineral grain & subtle cast-concrete air-bubble micro-pores
  const cImg = cCtx.getImageData(0, 0, w, h);
  const bImg = bCtx.getImageData(0, 0, w, h);
  const rImg = rCtx.getImageData(0, 0, w, h);
  const cd = cImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  for (let i = 0; i < cd.length; i += 4) {
    const n = (rng() - 0.5) * 13;
    cd[i] = Math.max(0, Math.min(255, cd[i] + n));
    cd[i + 1] = Math.max(0, Math.min(255, cd[i + 1] + n));
    cd[i + 2] = Math.max(0, Math.min(255, cd[i + 2] + n * 0.96));

    const bn = (rng() - 0.5) * 20;
    const bv = Math.max(0, Math.min(255, bd[i] + bn));
    bd[i] = bd[i + 1] = bd[i + 2] = bv;

    const rn = (rng() - 0.5) * 14;
    const rv = Math.max(208, Math.min(250, rd[i] + rn));
    rd[i] = rd[i + 1] = rd[i + 2] = rv;
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Tiny scattered mineral air-void pinholes
  for (let i = 0; i < 480; i++) {
    const px = rng() * w;
    const py = rng() * h;
    const pr = 0.6 + rng() * 1.45;
    cCtx.fillStyle = `rgba(54,54,52,${0.16 + rng() * 0.26})`;
    cCtx.beginPath();
    cCtx.arc(px, py, pr, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = 'rgba(28,28,28,0.65)';
    bCtx.beginPath();
    bCtx.arc(px, py, pr, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Crisp perimeter formwork panel seams (180x90 cm sheet boundary)
  const drawSeam = (ctx, color, lineWidth, offset = 0) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.strokeRect(offset, offset, w - offset * 2, h - offset * 2);
  };
  // Soft inner bevel highlight & dark recessed shadow groove
  drawSeam(cCtx, 'rgba(196,195,189,0.32)', 4, 3);
  drawSeam(cCtx, 'rgba(48,48,45,0.85)', 3.4, 0.5);
  drawSeam(bCtx, 'rgba(10,10,10,0.96)', 4.6, 0.5);
  drawSeam(bCtx, 'rgba(182,182,182,0.5)', 2, 3.5);
  drawSeam(rCtx, 'rgba(252,252,252,0.92)', 5, 1);

  // Subtle top lip moisture darkening along horizontal joint
  cCtx.fillStyle = 'rgba(74,74,70,0.11)';
  cCtx.fillRect(0, 0, w, 7);

  // Iconic 6 P-Con Tie-Rod Cone Holes (strict 3x2 Japanese kompan spacing)
  const uPositions = [1 / 6, 3 / 6, 5 / 6];
  const vPositions = [0.25, 0.75];
  const coneRadius = 11.5;

  for (const u of uPositions) {
    for (const v of vPositions) {
      const cx = u * w;
      const cy = v * h;

      // Subtle outer mortar ring
      cCtx.fillStyle = 'rgba(102,101,96,0.42)';
      cCtx.beginPath();
      cCtx.arc(cx, cy, coneRadius + 2.5, 0, Math.PI * 2);
      cCtx.fill();

      // Recessed chamfered cone gradient (darker top rim, lighter lower rim)
      const coneGrad = cCtx.createRadialGradient(
        cx + 1.5,
        cy + 2.2,
        coneRadius * 0.12,
        cx,
        cy,
        coneRadius
      );
      coneGrad.addColorStop(0.0, '#504f4b');
      coneGrad.addColorStop(0.55, '#6a6964');
      coneGrad.addColorStop(0.84, '#41413e');
      coneGrad.addColorStop(1.0, '#807f7a');
      cCtx.fillStyle = coneGrad;
      cCtx.beginPath();
      cCtx.arc(cx, cy, coneRadius, 0, Math.PI * 2);
      cCtx.fill();

      // Inner recessed P-Con mortar plug dot
      cCtx.fillStyle = '#3b3b38';
      cCtx.beginPath();
      cCtx.arc(cx, cy, coneRadius * 0.42, 0, Math.PI * 2);
      cCtx.fill();

      // Subtle lower lip catchlight
      cCtx.strokeStyle = 'rgba(196,194,188,0.34)';
      cCtx.lineWidth = 1.4;
      cCtx.beginPath();
      cCtx.arc(cx, cy, coneRadius + 0.8, 0.25 * Math.PI, 0.85 * Math.PI);
      cCtx.stroke();

      // Deep cone depression in bump map
      const bGrad = bCtx.createRadialGradient(cx, cy, coneRadius * 0.15, cx, cy, coneRadius + 1.5);
      bGrad.addColorStop(0.0, '#080808');
      bGrad.addColorStop(0.5, '#1c1c1c');
      bGrad.addColorStop(0.85, '#525252');
      bGrad.addColorStop(1.0, '#848484');
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.arc(cx, cy, coneRadius + 1.5, 0, Math.PI * 2);
      bCtx.fill();

      // Matte interior in roughness map
      rCtx.fillStyle = '#f5f5f5';
      rCtx.beginPath();
      rCtx.arc(cx, cy, coneRadius, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  const configureTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configureTex(colorCanvas, true),
    bumpMap: configureTex(bumpCanvas, false),
    roughnessMap: configureTex(roughCanvas, false),
  };
}

/**
 * Generates smooth troweled architectural concrete floor textures (1.80 x 1.80 m tiles)
 * with subtle sheen variation and clean saw-cut expansion joints.
 */
function createTroweledFloorTextures() {
  const size = 512;
  const rng = createRng(9091818);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  cCtx.fillStyle = '#686a6b';
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#747474'; // ~0.45 honed troweled concrete (effective 0.36–0.54)
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Soft trowel sweeps & honed mineral polish patches
  for (let i = 0; i < 82; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 36 + rng() * 124;
    const bright = rng() > 0.48;
    const a = 0.032 + rng() * 0.048;

    const grad = cCtx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    grad.addColorStop(0, bright ? `rgba(148,150,150,${a})` : `rgba(58,60,62,${a})`);
    grad.addColorStop(1, 'rgba(104,106,107,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    const rGrad = rCtx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    const rv = bright ? 90 : 142;
    rGrad.addColorStop(0, `rgba(${rv},${rv},${rv},0.34)`);
    rGrad.addColorStop(1, 'rgba(116,116,116,0)');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  // Micro mineral grain
  const cImg = cCtx.getImageData(0, 0, size, size);
  const rImg = rCtx.getImageData(0, 0, size, size);
  const cd = cImg.data;
  const rd = rImg.data;
  for (let i = 0; i < cd.length; i += 4) {
    const n = (rng() - 0.5) * 9;
    cd[i] = Math.max(0, Math.min(255, cd[i] + n));
    cd[i + 1] = Math.max(0, Math.min(255, cd[i + 1] + n));
    cd[i + 2] = Math.max(0, Math.min(255, cd[i + 2] + n));
    const rn = (rng() - 0.5) * 14;
    const rv = Math.max(94, Math.min(144, rd[i] + rn));
    rd[i] = rd[i + 1] = rd[i + 2] = rv;
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Clean architectural saw-cut expansion joints (1.80m x 1.80m grid)
  cCtx.strokeStyle = 'rgba(40,42,44,0.72)';
  cCtx.lineWidth = 2.2;
  cCtx.strokeRect(0.5, 0.5, size - 1, size - 1);

  bCtx.strokeStyle = 'rgba(20,20,20,0.88)';
  bCtx.lineWidth = 2.6;
  bCtx.strokeRect(0.5, 0.5, size - 1, size - 1);

  rCtx.strokeStyle = 'rgba(232,232,232,0.86)';
  rCtx.lineWidth = 3.0;
  rCtx.strokeRect(0.5, 0.5, size - 1, size - 1);

  const makeTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: makeTex(colorCanvas, true),
    roughnessMap: makeTex(roughCanvas, false),
    bumpMap: makeTex(bumpCanvas, false),
  };
}

/**
 * Generates a subtle tileable water micro-ripple normal map for the calm reflecting channel.
 */
function createWaterNormalTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const TAU = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Layered seamless sine waves for whisper-calm architectural water
      const dx =
        Math.cos((u * 3 + v * 1) * TAU) * 0.28 +
        Math.cos((u * 5 - v * 2) * TAU) * 0.18 +
        Math.cos((u * 9 + v * 6) * TAU) * 0.1;
      const dy =
        Math.sin((v * 4 - u * 1) * TAU) * 0.28 +
        Math.sin((v * 7 + u * 3) * TAU) * 0.16 +
        Math.sin((v * 11 - u * 5) * TAU) * 0.09;

      const idx = (y * size + x) * 4;
      d[idx] = Math.round((dx * 0.14 + 0.5) * 255);
      d[idx + 1] = Math.round((dy * 0.14 + 0.5) * 255);
      d[idx + 2] = 250;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 9.0);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a world-space UV-projected BoxGeometry spanning [x0,x1] x [y0,y1] x [z0,z1]
 * so Ando's 1.80m x 0.90m formwork grid aligns identically across every wall, pier,
 * louver, and lintel without stretching or seam mismatch.
 */
function createWorldUVBoxGeometry(x0, x1, y0, y1, z0, z1, tileW = 1.8, tileH = 0.9) {
  const w = Math.max(0.001, x1 - x0);
  const h = Math.max(0.001, y1 - y0);
  const d = Math.max(0.001, z1 - z0);
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5;
  const cz = (z0 + z1) * 0.5;

  const geom = new THREE.BoxGeometry(w, h, d);
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + cx;
    const wy = pos.getY(i) + cy;
    const wz = pos.getZ(i) + cz;
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));

    if (nx > 0.5) {
      uv.setXY(i, (wz - ROOM.zMin) / tileW, wy / tileH);
    } else if (ny > 0.5) {
      uv.setXY(i, (wx - ROOM.xMin) / tileW, (wz - ROOM.zMin) / tileW);
    } else {
      uv.setXY(i, (wx - ROOM.xMin) / tileW, wy / tileH);
    }
  }
  uv.needsUpdate = true;
  geom.translate(cx, cy, cz);
  return geom;
}

/**
 * Injects world-space analytical Contact-AO & Corner-AO into a MeshStandardMaterial
 * via onBeforeCompile (Three.js r187 safe chunks). Darkens every wall-floor, wall-ceiling,
 * vertical room corner, altar dais, cantilevered bench, and water-curb contact crease
 * smoothly per-pixel without high-poly mesh subdivision.
 */
function applyAndoContactAO(material, cacheKey = 'ando-contact-ao-v1') {
  material.customProgramCacheKey = () => cacheKey;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vAndoWorldPos;
        varying vec3 vAndoWorldNormal;
        `
      )
      .replace(
        '#include <worldpos_vertex>',
        /* glsl */ `
        #include <worldpos_vertex>
        vec4 andoWp = modelMatrix * vec4( transformed, 1.0 );
        vAndoWorldPos = andoWp.xyz;
        vAndoWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vAndoWorldPos;
        varying vec3 vAndoWorldNormal;

        float andoBoxDist2D(vec2 p, vec2 bMin, vec2 bMax) {
          vec2 q = max(bMin - p, max(p - bMax, vec2(0.0)));
          return length(q);
        }

        float computeAndoContactAO(vec3 p, vec3 n) {
          float ao = 1.0;

          float dXWall = min(abs(p.x - (-5.7)), abs(5.7 - p.x));
          float dZWall = min(abs(p.z - (-9.0)), abs(9.0 - p.z));
          float isVert = 1.0 - smoothstep(0.35, 0.65, abs(n.y));
          float isUp = smoothstep(0.45, 0.75, n.y);
          float isDown = smoothstep(0.45, 0.75, -n.y);

          // 1. Wall-floor contact crease (y -> 0.0, or y -> 0.18 above the altar dais interior)
          float onDaisZone = step(p.x, 3.35) * step(p.z, -5.85);
          float effFloorY = mix(0.0, 0.18, onDaisZone);
          float dFloor = max(p.y - effFloorY, 0.0);
          float wallFloorOcc = exp(-dFloor / 0.24) * 0.56 + exp(-dFloor / 0.68) * 0.20;
          ao *= 1.0 - isVert * clamp(wallFloorOcc, 0.0, 0.72);

          // 2. Wall-ceiling contact crease (y -> 8.1, fading cleanly inside skylight trenches y > 8.12)
          float belowCeilMask = 1.0 - smoothstep(8.08, 8.24, p.y);
          float dCeil = max(8.1 - p.y, 0.0);
          float wallCeilOcc = (exp(-dCeil / 0.22) * 0.46 + exp(-dCeil / 0.58) * 0.18) * belowCeilMask;
          ao *= 1.0 - isVert * clamp(wallCeilOcc, 0.0, 0.60);

          // 3. Vertical interior room corners (|x| -> 5.7 AND |z| -> 9.0)
          float faceAlongZ = smoothstep(0.45, 0.75, abs(n.x)); // left/right walls -> darken near z = +-9.0
          float faceAlongX = smoothstep(0.45, 0.75, abs(n.z)); // altar/rear walls -> darken near x = +-5.7
          float cornerZOcc = exp(-dZWall / 0.24) * 0.44 + exp(-dZWall / 0.68) * 0.16;
          float cornerXOcc = exp(-dXWall / 0.24) * 0.44 + exp(-dXWall / 0.68) * 0.16;
          ao *= 1.0 - faceAlongZ * clamp(cornerZOcc, 0.0, 0.56);
          ao *= 1.0 - faceAlongX * clamp(cornerXOcc, 0.0, 0.56);

          // 4. Horizontal floor perimeter creases along all walls
          float nearFloorLevel = 1.0 - smoothstep(0.04, 0.26, p.y);
          float floorEdgeDist = min(dXWall, dZWall);
          float floorEdgeOcc = exp(-floorEdgeDist / 0.24) * 0.52 + exp(-floorEdgeDist / 0.72) * 0.20;
          // Deepen double-corner pockets on the floor
          float floorCornerBoost = exp(-(dXWall + dZWall) / 0.55) * 0.24;
          ao *= 1.0 - isUp * nearFloorLevel * clamp(floorEdgeOcc + floorCornerBoost, 0.0, 0.76);

          // 5. Ceiling underside perimeter edges (y ~ 8.1)
          float nearCeilLevel = 1.0 - smoothstep(0.05, 0.25, abs(p.y - 8.1));
          float ceilEdgeDist = min(abs(5.7 - p.x), min(abs(9.0 - p.z), abs(p.z - (-9.0))));
          float ceilEdgeOcc = exp(-ceilEdgeDist / 0.30) * 0.42 + exp(-ceilEdgeDist / 0.75) * 0.14;
          ao *= 1.0 - isDown * nearCeilLevel * clamp(ceilEdgeOcc, 0.0, 0.54);

          // 6. Monolithic floor contact creases: cantilevered bench, altar dais step, & basalt basin curb
          float onMainFloor = isUp * (1.0 - smoothstep(0.02, 0.07, p.y));
          if (onMainFloor > 0.001) {
            // Cantilevered concrete bench footprint: x in [-2.25, -1.42], z in [-3.55, 0.75]
            float dBench = andoBoxDist2D(p.xz, vec2(-2.25, -3.55), vec2(-1.42, 0.75));
            float benchUnder = exp(-dBench / 0.18) * 0.68 + exp(-dBench / 0.46) * 0.16;
            ao *= 1.0 - onMainFloor * clamp(benchUnder, 0.0, 0.78);

            // Altar dais riser step contact: x in [-5.7, 3.38], z in [-9.0, -5.82]
            float dDais = andoBoxDist2D(p.xz, vec2(-5.7, -9.0), vec2(3.38, -5.82));
            float daisOcc = exp(-dDais / 0.16) * 0.50 + exp(-dDais / 0.42) * 0.14;
            ao *= 1.0 - onMainFloor * clamp(daisOcc, 0.0, 0.62);

            // Basalt reflecting basin coping curb: x in [3.605, 5.7], z in [-8.695, 5.675]
            float dCurb = andoBoxDist2D(p.xz, vec2(3.605, -8.695), vec2(5.7, 5.675));
            float curbOcc = exp(-dCurb / 0.11) * 0.44 + exp(-dCurb / 0.28) * 0.12;
            ao *= 1.0 - onMainFloor * clamp(curbOcc, 0.0, 0.52);
          }

          return clamp(ao, 0.16, 1.0);
        }
        `
      )
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `
        #include <aomap_fragment>
        float andoContactAO = computeAndoContactAO( vAndoWorldPos, normalize( vAndoWorldNormal ) );
        reflectedLight.indirectDiffuse *= andoContactAO;
        #if defined( USE_ENVMAP ) && defined( STANDARD )
          float andoDotNV = saturate( dot( geometryNormal, geometryViewDir ) );
          reflectedLight.indirectSpecular *= computeSpecularOcclusion( andoDotNV, andoContactAO, material.roughness );
        #endif
        reflectedLight.directDiffuse *= mix( 1.0, andoContactAO, 0.26 );
        `
      );
  };
  material.needsUpdate = true;
}

/**
 * Computes the intersection of two 2D axis-aligned rectangles.
 * Returns null if no positive-area overlap exists.
 */
function intersectRect2D(aMinU, aMaxU, aMinV, aMaxV, bMinU, bMaxU, bMinV, bMaxV) {
  const minU = Math.max(aMinU, bMinU);
  const maxU = Math.min(aMaxU, bMaxU);
  const minV = Math.max(aMinV, bMinV);
  const maxV = Math.min(aMaxV, bMaxV);
  if (maxU - minU <= 0.008 || maxV - minV <= 0.008) return null;
  return { minU, maxU, minV, maxV };
}

/**
 * Analytically raycasts a point inside/on the interior room boundary along `rayDir`
 * to find where the sunlight shaft lands on the floor or opposing walls.
 */
function raycastRoomExit(origin, dir, outVec) {
  let tMin = 24.0;
  const eps = 1e-4;

  if (dir.x > eps) {
    const t = (ROOM.xMax - origin.x) / dir.x;
    if (t > 0.02 && t < tMin) tMin = t;
  } else if (dir.x < -eps) {
    const t = (ROOM.xMin - origin.x) / dir.x;
    if (t > 0.02 && t < tMin) tMin = t;
  }

  if (dir.y > eps) {
    const t = (ROOM.yMax - origin.y) / dir.y;
    if (t > 0.02 && t < tMin) tMin = t;
  } else if (dir.y < -eps) {
    const t = (ROOM.yMin - origin.y) / dir.y;
    if (t > 0.02 && t < tMin) tMin = t;
  }

  if (dir.z > eps) {
    const t = (ROOM.zMax - origin.z) / dir.z;
    if (t > 0.02 && t < tMin) tMin = t;
  } else if (dir.z < -eps) {
    const t = (ROOM.zMin - origin.z) / dir.z;
    if (t > 0.02 && t < tMin) tMin = t;
  }

  outVec.copy(origin).addScaledVector(dir, tMin);
  return tMin;
}

/**
 * Diurnal lighting palette stops from 06:00 (cold dawn) -> 13:00 (neutral zenith) -> 20:00 (warm amber dusk).
 * Calibrated for high-contrast fine-art architectural photography (Mitsuo Matsuoka / Hélène Binet):
 * deep velvety shadow blacks, crisp sculptural sun blades, subtle Tyndall air, and dynamic bounce radiosity.
 */
const TIME_STOPS = [
  {
    hour: 6.0,
    sunColor: new THREE.Color('#b6d8ff'),
    sunIntensity: 8.6,
    beamColor: new THREE.Color('#b4d8ff'),
    beamOpacity: 0.048,
    skyZenith: new THREE.Color('#34507a'),
    skyHorizon: new THREE.Color('#9ac0ea'),
    sunHalo: new THREE.Color('#d6ebff'),
    hemiSky: new THREE.Color('#34507a'),
    hemiGround: new THREE.Color('#10151f'),
    hemiIntensity: 0.09,
    bounceColor: new THREE.Color('#8bb0db'),
    bounceIntensity: 2.8,
    fogColor: new THREE.Color('#070b12'),
    exposure: 0.98,
  },
  {
    hour: 8.0,
    sunColor: new THREE.Color('#dcecff'),
    sunIntensity: 10.8,
    beamColor: new THREE.Color('#d6e9ff'),
    beamOpacity: 0.056,
    skyZenith: new THREE.Color('#5a84bc'),
    skyHorizon: new THREE.Color('#cde2f8'),
    sunHalo: new THREE.Color('#f2f8ff'),
    hemiSky: new THREE.Color('#4d6b94'),
    hemiGround: new THREE.Color('#191d25'),
    hemiIntensity: 0.11,
    bounceColor: new THREE.Color('#bdd1e8'),
    bounceIntensity: 3.8,
    fogColor: new THREE.Color('#0b1017'),
    exposure: 1.0,
  },
  {
    hour: 10.0,
    sunColor: new THREE.Color('#f6faff'),
    sunIntensity: 12.6,
    beamColor: new THREE.Color('#eef4ff'),
    beamOpacity: 0.05,
    skyZenith: new THREE.Color('#80a6d4'),
    skyHorizon: new THREE.Color('#ebf2fa'),
    sunHalo: new THREE.Color('#ffffff'),
    hemiSky: new THREE.Color('#667e9c'),
    hemiGround: new THREE.Color('#232529'),
    hemiIntensity: 0.13,
    bounceColor: new THREE.Color('#dfdcdc'),
    bounceIntensity: 4.4,
    fogColor: new THREE.Color('#0e1115'),
    exposure: 1.02,
  },
  {
    hour: 13.0,
    sunColor: new THREE.Color('#fffdf6'),
    sunIntensity: 13.8,
    beamColor: new THREE.Color('#fffbf2'),
    beamOpacity: 0.046,
    skyZenith: new THREE.Color('#9bb9dc'),
    skyHorizon: new THREE.Color('#ffffff'),
    sunHalo: new THREE.Color('#fffef8'),
    hemiSky: new THREE.Color('#7f8fa3'),
    hemiGround: new THREE.Color('#292826'),
    hemiIntensity: 0.15,
    bounceColor: new THREE.Color('#efe9dc'),
    bounceIntensity: 4.8,
    fogColor: new THREE.Color('#101113'),
    exposure: 0.97,
  },
  {
    hour: 16.0,
    sunColor: new THREE.Color('#ffe0b2'),
    sunIntensity: 12.2,
    beamColor: new THREE.Color('#ffd59e'),
    beamOpacity: 0.058,
    skyZenith: new THREE.Color('#6d81a1'),
    skyHorizon: new THREE.Color('#ffdab0'),
    sunHalo: new THREE.Color('#fff0d2'),
    hemiSky: new THREE.Color('#5f667a'),
    hemiGround: new THREE.Color('#2a2018'),
    hemiIntensity: 0.13,
    bounceColor: new THREE.Color('#ebbf8d'),
    bounceIntensity: 4.5,
    fogColor: new THREE.Color('#100d0b'),
    exposure: 1.01,
  },
  {
    hour: 18.0,
    sunColor: new THREE.Color('#ffaa54'),
    sunIntensity: 10.6,
    beamColor: new THREE.Color('#ffa246'),
    beamOpacity: 0.072,
    skyZenith: new THREE.Color('#394466'),
    skyHorizon: new THREE.Color('#ff9644'),
    sunHalo: new THREE.Color('#ffc478'),
    hemiSky: new THREE.Color('#3b4363'),
    hemiGround: new THREE.Color('#2d1a0f'),
    hemiIntensity: 0.1,
    bounceColor: new THREE.Color('#e88a42'),
    bounceIntensity: 4.2,
    fogColor: new THREE.Color('#0c0908'),
    exposure: 1.04,
  },
  {
    hour: 20.0,
    sunColor: new THREE.Color('#ff762e'),
    sunIntensity: 8.8,
    beamColor: new THREE.Color('#ff7228'),
    beamOpacity: 0.06,
    skyZenith: new THREE.Color('#171e38'),
    skyHorizon: new THREE.Color('#d95e26'),
    sunHalo: new THREE.Color('#ff944a'),
    hemiSky: new THREE.Color('#222a4a'),
    hemiGround: new THREE.Color('#24120a'),
    hemiIntensity: 0.08,
    bounceColor: new THREE.Color('#d46028'),
    bounceIntensity: 3.0,
    fogColor: new THREE.Color('#08060a'),
    exposure: 1.02,
  },
];

function sampleAtmosphere(hour, target) {
  const h = Math.max(6.0, Math.min(20.0, hour));
  let i = 0;
  while (i < TIME_STOPS.length - 2 && h > TIME_STOPS[i + 1].hour) {
    i++;
  }
  const a = TIME_STOPS[i];
  const b = TIME_STOPS[i + 1];
  const rawT = (h - a.hour) / Math.max(0.0001, b.hour - a.hour);
  // Smoothstep easing between stops for seamless color temperature shifts
  const t = rawT * rawT * (3 - 2 * rawT);

  target.sunColor.copy(a.sunColor).lerp(b.sunColor, t);
  target.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);
  target.beamColor.copy(a.beamColor).lerp(b.beamColor, t);
  target.beamOpacity = THREE.MathUtils.lerp(a.beamOpacity, b.beamOpacity, t);
  target.skyZenith.copy(a.skyZenith).lerp(b.skyZenith, t);
  target.skyHorizon.copy(a.skyHorizon).lerp(b.skyHorizon, t);
  target.sunHalo.copy(a.sunHalo).lerp(b.sunHalo, t);
  target.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, t);
  target.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, t);
  target.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);
  target.bounceColor.copy(a.bounceColor).lerp(b.bounceColor, t);
  target.bounceIntensity = THREE.MathUtils.lerp(a.bounceIntensity, b.bounceIntensity, t);
  target.fogColor.copy(a.fogColor).lerp(b.fogColor, t);
  target.exposure = THREE.MathUtils.lerp(a.exposure, b.exposure, t);
}

/**
 * Computes normalized solar direction vector (pointing FROM room TOWARD sun)
 * from solar time in [6.0, 20.0].
 *
 * Orientation:
 * - 06:00 (u=0.0): Low East-South-East (+X, slight -Z) -> streams through Right Louvers & End Cross
 * - 13:00 (u=0.5): High South Zenith (0, +Y, slight -Z) -> plunges straight down Narrow Skylight Trench
 * - 20:00 (u=1.0): Low West-South-West (-X, slight -Z) -> slices through End Cross, Left Corner & Clerestory
 */
function computeSunDirection(hour, outVec) {
  const u = Math.max(0, Math.min(1, (hour - 6.0) / 14.0));
  const az = THREE.MathUtils.lerp(1.36, -1.36, u); // +78 deg -> 0 deg -> -78 deg
  const sinArc = Math.sin(u * Math.PI);
  const elDeg = 8.0 + 54.0 * Math.pow(sinArc, 1.12); // 8 deg dawn/dusk -> 62 deg midday zenith
  const el = THREE.MathUtils.degToRad(elDeg);

  const cosEl = Math.cos(el);
  outVec.set(cosEl * Math.sin(az), Math.sin(el), -cosEl * Math.cos(az)).normalize();
  return { u, az, el };
}

export const scene04 = {
  id: '04',
  title: 'TADAO-ANDO-LICHTRAUM',
  controls: [
    {
      key: 'sunTime',
      label: 'SONNENZEIT',
      min: 6,
      max: 20,
      step: 0.05,
      defaultValue: 9.5,
      format: formatSunTime,
    },
  ],

  create() {
    let scene = null;
    let camera = null;
    let rendererRef = null;
    let envRT = null;

    // Resource trackers for spotless dispose()
    const geometries = [];
    const materials = [];
    const textures = [];

    // Dynamic lighting, postprocessing & shaders
    let sunLight = null;
    let hemiLight = null;
    let bounceFloorLight = null;
    let bounceWallLight = null;
    let bounceAltarLight = null;
    let composer = null;
    let renderTarget = null;
    let renderPass = null;
    let bloomPass = null;
    let outputPass = null;
    let skyMat = null;
    let beamMat = null;
    let beamGeo = null;
    let dustMat = null;
    let waterNormalMap = null;
    let waterMat = null;

    // Aperture list for real-time volumetric shaft extrusion
    const apertures = [];
    let maxShaftCount = 0;

    // Solar time state (smoothed when scrubbing HUD slider)
    let targetSunTime = 9.5;
    let currentSunTime = 9.5;
    let lastBuiltSunTime = -1;

    // Camera subtle breathing & mouse parallax
    const baseCamPos = new THREE.Vector3(-0.98, 2.12, 7.35);
    const baseCamTarget = new THREE.Vector3(0.24, 3.22, -8.8);
    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    let onPointerMove = null;
    let onPointerLeave = null;
    let pointerLeaveTarget = null;

    // Reusable scratch vectors & atmosphere struct (zero per-frame allocations)
    const sunDir = new THREE.Vector3();
    const rayDir = new THREE.Vector3();
    const pCorner = [
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ];
    const qCorner = [
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ];
    const edgeA = new THREE.Vector3();
    const edgeB = new THREE.Vector3();
    const faceNormal = new THREE.Vector3();
    const concreteMineralTint = new THREE.Color('#d4cec3');
    const bounceTmpColor = new THREE.Color();
    const atmo = {
      sunColor: new THREE.Color(),
      sunIntensity: 11.5,
      beamColor: new THREE.Color(),
      beamOpacity: 0.055,
      skyZenith: new THREE.Color(),
      skyHorizon: new THREE.Color(),
      sunHalo: new THREE.Color(),
      hemiSky: new THREE.Color(),
      hemiGround: new THREE.Color(),
      hemiIntensity: 0.12,
      bounceColor: new THREE.Color(),
      bounceIntensity: 4.0,
      fogColor: new THREE.Color(),
      exposure: 1.0,
    };

    function trackGeo(g) {
      geometries.push(g);
      return g;
    }
    function trackMat(m) {
      materials.push(m);
      return m;
    }
    function trackTex(t) {
      textures.push(t);
      return t;
    }

    function addSlab(parent, x0, x1, y0, y1, z0, z1, material, opts = {}) {
      const tileW = opts.tileW ?? 1.8;
      const tileH = opts.tileH ?? 0.9;
      const geom = trackGeo(createWorldUVBoxGeometry(x0, x1, y0, y1, z0, z1, tileW, tileH));
      const mesh = new THREE.Mesh(geom, material);
      mesh.castShadow = opts.castShadow ?? true;
      mesh.receiveShadow = opts.receiveShadow ?? true;
      parent.add(mesh);
      return mesh;
    }

    /**
     * Registers a rectangular architectural aperture for real-time volumetric sunbeam extrusion.
     * Axis: 'x' (wall normal along +-X), 'y' (ceiling normal along -Y), 'z' (wall normal along +Z).
     */
    function registerAperture(def) {
      apertures.push(def);
    }

    /**
     * Builds the complete Tadao Ando Sichtbeton architectural chamber with zero light leaks.
     */
    function buildArchitecture(concreteMat, floorMat, darkSteelMat, basaltMat) {
      const archGroup = new THREE.Group();
      scene.add(archGroup);

      // 1. Monolithic Troweled Floor Slab (extends cleanly beneath all outer walls; casts shadow to prevent underside grazing leaks)
      addSlab(archGroup, -7.2, 7.2, -0.8, 0.0, -10.4, 10.4, floorMat, {
        castShadow: true,
        receiveShadow: true,
        tileW: 1.8,
        tileH: 1.8,
      });

      // 2. Sanctuary Altar Dais (low monolithic concrete step beneath the Light Cross)
      addSlab(archGroup, -5.7, 3.38, 0.0, 0.18, -9.0, -5.82, concreteMat, {
        castShadow: true,
        receiveShadow: true,
      });

      // 3. Monolithic Cantilevered Concrete Bench (floating on recessed shadow pedestals)
      addSlab(archGroup, -2.25, -1.42, 0.14, 0.50, -3.55, 0.75, concreteMat);
      addSlab(archGroup, -2.1, -1.57, 0.0, 0.14, -3.1, -2.55, darkSteelMat);
      addSlab(archGroup, -2.1, -1.57, 0.0, 0.14, -0.25, 0.3, darkSteelMat);

      // 4. Recessed Dark Basalt Reflecting Water Channel (directly kissing the Right Concrete Louvers)
      const chX0 = 3.68;
      const chX1 = 5.7;
      const chZ0 = -8.62;
      const chZ1 = 5.6;
      const curbH = 0.065;
      const curbW = 0.075;
      // Dark stone basin bed & crisp architectural perimeter coping curbs
      addSlab(archGroup, chX0, chX1, 0.0, 0.015, chZ0, chZ1, basaltMat, { castShadow: false });
      addSlab(archGroup, chX0 - curbW, chX0, 0.0, curbH, chZ0 - curbW, chZ1 + curbW, basaltMat);
      addSlab(archGroup, chX0, chX1, 0.0, curbH, chZ0 - curbW, chZ0, basaltMat);
      addSlab(archGroup, chX0, chX1, 0.0, curbH, chZ1, chZ1 + curbW, basaltMat);

      // Calm reflective dark water plane receiving live louver light & shadow stripes
      waterNormalMap = trackTex(createWaterNormalTexture());
      waterMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#070a0e'),
          roughness: 0.045,
          metalness: 0.38,
          normalMap: waterNormalMap,
          normalScale: new THREE.Vector2(0.16, 0.16),
          envMapIntensity: 1.65,
        })
      );
      const waterGeo = trackGeo(new THREE.PlaneGeometry(chX1 - chX0, chZ1 - chZ0));
      waterGeo.rotateX(-Math.PI / 2);
      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.position.set((chX0 + chX1) * 0.5, 0.044, (chZ0 + chZ1) * 0.5);
      waterMesh.receiveShadow = true;
      archGroup.add(waterMesh);

      // 5. Rear Wall (solid airtight closure behind the camera, rising cleanly above roof slab Y = 8.95)
      addSlab(archGroup, -6.4, 6.4, 0.0, 9.05, 9.0, 9.65, concreteMat);

      // 6. END ALTAR WALL (Z = -9.00) — Signature Cross Slit + Right Corner Vertical Reveal
      // Cross center X = -0.30, vertical width = 0.24m, horizontal height = 0.30m
      // Reveal depth at cross = 0.16m (crisp real-time cross projection from 06:00..10:45 & 15:15..20:00)
      const eZ0 = -9.16;
      const eZ1 = -9.0;
      const crossX0 = -0.42;
      const crossX1 = -0.18;
      const crossY0 = 4.85;
      const crossY1 = 5.15;
      const crossArmL = -3.0;
      const crossArmR = 2.4;
      const crossBot = 0.72;
      const crossTop = 7.38;
      const cornerGapX = 5.44; // Leaves 0.26m full-height vertical corner slit at X in [5.44, 5.70]

      // 8 flush non-overlapping concrete panels forming the precision Light Cross
      addSlab(archGroup, -6.38, cornerGapX, 0.0, crossBot, eZ0, eZ1, concreteMat);
      addSlab(archGroup, -6.38, cornerGapX, crossTop, 9.05, eZ0, eZ1, concreteMat);
      addSlab(archGroup, -6.38, crossX0, crossBot, crossY0, eZ0, eZ1, concreteMat);
      addSlab(archGroup, crossX1, cornerGapX, crossBot, crossY0, eZ0, eZ1, concreteMat);
      addSlab(archGroup, -6.38, crossX0, crossY1, crossTop, eZ0, eZ1, concreteMat);
      addSlab(archGroup, crossX1, cornerGapX, crossY1, crossTop, eZ0, eZ1, concreteMat);
      addSlab(archGroup, -6.38, crossArmL, crossY0, crossY1, eZ0, eZ1, concreteMat);
      addSlab(archGroup, crossArmR, cornerGapX, crossY0, crossY1, eZ0, eZ1, concreteMat);

      // Exterior structural thickening cheeks outside the cross aperture (keeps monolithic feel)
      addSlab(archGroup, -6.38, -3.25, 0.0, 9.05, -9.65, eZ0, concreteMat);
      addSlab(archGroup, 2.65, cornerGapX, 0.0, 9.05, -9.65, eZ0, concreteMat);

      // Ultra-fine recessed dark steel glazing shadow beads on Cross Slit reveal
      const beadT = 0.016;
      addSlab(archGroup, crossX0 - beadT, crossX0, crossBot, crossY0, -9.13, -9.05, darkSteelMat);
      addSlab(archGroup, crossX1, crossX1 + beadT, crossBot, crossY0, -9.13, -9.05, darkSteelMat);
      addSlab(archGroup, crossX0 - beadT, crossX0, crossY1, crossTop, -9.13, -9.05, darkSteelMat);
      addSlab(archGroup, crossX1, crossX1 + beadT, crossY1, crossTop, -9.13, -9.05, darkSteelMat);

      // Register Cross Slit & Right Corner Slit volumetric apertures
      registerAperture({
        name: 'cross-vertical',
        axis: 'z',
        plane: -9.0,
        inwardSign: 1,
        depth: 0.16,
        uMin: crossX0,
        uMax: crossX1,
        vMin: crossBot,
        vMax: crossTop,
        weight: 1.28,
      });
      registerAperture({
        name: 'cross-horizontal',
        axis: 'z',
        plane: -9.0,
        inwardSign: 1,
        depth: 0.16,
        uMin: crossArmL,
        uMax: crossArmR,
        vMin: crossY0,
        vMax: crossY1,
        weight: 1.25,
      });
      registerAperture({
        name: 'right-corner-slit',
        axis: 'z',
        plane: -9.0,
        inwardSign: 1,
        depth: 0.32,
        uMin: cornerGapX,
        uMax: 5.7,
        vMin: 0.0,
        vMax: 8.1,
        weight: 1.15,
      });

      // 7. RIGHT WALL (X = +5.70) — Rhythmic Floor-to-Ceiling Concrete Louvers (Lamellen)
      // Solid piers & continuous upper lintel rise cleanly above roof slab (Y = 9.05) to eliminate Y = 8.10 grazing T-junction seams
      addSlab(archGroup, 5.7, 6.4, 0.0, 9.05, -9.0, -6.6, concreteMat);
      addSlab(archGroup, 5.7, 6.4, 0.0, 9.05, 4.2, 9.0, concreteMat);
      // Continuous upper concrete lintel beam capping the louvers and lapping 0.95m past the ceiling plane
      addSlab(archGroup, 5.7, 6.4, 7.65, 9.05, -6.6, 4.2, concreteMat);

      // 9 interior vertical concrete louver blades -> 10 crisp parallel light slots across Z in [-6.60, +4.20]
      const louverSlotW = 0.864;
      const louverBladeT = 0.24;
      const louverPitch = louverSlotW + louverBladeT; // 1.104m; 9*1.104 + 0.864 = 10.80m exact
      const louverDepth = 0.52;

      for (let i = 0; i < 10; i++) {
        const slotZ0 = -6.6 + i * louverPitch;
        const slotZ1 = slotZ0 + louverSlotW;
        registerAperture({
          name: `louver-${i}`,
          axis: 'x',
          plane: 5.7,
          inwardSign: -1,
          depth: louverDepth,
          uMin: slotZ0,
          uMax: slotZ1,
          vMin: 0.0,
          vMax: 7.65,
          weight: 0.92,
        });

        if (i < 9) {
          addSlab(
            archGroup,
            5.7,
            5.7 + louverDepth,
            0.0,
            7.65,
            slotZ1,
            slotZ1 + louverBladeT,
            concreteMat
          );
        }
      }

      // 8. LEFT WALL (X = -5.70) — Monolithic Concrete Canvas + Left Corner Slit + High Clerestory
      // Lower unbroken Sichtbeton canvas (17.72m x 6.30m)
      addSlab(archGroup, -6.38, -5.7, 0.0, 6.3, -8.72, 9.0, concreteMat);
      // Sill & lintel framing the Left Corner Vertical Slit (Z in [-9.00, -8.72], Y in [0.18, 7.65])
      addSlab(archGroup, -6.38, -5.7, 0.0, 0.18, -9.0, -8.72, concreteMat);
      addSlab(archGroup, -6.38, -5.7, 7.65, 9.05, -9.0, -8.72, concreteMat);
      registerAperture({
        name: 'left-corner-slit',
        axis: 'x',
        plane: -5.7,
        inwardSign: 1,
        depth: 0.62,
        uMin: -9.0,
        uMax: -8.72,
        vMin: 0.18,
        vMax: 7.65,
        weight: 1.18,
      });

      // Upper piers & lintel framing High Clerestory Ribbon (Z in [-7.20, +3.60], Y in [6.30, 7.20])
      addSlab(archGroup, -6.38, -5.7, 6.3, 9.05, -8.72, -7.2, concreteMat);
      addSlab(archGroup, -6.38, -5.7, 6.3, 9.05, 3.6, 9.0, concreteMat);
      addSlab(archGroup, -6.38, -5.7, 7.2, 9.05, -7.2, 3.6, concreteMat);

      // 5 deep concrete baffle fins subdividing the 10.80m Clerestory into 6 rhythmic bays
      const clereBayW = 1.6;
      const clereFinT = 0.24;
      const clerePitch = clereBayW + clereFinT; // 6*1.60 + 5*0.24 = 10.80m exact
      for (let i = 0; i < 6; i++) {
        const bayZ0 = -7.2 + i * clerePitch;
        const bayZ1 = bayZ0 + clereBayW;
        registerAperture({
          name: `clerestory-${i}`,
          axis: 'x',
          plane: -5.7,
          inwardSign: 1,
          depth: 0.6,
          uMin: bayZ0,
          uMax: bayZ1,
          vMin: 6.3,
          vMax: 7.2,
          weight: 0.98,
        });

        if (i < 5) {
          addSlab(archGroup, -6.3, -5.7, 6.3, 7.2, bayZ1, bayZ1 + clereFinT, concreteMat);
        }
      }

      // 9. CEILING & NARROW RECESSED L-SHAPED SKYLIGHT TRENCH (Schmales Oberlicht, Y = 8.10)
      // Main monolithic roof slab embeds 0.66m into the Right & Rear walls (zero ceiling-to-wall butt seam)
      addSlab(archGroup, -4.92, 6.36, 8.1, 8.95, -8.36, 9.65, concreteMat);
      // Rear-left ceiling cap behind longitudinal skylight (embeds 0.64m into Left Wall X = -5.70)
      addSlab(archGroup, -6.34, -4.92, 8.1, 8.95, 5.4, 9.65, concreteMat);
      // Right corner skylight cap so the Right Corner Slit terminates cleanly at ceiling level Y = 8.10
      addSlab(archGroup, 5.44, 6.36, 8.1, 9.02, -9.0, -8.36, concreteMat);

      // Structural transverse concrete tie-beams inside the Longitudinal Skylight (Z in [-8.36, +5.40])
      const longStops = [-8.36, -4.92, -1.48, 1.96, 5.4];
      const beamT = 0.22;
      for (let i = 0; i < longStops.length - 1; i++) {
        const zA = i === 0 ? longStops[i] : longStops[i] + beamT * 0.5;
        const zB = i === longStops.length - 2 ? longStops[i + 1] : longStops[i + 1] - beamT * 0.5;
        registerAperture({
          name: `skylight-long-${i}`,
          axis: 'y',
          plane: 8.1,
          inwardSign: -1,
          depth: 0.78,
          uMin: -5.7,
          uMax: -4.92,
          vMin: zA,
          vMax: zB,
          weight: 1.05,
        });
        if (i < longStops.length - 2) {
          addSlab(
            archGroup,
            -5.7,
            -4.92,
            8.1,
            8.75,
            longStops[i + 1] - beamT * 0.5,
            longStops[i + 1] + beamT * 0.5,
            concreteMat
          );
        }
      }

      // Structural concrete tie-beams inside the Transverse Altar Skylight (X in [-5.70, +5.44], Z in [-9.00, -8.36])
      const transStops = [-5.7, -2.0, 1.72, 5.44];
      for (let i = 0; i < transStops.length - 1; i++) {
        const xA = i === 0 ? transStops[i] : transStops[i] + beamT * 0.5;
        const xB =
          i === transStops.length - 2 ? transStops[i + 1] : transStops[i + 1] - beamT * 0.5;
        registerAperture({
          name: `skylight-altar-${i}`,
          axis: 'y',
          plane: 8.1,
          inwardSign: -1,
          depth: 0.78,
          uMin: xA,
          uMax: xB,
          vMin: -9.0,
          vMax: -8.36,
          weight: 0.96,
        });
        if (i < transStops.length - 2) {
          addSlab(
            archGroup,
            transStops[i + 1] - beamT * 0.5,
            transStops[i + 1] + beamT * 0.5,
            8.1,
            8.75,
            -9.0,
            -8.36,
            concreteMat
          );
        }
      }

      // Subtle architectural concrete reveals / outer parapet rim around skylight well
      addSlab(archGroup, -4.92, -4.68, 8.95, 9.05, -8.36, 5.4, concreteMat);
      addSlab(archGroup, -4.92, 5.44, 8.95, 9.05, -8.36, -8.12, concreteMat);

      // 10. Solid Outer Shadow-Seal Backing Margins (strictly outside interior bounds, zero overlap on apertures or visible reveals)
      // Eliminates every grazing-angle light leak & coplanar Z-fighting across wall-wall, wall-ceiling, wall-floor, and altar seams.
      // Rear outer shell sealing rear wall to left, right, floor, and ceiling
      addSlab(archGroup, -6.72, 6.72, -0.35, 9.24, 9.06, 9.90, concreteMat);
      // Right wall continuous upper louver-header & ceiling-junction shadow-caster cap (inset 2–3cm clear of Y=7.65 soffit & X=5.70 plane)
      addSlab(archGroup, 5.73, 6.72, 7.68, 9.24, -9.12, 9.90, concreteMat);
      // Roof-top right-seam overlap cap lapping 0.50m inward over Main Roof Slab (strictly downstream of Altar Skylight Z = -8.36)
      addSlab(archGroup, 5.20, 6.68, 8.16, 9.20, -8.14, 9.86, concreteMat);
      // Right-corner skylight cap overlap collar sealing Z = -8.36 roof butt seam (2cm clear of visible X = 5.44 reveal)
      addSlab(archGroup, 5.46, 6.66, 8.18, 9.18, -9.10, -8.10, concreteMat);
      // Right wall front & rear pier outer skirts (inset 2cm clear of louver jambs Z = -6.6 / +4.2, lapping into header collar)
      addSlab(archGroup, 5.75, 6.70, -0.35, 7.72, -9.10, -6.62, concreteMat);
      addSlab(archGroup, 5.75, 6.70, -0.35, 7.72, 4.22, 9.88, concreteMat);
      // Left wall outer non-aperture backing (clears left corner slit z in [-9.0, -8.72] y in [0.18, 7.65] & clerestory y in [6.3, 7.2] z in [-7.2, 3.6])
      addSlab(archGroup, -6.70, -6.36, -0.35, 6.28, -8.70, 9.88, concreteMat);
      addSlab(archGroup, -6.68, -6.36, 6.24, 9.20, -8.70, -7.22, concreteMat);
      addSlab(archGroup, -6.68, -6.36, 6.24, 9.20, 3.62, 9.88, concreteMat);
      addSlab(archGroup, -6.72, -6.36, 7.22, 9.24, -8.70, 9.88, concreteMat);
      addSlab(archGroup, -6.70, -5.73, -0.35, 0.165, -9.34, -8.71, concreteMat);
      addSlab(archGroup, -6.70, -5.73, 7.67, 9.22, -9.34, -8.71, concreteMat);
      // Rear-left ceiling cap overlap collar (2cm clear of Z = 5.40 skylight reveal, lapping past X = -4.92 roof seam)
      addSlab(archGroup, -6.72, -4.74, 8.16, 9.24, 5.42, 9.90, concreteMat);
      // End Altar Wall exterior seam seals behind Z = -9.16 (clears Cross Slit & Right Corner Slit [5.44, 5.70] with zero reveal Z-fighting)
      addSlab(archGroup, -6.70, cornerGapX - 0.01, -0.35, crossBot - 0.01, -9.34, -9.162, concreteMat);
      addSlab(archGroup, -6.70, cornerGapX - 0.01, crossTop + 0.01, 9.24, -9.34, -9.162, concreteMat);
      addSlab(archGroup, -6.70, crossArmL - 0.01, -0.35, 9.24, -9.34, -9.162, concreteMat);
      addSlab(archGroup, crossArmR + 0.01, cornerGapX - 0.01, -0.35, 9.24, -9.34, -9.162, concreteMat);
      // Overlap butt joints at y = crossBot & y = crossTop strictly left/right of the vertical cross stem
      addSlab(archGroup, crossArmL - 0.05, crossX0 - 0.006, crossBot - 0.08, crossBot + 0.08, -9.34, -9.162, concreteMat);
      addSlab(archGroup, crossX1 + 0.006, crossArmR + 0.05, crossBot - 0.08, crossBot + 0.08, -9.34, -9.162, concreteMat);
      addSlab(archGroup, crossArmL - 0.05, crossX0 - 0.006, crossTop - 0.08, crossTop + 0.08, -9.34, -9.162, concreteMat);
      addSlab(archGroup, crossX1 + 0.006, crossArmR + 0.05, crossTop - 0.08, crossTop + 0.08, -9.34, -9.162, concreteMat);
    }

    /**
     * Builds the exterior luminous atmospheric sky dome visible through every slit,
     * louver gap, and skylight trench.
     */
    function buildSkyDome() {
      const skyGeo = trackGeo(new THREE.SphereGeometry(42, 32, 20));
      skyMat = trackMat(
        new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
          uniforms: {
            uZenithColor: { value: new THREE.Color('#638ec4') },
            uHorizonColor: { value: new THREE.Color('#cde2f8') },
            uSunHaloColor: { value: new THREE.Color('#ffffff') },
            uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5) },
          },
          vertexShader: /* glsl */ `
            varying vec3 vWorldDir;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldDir = normalize(position);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform vec3 uZenithColor;
            uniform vec3 uHorizonColor;
            uniform vec3 uSunHaloColor;
            uniform vec3 uSunDir;
            varying vec3 vWorldDir;

            void main() {
              vec3 dir = normalize(vWorldDir);
              float h = clamp(dir.y * 0.85 + 0.12, 0.0, 1.0);
              vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.65));

              // Radiant solar bloom visible through slits and skylight
              float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
              float broadGlow = pow(sunDot, 4.5) * 0.58;
              float tightCore = pow(sunDot, 36.0) * 1.45;
              vec3 col = sky + uSunHaloColor * (broadGlow + tightCore);

              // HDR linear lift (> 1.0) so luminous slits & skylight gently trigger UnrealBloomPass
              col *= 2.25;
              gl_FragColor = vec4(col, 1.0);
            }
          `,
        })
      );

      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      skyMesh.renderOrder = -10;
      scene.add(skyMesh);
    }

    /**
     * Builds the single batched dynamic BufferGeometry & custom GLSL shader for all
     * real-time volumetric light shafts (Scharfe Lichtkegel).
     */
    function buildVolumetricShafts() {
      maxShaftCount = apertures.length;
      const vertsPerShaft = 4 * 6; // 4 side quads * 2 triangles * 3 vertices
      const totalVerts = maxShaftCount * vertsPerShaft;

      beamGeo = trackGeo(new THREE.BufferGeometry());
      const positions = new Float32Array(totalVerts * 3);
      const normals = new Float32Array(totalVerts * 3);
      const uvs = new Float32Array(totalVerts * 2);
      const intensities = new Float32Array(totalVerts);

      const posAttr = new THREE.BufferAttribute(positions, 3);
      posAttr.setUsage(THREE.DynamicDrawUsage);
      const normAttr = new THREE.BufferAttribute(normals, 3);
      normAttr.setUsage(THREE.DynamicDrawUsage);
      const uvAttr = new THREE.BufferAttribute(uvs, 2);
      uvAttr.setUsage(THREE.DynamicDrawUsage);
      const intAttr = new THREE.BufferAttribute(intensities, 1);
      intAttr.setUsage(THREE.DynamicDrawUsage);

      beamGeo.setAttribute('position', posAttr);
      beamGeo.setAttribute('normal', normAttr);
      beamGeo.setAttribute('uv', uvAttr);
      beamGeo.setAttribute('aIntensity', intAttr);

      beamMat = trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          fog: false,
          uniforms: {
            uColor: { value: new THREE.Color('#d6e9ff') },
            uOpacity: { value: 0.055 },
            uTime: { value: 0 },
          },
          vertexShader: /* glsl */ `
            attribute float aIntensity;
            varying vec2 vUv;
            varying vec3 vNormalWorld;
            varying vec3 vWorldPos;
            varying float vIntensity;

            void main() {
              vUv = uv;
              vIntensity = aIntensity;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalWorld = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            uniform float uOpacity;
            uniform float uTime;

            varying vec2 vUv;
            varying vec3 vNormalWorld;
            varying vec3 vWorldPos;
            varying float vIntensity;

            void main() {
              if (vIntensity <= 0.001) discard;

              vec3 toCam = cameraPosition - vWorldPos;
              float camDist = length(toCam);
              vec3 viewDir = toCam / max(camDist, 0.0001);

              // Strong smooth Fresnel edge fade so beams never read as geometric cards
              float ndotv = abs(dot(normalize(vNormalWorld), viewDir));
              float edgeSoft = pow(clamp(ndotv, 0.0, 1.0), 2.2) * smoothstep(0.08, 0.55, ndotv);

              // Delicate entrance near aperture, graceful atmospheric attenuation along ray, soft landing fade
              float entryFade = smoothstep(0.0, 0.09, vUv.y);
              float axialFalloff = pow(clamp(1.0 - vUv.y * 0.96, 0.0, 1.0), 1.85);
              float landingFade = smoothstep(1.0, 0.80, vUv.y);
              float camFade = smoothstep(1.0, 3.2, camDist);

              // Generous cross-width feathering to dissolve prism corners completely into Tyndall air
              float crossFade = smoothstep(0.0, 0.24, vUv.x) * smoothstep(1.0, 0.76, vUv.x);

              // Whisper-subtle atmospheric Tyndall haze wisps drifting in still air
              float wisp1 = sin(vWorldPos.y * 1.35 - uTime * 0.14 + vWorldPos.z * 0.52) * 0.5 + 0.5;
              float wisp2 = cos(vWorldPos.x * 1.15 + uTime * 0.10 - vWorldPos.y * 0.78) * 0.5 + 0.5;
              float haze = 0.84 + 0.16 * (wisp1 * 0.6 + wisp2 * 0.4);

              float alpha = uOpacity * vIntensity * edgeSoft * entryFade * axialFalloff * landingFade * camFade * (0.15 + 0.85 * crossFade) * haze;
              if (alpha <= 0.0005) discard;

              // Subtle luminous lift strictly right at the aperture lip (stays below bloom threshold)
              vec3 col = uColor * (0.95 + 0.35 * pow(1.0 - vUv.y, 2.8));
              gl_FragColor = vec4(col * alpha, alpha);
            }
          `,
        })
      );

      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.frustumCulled = false;
      beamMesh.renderOrder = 4;
      scene.add(beamMesh);
    }

    /**
     * Recomputes all 27 volumetric light shaft prisms from the live sun direction,
     * applying exact architectural reveal self-occlusion and room-boundary clipping.
     */
    function updateVolumetricShaftGeometry() {
      if (!beamGeo) return;

      rayDir.copy(sunDir).negate(); // Direction sunlight travels INTO the room
      const posAttr = beamGeo.attributes.position;
      const normAttr = beamGeo.attributes.normal;
      const uvAttr = beamGeo.attributes.uv;
      const intAttr = beamGeo.attributes.aIntensity;

      const posArr = posAttr.array;
      const normArr = normAttr.array;
      const uvArr = uvAttr.array;
      const intArr = intAttr.array;

      let vCursor = 0;

      const zeroShaft = () => {
        for (let k = 0; k < 24; k++) {
          const i3 = (vCursor + k) * 3;
          posArr[i3] = posArr[i3 + 1] = posArr[i3 + 2] = 0;
          normArr[i3] = normArr[i3 + 1] = normArr[i3 + 2] = 0;
          intArr[vCursor + k] = 0;
        }
        vCursor += 24;
      };

      const writeQuad = (a, b, c, d, intensity) => {
        // Quad corners: a(0,0), b(1,0) at aperture; d(0,1), c(1,1) at landing surface
        edgeA.subVectors(b, a);
        edgeB.subVectors(d, a);
        faceNormal.crossVectors(edgeA, edgeB);
        const len = faceNormal.length();
        if (len > 1e-6) {
          faceNormal.divideScalar(len);
        } else {
          faceNormal.set(0, 1, 0);
        }

        const verts = [a, b, c, a, c, d];
        const quadUVs = [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
          [1, 1],
          [0, 1],
        ];

        for (let k = 0; k < 6; k++) {
          const idx = vCursor + k;
          const i3 = idx * 3;
          const i2 = idx * 2;
          const p = verts[k];
          posArr[i3] = p.x;
          posArr[i3 + 1] = p.y;
          posArr[i3 + 2] = p.z;
          normArr[i3] = faceNormal.x;
          normArr[i3 + 1] = faceNormal.y;
          normArr[i3 + 2] = faceNormal.z;
          uvArr[i2] = quadUVs[k][0];
          uvArr[i2 + 1] = quadUVs[k][1];
          intArr[idx] = intensity;
        }
        vCursor += 6;
      };

      for (let i = 0; i < apertures.length; i++) {
        const ap = apertures[i];
        let inwardDot = 0;
        let shiftU = 0;
        let shiftV = 0;

        if (ap.axis === 'x') {
          inwardDot = rayDir.x * ap.inwardSign;
          if (inwardDot <= 0.03) {
            zeroShaft();
            continue;
          }
          const tDepth = ap.depth / inwardDot;
          shiftU = rayDir.z * tDepth;
          shiftV = rayDir.y * tDepth;
        } else if (ap.axis === 'z') {
          inwardDot = rayDir.z * ap.inwardSign;
          if (inwardDot <= 0.03) {
            zeroShaft();
            continue;
          }
          const tDepth = ap.depth / inwardDot;
          shiftU = rayDir.x * tDepth;
          shiftV = rayDir.y * tDepth;
        } else {
          // Ceiling skylight ('y', inwardSign = -1)
          inwardDot = rayDir.y * ap.inwardSign;
          if (inwardDot <= 0.06) {
            zeroShaft();
            continue;
          }
          const tDepth = ap.depth / inwardDot;
          shiftU = rayDir.x * tDepth;
          shiftV = rayDir.z * tDepth;
        }

        // Exact self-occlusion through concrete reveal depth
        const eff = intersectRect2D(
          ap.uMin,
          ap.uMax,
          ap.vMin,
          ap.vMax,
          ap.uMin + shiftU,
          ap.uMax + shiftU,
          ap.vMin + shiftV,
          ap.vMax + shiftV
        );
        if (!eff) {
          zeroShaft();
          continue;
        }

        const fullArea = (ap.uMax - ap.uMin) * (ap.vMax - ap.vMin);
        const effArea = (eff.maxU - eff.minU) * (eff.maxV - eff.minV);
        const openRatio = Math.min(1.0, effArea / Math.max(0.001, fullArea));

        // Smooth physical transmission envelope
        const incidenceBoost = THREE.MathUtils.smoothstep(inwardDot, 0.03, 0.35);
        const apertureFade = THREE.MathUtils.smoothstep(openRatio, 0.0, 0.18);
        const shaftIntensity = ap.weight * incidenceBoost * (0.25 + 0.75 * apertureFade);

        // Place the 4 illuminated corners slightly inset (0.015m) inside the room plane
        const inset = 0.015 * ap.inwardSign;
        if (ap.axis === 'x') {
          const x = ap.plane + inset;
          pCorner[0].set(x, eff.minV, eff.minU);
          pCorner[1].set(x, eff.minV, eff.maxU);
          pCorner[2].set(x, eff.maxV, eff.maxU);
          pCorner[3].set(x, eff.maxV, eff.minU);
        } else if (ap.axis === 'z') {
          const z = ap.plane + inset;
          pCorner[0].set(eff.minU, eff.minV, z);
          pCorner[1].set(eff.maxU, eff.minV, z);
          pCorner[2].set(eff.maxU, eff.maxV, z);
          pCorner[3].set(eff.minU, eff.maxV, z);
        } else {
          const y = ap.plane + inset;
          pCorner[0].set(eff.minU, y, eff.minV);
          pCorner[1].set(eff.maxU, y, eff.minV);
          pCorner[2].set(eff.maxU, y, eff.maxV);
          pCorner[3].set(eff.minU, y, eff.maxV);
        }

        // Clip each corner ray against the opposing room surfaces
        for (let c = 0; c < 4; c++) {
          raycastRoomExit(pCorner[c], rayDir, qCorner[c]);
        }

        // Extrude 4 side quads of the sheared volumetric prism
        writeQuad(pCorner[0], pCorner[1], qCorner[1], qCorner[0], shaftIntensity);
        writeQuad(pCorner[1], pCorner[2], qCorner[2], qCorner[1], shaftIntensity);
        writeQuad(pCorner[2], pCorner[3], qCorner[3], qCorner[2], shaftIntensity);
        writeQuad(pCorner[3], pCorner[0], qCorner[0], qCorner[3], shaftIntensity);
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      uvAttr.needsUpdate = true;
      intAttr.needsUpdate = true;
    }

    /**
     * Builds a sparse, whisper-delicate layer of backlit drifting dust motes
     * strictly concentrated inside the sunlit sanctuary corridor.
     */
    function buildDustMotes() {
      const count = 165;
      const rng = createRng(770412);
      const positions = new Float32Array(count * 3);
      const seeds = new Float32Array(count * 3);

      for (let i = 0; i < count; i++) {
        positions[i * 3] = THREE.MathUtils.lerp(ROOM.xMin + 0.85, ROOM.xMax - 0.85, rng());
        positions[i * 3 + 1] = THREE.MathUtils.lerp(0.65, ROOM.yMax - 0.85, rng());
        positions[i * 3 + 2] = THREE.MathUtils.lerp(ROOM.zMin + 0.9, 4.2, rng());

        seeds[i * 3] = rng() * Math.PI * 2;
        seeds[i * 3 + 1] = 0.45 + rng() * 0.95;
        seeds[i * 3 + 2] = 0.45 + rng() * 0.85;
      }

      const geo = trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

      dustMat = trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color('#dcecff') },
            uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5) },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          },
          vertexShader: /* glsl */ `
            attribute vec3 aSeed;
            uniform float uTime;
            uniform vec3 uSunDir;
            uniform float uPixelRatio;
            varying float vAlpha;

            void main() {
              vec3 pos = position;
              // Slow contemplative drift
              pos.x += sin(uTime * 0.12 * aSeed.y + aSeed.x) * 0.22;
              pos.y += mod(uTime * 0.026 * aSeed.y + aSeed.x * 0.4, 6.6) - 3.3;
              pos.y = clamp(pos.y, 0.45, 7.45);
              pos.z += cos(uTime * 0.10 * aSeed.y + aSeed.x * 1.3) * 0.20;

              // Gently illuminate motes concentrated in the backlit sunlit zone
              float sunBias = pow(clamp(dot(normalize(vec3(pos.x, pos.y - 3.2, pos.z + 2.2)), normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0), 2.2);
              float shimmer = 0.62 + 0.38 * sin(uTime * 0.65 * aSeed.y + aSeed.x * 3.1);
              vAlpha = 0.11 * sunBias * shimmer * aSeed.z;

              vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
              gl_PointSize = clamp((13.0 * aSeed.z * uPixelRatio) / max(-mvPos.z, 1.6), 1.2, 3.4);
              gl_Position = projectionMatrix * mvPos;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            varying float vAlpha;

            void main() {
              float d = length(gl_PointCoord - vec2(0.5));
              float soft = smoothstep(0.5, 0.06, d);
              float alpha = soft * vAlpha;
              if (alpha < 0.005) discard;
              gl_FragColor = vec4(uColor, alpha);
            }
          `,
        })
      );

      const points = new THREE.Points(geo, dustMat);
      points.renderOrder = 5;
      scene.add(points);
    }

    /**
     * Generates a high-contrast architectural chamber PMREM environment map with dark walls
     * and crisp HDR-bright slit strips so honed concrete floor & calm water catch shimmering
     * reflections of the louvers, skylight, and altar cross while matte walls stay deeply shadowed.
     */
    function buildSubtleEnvMap(renderer) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color('#0c0e11');

      const topGeo = new THREE.PlaneGeometry(2.2, 16);
      const sideGeo = new THREE.PlaneGeometry(14, 7.5);
      const crossVGeo = new THREE.PlaneGeometry(0.65, 9.5);
      const crossHGeo = new THREE.PlaneGeometry(7.2, 0.65);

      const topMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#dce6f2').multiplyScalar(2.4),
        side: THREE.DoubleSide,
      });
      const sideMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#b6c4d6').multiplyScalar(1.9),
        side: THREE.DoubleSide,
      });
      const crossMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#eef4fc').multiplyScalar(2.6),
        side: THREE.DoubleSide,
      });

      // Narrow skylight trench overhead
      const topStrip = new THREE.Mesh(topGeo, topMat);
      topStrip.position.set(-4.5, 9, -2);
      topStrip.rotation.x = Math.PI / 2;
      envScene.add(topStrip);

      // Right louver gallery luminous band
      const sideStrip = new THREE.Mesh(sideGeo, sideMat);
      sideStrip.position.set(8.5, 3.2, -1.5);
      sideStrip.rotation.y = -Math.PI / 2;
      envScene.add(sideStrip);

      // Altar cross luminous reflection accent on -Z
      const crossV = new THREE.Mesh(crossVGeo, crossMat);
      crossV.position.set(-0.3, 4.2, -10);
      envScene.add(crossV);

      const crossH = new THREE.Mesh(crossHGeo, crossMat);
      crossH.position.set(-0.3, 5.2, -10);
      envScene.add(crossH);

      envRT = pmrem.fromScene(envScene, 0.035);
      scene.environment = envRT.texture;

      topGeo.dispose();
      sideGeo.dispose();
      crossVGeo.dispose();
      crossHGeo.dispose();
      topMat.dispose();
      sideMat.dispose();
      crossMat.dispose();
      pmrem.dispose();
    }

    /**
     * Applies solar position, shadow frustum, color temperature, sky dome,
     * 3 dynamic physically-decaying bounce GI lights, and volumetric shafts for `hour` in [6..20].
     */
    function applySolarState(hour) {
      const { u, el } = computeSunDirection(hour, sunDir);
      sampleAtmosphere(hour, atmo);

      // Update main sun directional light & tight shadow camera
      const targetX = 0.0;
      const targetY = 2.8;
      const targetZ = -1.2;
      sunLight.position.set(
        targetX + sunDir.x * 22,
        targetY + sunDir.y * 22,
        targetZ + sunDir.z * 22
      );
      sunLight.target.position.set(targetX, targetY, targetZ);
      sunLight.target.updateMatrixWorld();
      sunLight.color.copy(atmo.sunColor);
      sunLight.intensity = atmo.sunIntensity;

      // Crisp architectural shadow penumbra centered around ~2.1
      sunLight.shadow.radius = THREE.MathUtils.lerp(2.4, 1.9, Math.sin(el));

      // Low-key hemisphere shadow fill so unlit pockets drop into rich velvety darkness
      hemiLight.color.copy(atmo.hemiSky);
      hemiLight.groundColor.copy(atmo.hemiGround);
      hemiLight.intensity = atmo.hemiIntensity;

      // Physically decaying (decay: 2) concrete-tinted Fake GI bounce lights tracking live solar impact
      rayDir.copy(sunDir).negate();
      const invRayY = -Math.max(0.14, -rayDir.y);

      // 1. Primary floor impact bounce: analytically raycast from dominant louver / skylight / cross onto y = 0.35
      const louverW = THREE.MathUtils.smoothstep(-rayDir.x, 0.05, 0.42);
      const clereW = THREE.MathUtils.smoothstep(rayDir.x, 0.05, 0.42);
      const skyW = 0.45 + 1.15 * Math.pow(Math.sin(u * Math.PI), 1.8);
      const wSum = louverW + clereW + skyW;

      // Ray from right louvers (5.7, 3.6, -1.2) onto y = 0.35
      const tLouver = (0.35 - 3.6) / invRayY;
      const lx = THREE.MathUtils.clamp(5.7 + rayDir.x * tLouver, -4.4, 4.4);
      const lz = THREE.MathUtils.clamp(-1.2 + rayDir.z * tLouver, -7.2, 4.2);

      // Ray from skylight / cross (-2.4, 7.6, -4.6) onto y = 0.35
      const tSky = (0.35 - 7.6) / invRayY;
      const sx = THREE.MathUtils.clamp(-2.4 + rayDir.x * tSky, -4.5, 4.2);
      const sz = THREE.MathUtils.clamp(-4.6 + rayDir.z * tSky, -7.5, 3.8);

      // Ray from left clerestory (-5.7, 6.75, -1.8) onto y = 0.35
      const tClere = (0.35 - 6.75) / invRayY;
      const cx = THREE.MathUtils.clamp(-5.7 + rayDir.x * tClere, -4.2, 4.4);
      const cz = THREE.MathUtils.clamp(-1.8 + rayDir.z * tClere, -7.2, 4.2);

      const floorHitX = (lx * louverW + sx * skyW + cx * clereW) / wSum;
      const floorHitZ = (lz * louverW + sz * skyW + cz * clereW) / wSum;

      bounceTmpColor.copy(atmo.bounceColor).lerp(concreteMineralTint, 0.24);
      bounceFloorLight.position.set(floorHitX, 0.72, floorHitZ);
      bounceFloorLight.color.copy(bounceTmpColor);
      bounceFloorLight.intensity = atmo.bounceIntensity;

      // 2. Monolithic wall impact bounce tracking left Sichtbeton canvas & altar wall wash
      const zenithWeight = Math.pow(Math.sin(u * Math.PI), 1.9);
      let wallX = -4.45;
      let wallY = 3.6;
      let wallZ = -3.4;
      if (rayDir.x < -0.04) {
        // Morning sun through right louvers strikes the left concrete wall (x = -5.7)
        const tLeft = (-5.7 - 5.7) / Math.min(-0.18, rayDir.x);
        wallX = -4.55;
        wallY = THREE.MathUtils.clamp(3.9 + rayDir.y * tLeft, 1.35, 5.4);
        wallZ = THREE.MathUtils.clamp(-1.2 + rayDir.z * tLeft, -6.8, 3.2);
      } else {
        // Midday skylight -> left wall wash; afternoon/evening -> shifts across altar & right concrete wall
        const eveT = THREE.MathUtils.smoothstep(u, 0.52, 0.96);
        wallX = THREE.MathUtils.lerp(-4.45, 2.85, eveT);
        wallY = THREE.MathUtils.lerp(4.45, 2.35, eveT);
        wallZ = THREE.MathUtils.lerp(-3.8, -4.6, eveT);
      }
      bounceWallLight.position.set(wallX, wallY, wallZ);
      bounceWallLight.color.copy(atmo.sunColor).lerp(concreteMineralTint, 0.30);
      bounceWallLight.intensity = 2.4 + 2.8 * zenithWeight + 1.4 * Math.max(louverW, clereW);

      // 3. Altar / Cross-slit & water basin localized radiosity glow
      const altarX = THREE.MathUtils.lerp(1.35, -0.45, THREE.MathUtils.smoothstep(u, 0.08, 0.85));
      const altarY = THREE.MathUtils.lerp(2.4, 3.35, Math.sin(u * Math.PI));
      const altarZ = -7.35;
      bounceAltarLight.position.set(altarX, altarY, altarZ);
      bounceAltarLight.color.copy(atmo.sunHalo).lerp(atmo.bounceColor, 0.45);
      bounceAltarLight.intensity = 2.2 + 2.4 * (0.45 + 0.55 * Math.sin(u * Math.PI));

      // Minimal dark interior fog & calibrated tone mapping exposure
      if (scene.fog) {
        scene.fog.color.copy(atmo.fogColor);
      }
      scene.background.copy(atmo.fogColor);
      if (rendererRef) {
        rendererRef.toneMappingExposure = atmo.exposure;
      }

      // Update exterior sky dome visible through slits & skylight
      if (skyMat) {
        skyMat.uniforms.uZenithColor.value.copy(atmo.skyZenith);
        skyMat.uniforms.uHorizonColor.value.copy(atmo.skyHorizon);
        skyMat.uniforms.uSunHaloColor.value.copy(atmo.sunHalo);
        skyMat.uniforms.uSunDir.value.copy(sunDir);
      }

      // Update volumetric light shafts color, opacity & exact prism geometry
      if (beamMat) {
        beamMat.uniforms.uColor.value.copy(atmo.beamColor);
        beamMat.uniforms.uOpacity.value = atmo.beamOpacity;
      }
      if (dustMat) {
        dustMat.uniforms.uColor.value.copy(atmo.beamColor);
        dustMat.uniforms.uSunDir.value.copy(sunDir);
      }

      updateVolumetricShaftGeometry();
      lastBuiltSunTime = hour;
    }

    return {
      get scene() {
        return scene;
      },
      get camera() {
        return camera;
      },

      init({ renderer, container, width, height, params }) {
        rendererRef = renderer;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.04;

        scene = new THREE.Scene();
        scene.background = new THREE.Color('#090d14');
        scene.fog = new THREE.FogExp2('#090d14', 0.0016);

        camera = new THREE.PerspectiveCamera(47, width / height, 0.1, 120);
        camera.position.copy(baseCamPos);
        camera.lookAt(baseCamTarget);

        // High-contrast architectural PMREM for honed concrete floor & obsidian water slit reflections
        buildSubtleEnvMap(renderer);

        // Procedural Sichtbeton & honed troweled floor materials with world-space analytical Contact-AO
        const concreteTex = createAndoConcreteTextures();
        trackTex(concreteTex.map);
        trackTex(concreteTex.bumpMap);
        trackTex(concreteTex.roughnessMap);

        const concreteMat = trackMat(
          new THREE.MeshStandardMaterial({
            map: concreteTex.map,
            bumpMap: concreteTex.bumpMap,
            bumpScale: 0.032,
            roughnessMap: concreteTex.roughnessMap,
            roughness: 0.96,
            metalness: 0.01,
            envMapIntensity: 0.16,
          })
        );
        applyAndoContactAO(concreteMat, 'ando-contact-ao-concrete-v1');

        const floorTex = createTroweledFloorTextures();
        trackTex(floorTex.map);
        trackTex(floorTex.bumpMap);
        trackTex(floorTex.roughnessMap);

        const floorMat = trackMat(
          new THREE.MeshStandardMaterial({
            map: floorTex.map,
            bumpMap: floorTex.bumpMap,
            bumpScale: 0.01,
            roughnessMap: floorTex.roughnessMap,
            roughness: 0.96,
            metalness: 0.08,
            envMapIntensity: 0.72,
          })
        );
        applyAndoContactAO(floorMat, 'ando-contact-ao-floor-v1');

        const darkSteelMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#17191c',
            roughness: 0.42,
            metalness: 0.68,
            envMapIntensity: 0.45,
          })
        );

        const basaltMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#1a1c1f',
            roughness: 0.48,
            metalness: 0.08,
            envMapIntensity: 0.52,
          })
        );
        applyAndoContactAO(basaltMat, 'ando-contact-ao-basalt-v1');

        // Build sanctuary architecture, sky dome, volumetric shafts, and sunlit dust
        apertures.length = 0;
        buildArchitecture(concreteMat, floorMat, darkSteelMat, basaltMat);
        buildSkyDome();
        buildVolumetricShafts();
        buildDustMotes();

        // Primary Sun DirectionalLight with razor-tight 2048px PCFSoftShadowMap frustum
        sunLight = new THREE.DirectionalLight('#ffffff', 11.5);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(2048, 2048);
        sunLight.shadow.camera.left = -12.4;
        sunLight.shadow.camera.right = 12.4;
        sunLight.shadow.camera.top = 11.0;
        sunLight.shadow.camera.bottom = -11.0;
        sunLight.shadow.camera.near = 2.0;
        sunLight.shadow.camera.far = 42.0;
        sunLight.shadow.bias = -0.00018;
        sunLight.shadow.normalBias = 0.016;
        sunLight.shadow.radius = 2.1;
        scene.add(sunLight);
        scene.add(sunLight.target);

        // Low-key hemisphere fill + 3 physically decaying (decay: 2) Fake GI bounce lights
        hemiLight = new THREE.HemisphereLight('#4d6b94', '#191d25', 0.12);
        scene.add(hemiLight);

        bounceFloorLight = new THREE.PointLight('#bdd1e8', 4.0, 15.0, 2.0);
        scene.add(bounceFloorLight);

        bounceWallLight = new THREE.PointLight('#dcecff', 3.6, 15.0, 2.0);
        scene.add(bounceWallLight);

        bounceAltarLight = new THREE.PointLight('#eef4ff', 3.2, 13.0, 2.0);
        scene.add(bounceAltarLight);

        // Postprocessing: 4x MSAA HalfFloat HDR target -> RenderPass -> subtle UnrealBloomPass -> OutputPass
        const safeW = Math.max(1, width);
        const safeH = Math.max(1, height);
        const dpr = renderer.getPixelRatio();
        renderTarget = new THREE.WebGLRenderTarget(
          Math.max(1, Math.floor(safeW * dpr)),
          Math.max(1, Math.floor(safeH * dpr)),
          {
            type: THREE.HalfFloatType,
            samples: renderer.capabilities.isWebGL2 ? 4 : 0,
          }
        );

        composer = new EffectComposer(renderer, renderTarget);
        composer.setPixelRatio(dpr);
        composer.setSize(safeW, safeH);

        renderPass = new RenderPass(scene, camera);
        composer.addPass(renderPass);

        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(safeW, safeH),
          0.24,
          0.42,
          0.94
        );
        composer.addPass(bloomPass);

        outputPass = new OutputPass();
        composer.addPass(outputPass);

        // Subtle damped mouse parallax (meditative architectural framing)
        pointerLeaveTarget = container || window;
        onPointerMove = (e) => {
          const w = viewport.clientWidth || 1;
          const h = viewport.clientHeight || 1;
          pointerTarget.x = ((e.clientX - viewport.getBoundingClientRect().left) / w - 0.5) * 2.0;
          pointerTarget.y = ((e.clientY - viewport.getBoundingClientRect().top) / h - 0.5) * 2.0;
        };
        onPointerLeave = () => {
          pointerTarget.x = 0;
          pointerTarget.y = 0;
        };
        window.addEventListener('pointermove', onPointerMove, { passive: true });
        pointerLeaveTarget.addEventListener('pointerleave', onPointerLeave, { passive: true });

        // Initialize solar state from HUD parameter
        const initialTime =
          params && typeof params.sunTime === 'number' ? params.sunTime : 9.5;
        targetSunTime = initialTime;
        currentSunTime = initialTime;
        applySolarState(currentSunTime);
      },

      setParam(key, value) {
        if (key === 'sunTime') {
          targetSunTime = Math.max(6, Math.min(20, Number(value)));
        }
      },

      update(dt, elapsed, params) {
        if (!scene || !camera) return;

        if (params && typeof params.sunTime === 'number') {
          targetSunTime = Math.max(6, Math.min(20, params.sunTime));
        }

        // Smooth responsive sun-time interpolation while scrubbing slider
        const alpha = 1 - Math.exp(-dt * 14);
        currentSunTime += (targetSunTime - currentSunTime) * alpha;
        if (Math.abs(targetSunTime - currentSunTime) < 0.0004) {
          currentSunTime = targetSunTime;
        }
        if (Math.abs(currentSunTime - lastBuiltSunTime) > 0.00025) {
          applySolarState(currentSunTime);
        }

        // Animate whisper-subtle volumetric haze wisps, dust motes, and calm water ripples
        if (beamMat) {
          beamMat.uniforms.uTime.value = elapsed;
        }
        if (dustMat) {
          dustMat.uniforms.uTime.value = elapsed;
        }
        if (waterNormalMap) {
          waterNormalMap.offset.x = Math.sin(elapsed * 0.09) * 0.06;
          waterNormalMap.offset.y = elapsed * 0.012;
        }

        // Contemplative slow breathing drift + damped mouse parallax
        const pLerp = 1 - Math.exp(-dt * 2.6);
        pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * pLerp;
        pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * pLerp;

        const breathX = Math.sin(elapsed * 0.16) * 0.14;
        const breathY = Math.cos(elapsed * 0.12) * 0.06;
        const breathZ = Math.sin(elapsed * 0.11) * 0.12;

        camera.position.set(
          baseCamPos.x + breathX + pointerSmooth.x * 0.42,
          baseCamPos.y + breathY - pointerSmooth.y * 0.2,
          baseCamPos.z + breathZ
        );
        camera.lookAt(
          baseCamTarget.x + pointerSmooth.x * 0.35,
          baseCamTarget.y - pointerSmooth.y * 0.18,
          baseCamTarget.z
        );
      },

      render(renderer) {
        if (composer) {
          composer.render();
        } else if (renderer && scene && camera) {
          renderer.render(scene, camera);
        }
      },

      resize(width, height) {
        if (!camera) return;
        const safeW = Math.max(1, width);
        const safeH = Math.max(1, height);
        const dpr = rendererRef ? rendererRef.getPixelRatio() : Math.min(window.devicePixelRatio || 1, 2);

        camera.aspect = safeW / safeH;
        camera.updateProjectionMatrix();

        if (composer) {
          composer.setPixelRatio(dpr);
          composer.setSize(safeW, safeH);
        }
        if (bloomPass) {
          bloomPass.resolution.set(safeW, safeH);
        }
        if (dustMat) {
          dustMat.uniforms.uPixelRatio.value = dpr;
        }
      },

      dispose() {
        if (onPointerMove) {
          window.removeEventListener('pointermove', onPointerMove);
          onPointerMove = null;
        }
        if (onPointerLeave && pointerLeaveTarget) {
          pointerLeaveTarget.removeEventListener('pointerleave', onPointerLeave);
          onPointerLeave = null;
          pointerLeaveTarget = null;
        }

        if (bloomPass) {
          bloomPass.dispose();
          bloomPass = null;
        }
        if (outputPass) {
          outputPass.dispose();
          outputPass = null;
        }
        if (renderPass) {
          if (typeof renderPass.dispose === 'function') renderPass.dispose();
          renderPass = null;
        }
        if (composer) {
          composer.dispose();
          composer = null;
        }
        if (renderTarget) {
          renderTarget.dispose();
          renderTarget = null;
        }

        if (sunLight && sunLight.shadow && sunLight.shadow.map) {
          sunLight.shadow.map.dispose();
          sunLight.shadow.map = null;
        }

        if (envRT) {
          envRT.dispose();
          envRT = null;
        }

        for (const g of geometries) g.dispose();
        for (const m of materials) m.dispose();
        for (const t of textures) t.dispose();
        geometries.length = 0;
        materials.length = 0;
        textures.length = 0;
        apertures.length = 0;

        sunLight = null;
        hemiLight = null;
        bounceFloorLight = null;
        bounceWallLight = null;
        bounceAltarLight = null;
        skyMat = null;
        beamMat = null;
        beamGeo = null;
        dustMat = null;
        waterNormalMap = null;
        waterMat = null;
        rendererRef = null;
        scene = null;
        camera = null;
      },
    };
  },
};
