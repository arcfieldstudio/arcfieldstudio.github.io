const viewport = document.getElementById('stage');
import * as THREE from 'three';

/**
 * Scene 06 — LIDAR-KATHEDRALE
 * Pure AMOLED black (#000000) architectural laser-scan sanctuary
 * inspired by Piranesi vaults × Gothic ribbed cathedrals × survey LiDAR point clouds:
 * - ~176,000 procedurally sampled 3D architectural LiDAR points in a single THREE.Points
 *   with custom GLSL ShaderMaterial (AdditiveBlending, depthWrite: false)
 * - Ultra-fine 1px architectural wireframe structural skeleton (THREE.LineSegments)
 * - Live sweeping horizontal laser scan plane (uScanY) + luminous cross-section ring/grid slice
 * - Majestic slow camera orbit drifting through the vaulted nave & crossing with mouse parallax
 * - Minimal top-left .scene-hud tabular-numeral LiDAR telemetry readout
 */

const CATHEDRAL_HEIGHT = 24.0;
const HUD_STYLE_ID = 'scene06-lidar-hud-style';

// ── Deterministic Seeded PRNG (Mulberry32) ──────────────────────────────────

function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Pointed Gothic Arch Curve Helper ────────────────────────────────────────
// True pointed arch (equilateral/lancet) spanning [-halfSpan, +halfSpan] from yBase to yBase + rise.
// Parameter u in [-1, 1] maps symmetrically from left springline (-1) through apex (0) to right (+1).

function samplePointedArch(u, halfSpan, rise, sharpness = 0.62) {
  const s = Math.abs(u); // 0 at apex, 1 at springline
  // Circular-arc approximation with true cusp at apex (s = 0)
  const k = Math.max(0.15, Math.min(0.95, sharpness));
  const x = u * halfSpan;
  const arc = Math.sqrt(Math.max(0, 1.0 - Math.pow(s, 1.0 + k))) * (1.0 - 0.14 * s) + (1.0 - s) * 0.14 * s;
  // Blend crisp pointed tangent at apex
  const pointed = Math.pow(1.0 - s, 0.72);
  const y = rise * (0.58 * arc + 0.42 * pointed);
  return { x, y };
}

// ── Cathedral Procedural LiDAR Point Cloud + Wireframe Skeleton Builder ─────

function buildCathedralData() {
  const rng = createRng(60190421);
  const MAX_POINTS = 192000;

  const posBuf = new Float32Array(MAX_POINTS * 3);
  const colBuf = new Float32Array(MAX_POINTS * 3);
  const sizeBuf = new Float32Array(MAX_POINTS);
  const intBuf = new Float32Array(MAX_POINTS);
  const phaseBuf = new Float32Array(MAX_POINTS);
  let count = 0;

  // Wireframe line segments: [x1, y1, z1, x2, y2, z2, ...] + per-vertex colors
  const linePos = [];
  const lineCol = [];

  // Palette (linear-ready cool survey LiDAR tones)
  const COL_RIB = [0.78, 0.90, 1.0];
  const COL_STONE = [0.40, 0.60, 0.80];
  const COL_PIER = [0.56, 0.76, 0.94];
  const COL_TRACERY = [0.74, 0.88, 1.0];
  const COL_STAIR = [0.94, 0.84, 0.66];
  const COL_DOME = [0.68, 0.88, 1.0];
  const COL_DATUM = [0.28, 0.72, 0.88];
  const COL_AMBER = [1.0, 0.76, 0.40];

  function addPt(x, y, z, col, size, intensity, jitter = 0.018) {
    if (count >= MAX_POINTS) return;
    const jx = jitter > 0 ? (rng() - 0.5) * jitter : 0;
    const jy = jitter > 0 ? (rng() - 0.5) * jitter : 0;
    const jz = jitter > 0 ? (rng() - 0.5) * jitter : 0;

    const i3 = count * 3;
    posBuf[i3] = x + jx;
    posBuf[i3 + 1] = y + jy;
    posBuf[i3 + 2] = z + jz;

    // Slight realistic per-point return variation
    const v = 0.88 + rng() * 0.22;
    colBuf[i3] = Math.min(1.0, col[0] * v);
    colBuf[i3 + 1] = Math.min(1.0, col[1] * v);
    colBuf[i3 + 2] = Math.min(1.0, col[2] * v);

    sizeBuf[count] = size;
    intBuf[count] = intensity;
    phaseBuf[count] = rng() * Math.PI * 2;
    count++;
  }

  function addLine(x1, y1, z1, x2, y2, z2, c1 = COL_RIB, c2 = c1) {
    linePos.push(x1, y1, z1, x2, y2, z2);
    lineCol.push(c1[0], c1[1], c1[2], c2[0], c2[1], c2[2]);
  }

  function sampleLinePts(x1, y1, z1, x2, y2, z2, n, col, size, intensity, jitter = 0.025) {
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5;
      addPt(
        x1 + (x2 - x1) * t,
        y1 + (y2 - y1) * t,
        z1 + (z2 - z1) * t,
        col,
        size,
        intensity,
        jitter
      );
    }
  }

  function sampleRingPts(cx, cy, cz, r, n, axis, col, size, intensity, jitter = 0.02, addWire = false) {
    let px = 0;
    let py = 0;
    let pz = 0;
    const wireStep = Math.max(1, Math.floor(n / 48));
    let wpx = 0;
    let wpy = 0;
    let wpz = 0;
    let hasPrev = false;

    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const ca = Math.cos(a) * r;
      const sa = Math.sin(a) * r;
      if (axis === 'y') {
        px = cx + ca;
        py = cy;
        pz = cz + sa;
      } else if (axis === 'z') {
        px = cx + ca;
        py = cy + sa;
        pz = cz;
      } else {
        px = cx;
        py = cy + sa;
        pz = cz + ca;
      }
      if (i < n) {
        addPt(px, py, pz, col, size, intensity, jitter);
      }
      if (addWire && (i % wireStep === 0 || i === n)) {
        if (hasPrev) {
          addLine(wpx, wpy, wpz, px, py, pz, col);
        }
        wpx = px;
        wpy = py;
        wpz = pz;
        hasPrev = true;
      }
    }
  }

  // Architectural constants
  const NAVE_X = 6.2;
  const AISLE_X = 11.4;
  const TRANSEPT_X = 14.8;
  const PIER_ZS = [-28, -20, -12, -4, 4, 12, 20, 28];
  const BAY_ZS = [-24, -16, -8, 0, 8, 16, 24];

  // ── 1. Fluted Colonnade Piers & Aisle Buttress Pilasters (~36,000 pts) ────
  function buildClusteredPier(px, pz, height, coreR, isCrossing) {
    const shaftCount = isCrossing ? 12 : 8;
    const shaftR = isCrossing ? 0.24 : 0.17;
    const ringR = coreR + shaftR * 0.62;

    // Stepped octagonal plinth (y = 0 .. 1.25)
    for (let tier = 0; tier < 3; tier++) {
      const ty = tier * 0.42;
      const tr = ringR + (2 - tier) * 0.16 + 0.08;
      const segs = 8;
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2 + Math.PI / 8;
        const a1 = ((s + 1) / segs) * Math.PI * 2 + Math.PI / 8;
        const x0 = px + Math.cos(a0) * tr;
        const z0 = pz + Math.sin(a0) * tr;
        const x1 = px + Math.cos(a1) * tr;
        const z1 = pz + Math.sin(a1) * tr;
        sampleLinePts(x0, ty, z0, x1, ty, z1, 14, COL_PIER, 1.5, 0.72, 0.018);
        sampleLinePts(x0, ty, z0, x0, ty + 0.42, z0, 10, COL_STONE, 1.35, 0.55, 0.015);
      }
    }

    // Main vertical fluted colonnettes + recessed core flutes
    const levels = isCrossing ? 96 : 82;
    for (let s = 0; s < shaftCount; s++) {
      const ang = (s / shaftCount) * Math.PI * 2;
      const sx = px + Math.cos(ang) * ringR;
      const sz = pz + Math.sin(ang) * ringR;

      // Wireframe spine on major cardinal shafts
      if (s % (isCrossing ? 3 : 2) === 0) {
        addLine(sx, 1.2, sz, sx, height, sz, COL_PIER);
      }

      for (let k = 0; k < levels; k++) {
        const t = k / (levels - 1);
        const y = 1.2 + t * (height - 1.2);
        // 3 angular points around each flute front face
        for (let f = -1; f <= 1; f++) {
          const fa = ang + f * 0.55;
          const fx = sx + Math.cos(fa) * shaftR;
          const fz = sz + Math.sin(fa) * shaftR;
          addPt(fx, y, fz, f === 0 ? COL_RIB : COL_PIER, f === 0 ? 1.55 : 1.25, f === 0 ? 0.82 : 0.58, 0.02);
        }
      }
    }

    // Shaft rings (annulets) & foliate capitals
    const ringHeights = isCrossing ? [1.25, 5.6, 10.6, 13.8, height] : [1.25, 5.4, 10.4, height];
    for (const ry of ringHeights) {
      const rad = ry >= height - 0.1 ? ringR + 0.34 : ringR + 0.14;
      sampleRingPts(px, ry, pz, rad, isCrossing ? 64 : 48, 'y', COL_RIB, 1.65, 0.88, 0.016, true);
    }

    // Flared capital bell
    for (let step = 0; step < 5; step++) {
      const f = step / 4;
      const cy = height - 0.75 + f * 0.75;
      const cr = ringR + 0.06 + f * f * 0.36;
      sampleRingPts(px, cy, pz, cr, 36, 'y', COL_RIB, 1.45, 0.74, 0.02, false);
    }
  }

  for (const pz of PIER_ZS) {
    const isCrossing = Math.abs(pz) === 4;
    const pierH = isCrossing ? 14.4 : 11.2;
    const coreR = isCrossing ? 0.68 : 0.46;
    buildClusteredPier(-NAVE_X, pz, pierH, coreR, isCrossing);
    buildClusteredPier(NAVE_X, pz, pierH, coreR, isCrossing);

    // Outer aisle pilasters (skip transept opening at z = ±4 -> push out to transept)
    const outerX = isCrossing ? TRANSEPT_X : AISLE_X;
    for (const side of [-1, 1]) {
      const ox = side * outerX;
      addLine(ox, 0, pz, ox, 11.4, pz, COL_STONE);
      for (let k = 0; k < 56; k++) {
        const y = (k / 55) * 11.4;
        for (let w = -1; w <= 1; w++) {
          addPt(ox - side * 0.18, y, pz + w * 0.24, COL_PIER, 1.35, 0.62, 0.028);
        }
      }
      sampleRingPts(ox, 11.2, pz, 0.42, 24, 'y', COL_RIB, 1.5, 0.75, 0.018, false);
    }
  }

  // ── 2. Pointed Gothic Nave Vaults, Transverse & Diagonal Ribs (~44,000 pts) ──
  const VAULT_SPRING_Y = 11.2;
  const VAULT_APEX_Y = 20.6;
  const VAULT_RISE = VAULT_APEX_Y - VAULT_SPRING_Y;

  function buildTransverseArch(zPos, halfSpan, yBase, rise, pts, wireSegs, isCrossingArch = false) {
    let px = 0;
    let py = 0;
    for (let i = 0; i <= wireSegs; i++) {
      const u = -1 + (2 * i) / wireSegs;
      const p = samplePointedArch(u, halfSpan, rise, isCrossingArch ? 0.56 : 0.64);
      const ax = p.x;
      const ay = yBase + p.y;
      if (i > 0) {
        addLine(px, py, zPos, ax, ay, zPos, COL_RIB);
      }
      px = ax;
      py = ay;
    }

    // Thick moulded rib profile (3-strand rib bundle)
    for (let i = 0; i <= pts; i++) {
      const u = -1 + (2 * i) / pts;
      const p = samplePointedArch(u, halfSpan, rise, isCrossingArch ? 0.56 : 0.64);
      const ax = p.x;
      const ay = yBase + p.y;
      const spread = isCrossingArch ? 0.28 : 0.18;
      addPt(ax, ay, zPos, COL_RIB, isCrossingArch ? 1.9 : 1.65, 0.94, 0.022);
      addPt(ax, ay - 0.12, zPos - spread, COL_PIER, 1.35, 0.68, 0.024);
      addPt(ax, ay - 0.12, zPos + spread, COL_PIER, 1.35, 0.68, 0.024);
    }
  }

  // Transverse ribs across all pier stations
  for (const pz of PIER_ZS) {
    const isCrossing = Math.abs(pz) === 4;
    buildTransverseArch(
      pz,
      NAVE_X,
      isCrossing ? 11.4 : VAULT_SPRING_Y,
      isCrossing ? 8.8 : VAULT_RISE,
      isCrossing ? 260 : 195,
      32,
      isCrossing
    );
  }

  // Longitudinal ridge rib along nave spine (skip central crossing bay z ∈ [-4, 4])
  for (const [zA, zB] of [
    [-28, -4],
    [4, 28],
  ]) {
    addLine(0, VAULT_APEX_Y, zA, 0, VAULT_APEX_Y, zB, COL_RIB);
    sampleLinePts(0, VAULT_APEX_Y, zA, 0, VAULT_APEX_Y, zB, 420, COL_RIB, 1.65, 0.88, 0.024);
  }

  // Quadripartite diagonal ribs, tiercerons & luminous vaulted masonry webs for each non-crossing bay
  for (const bz of BAY_ZS) {
    if (bz === 0) continue; // Central crossing has the oculus dome!
    const z0 = bz - 4.0;
    const z1 = bz + 4.0;

    // Two crossing diagonal groin ribs
    for (const diag of [-1, 1]) {
      const steps = 190;
      const wireSteps = 26;
      let wx = 0;
      let wy = 0;
      let wz = 0;
      for (let i = 0; i <= steps; i++) {
        const u = -1 + (2 * i) / steps; // -1..+1
        const rx = u * NAVE_X;
        const rz = bz + diag * u * 4.0;
        const p = samplePointedArch(u, NAVE_X, VAULT_RISE, 0.54);
        const ry = VAULT_SPRING_Y + p.y;
        addPt(rx, ry, rz, COL_RIB, 1.6, 0.86, 0.022);
        addPt(rx, ry - 0.1, rz + 0.1, COL_STONE, 1.2, 0.56, 0.025);
      }
      for (let i = 0; i <= wireSteps; i++) {
        const u = -1 + (2 * i) / wireSteps;
        const rx = u * NAVE_X;
        const rz = bz + diag * u * 4.0;
        const p = samplePointedArch(u, NAVE_X, VAULT_RISE, 0.54);
        const ry = VAULT_SPRING_Y + p.y;
        if (i > 0) addLine(wx, wy, wz, rx, ry, rz, COL_PIER);
        wx = rx;
        wy = ry;
        wz = rz;
      }
    }

    // Tierceron secondary ribs radiating from the 4 bay corners to mid-ridge bosses
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const xStart = sx * NAVE_X;
        const zStart = bz + sz * 4.0;
        const zTarget = bz + sz * 1.85;
        for (let i = 0; i <= 72; i++) {
          const t = i / 72; // 0 at pier, 1 at ridge boss
          const u = 1.0 - t;
          const p = samplePointedArch(u, NAVE_X, VAULT_RISE, 0.58);
          const rx = xStart * (1 - t);
          const rz = zStart + (zTarget - zStart) * t;
          const ry = VAULT_SPRING_Y + p.y;
          addPt(rx, ry, rz, COL_PIER, 1.35, 0.72, 0.022);
        }
      }
    }

    // Central vault keystone boss
    sampleRingPts(0, VAULT_APEX_Y - 0.05, bz, 0.36, 28, 'y', COL_AMBER, 1.9, 0.96, 0.015, false);

    // Subtle curved vault web masonry courses (gives glowing canopy volume without clutter)
    const webSamples = 3550;
    for (let i = 0; i < webSamples; i++) {
      const u = rng() * 2 - 1; // across nave
      const v = rng() * 2 - 1; // along bay z
      const wx = u * NAVE_X;
      const wz = bz + v * 4.0;
      const archTrans = samplePointedArch(u, NAVE_X, VAULT_RISE, 0.62).y;
      // Subtle domical vault cell curvature along z
      const archLong = (1.0 - v * v) * 0.95 * (1.0 - Math.abs(u) * 0.55);
      const wy = VAULT_SPRING_Y + archTrans + archLong - 0.14;
      // Slight laser-scanner masonry course striping
      const courseBoost = Math.abs(Math.sin(wy * 4.8)) > 0.88 ? 0.64 : 0.36;
      addPt(wx, wy, wz, COL_STONE, 1.15, courseBoost, 0.035);
    }

    // Side aisle vaults (left & right aisles, y = 7.4..11.2)
    for (const side of [-1, 1]) {
      const midX = side * ((NAVE_X + AISLE_X) * 0.5);
      const halfAisle = (AISLE_X - NAVE_X) * 0.5;
      // Aisle diagonal ribs
      for (const diag of [-1, 1]) {
        for (let i = 0; i <= 84; i++) {
          const u = -1 + (2 * i) / 84;
          const ax = midX + u * halfAisle;
          const az = bz + diag * u * 4.0;
          const ay = 7.4 + samplePointedArch(u, halfAisle, 3.8, 0.6).y;
          addPt(ax, ay, az, COL_PIER, 1.35, 0.72, 0.02);
        }
      }
      // Aisle vault web points
      for (let i = 0; i < 780; i++) {
        const u = rng() * 2 - 1;
        const v = rng() * 2 - 1;
        const ax = midX + u * halfAisle;
        const az = bz + v * 4.0;
        const ay = 7.4 + samplePointedArch(u, halfAisle, 3.8, 0.6).y + (1 - v * v) * 0.35;
        addPt(ax, ay, az, COL_STONE, 1.1, 0.34, 0.032);
      }

      // External flying buttress flyers bracing the clerestory (visible through upper tracery)
      for (const zPier of [bz - 4.0, bz + 4.0]) {
        for (let tier = 0; tier < 2; tier++) {
          const yOuter = 11.4 + tier * 2.8;
          const yInner = 15.2 + tier * 2.9;
          for (let i = 0; i <= 52; i++) {
            const t = i / 52;
            const fx = side * (NAVE_X + 0.35 + (AISLE_X - NAVE_X - 0.35) * t);
            const fy = yInner + (yOuter - yInner) * t + Math.sin(t * Math.PI) * 0.85;
            addPt(fx, fy, zPier, COL_PIER, 1.35, 0.66, 0.022);
          }
        }
      }
    }
  }

  // ── 3. Nave Arcade, Triforium Gallery & Clerestory Windows (~24,000 pts) ──
  // Continuous horizontal stringcourses (triforium sill & clerestory sill)
  for (const side of [-1, 1]) {
    const nx = side * NAVE_X;
    for (const [zA, zB] of [
      [-28, -4],
      [4, 28],
    ]) {
      for (const sy of [11.2, 13.8, 18.8]) {
        addLine(nx, sy, zA, nx, sy, zB, COL_PIER);
        sampleLinePts(nx, sy, zA, nx, sy, zB, 210, COL_RIB, 1.45, 0.76, 0.02);
      }
    }
  }

  for (const bz of BAY_ZS) {
    if (bz === 0) continue;
    for (const side of [-1, 1]) {
      const nx = side * NAVE_X;

      // Ground nave arcade pointed arch (spanning z = bz - 4 .. bz + 4, y = 7.2..11.0)
      let prevZ = 0;
      let prevY = 0;
      for (let i = 0; i <= 88; i++) {
        const u = -1 + (2 * i) / 88;
        const p = samplePointedArch(u, 3.75, 3.7, 0.62);
        const az = bz + p.x;
        const ay = 7.3 + p.y;
        addPt(nx, ay, az, COL_RIB, 1.55, 0.84, 0.02);
        addPt(nx + side * 0.22, ay - 0.08, az, COL_PIER, 1.25, 0.60, 0.022);
        if (i % 4 === 0) {
          if (i > 0) addLine(nx, prevY, prevZ, nx, ay, az, COL_PIER);
          prevZ = az;
          prevY = ay;
        }
      }

      // Triforium blind/pierced arcade (4 mini pointed arches per bay, y = 11.3..13.6)
      for (let m = 0; m < 4; m++) {
        const mz = bz - 3.0 + m * 2.0;
        // Mini colonnettes
        sampleLinePts(nx, 11.3, mz - 0.85, nx, 12.6, mz - 0.85, 16, COL_PIER, 1.25, 0.62, 0.015);
        for (let i = 0; i <= 26; i++) {
          const u = -1 + (2 * i) / 26;
          const p = samplePointedArch(u, 0.85, 1.0, 0.64);
          addPt(nx, 12.55 + p.y, mz + p.x, COL_TRACERY, 1.3, 0.68, 0.015);
        }
      }

      // Clerestory twin lancet windows + upper circular oculus tracery (y = 14.0..18.6)
      for (const offset of [-1.45, 1.45]) {
        const lz = bz + offset;
        // Lancet jambs
        sampleLinePts(nx, 14.0, lz - 1.1, nx, 16.5, lz - 1.1, 22, COL_TRACERY, 1.3, 0.66, 0.016);
        sampleLinePts(nx, 14.0, lz + 1.1, nx, 16.5, lz + 1.1, 22, COL_TRACERY, 1.3, 0.66, 0.016);
        // Lancet pointed head
        for (let i = 0; i <= 34; i++) {
          const u = -1 + (2 * i) / 34;
          const p = samplePointedArch(u, 1.1, 1.45, 0.68);
          addPt(nx, 16.5 + p.y, lz + p.x, COL_TRACERY, 1.45, 0.78, 0.016);
        }
      }
      // Enclosing clerestory arch + central roselet oculus
      for (let i = 0; i <= 64; i++) {
        const u = -1 + (2 * i) / 64;
        const p = samplePointedArch(u, 3.2, 3.1, 0.60);
        addPt(nx, 15.6 + p.y, bz + p.x, COL_RIB, 1.5, 0.82, 0.018);
      }
      sampleRingPts(nx, 17.45, bz, 0.78, 36, 'x', COL_TRACERY, 1.45, 0.82, 0.014, false);

      // Outer aisle wall tall lancet windows (at x = ±AISLE_X)
      const ox = side * AISLE_X;
      for (const offset of [-1.5, 1.5]) {
        const wz = bz + offset;
        sampleLinePts(ox, 2.2, wz - 0.95, ox, 7.6, wz - 0.95, 28, COL_STONE, 1.25, 0.56, 0.02);
        sampleLinePts(ox, 2.2, wz + 0.95, ox, 7.6, wz + 0.95, 28, COL_STONE, 1.25, 0.56, 0.02);
        for (let i = 0; i <= 30; i++) {
          const u = -1 + (2 * i) / 30;
          const p = samplePointedArch(u, 0.95, 1.65, 0.68);
          addPt(ox, 7.6 + p.y, wz + p.x, COL_TRACERY, 1.4, 0.72, 0.018);
        }
      }
      // Outer aisle wall subtle vertical masonry scan lines
      for (let i = 0; i < 160; i++) {
        const wy = rng() * 10.6;
        const wz = bz + (rng() * 2 - 1) * 3.85;
        addPt(ox, wy, wz, COL_STONE, 1.1, 0.30, 0.03);
      }
    }
  }

  // ── 4. Central Crossing Oculus Dome, Lantern & Vertical Datum (~23,000 pts) ──
  // Crossing longitudinal pointed arches (connecting z = -4 to z = +4 at x = ±NAVE_X)
  for (const side of [-1, 1]) {
    const cx = side * NAVE_X;
    let pz = 0;
    let py = 0;
    for (let i = 0; i <= 160; i++) {
      const u = -1 + (2 * i) / 160;
      const p = samplePointedArch(u, 4.0, 6.2, 0.58);
      const ay = 13.8 + p.y;
      addPt(cx, ay, p.x, COL_RIB, 1.8, 0.92, 0.02);
      if (i % 5 === 0) {
        if (i > 0) addLine(cx, py, pz, cx, ay, p.x, COL_RIB);
        pz = p.x;
        py = ay;
      }
    }

    // Transept barrel/ribbed vault extending from x = ±NAVE_X to ±TRANSEPT_X
    for (let step = 0; step < 3; step++) {
      const tx = side * (NAVE_X + 2.8 + step * 2.8);
      for (let i = 0; i <= 90; i++) {
        const u = -1 + (2 * i) / 90;
        const p = samplePointedArch(u, 4.0, 6.0, 0.60);
        addPt(tx, 13.4 + p.y, p.x, COL_PIER, 1.45, 0.74, 0.022);
      }
    }
    // Transept rose window at x = ±TRANSEPT_X
    const txEnd = side * TRANSEPT_X;
    sampleRingPts(txEnd, 13.8, 0, 3.2, 120, 'x', COL_RIB, 1.65, 0.88, 0.018, true);
    sampleRingPts(txEnd, 13.8, 0, 1.6, 72, 'x', COL_TRACERY, 1.45, 0.78, 0.016, false);
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      sampleLinePts(
        txEnd,
        13.8 + Math.sin(a) * 0.55,
        Math.cos(a) * 0.55,
        txEnd,
        13.8 + Math.sin(a) * 3.2,
        Math.cos(a) * 3.2,
        24,
        COL_TRACERY,
        1.35,
        0.74,
        0.015
      );
    }
  }

  // Pendentives curving from the 4 crossing piers up to the circular dome drum (r = 5.65m at y = 16.0m)
  const DRUM_R = 5.65;
  const DRUM_BASE_Y = 15.8;
  const DRUM_TOP_Y = 19.2;
  const OCULUS_R = 2.15;
  const OCULUS_Y = 23.7;

  for (let i = 0; i < 4200; i++) {
    const ang = rng() * Math.PI * 2;
    const t = rng(); // 0 at lower pendentive, 1 at drum ring
    const y = 13.2 + t * (DRUM_BASE_Y - 13.2);
    // Corner-biased spherical pendentive radius
    const cornerBlend = Math.abs(Math.sin(2 * ang));
    const r = DRUM_R + (1.0 - t) * (1.2 + 0.9 * cornerBlend);
    if (Math.abs(Math.cos(ang) * r) <= NAVE_X + 0.3 && Math.abs(Math.sin(ang) * r) <= 4.35 + t * 1.6) {
      addPt(Math.cos(ang) * r, y, Math.sin(ang) * r, COL_STONE, 1.2, 0.44 + t * 0.24, 0.032);
    }
  }

  // Circular drum cornice rings
  sampleRingPts(0, DRUM_BASE_Y, 0, DRUM_R, 240, 'y', COL_RIB, 1.85, 0.94, 0.018, true);
  sampleRingPts(0, DRUM_BASE_Y + 0.45, 0, DRUM_R + 0.18, 180, 'y', COL_PIER, 1.45, 0.72, 0.018, false);
  sampleRingPts(0, DRUM_TOP_Y, 0, DRUM_R, 240, 'y', COL_RIB, 1.85, 0.94, 0.018, true);

  // 16 Drum colonnettes + arched drum lantern windows
  const DRUM_RIBS = 16;
  for (let k = 0; k < DRUM_RIBS; k++) {
    const a0 = (k / DRUM_RIBS) * Math.PI * 2;
    const a1 = ((k + 1) / DRUM_RIBS) * Math.PI * 2;
    const x0 = Math.cos(a0) * DRUM_R;
    const z0 = Math.sin(a0) * DRUM_R;
    addLine(x0, DRUM_BASE_Y, z0, x0, DRUM_TOP_Y, z0, COL_DOME);
    sampleLinePts(x0, DRUM_BASE_Y, z0, x0, DRUM_TOP_Y, z0, 44, COL_DOME, 1.5, 0.80, 0.018);

    // Mini pointed arch between adjacent drum colonnettes
    for (let i = 0; i <= 28; i++) {
      const u = -1 + (2 * i) / 28;
      const a = a0 + ((u + 1) * 0.5) * (a1 - a0);
      const p = samplePointedArch(u, 1.0, 1.15, 0.62);
      addPt(Math.cos(a) * DRUM_R, DRUM_BASE_Y + 1.85 + p.y, Math.sin(a) * DRUM_R, COL_TRACERY, 1.35, 0.74, 0.016);
    }

    // Ribbed dome meridian ribs rising from drum top to central oculus ring
    let prevX = x0;
    let prevY = DRUM_TOP_Y;
    let prevZ = z0;
    const domeSteps = 72;
    for (let i = 1; i <= domeSteps; i++) {
      const t = i / domeSteps;
      // Pointed Gothic dome profile
      const theta = t * (Math.PI * 0.48);
      const r = OCULUS_R + (DRUM_R - OCULUS_R) * Math.cos(theta);
      const y = DRUM_TOP_Y + (OCULUS_Y - DRUM_TOP_Y) * Math.pow(Math.sin(theta), 0.86);
      const dx = Math.cos(a0) * r;
      const dz = Math.sin(a0) * r;
      addPt(dx, y, dz, COL_DOME, 1.7, 0.90, 0.018);
      if (i % 6 === 0 || i === domeSteps) {
        addLine(prevX, prevY, prevZ, dx, y, dz, COL_DOME);
        prevX = dx;
        prevY = y;
        prevZ = dz;
      }
    }
  }

  // Coffered dome horizontal latitude rings + vaulted dome shell points
  for (let ring = 1; ring <= 4; ring++) {
    const t = ring / 5;
    const theta = t * (Math.PI * 0.48);
    const r = OCULUS_R + (DRUM_R - OCULUS_R) * Math.cos(theta);
    const y = DRUM_TOP_Y + (OCULUS_Y - DRUM_TOP_Y) * Math.pow(Math.sin(theta), 0.86);
    sampleRingPts(0, y, 0, r, 140, 'y', COL_PIER, 1.4, 0.74, 0.018, ring === 2 || ring === 4);
  }
  for (let i = 0; i < 7400; i++) {
    const t = rng();
    const ang = rng() * Math.PI * 2;
    const theta = t * (Math.PI * 0.48);
    const r = OCULUS_R + (DRUM_R - OCULUS_R) * Math.cos(theta);
    const y = DRUM_TOP_Y + (OCULUS_Y - DRUM_TOP_Y) * Math.pow(Math.sin(theta), 0.86);
    addPt(Math.cos(ang) * r, y, Math.sin(ang) * r, COL_STONE, 1.15, 0.42 + t * 0.25, 0.03);
  }

  // Open Oculus Rim + Crown Lantern Ring (accented with crisp amber/white)
  sampleRingPts(0, OCULUS_Y, 0, OCULUS_R, 180, 'y', COL_AMBER, 2.0, 0.98, 0.012, true);
  sampleRingPts(0, OCULUS_Y + 0.35, 0, OCULUS_R * 0.94, 140, 'y', COL_RIB, 1.7, 0.92, 0.012, true);

  // Vertical LiDAR Plumb-Line / Optical Calibration Column descending from oculus to floor
  addLine(0, 0.05, 0, 0, OCULUS_Y + 0.4, 0, COL_DATUM);
  for (let i = 0; i < 280; i++) {
    const y = (i / 279) * OCULUS_Y;
    const tick = i % 24 === 0;
    addPt(0, y, 0, tick ? COL_AMBER : COL_DATUM, tick ? 2.1 : 1.35, tick ? 0.95 : 0.65, 0.006);
    if (tick) {
      sampleRingPts(0, y, 0, 0.28, 16, 'y', COL_DATUM, 1.25, 0.55, 0.008, false);
    }
  }

  // ── 5. Cantilevered Piranesi Spiral Stairs & Aerial Bridges (~19,000 pts) ──
  function buildCantileveredSpiralStair(cx, cz, yStart, yEnd, turns, dir, startAngle) {
    const rInner = 0.44;
    const rOuter = 2.65;
    const totalSteps = 84;
    const hTotal = yEnd - yStart;
    const stepH = hTotal / totalSteps;

    // Central structural core spine
    addLine(cx, yStart, cz, cx, yEnd + 1.2, cz, COL_STAIR);
    for (let k = 0; k < 120; k++) {
      const y = yStart + (k / 119) * (hTotal + 1.0);
      const a = (k * 0.45);
      addPt(cx + Math.cos(a) * rInner, y, cz + Math.sin(a) * rInner, COL_PIER, 1.45, 0.76, 0.016);
      addPt(cx + Math.cos(a + Math.PI) * rInner, y, cz + Math.sin(a + Math.PI) * rInner, COL_PIER, 1.45, 0.76, 0.016);
    }

    let prevOx = 0;
    let prevOy = 0;
    let prevOz = 0;
    let prevHx = 0;
    let prevHy = 0;
    let prevHz = 0;

    for (let s = 0; s <= totalSteps; s++) {
      const t = s / totalSteps;
      const y = yStart + t * hTotal;
      const a = startAngle + dir * t * turns * Math.PI * 2;
      const aNext = startAngle + dir * ((s + 1) / totalSteps) * turns * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      const ix = cx + ca * rInner;
      const iz = cz + sa * rInner;
      const ox = cx + ca * rOuter;
      const oz = cz + sa * rOuter;

      // Handrail top point
      const hy = y + 1.08;
      const hx = cx + ca * (rOuter - 0.06);
      const hz = cz + sa * (rOuter - 0.06);

      if (s > 0) {
        addLine(prevOx, prevOy, prevOz, ox, y, oz, COL_STAIR);
        addLine(prevHx, prevHy, prevHz, hx, hy, hz, COL_RIB);
      }
      prevOx = ox;
      prevOy = y;
      prevOz = oz;
      prevHx = hx;
      prevHy = hy;
      prevHz = hz;

      if (s === totalSteps) break;

      // Cantilevered stone stair tread (front nosing, surface grid, sculpted tapering soffit)
      sampleLinePts(ix, y, iz, ox, y, oz, 24, COL_STAIR, 1.65, 0.88, 0.012);
      // Tapered underside cantilever beam
      sampleLinePts(ix, y - 0.24, iz, ox, y - 0.07, oz, 14, COL_PIER, 1.25, 0.56, 0.015);
      // Step riser & tread fill
      const midA = (a + aNext) * 0.5;
      const cm = Math.cos(midA);
      const sm = Math.sin(midA);
      for (let rStep = 0; rStep < 12; rStep++) {
        const rf = rInner + ((rStep + 0.5) / 12) * (rOuter - rInner);
        addPt(cx + cm * rf, y, cz + sm * rf, COL_STAIR, 1.35, 0.68, 0.016);
      }
      // Outer helical fascia edge
      sampleLinePts(
        ox,
        y,
        oz,
        cx + Math.cos(aNext) * rOuter,
        y + stepH,
        cz + Math.sin(aNext) * rOuter,
        7,
        COL_AMBER,
        1.55,
        0.86,
        0.01
      );
      // Fine vertical balustrade rod every step + handrail rail
      sampleLinePts(ox, y, oz, hx, hy, hz, 8, COL_TRACERY, 1.15, 0.54, 0.008);
      sampleLinePts(
        hx,
        hy,
        hz,
        cx + Math.cos(aNext) * (rOuter - 0.06),
        hy + stepH,
        cz + Math.sin(aNext) * (rOuter - 0.06),
        7,
        COL_RIB,
        1.5,
        0.82,
        0.01
      );
    }
  }

  // Two monumental Piranesi helical stairs flanking the crossing aisles
  buildCantileveredSpiralStair(-8.7, -8.0, 0.0, 14.2, 2.25, 1, 0.35);
  buildCantileveredSpiralStair(8.7, 8.0, 0.0, 14.2, 2.25, -1, Math.PI + 0.35);

  // Two dramatic Piranesi cantilevered aerial sky-bridges spanning across the nave
  function buildAerialBridge(zCenter, deckY) {
    const halfSpan = NAVE_X - 0.25;
    const halfW = 0.92;
    // Deck edges + balustrades
    for (const s of [-1, 1]) {
      const bz = zCenter + s * halfW;
      addLine(-halfSpan, deckY, bz, halfSpan, deckY, bz, COL_STAIR);
      addLine(-halfSpan, deckY + 1.05, bz, halfSpan, deckY + 1.05, bz, COL_RIB);
      sampleLinePts(-halfSpan, deckY, bz, halfSpan, deckY, bz, 150, COL_STAIR, 1.65, 0.86, 0.015);
      sampleLinePts(-halfSpan, deckY + 1.05, bz, halfSpan, deckY + 1.05, bz, 130, COL_RIB, 1.45, 0.76, 0.014);

      // Supporting pointed under-arch below deck
      let px = 0;
      let py = 0;
      for (let i = 0; i <= 110; i++) {
        const u = -1 + (2 * i) / 110;
        const p = samplePointedArch(u, halfSpan, 2.65, 0.56);
        const ax = p.x;
        const ay = deckY - 2.85 + p.y;
        addPt(ax, ay, bz, COL_RIB, 1.55, 0.84, 0.016);
        if (i % 5 === 0) {
          if (i > 0) addLine(px, py, bz, ax, ay, bz, COL_PIER);
          px = ax;
          py = ay;
        }
      }

      // Parapet posts & spandrel struts
      for (let k = -5; k <= 5; k++) {
        const x = (k / 5) * (halfSpan - 0.4);
        sampleLinePts(x, deckY, bz, x, deckY + 1.05, bz, 10, COL_TRACERY, 1.2, 0.58, 0.01);
        const u = x / halfSpan;
        const archY = deckY - 2.85 + samplePointedArch(u, halfSpan, 2.65, 0.56).y;
        sampleLinePts(x, archY, bz, x, deckY, bz, 12, COL_PIER, 1.2, 0.54, 0.012);
      }
    }

    // Bridge floor planking
    for (let i = 0; i < 650; i++) {
      const x = (rng() * 2 - 1) * halfSpan;
      const z = zCenter + (rng() * 2 - 1) * halfW;
      addPt(x, deckY, z, COL_STAIR, 1.25, 0.58, 0.018);
    }
  }

  buildAerialBridge(-12.0, 12.0);
  buildAerialBridge(12.0, 13.8);

  // ── 6. Monumental Choir & West Rose Windows + End Lancets (~16,500 pts) ──
  function buildEndFacade(zPos) {
    const roseY = 14.2;
    const roseR = 4.35;

    // Outer & inner concentric tracery rings
    sampleRingPts(0, roseY, zPos, roseR, 260, 'z', COL_RIB, 1.85, 0.94, 0.016, true);
    sampleRingPts(0, roseY, zPos, roseR * 0.72, 200, 'z', COL_TRACERY, 1.55, 0.84, 0.015, true);
    sampleRingPts(0, roseY, zPos, roseR * 0.34, 120, 'z', COL_AMBER, 1.65, 0.90, 0.014, true);

    // 12 radial spokes + 12 outer trefoil petals
    const petals = 12;
    for (let k = 0; k < petals; k++) {
      const a = (k / petals) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x0 = ca * (roseR * 0.34);
      const y0 = roseY + sa * (roseR * 0.34);
      const x1 = ca * roseR;
      const y1 = roseY + sa * roseR;
      addLine(x0, y0, zPos, x1, y1, zPos, COL_TRACERY);
      sampleLinePts(x0, y0, zPos, x1, y1, zPos, 46, COL_TRACERY, 1.45, 0.80, 0.014);

      // Petal ring nestled in outer tier
      const aMid = a + Math.PI / petals;
      const pr = roseR * 0.135;
      const pcx = Math.cos(aMid) * (roseR * 0.855);
      const pcy = roseY + Math.sin(aMid) * (roseR * 0.855);
      sampleRingPts(pcx, pcy, zPos, pr, 34, 'z', COL_TRACERY, 1.35, 0.76, 0.012, false);

      // Secondary inner petal ring
      const p2r = roseR * 0.11;
      const p2cx = Math.cos(aMid) * (roseR * 0.53);
      const p2cy = roseY + Math.sin(aMid) * (roseR * 0.53);
      sampleRingPts(p2cx, p2cy, zPos, p2r, 26, 'z', COL_PIER, 1.25, 0.68, 0.012, false);
    }

    // 5 tall choir/west lancet windows beneath the rose window (y = 1.6..9.0)
    for (let k = -2; k <= 2; k++) {
      const lx = k * 2.15;
      const hw = 0.82;
      const topStraight = 6.8;
      sampleLinePts(lx - hw, 1.6, zPos, lx - hw, topStraight, zPos, 48, COL_TRACERY, 1.4, 0.74, 0.015);
      sampleLinePts(lx + hw, 1.6, zPos, lx + hw, topStraight, zPos, 48, COL_TRACERY, 1.4, 0.74, 0.015);
      addLine(lx - hw, 1.6, zPos, lx - hw, topStraight, zPos, COL_PIER);
      addLine(lx + hw, 1.6, zPos, lx + hw, topStraight, zPos, COL_PIER);
      for (let i = 0; i <= 42; i++) {
        const u = -1 + (2 * i) / 42;
        const p = samplePointedArch(u, hw, 1.85, 0.70);
        addPt(lx + p.x, topStraight + p.y, zPos, COL_RIB, 1.55, 0.86, 0.015);
      }
    }

    // End wall spandrel masonry points
    for (let i = 0; i < 1600; i++) {
      const wx = (rng() * 2 - 1) * NAVE_X;
      const wy = rng() * 19.8;
      const dx = wx;
      const dy = wy - roseY;
      // Keep rose window interior transparent
      if (dx * dx + dy * dy < (roseR - 0.1) * (roseR - 0.1)) continue;
      // Stay below gable arch
      const archMaxY = VAULT_SPRING_Y + samplePointedArch(wx / NAVE_X, NAVE_X, VAULT_RISE, 0.64).y;
      if (wy > archMaxY) continue;
      addPt(wx, wy, zPos, COL_STONE, 1.15, 0.34, 0.03);
    }
  }

  buildEndFacade(-28.0);
  buildEndFacade(28.0);

  // ── 7. Surveyed Floor Datum Grid, Crossing Medallion & Elevation Ticks (~20,000 pts) ──
  // Primary floor wireframe datum axes
  addLine(-TRANSEPT_X - 1.5, 0.01, 0, TRANSEPT_X + 1.5, 0.01, 0, COL_DATUM);
  addLine(0, 0.01, -30.5, 0, 0.01, 30.5, COL_DATUM);

  // Regular floor survey grid lines (every 2.0m along X and Z)
  for (let gx = -12; gx <= 12; gx += 2) {
    const isMajor = gx % 4 === 0;
    const zLim = Math.abs(gx) <= AISLE_X ? 28.0 : 4.0;
    if (isMajor && Math.abs(gx) <= AISLE_X) {
      addLine(gx, 0.005, -zLim, gx, 0.005, zLim, COL_STONE);
    }
    const pts = isMajor ? 220 : 120;
    sampleLinePts(gx, 0.0, -zLim, gx, 0.0, zLim, pts, isMajor ? COL_DATUM : COL_STONE, isMajor ? 1.35 : 1.1, isMajor ? 0.58 : 0.34, 0.015);
  }
  for (let gz = -28; gz <= 28; gz += 2) {
    const isMajor = gz % 4 === 0;
    const xLim = Math.abs(gz) <= 4 ? TRANSEPT_X : AISLE_X;
    if (isMajor) {
      addLine(-xLim, 0.005, gz, xLim, 0.005, gz, COL_STONE);
    }
    const pts = isMajor ? 140 : 80;
    sampleLinePts(-xLim, 0.0, gz, xLim, 0.0, gz, pts, isMajor ? COL_DATUM : COL_STONE, isMajor ? 1.35 : 1.1, isMajor ? 0.58 : 0.34, 0.015);
  }

  // Concentric terrestrial LiDAR scanner range rings on the crossing floor
  for (const r of [1.5, 3.0, 4.5, 6.0, 8.5, 11.0]) {
    sampleRingPts(0, 0.01, 0, r, Math.round(r * 42), 'y', COL_DATUM, 1.45, 0.72, 0.012, r === 3.0 || r === 6.0);
  }

  // Subtle scattered LiDAR floor return & terrestrial scanner radial sweep traces
  const remainingFloor = Math.max(0, Math.min(13200, MAX_POINTS - count - 1200));
  for (let i = 0; i < remainingFloor; i++) {
    // Polar radial scan lines emanating from crossing scanner origin
    const r = Math.sqrt(rng()) * 27.0;
    const ang = rng() * Math.PI * 2;
    const fx = Math.cos(ang) * r;
    const fz = Math.sin(ang) * r;
    const inNave = Math.abs(fx) <= AISLE_X && Math.abs(fz) <= 28.0;
    const inTransept = Math.abs(fx) <= TRANSEPT_X && Math.abs(fz) <= 4.2;
    if (!inNave && !inTransept) continue;
    // Slight ring interference pattern like real terrestrial laser scan floors
    const scanRing = 0.5 + 0.5 * Math.sin(r * 7.2);
    addPt(fx, 0.0, fz, COL_STONE, 1.1, 0.18 + scanRing * 0.26, 0.014);
  }

  // Vertical elevation datum markers at the 4 crossing piers (0M, 6M, 12M, 18M, 24M)
  for (const elev of [6, 12, 18, 24]) {
    for (const sx of [-1, 1]) {
      const tx = sx * (NAVE_X + 0.9);
      addLine(tx - 0.35, elev, 0, tx + 0.35, elev, 0, COL_DATUM);
      addLine(tx, elev - 0.35, 0, tx, elev + 0.35, 0, COL_DATUM);
    }
  }

  // Subtle sparse atmospheric calibration dust points inside the cathedral volume
  const dustCount = Math.min(900, MAX_POINTS - count);
  for (let i = 0; i < dustCount; i++) {
    const dx = (rng() * 2 - 1) * NAVE_X * 1.45;
    const dy = 0.8 + rng() * 21.5;
    const dz = (rng() * 2 - 1) * 26.5;
    addPt(dx, dy, dz, COL_DATUM, 1.15, 0.22 + rng() * 0.18, 0.0);
  }

  // Pack exact-sized BufferGeometries
  const pointGeo = new THREE.BufferGeometry();
  pointGeo.setAttribute('position', new THREE.BufferAttribute(posBuf.slice(0, count * 3), 3));
  pointGeo.setAttribute('aColor', new THREE.BufferAttribute(colBuf.slice(0, count * 3), 3));
  pointGeo.setAttribute('aSize', new THREE.BufferAttribute(sizeBuf.slice(0, count), 1));
  pointGeo.setAttribute('aIntensity', new THREE.BufferAttribute(intBuf.slice(0, count), 1));
  pointGeo.setAttribute('aPhase', new THREE.BufferAttribute(phaseBuf.slice(0, count), 1));
  pointGeo.computeBoundingSphere();

  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  wireGeo.setAttribute('color', new THREE.Float32BufferAttribute(lineCol, 3));
  wireGeo.computeBoundingSphere();

  return {
    pointGeo,
    wireGeo,
    pointCount: count,
  };
}

// ── Custom GLSL Shaders ─────────────────────────────────────────────────────

function createLidarPointMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScanY: { value: 0.45 * CATHEDRAL_HEIGHT },
      uScanDir: { value: 1.0 },
      uGlow: { value: 1.15 },
      uPixelRatio: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aIntensity;
      attribute float aPhase;

      uniform float uTime;
      uniform float uScanY;
      uniform float uScanDir;
      uniform float uGlow;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vBaseEnergy;
      varying float vCoreHit;
      varying float vMidHit;
      varying float vTrail;
      varying float vIntensity;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float dy = position.y - uScanY;
        float absDy = abs(dy);

        // Razor-sharp horizontal laser cross-section hit + cyan echo falloff
        float coreHit = exp(-(absDy * absDy) / 0.042);
        float midHit = exp(-(absDy * absDy) / 0.92);

        // Directional phosphor persistence trailing behind the sweeping laser beam
        float trail = 0.0;
        if (abs(uScanDir) > 0.01) {
          float behind = -dy * uScanDir;
          if (behind >= -0.05) {
            float b = max(0.0, behind);
            trail = exp(-b * 0.58) * smoothstep(5.4, 0.0, b);
          }
        } else {
          trail = exp(-absDy * 0.72) * 0.55;
        }

        // Subtle rotating terrestrial scanner sweep shimmer
        float azim = atan(position.z, position.x);
        float sweepWave = 0.92 + 0.08 * sin(azim * 2.0 - uTime * 1.15 + aPhase);

        // Distance depth attenuation & fog fade at far extremes
        float dist = max(-mvPosition.z, 1.8);
        float depthFade = smoothstep(68.0, 14.0, dist);

        // Point size expands crisply inside the active laser slice
        float atten = 19.5 / dist;
        float boost = 1.0 + coreHit * 0.92 + midHit * 0.28;
        gl_PointSize = clamp(aSize * uPixelRatio * atten * boost, 1.15 * uPixelRatio, 6.8 * uPixelRatio);

        vColor = aColor;
        vBaseEnergy = aIntensity * sweepWave * depthFade;
        vCoreHit = coreHit * depthFade;
        vMidHit = midHit * depthFade;
        vTrail = trail * depthFade;
        vIntensity = aIntensity;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uGlow;

      varying vec3 vColor;
      varying float vBaseEnergy;
      varying float vCoreHit;
      varying float vMidHit;
      varying float vTrail;
      varying float vIntensity;

      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float r2 = dot(p, p);
        if (r2 > 0.25) discard;

        // Crisp laser point core + subtle optical micro-halo
        float core = exp(-r2 * 18.5);
        float halo = exp(-r2 * 5.2) * 0.36;
        float shape = core + halo;

        // Architectural base return (restrained so dense overlaps glow cleanly on pure #000000)
        vec3 col = vColor * vBaseEnergy * 0.34;

        // Trailing cyan echo wake behind the moving scan plane
        col += vec3(0.16, 0.76, 0.96) * vTrail * (0.28 + 0.25 * vIntensity);

        // Mid-band cyan + warm amber architectural intersection flare
        col += vec3(0.32, 0.92, 1.0) * vMidHit * 0.68;
        col += vec3(1.0, 0.68, 0.30) * vMidHit * smoothstep(0.62, 1.0, vIntensity) * 0.56;

        // Razor-sharp incandescent white laser slice directly on uScanY
        col += vec3(1.0, 0.99, 0.97) * vCoreHit * (1.85 + 0.55 * vIntensity);

        col *= uGlow * shape;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function createScanPlaneMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uGlow: { value: 1.15 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGlow;
      varying vec3 vLocalPos;

      void main() {
        // scanPlaneGeo.rotateX(-PI/2) bakes geometry flat into XZ -> local x = world x, local z = world z
        float wx = vLocalPos.x;
        float wz = vLocalPos.z;
        float r = length(vec2(wx, wz));

        // Soft architectural cathedral footprint mask (nave + transept envelope)
        float naveMask = (1.0 - smoothstep(9.5, 13.8, abs(wx))) * (1.0 - smoothstep(24.0, 29.5, abs(wz)));
        float tranMask = (1.0 - smoothstep(12.2, 16.0, abs(wx))) * (1.0 - smoothstep(3.5, 6.2, abs(wz)));
        float footprint = clamp(max(naveMask, tranMask), 0.0, 1.0);
        if (footprint <= 0.001) discard;

        // Fine 2m laser datum grid
        vec2 gMinor = abs(fract(vec2(wx, wz) * 0.5 + 0.5) - 0.5) / 0.5;
        float gridMinor = smoothstep(0.965, 1.0, max(1.0 - gMinor.x, 1.0 - gMinor.y));

        // Concentric rangefinder rings around crossing origin (0, 0)
        float ringWave = abs(fract(r * 0.25 + 0.5) - 0.5) * 2.0;
        float rings = smoothstep(0.06, 0.0, ringWave) * (1.0 - smoothstep(8.0, 15.0, r));

        // Subtle animated radar pulse ring expanding outward
        float pulseR = fract(uTime * 0.22) * 16.0;
        float pulseRing = exp(-pow(r - pulseR, 2.0) * 1.4) * (1.0 - pulseR / 16.0);

        // Rotating faint laser beam sector
        float ang = atan(wz, wx);
        float sweepAngle = mod(ang - uTime * 0.9, 6.2831853);
        float sector = exp(-sweepAngle * 2.2) * (1.0 - smoothstep(3.0, 16.5, r));

        vec3 col = vec3(0.0);
        col += vec3(0.18, 0.72, 0.95) * (gridMinor * 0.085 + rings * 0.16);
        col += vec3(0.45, 0.92, 1.0) * (pulseRing * 0.14 + sector * 0.065);
        // Subtle warm crosshair core at crossing center
        col += vec3(1.0, 0.80, 0.48) * exp(-r * r * 0.75) * 0.12;

        col *= footprint * uGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function createScanReticleGeometry() {
  const verts = [];
  const pushSeg = (x1, z1, x2, z2) => {
    verts.push(x1, 0, z1, x2, 0, z2);
  };

  // Concentric crossing reticle rings
  for (const r of [2.15, 5.65]) {
    const segs = 72;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      pushSeg(Math.cos(a0) * r, Math.sin(a0) * r, Math.cos(a1) * r, Math.sin(a1) * r);
    }
  }

  // Nave slice boundary corner ticks (x = ±6.2, z = ±28, ±12, ±4)
  for (const bz of [-28, -12, -4, 4, 12, 28]) {
    for (const sx of [-1, 1]) {
      const x = sx * 6.2;
      pushSeg(x - sx * 0.55, bz, x + sx * 0.55, bz);
      pushSeg(x, bz - 0.55, x, bz + 0.55);
    }
  }

  // Primary cardinal laser axes
  pushSeg(-14.6, 0, -2.6, 0);
  pushSeg(2.6, 0, 14.6, 0);
  pushSeg(0, -28.0, 0, -2.6);
  pushSeg(0, 2.6, 0, 28.0);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return geo;
}

// ── Minimal Top-Left Tabular-Numeral Telemetry HUD ──────────────────────────

const HUD_CSS = `
.s06-hud {
  position: absolute;
  inset: 0 0 36px 0;
  pointer-events: none;
  z-index: 12;
  font-family: var(--font-mono, 'JetBrains Mono', 'IBM Plex Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  color: #e6f0f7;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  user-select: none;
  transition: opacity 0.2s ease;
}

body.ui-hidden .s06-hud {
  opacity: 0;
}

.s06-corner {
  position: absolute;
  width: 10px;
  height: 10px;
  border-color: #25323d;
  border-style: solid;
  border-width: 0;
}
.s06-corner.tl { top: 14px; left: 14px; border-top-width: 1px; border-left-width: 1px; }
.s06-corner.tr { top: 14px; right: 14px; border-top-width: 1px; border-right-width: 1px; }
.s06-corner.bl { bottom: 14px; left: 14px; border-bottom-width: 1px; border-left-width: 1px; }
.s06-corner.br { bottom: 14px; right: 14px; border-bottom-width: 1px; border-right-width: 1px; }

.s06-panel {
  position: absolute;
  top: 24px;
  left: 24px;
  background: rgba(0, 0, 0, 0.72);
  border: 1px solid #202c36;
  padding: 9px 11px 8px 11px;
  min-width: 214px;
}

.s06-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 6px;
  margin-bottom: 7px;
  border-bottom: 1px solid #1a242c;
  font-size: 9px;
  color: #7f95a6;
  letter-spacing: 0.14em;
}

.s06-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #c8dce8;
}

.s06-dot {
  width: 5px;
  height: 5px;
  background: #48e5ff;
  display: inline-block;
  box-shadow: 0 0 6px rgba(72, 229, 255, 0.75);
  animation: s06-pulse 2.2s ease-in-out infinite;
}

.s06-dot.is-hold {
  background: #f5b963;
  box-shadow: 0 0 5px rgba(245, 185, 99, 0.65);
  animation: none;
}

@keyframes s06-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.s06-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  column-gap: 14px;
  row-gap: 5px;
  align-items: baseline;
}

.s06-k {
  font-size: 9px;
  color: #5e7282;
  letter-spacing: 0.11em;
}

.s06-v {
  font-size: 11px;
  color: #f0f6fa;
  text-align: right;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.s06-v-accent {
  color: #7ee8ff;
}

.s06-v-muted {
  color: #8ea4b5;
  font-size: 10px;
}

.s06-bar-track {
  margin-top: 7px;
  height: 2px;
  background: #141d24;
  position: relative;
  overflow: hidden;
}

.s06-bar-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 45%;
  background: linear-gradient(90deg, #288fb5, #9bf0ff);
}

@media (max-width: 720px) {
  .s06-panel {
    top: 16px;
    left: 16px;
    padding: 7px 9px;
    min-width: 176px;
  }
  .s06-v { font-size: 10px; }
}
`;

function formatPointCount(n) {
  return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} PTS`;
}

function createLidarHUD(container, pointCount) {
  let styleEl = document.getElementById(HUD_STYLE_ID);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = HUD_STYLE_ID;
    styleEl.textContent = HUD_CSS;
    document.head.appendChild(styleEl);
  }

  const root = document.createElement('div');
  root.className = 'scene-hud s06-hud';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `
    <span class="s06-corner tl"></span>
    <span class="s06-corner tr"></span>
    <span class="s06-corner bl"></span>
    <span class="s06-corner br"></span>

    <div class="s06-panel">
      <div class="s06-head">
        <span>LIDAR // KATHEDRALE-06</span>
        <span class="s06-status"><span class="s06-dot" data-f="dot"></span><span data-f="mode">SCAN</span></span>
      </div>
      <div class="s06-grid">
        <span class="s06-k">PUNKTE</span>
        <span class="s06-v" data-f="pts">${formatPointCount(pointCount)}</span>
        <span class="s06-k">SCAN Z/Y</span>
        <span class="s06-v s06-v-accent" data-f="scanY">+10.80 M</span>
        <span class="s06-k">ECHO-GAIN</span>
        <span class="s06-v" data-f="echo">115% · +1.2 DB</span>
        <span class="s06-k">DATUM</span>
        <span class="s06-v s06-v-muted" data-f="datum">00.0 – 24.0 M</span>
      </div>
      <div class="s06-bar-track"><div class="s06-bar-fill" data-f="bar"></div></div>
    </div>
  `;

  (container || document.body).appendChild(root);

  const elDot = root.querySelector('[data-f="dot"]');
  const elMode = root.querySelector('[data-f="mode"]');
  const elScanY = root.querySelector('[data-f="scanY"]');
  const elEcho = root.querySelector('[data-f="echo"]');
  const elBar = root.querySelector('[data-f="bar"]');

  return {
    update(scanY, scanDir, speed, glow) {
      const isHold = speed <= 0.001;
      elDot.classList.toggle('is-hold', isHold);
      elMode.textContent = isHold ? 'FIX' : 'SCAN';

      const arrow = isHold ? '■' : scanDir >= 0 ? '▲' : '▼';
      elScanY.textContent = `+${scanY.toFixed(2).padStart(5, '0')} M ${arrow}`;

      const db = 20 * Math.log10(Math.max(0.05, glow));
      const dbStr = `${db >= 0 ? '+' : ''}${db.toFixed(1)} DB`;
      elEcho.textContent = `${Math.round(glow * 100)}% · ${dbStr}`;

      const pct = Math.max(0, Math.min(100, (scanY / CATHEDRAL_HEIGHT) * 100));
      elBar.style.width = `${pct.toFixed(1)}%`;
    },
    dispose() {
      if (root.parentNode) {
        root.parentNode.removeChild(root);
      }
      const existingStyle = document.getElementById(HUD_STYLE_ID);
      if (existingStyle && existingStyle.parentNode) {
        existingStyle.parentNode.removeChild(existingStyle);
      }
    },
  };
}

// ── Scene 06 Module Definition ──────────────────────────────────────────────

export default {
  id: '06',
  title: 'LIDAR-KATHEDRALE',

  controls: [
    {
      key: 'scanHeight',
      label: 'SCHNITT',
      min: 0.0,
      max: 1.0,
      step: 0.01,
      defaultValue: 0.45,
      format: (v) => `${(v * 24).toFixed(1)} M`,
    },
    {
      key: 'speed',
      label: 'SCAN-TEMPO',
      min: 0.0,
      max: 2.0,
      step: 0.05,
      defaultValue: 0.55,
      format: (v) => `${v.toFixed(2)}×`,
    },
    {
      key: 'glow',
      label: 'INTENSITAET',
      min: 0.4,
      max: 2.0,
      step: 0.05,
      defaultValue: 1.15,
      format: (v) => `${Math.round(v * 100)}%`,
    },
  ],

  create() {
    let scene = null;
    let camera = null;
    let rendererRef = null;
    let lidarHUD = null;

    let pointGeo = null;
    let pointMat = null;
    let pointCloud = null;

    let wireGeo = null;
    let wireMat = null;
    let wireSkeleton = null;

    let scanPlaneGeo = null;
    let scanPlaneMat = null;
    let scanPlaneMesh = null;

    let scanReticleGeo = null;
    let scanReticleMat = null;
    let scanReticleLines = null;

    let onPointerMove = null;
    let onPointerLeave = null;

    const state = {
      scanHeight: 0.45,
      speed: 0.55,
      glow: 1.15,
    };

    // Continuous scan sweep accumulator (triangle wave over [0, 2) -> [0, 1])
    let autoSweep = 0;
    let currentScanY = 0.45 * CATHEDRAL_HEIGHT;
    let currentScanDir = 1.0;
    let hudAccum = 0;

    // Smooth mouse parallax
    const pointerTarget = new THREE.Vector2(0, 0);
    const pointerSmooth = new THREE.Vector2(0, 0);
    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();

    function computeScanState() {
      if (state.speed <= 0.001) {
        currentScanY = Math.max(0, Math.min(1, state.scanHeight)) * CATHEDRAL_HEIGHT;
        currentScanDir = 0.0;
        return;
      }
      // Triangle wave: at autoSweep = 0, value equals state.scanHeight exactly
      const raw = (((state.scanHeight + autoSweep) % 2.0) + 2.0) % 2.0;
      const tri = raw <= 1.0 ? raw : 2.0 - raw;
      currentScanY = tri * CATHEDRAL_HEIGHT;
      currentScanDir = raw <= 1.0 ? 1.0 : -1.0;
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

        if (params) {
          if (typeof params.scanHeight === 'number') state.scanHeight = params.scanHeight;
          if (typeof params.speed === 'number') state.speed = params.speed;
          if (typeof params.glow === 'number') state.glow = params.glow;
        }

        // Pure AMOLED black background & direct linear additive luminance
        renderer.setClearColor(0x000000, 1);
        renderer.shadowMap.enabled = false;
        renderer.toneMapping = THREE.NoToneMapping;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x000000);

        camera = new THREE.PerspectiveCamera(52, width / Math.max(height, 1), 0.15, 140);

        // Build ~176k architectural LiDAR point cloud & 1px hairline structural skeleton
        const built = buildCathedralData();
        pointGeo = built.pointGeo;
        wireGeo = built.wireGeo;

        const dpr = renderer.getPixelRatio();

        pointMat = createLidarPointMaterial();
        pointMat.uniforms.uPixelRatio.value = dpr;
        pointMat.uniforms.uGlow.value = state.glow;

        pointCloud = new THREE.Points(pointGeo, pointMat);
        pointCloud.frustumCulled = false;
        scene.add(pointCloud);

        // Ultra-fine 1px architectural wireframe structural skeleton
        wireMat = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.17,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        wireSkeleton = new THREE.LineSegments(wireGeo, wireMat);
        wireSkeleton.frustumCulled = false;
        scene.add(wireSkeleton);

        // Luminous horizontal laser scan plane slice
        scanPlaneGeo = new THREE.PlaneGeometry(34, 62);
        scanPlaneGeo.rotateX(-Math.PI / 2);
        scanPlaneMat = createScanPlaneMaterial();
        scanPlaneMat.uniforms.uGlow.value = state.glow;
        scanPlaneMesh = new THREE.Mesh(scanPlaneGeo, scanPlaneMat);
        scene.add(scanPlaneMesh);

        // Crisp 1px horizontal laser reticle frame riding with uScanY
        scanReticleGeo = createScanReticleGeometry();
        scanReticleMat = new THREE.LineBasicMaterial({
          color: 0x7ae8ff,
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        scanReticleLines = new THREE.LineSegments(scanReticleGeo, scanReticleMat);
        scene.add(scanReticleLines);

        // Initialize scan plane height & telemetry HUD
        autoSweep = 0;
        computeScanState();
        pointMat.uniforms.uScanY.value = currentScanY;
        pointMat.uniforms.uScanDir.value = currentScanDir;
        scanPlaneMesh.position.y = currentScanY;
        scanReticleLines.position.y = currentScanY;

        lidarHUD = createLidarHUD(container, built.pointCount);
        lidarHUD.update(currentScanY, currentScanDir, state.speed, state.glow);

        // Subtle pointer parallax
        onPointerMove = (e) => {
          const w = Math.max(1, viewport.clientWidth);
          const h = Math.max(1, viewport.clientHeight);
          pointerTarget.set(((e.clientX - viewport.getBoundingClientRect().left) / w) * 2 - 1, -(((e.clientY - viewport.getBoundingClientRect().top) / h) * 2 - 1));
        };
        onPointerLeave = () => {
          pointerTarget.set(0, 0);
        };
        window.addEventListener('pointermove', onPointerMove, { passive: true });
        window.addEventListener('pointerleave', onPointerLeave, { passive: true });

        // Place camera at opening cathedral nave vantage
        this.update(0, 0, state);
      },

      setParam(key, value) {
        const num = Number(value);
        if (!Number.isFinite(num)) return;
        if (key === 'scanHeight') {
          state.scanHeight = Math.max(0, Math.min(1, num));
          if (state.speed <= 0.001) {
            autoSweep = 0;
          }
          computeScanState();
        } else if (key === 'speed') {
          state.speed = Math.max(0, Math.min(2, num));
          if (state.speed <= 0.001) {
            autoSweep = 0;
          }
          computeScanState();
        } else if (key === 'glow') {
          state.glow = Math.max(0.4, Math.min(2.0, num));
        }
      },

      update(dt, elapsed, params) {
        if (!scene || !camera) return;

        if (params) {
          if (typeof params.scanHeight === 'number') state.scanHeight = params.scanHeight;
          if (typeof params.speed === 'number') state.speed = params.speed;
          if (typeof params.glow === 'number') state.glow = params.glow;
        }

        // Advance horizontal laser scan sweep
        if (state.speed > 0.001) {
          autoSweep = (autoSweep + dt * state.speed * 0.115) % 2.0;
        }
        computeScanState();

        const dpr = rendererRef ? rendererRef.getPixelRatio() : 1;

        if (pointMat) {
          pointMat.uniforms.uTime.value = elapsed;
          pointMat.uniforms.uScanY.value = currentScanY;
          pointMat.uniforms.uScanDir.value = currentScanDir;
          pointMat.uniforms.uGlow.value = state.glow;
          pointMat.uniforms.uPixelRatio.value = dpr;
        }

        if (wireMat) {
          wireMat.opacity = Math.min(0.32, 0.14 * state.glow);
        }

        if (scanPlaneMesh && scanPlaneMat) {
          scanPlaneMesh.position.y = currentScanY;
          scanPlaneMat.uniforms.uTime.value = elapsed;
          scanPlaneMat.uniforms.uGlow.value = state.glow;
        }

        if (scanReticleLines && scanReticleMat) {
          scanReticleLines.position.y = currentScanY;
          scanReticleMat.opacity = Math.min(0.55, 0.28 * state.glow);
        }

        // Smooth damped pointer parallax
        const pLerp = 1 - Math.exp(-dt * 3.6);
        pointerSmooth.lerp(pointerTarget, pLerp);

        // Majestic slow camera orbit gliding along the vaulted nave & rising toward the oculus dome
        const t = elapsed * 0.085;
        const baseX = Math.sin(t * 0.92) * 3.65;
        const baseY = 5.4 + Math.sin(t * 0.64 + 0.35) * 2.85 + Math.cos(t * 0.31) * 1.1;
        const baseZ = 18.8 * Math.cos(t * 0.54) + 2.4;

        camPos.set(
          baseX + pointerSmooth.x * 1.35,
          Math.max(1.8, baseY + pointerSmooth.y * 0.95),
          baseZ
        );

        // Gaze drifts organically between the crossing oculus dome, vaulted nave spine & apse rose window
        const lookX = Math.sin(t * 0.45) * 1.4 - pointerSmooth.x * 1.1;
        const lookY = 12.6 + Math.cos(t * 0.58) * 3.4 - pointerSmooth.y * 0.85;
        const lookZ = -8.5 + Math.sin(t * 0.54) * 9.5;
        camLook.set(lookX, lookY, lookZ);

        camera.position.copy(camPos);
        camera.lookAt(camLook);

        // Update tabular-numeral LiDAR telemetry HUD at ~15 Hz
        hudAccum += dt;
        if (lidarHUD && (hudAccum >= 0.066 || dt === 0)) {
          hudAccum = 0;
          lidarHUD.update(currentScanY, currentScanDir, state.speed, state.glow);
        }
      },

      render(r) {
        const targetRenderer = r || rendererRef;
        if (targetRenderer && scene && camera) {
          targetRenderer.render(scene, camera);
        }
      },

      resize(width, height) {
        if (!camera) return;
        const safeW = Math.max(1, width);
        const safeH = Math.max(1, height);
        camera.aspect = safeW / safeH;
        camera.updateProjectionMatrix();

        if (pointMat && rendererRef) {
          pointMat.uniforms.uPixelRatio.value = rendererRef.getPixelRatio();
        }
      },

      dispose() {
        if (onPointerMove) {
          window.removeEventListener('pointermove', onPointerMove);
          onPointerMove = null;
        }
        if (onPointerLeave) {
          window.removeEventListener('pointerleave', onPointerLeave);
          onPointerLeave = null;
        }
        if (lidarHUD) {
          lidarHUD.dispose();
          lidarHUD = null;
        }
        if (scene) {
          if (pointCloud) scene.remove(pointCloud);
          if (wireSkeleton) scene.remove(wireSkeleton);
          if (scanPlaneMesh) scene.remove(scanPlaneMesh);
          if (scanReticleLines) scene.remove(scanReticleLines);
        }
        if (pointGeo) {
          pointGeo.dispose();
          pointGeo = null;
        }
        if (pointMat) {
          pointMat.dispose();
          pointMat = null;
        }
        if (wireGeo) {
          wireGeo.dispose();
          wireGeo = null;
        }
        if (wireMat) {
          wireMat.dispose();
          wireMat = null;
        }
        if (scanPlaneGeo) {
          scanPlaneGeo.dispose();
          scanPlaneGeo = null;
        }
        if (scanPlaneMat) {
          scanPlaneMat.dispose();
          scanPlaneMat = null;
        }
        if (scanReticleGeo) {
          scanReticleGeo.dispose();
          scanReticleGeo = null;
        }
        if (scanReticleMat) {
          scanReticleMat.dispose();
          scanReticleMat = null;
        }
        pointCloud = null;
        wireSkeleton = null;
        scanPlaneMesh = null;
        scanReticleLines = null;
        rendererRef = null;
        scene = null;
        camera = null;
      },
    };
  },
};
