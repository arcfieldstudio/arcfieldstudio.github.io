import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/**
 * Scene 02 — ORBITAL-TERMINAL
 * Cassette-Futurism AMOLED Orbital Data Center Terminal (#000000):
 * - Procedural rotating space station / orbital data center built in crisp 1px
 *   hidden-line wireframe (EdgesGeometry + black polygon-offset occlusion cores)
 * - Concentric astrometry graticule, inclined elliptical orbits & relay satellites
 * - Minimal tabular-numeral telemetry HUD (Umlaufzeit, Inklination, Kamera 1–3)
 * - Subtle CRT-scanline + phosphor micro-halo postprocessing pass
 */

// ── Camera Presets ──────────────────────────────────────────────────────────

const CAMERA_PRESETS = {
  1: {
    code: 'CAM-01 ISO',
    desc: 'ISOMETRIE',
    position: new THREE.Vector3(8.85, 5.35, 10.65),
    target: new THREE.Vector3(0.0, 0.0, 0.0),
    fov: 40,
    driftAmp: 0.28,
    driftSpeed: 0.085,
  },
  2: {
    code: 'CAM-02 POLAR',
    desc: 'BAHN-PLOT',
    position: new THREE.Vector3(0.95, 21.4, 5.75),
    target: new THREE.Vector3(0.0, 0.0, 0.0),
    fov: 42,
    driftAmp: 0.42,
    driftSpeed: 0.06,
  },
  3: {
    code: 'CAM-03 NAH-DOCK',
    desc: 'RECHENKERN',
    position: new THREE.Vector3(3.85, -1.05, 4.95),
    target: new THREE.Vector3(0.0, 0.25, 0.0),
    fov: 35,
    driftAmp: 0.24,
    driftSpeed: 0.115,
  },
};

// ── Subtle CRT-Scanline Postprocessing Shader ───────────────────────────────

const CRTScanlineShader = {
  name: 'CRTScanlineShader',
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uPixelRatio: { value: 1.0 },
    uTime: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uPixelRatio;
    uniform float uTime;
    varying vec2 vUv;

    vec3 linearToSRGB(vec3 c) {
      vec3 lo = c * 12.92;
      vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
      return mix(lo, hi, step(vec3(0.0031308), c));
    }

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec3 base = texture2D(tDiffuse, vUv).rgb;

      // Whisper-subtle horizontal CRT phosphor halo along bright 1px vector strokes
      float hStep = texel.x * max(1.0, uPixelRatio * 0.9);
      vec3 h1 = texture2D(tDiffuse, vUv + vec2(hStep, 0.0)).rgb
              + texture2D(tDiffuse, vUv - vec2(hStep, 0.0)).rgb;
      vec3 h2 = texture2D(tDiffuse, vUv + vec2(hStep * 2.2, 0.0)).rgb
              + texture2D(tDiffuse, vUv - vec2(hStep * 2.2, 0.0)).rgb;
      vec3 halo = (h1 * 0.065 + h2 * 0.025);
      // Slight cool-phosphor tint on halo only; pure #000000 stays strictly 0.0
      vec3 col = base + halo * vec3(0.92, 0.98, 1.0);

      // Very fine horizontal scanline modulation (~6% depth, synced to CSS pixels)
      float logicalY = gl_FragCoord.y / max(uPixelRatio, 1.0);
      float scan = 0.5 + 0.5 * sin(logicalY * 3.14159265 * 0.85);
      col *= (0.938 + 0.062 * scan);

      // Barely perceptible slow rolling vertical refresh wave (multiplicative: keeps black at #000000)
      float rollPos = fract(-uTime * 0.095);
      float rollDist = abs(vUv.y - rollPos);
      rollDist = min(rollDist, 1.0 - rollDist);
      float rollBand = exp(-rollDist * rollDist * 220.0);
      col *= (1.0 + 0.032 * rollBand);

      // Subtle CRT corner attenuation (preserves pure AMOLED black)
      vec2 centered = (vUv - 0.5) * 2.0;
      float r2 = dot(centered, centered);
      float vignette = 1.0 - smoothstep(0.68, 2.05, r2) * 0.16;
      col *= vignette;

      // Convert linear render target to sRGB output
      col = linearToSRGB(clamp(col, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

// ── Crisp Square Micro-Beacon Points Shader ─────────────────────────────────

function createBeaconMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vPulse;

      void main() {
        vColor = aColor;
        float wave = 0.5 + 0.5 * sin(uTime * 2.6 + aPhase);
        // Subtle crisp telemetry blink (0.45..1.0)
        vPulse = 0.48 + 0.52 * smoothstep(0.15, 0.92, wave);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
        float atten = clamp(12.0 / max(-mvPos.z, 1.5), 0.7, 1.65);
        gl_PointSize = max(2.0, aSize * uPixelRatio * atten);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        // Sharp crisp square telemetry pixel
        vec2 d = abs(gl_PointCoord - 0.5);
        if (max(d.x, d.y) > 0.45) discard;
        gl_FragColor = vec4(vColor * vPulse, 1.0);
      }
    `,
    transparent: false,
    depthTest: true,
    depthWrite: false,
  });
}

// ── Telemetry HUD Styles & Builder ──────────────────────────────────────────

const HUD_STYLE_ID = 'scene02-orbital-hud-style';

const HUD_CSS = `
.s02-hud {
  position: absolute;
  inset: 0 0 36px 0;
  pointer-events: none;
  z-index: 12;
  font-family: var(--font-mono, 'JetBrains Mono', 'IBM Plex Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  color: #e6ecef;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  user-select: none;
}

.s02-corner {
  position: absolute;
  width: 11px;
  height: 11px;
  border-color: #2b333a;
  border-style: solid;
  border-width: 0;
}
.s02-corner.tl { top: 14px; left: 14px; border-top-width: 1px; border-left-width: 1px; }
.s02-corner.tr { top: 14px; right: 14px; border-top-width: 1px; border-right-width: 1px; }
.s02-corner.bl { bottom: 14px; left: 14px; border-bottom-width: 1px; border-left-width: 1px; }
.s02-corner.br { bottom: 14px; right: 14px; border-bottom-width: 1px; border-right-width: 1px; }

.s02-panel {
  position: absolute;
  top: 24px;
  background: rgba(0, 0, 0, 0.72);
  border: 1px solid #232a30;
  padding: 9px 11px 8px 11px;
  min-width: 212px;
}

.s02-panel-left {
  left: 24px;
}

.s02-panel-right {
  right: 24px;
  min-width: 204px;
}

.s02-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 6px;
  margin-bottom: 7px;
  border-bottom: 1px solid #1e2429;
  font-size: 9px;
  color: #8b97a0;
  letter-spacing: 0.14em;
}

.s02-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #c8d2d9;
}

.s02-dot {
  width: 5px;
  height: 5px;
  background: #62e6a8;
  display: inline-block;
  animation: s02-blink 2.4s steps(2, end) infinite;
}

@keyframes s02-blink {
  0%, 72% { opacity: 1; }
  73%, 100% { opacity: 0.25; }
}

.s02-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  column-gap: 14px;
  row-gap: 5px;
  align-items: baseline;
}

.s02-k {
  font-size: 9px;
  color: #65717a;
  letter-spacing: 0.11em;
}

.s02-v {
  font-size: 11px;
  color: #f4f7f9;
  text-align: right;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.s02-v-muted {
  color: #9ba7b0;
  font-size: 10px;
}

.s02-cam-pills {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  margin-top: 7px;
  padding-top: 6px;
  border-top: 1px solid #1e2429;
}

.s02-pill {
  font-size: 9px;
  padding: 2px 5px;
  border: 1px solid #262e34;
  color: #65717a;
  letter-spacing: 0.09em;
}

.s02-pill.is-active {
  border-color: #ffffff;
  color: #000000;
  background: #ffffff;
}

@media (max-width: 720px) {
  .s02-panel {
    top: 16px;
    padding: 7px 9px;
    min-width: 168px;
  }
  .s02-panel-left { left: 16px; }
  .s02-panel-right { right: 16px; min-width: 158px; }
  .s02-v { font-size: 10px; }
}
`;

function formatMissionTime(seconds) {
  const baseSec = 418 * 3600 + 12 * 60 + 44 + seconds;
  const hrs = Math.floor(baseSec / 3600);
  const mins = Math.floor((baseSec % 3600) / 60);
  const secs = Math.floor(baseSec % 60);
  const tenths = Math.floor((baseSec - Math.floor(baseSec)) * 10);
  const hh = String(hrs).padStart(4, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return `T+ ${hh}:${mm}:${ss}.${tenths}`;
}

function createTelemetryHUD(container) {
  let styleEl = document.getElementById(HUD_STYLE_ID);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = HUD_STYLE_ID;
    styleEl.textContent = HUD_CSS;
    document.head.appendChild(styleEl);
  }

  const root = document.createElement('div');
  root.className = 'scene-hud s02-hud';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `
    <span class="s02-corner tl"></span>
    <span class="s02-corner tr"></span>
    <span class="s02-corner bl"></span>
    <span class="s02-corner br"></span>

    <div class="s02-panel s02-panel-left">
      <div class="s02-head">
        <span>ORB-DC // KNOTEN-02</span>
        <span class="s02-status"><span class="s02-dot"></span>NOMINAL</span>
      </div>
      <div class="s02-grid">
        <span class="s02-k">UMLAUFZEIT</span>
        <span class="s02-v" data-f="period">92.64 MIN</span>
        <span class="s02-k">INKLINATION</span>
        <span class="s02-v" data-f="inclination">51.642°</span>
        <span class="s02-k">BAHNHÖHE</span>
        <span class="s02-v s02-v-muted" data-f="altitude">418.2 KM · 7.66 KM/S</span>
        <span class="s02-k">BAHNPHASE</span>
        <span class="s02-v s02-v-muted" data-f="phase">000.0°</span>
      </div>
    </div>

    <div class="s02-panel s02-panel-right">
      <div class="s02-head">
        <span>TELEMETRIE</span>
        <span data-f="camCode">CAM-01 ISO</span>
      </div>
      <div class="s02-grid">
        <span class="s02-k">MISSIONSZEIT</span>
        <span class="s02-v" data-f="met">T+ 0418:12:44.0</span>
        <span class="s02-k">AZIMUT</span>
        <span class="s02-v s02-v-muted" data-f="azimuth">000.0°</span>
        <span class="s02-k">ZENTRIFUGE</span>
        <span class="s02-v s02-v-muted" data-f="rpm">1.84 RPM</span>
      </div>
      <div class="s02-cam-pills">
        <span class="s02-pill is-active" data-cam="1">[1] ISO</span>
        <span class="s02-pill" data-cam="2">[2] POLAR</span>
        <span class="s02-pill" data-cam="3">[3] NAH</span>
      </div>
    </div>
  `;

  container.appendChild(root);

  const fields = {
    period: root.querySelector('[data-f="period"]'),
    inclination: root.querySelector('[data-f="inclination"]'),
    altitude: root.querySelector('[data-f="altitude"]'),
    phase: root.querySelector('[data-f="phase"]'),
    camCode: root.querySelector('[data-f="camCode"]'),
    met: root.querySelector('[data-f="met"]'),
    azimuth: root.querySelector('[data-f="azimuth"]'),
    rpm: root.querySelector('[data-f="rpm"]'),
  };
  const pills = Array.from(root.querySelectorAll('[data-cam]'));

  return {
    setCameraPreset(presetId) {
      const cfg = CAMERA_PRESETS[presetId] || CAMERA_PRESETS[1];
      fields.camCode.textContent = cfg.code;
      for (const p of pills) {
        p.classList.toggle('is-active', Number(p.dataset.cam) === presetId);
      }
    },
    update(elapsed, stationYawRad, orbitPhaseDeg) {
      const periodMin = 92.64 + Math.sin(elapsed * 0.11) * 0.01;
      const inclDeg = 51.642 + Math.sin(elapsed * 0.07) * 0.004;
      const altKm = 418.2 + Math.sin(orbitPhaseDeg * (Math.PI / 180)) * 2.4;
      const velKms = 7.66 - Math.sin(orbitPhaseDeg * (Math.PI / 180)) * 0.01;
      const azm = (((stationYawRad * 180) / Math.PI) % 360 + 360) % 360;
      const rpm = 1.84 + Math.sin(elapsed * 0.25) * 0.01;

      fields.period.textContent = `${periodMin.toFixed(2)} MIN`;
      fields.inclination.textContent = `${inclDeg.toFixed(3)}°`;
      fields.altitude.textContent = `${altKm.toFixed(1)} KM · ${velKms.toFixed(2)} KM/S`;
      fields.phase.textContent = `${orbitPhaseDeg.toFixed(1).padStart(5, '0')}°`;
      fields.met.textContent = formatMissionTime(elapsed);
      fields.azimuth.textContent = `${azm.toFixed(1).padStart(5, '0')}°`;
      fields.rpm.textContent = `${rpm.toFixed(2)} RPM`;
    },
    dispose() {
      root.remove();
      const el = document.getElementById(HUD_STYLE_ID);
      if (el) el.remove();
    },
  };
}

// ── Procedural Geometry Builders ────────────────────────────────────────────

function createSceneBuilder() {
  const geometries = [];
  const materials = [];

  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };

  // Pure black hidden-line occlusion material (slightly pushed back in depth buffer)
  const occlusionMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      polygonOffset: true,
      polygonOffsetFactor: 1.6,
      polygonOffsetUnits: 1.6,
    })
  );

  // Monochromatic cassette-futurism phosphor wireframe hierarchy
  const linePrimary = trackMat(new THREE.LineBasicMaterial({ color: 0xf4f8fa }));
  const lineSecondary = trackMat(new THREE.LineBasicMaterial({ color: 0x8a96a0 }));
  const lineDetail = trackMat(new THREE.LineBasicMaterial({ color: 0x4f5a63 }));
  const lineOrbitMajor = trackMat(new THREE.LineBasicMaterial({ color: 0x434d56 }));
  const lineOrbitMinor = trackMat(new THREE.LineBasicMaterial({ color: 0x262d33 }));
  const lineGraticule = trackMat(new THREE.LineBasicMaterial({ color: 0x1e2429 }));

  /**
   * Creates an occluded crisp 1px CAD wireframe solid:
   * - Solid black Mesh with polygonOffset occludes rear edges cleanly
   * - EdgesGeometry renders razor-sharp 1px structural edges on top
   */
  function makeWireSolid(sourceGeo, edgeMat, thresholdAngle = 14) {
    const group = new THREE.Group();
    trackGeo(sourceGeo);

    const occluder = new THREE.Mesh(sourceGeo, occlusionMat);
    occluder.scale.setScalar(0.996);
    group.add(occluder);

    const edgesGeo = trackGeo(new THREE.EdgesGeometry(sourceGeo, thresholdAngle));
    const lines = new THREE.LineSegments(edgesGeo, edgeMat);
    group.add(lines);

    return group;
  }

  /**
   * Helper for explicit 1px line segments from flat [x1,y1,z1, x2,y2,z2, ...] coords.
   */
  function makeLineSegments(coords, mat) {
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
    return new THREE.LineSegments(geo, mat);
  }

  /**
   * Builds a modular orbital data-center server-blade vault (compute bay)
   * with recessed horizontal rack louver lines & umbilical truss strut.
   */
  function buildServerVault(width, height, depth, bayCount, isPrimary) {
    const vault = new THREE.Group();
    const body = makeWireSolid(
      new THREE.BoxGeometry(width, height, depth),
      isPrimary ? linePrimary : lineSecondary,
      15
    );
    vault.add(body);

    // Recessed server-blade rack divider lines on front, back, and side faces
    const segs = [];
    const hx = width * 0.502;
    const hz = depth * 0.502;
    const insetX = width * 0.44;
    const insetZ = depth * 0.44;
    for (let i = 1; i < bayCount; i++) {
      const y = -height * 0.5 + (height * i) / bayCount;
      // Front & back rack louver lines
      segs.push(-insetX, y, hz, insetX, y, hz);
      segs.push(-insetX, y, -hz, insetX, y, -hz);
      // Left & right side cooling slits
      segs.push(hx, y, -insetZ, hx, y, insetZ);
      segs.push(-hx, y, -insetZ, -hx, y, insetZ);
    }
    // Vertical rack-bay divider down front & back center
    segs.push(0, -height * 0.46, hz, 0, height * 0.46, hz);
    segs.push(0, -height * 0.46, -hz, 0, height * 0.46, -hz);

    vault.add(makeLineSegments(segs, lineDetail));
    return vault;
  }

  /**
   * Builds a faceted open space-frame truss column between y0 and y1.
   */
  function buildSpineTruss(radius, y0, y1, bays) {
    const segs = [];
    const corners = 4;
    const dy = (y1 - y0) / bays;

    for (let c = 0; c < corners; c++) {
      const a0 = (c * Math.PI * 2) / corners + Math.PI * 0.25;
      const a1 = (((c + 1) % corners) * Math.PI * 2) / corners + Math.PI * 0.25;
      const x0 = Math.cos(a0) * radius;
      const z0 = Math.sin(a0) * radius;
      const x1 = Math.cos(a1) * radius;
      const z1 = Math.sin(a1) * radius;

      // Vertical longeron
      segs.push(x0, y0, z0, x0, y1, z0);

      for (let b = 0; b < bays; b++) {
        const yb0 = y0 + b * dy;
        const yb1 = yb0 + dy;
        // Horizontal rung
        segs.push(x0, yb0, z0, x1, yb0, z1);
        // Alternating Warren/X diagonal cross-brace
        if (b % 2 === 0) {
          segs.push(x0, yb0, z0, x1, yb1, z1);
        } else {
          segs.push(x1, yb0, z1, x0, yb1, z0);
        }
      }
      segs.push(x0, y1, z0, x1, y1, z1);
    }

    return makeLineSegments(segs, lineSecondary);
  }

  /**
   * Builds an elongated thermal radiator wing panel with structural boom & coolant ribs.
   */
  function buildRadiatorWing(length, width, ribCount) {
    const wing = new THREE.Group();

    // Support mast extending from spine
    const mast = makeWireSolid(
      new THREE.BoxGeometry(length * 0.18, 0.12, 0.12),
      lineSecondary,
      15
    );
    mast.position.x = length * 0.09;
    wing.add(mast);

    // Thin occluded thermal radiator plate (oriented slightly angled in YZ)
    const panelLen = length * 0.82;
    const plate = makeWireSolid(
      new THREE.BoxGeometry(panelLen, width, 0.045),
      lineSecondary,
      15
    );
    plate.position.x = length * 0.18 + panelLen * 0.5;
    wing.add(plate);

    // Crisp longitudinal & transverse coolant channel ribs on both faces
    const segs = [];
    const xStart = length * 0.19;
    const xEnd = length * 0.99;
    const zFace = 0.025;
    for (let i = 1; i < ribCount; i++) {
      const t = i / ribCount;
      const x = xStart + (xEnd - xStart) * t;
      segs.push(x, -width * 0.48, zFace, x, width * 0.48, zFace);
      segs.push(x, -width * 0.48, -zFace, x, width * 0.48, -zFace);
    }
    // Central thermal manifold spine
    segs.push(xStart, 0, zFace, xEnd, 0, zFace);
    segs.push(xStart, 0, -zFace, xEnd, 0, -zFace);

    wing.add(makeLineSegments(segs, lineDetail));
    return wing;
  }

  /**
   * Builds an articulated parabolic deep-space comm dish with tripod feed-horn.
   */
  function buildCommDish(radius, depth) {
    const dish = new THREE.Group();

    const pts = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = t * radius;
      const y = t * t * depth;
      pts.push(new THREE.Vector2(r, y));
    }

    const latheGeo = trackGeo(new THREE.LatheGeometry(pts, 16));
    const occluder = new THREE.Mesh(
      latheGeo,
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x000000,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: 1.6,
          polygonOffsetUnits: 1.6,
        })
      )
    );
    occluder.scale.setScalar(0.994);
    dish.add(occluder);

    // Threshold 4° captures both radial parabolic ribs & concentric dish rings
    const dishEdges = trackGeo(new THREE.EdgesGeometry(latheGeo, 4));
    dish.add(new THREE.LineSegments(dishEdges, lineSecondary));

    // Bright rim highlight ring
    const rimPts = [];
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      rimPts.push(
        Math.cos(a0) * radius,
        depth,
        Math.sin(a0) * radius,
        Math.cos(a1) * radius,
        depth,
        Math.sin(a1) * radius
      );
    }
    dish.add(makeLineSegments(rimPts, linePrimary));

    // Tripod feed-horn struts converging at focal point
    const focalY = depth + radius * 0.62;
    const tripod = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      tripod.push(
        Math.cos(a) * radius * 0.72,
        depth * 0.52,
        Math.sin(a) * radius * 0.72,
        0,
        focalY,
        0
      );
    }
    // Central receiver needle
    tripod.push(0, 0, 0, 0, focalY + 0.16, 0);
    dish.add(makeLineSegments(tripod, linePrimary));

    // Rear mounting gimbal hub
    const hub = makeWireSolid(
      new THREE.CylinderGeometry(radius * 0.24, radius * 0.3, 0.22, 8),
      lineSecondary,
      15
    );
    hub.position.y = -0.11;
    dish.add(hub);

    return dish;
  }

  /**
   * Builds the entire procedural Orbital Data Center / Space Station.
   */
  function buildOrbitalStation() {
    const stationTilt = new THREE.Group();
    stationTilt.rotation.set(0.28, 0.0, -0.18);

    const stationSpin = new THREE.Group();
    stationSpin.position.y = -0.32;
    stationTilt.add(stationSpin);

    // Collect micro-beacon points in stationSpin local space
    const beaconPositions = [];
    const beaconColors = [];
    const beaconSizes = [];
    const beaconPhases = [];

    const addBeacon = (x, y, z, hex, size = 3.2, phase = 0) => {
      const c = new THREE.Color(hex);
      beaconPositions.push(x, y, z);
      beaconColors.push(c.r, c.g, c.b);
      beaconSizes.push(size);
      beaconPhases.push(phase);
    };

    // 1. Central Octagonal Spine Hubs & Open Truss Spine
    stationSpin.add(buildSpineTruss(0.46, -3.4, 3.4, 14));

    const coreUpper = makeWireSolid(
      new THREE.CylinderGeometry(0.66, 0.74, 1.05, 8),
      linePrimary,
      14
    );
    coreUpper.position.y = 1.35;
    stationSpin.add(coreUpper);

    const coreMidBearing = makeWireSolid(
      new THREE.CylinderGeometry(0.78, 0.78, 0.56, 12),
      linePrimary,
      14
    );
    coreMidBearing.position.y = 0.05;
    stationSpin.add(coreMidBearing);

    const coreLower = makeWireSolid(
      new THREE.CylinderGeometry(0.72, 0.62, 1.15, 8),
      linePrimary,
      14
    );
    coreLower.position.y = -1.28;
    stationSpin.add(coreLower);

    // 2. Fore Command Cupola, Optical Sensor Turret & Docking Collar (+Y)
    const foreNeck = makeWireSolid(
      new THREE.CylinderGeometry(0.5, 0.64, 0.55, 8),
      lineSecondary,
      14
    );
    foreNeck.position.y = 3.15;
    stationSpin.add(foreNeck);

    const cupola = makeWireSolid(
      new THREE.CylinderGeometry(0.36, 0.52, 0.42, 8),
      linePrimary,
      14
    );
    cupola.position.y = 3.64;
    stationSpin.add(cupola);

    // Axial docking collar & 4 radial docking latch blocks
    const dockingRing = makeWireSolid(
      new THREE.CylinderGeometry(0.28, 0.28, 0.24, 12),
      linePrimary,
      14
    );
    dockingRing.position.y = 3.98;
    stationSpin.add(dockingRing);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const latch = makeWireSolid(
        new THREE.BoxGeometry(0.11, 0.14, 0.18),
        linePrimary,
        15
      );
      latch.position.set(Math.cos(a) * 0.36, 3.94, Math.sin(a) * 0.36);
      latch.rotation.y = -a;
      stationSpin.add(latch);
    }

    // Twin fore telemetry whip antennas
    const whipSegs = [
      0.24, 3.82, 0.24, 0.34, 4.95, 0.34,
      -0.24, 3.82, -0.24, -0.34, 4.72, -0.34,
      0.0, 4.1, 0.0, 0.0, 4.65, 0.0,
    ];
    stationSpin.add(makeLineSegments(whipSegs, lineSecondary));
    addBeacon(0.34, 4.97, 0.34, 0xffaa38, 3.6, 0.4);
    addBeacon(-0.34, 4.74, -0.34, 0xffaa38, 3.2, 2.2);
    addBeacon(0.38, 4.02, 0.0, 0x62e6a8, 3.2, 1.1);
    addBeacon(-0.38, 4.02, 0.0, 0x62e6a8, 3.2, 4.2);

    // 3. Aft Cryo-Cooling & Station-Keeping Propulsion Module (-Y)
    const aftHub = makeWireSolid(
      new THREE.CylinderGeometry(0.58, 0.44, 0.65, 8),
      lineSecondary,
      14
    );
    aftHub.position.y = -3.15;
    stationSpin.add(aftHub);

    // 4 Radial Cryo Propellant / Coolant Tanks
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const tank = makeWireSolid(
        new THREE.CylinderGeometry(0.24, 0.24, 0.88, 8),
        lineSecondary,
        14
      );
      tank.position.set(Math.cos(a) * 0.64, -2.75, Math.sin(a) * 0.64);
      stationSpin.add(tank);
      addBeacon(Math.cos(a) * 0.64, -3.22, Math.sin(a) * 0.64, 0xdce6ec, 2.2, i * 1.4);
    }

    // Main station-keeping nozzle bell
    const bell = makeWireSolid(
      new THREE.CylinderGeometry(0.22, 0.44, 0.56, 12, 1, false),
      linePrimary,
      12
    );
    bell.position.y = -3.76;
    stationSpin.add(bell);
    addBeacon(0.0, -4.08, 0.0, 0xffaa38, 3.0, 3.6);

    // 4. Tier A — 6 Radially Docked Orbital Compute-Bay Server Vaults (y = +1.35)
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const bayGroup = new THREE.Group();
      bayGroup.position.y = 1.35;
      bayGroup.rotation.y = angle;

      // Umbilical docking bridge
      const bridge = makeWireSolid(
        new THREE.BoxGeometry(0.46, 0.26, 0.28),
        lineSecondary,
        15
      );
      bridge.position.x = 0.82;
      bayGroup.add(bridge);

      // Primary server rack monolith
      const vault = buildServerVault(0.56, 1.18, 0.48, 6, i % 2 === 0);
      vault.position.x = 1.32;
      bayGroup.add(vault);

      stationSpin.add(bayGroup);

      // Subtle corner node telemetry dot on alternating compute vaults
      if (i % 2 === 0) {
        addBeacon(
          Math.cos(angle) * 1.64,
          1.96,
          -Math.sin(angle) * 1.64,
          0xffffff,
          2.4,
          i * 0.9
        );
      }
    }

    // 5. Tier B — 4 Cantilevered Cold-Archive Data Vaults (y = -1.28, rotated 45°)
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const bayGroup = new THREE.Group();
      bayGroup.position.y = -1.28;
      bayGroup.rotation.y = angle;

      const strut = makeWireSolid(
        new THREE.BoxGeometry(0.54, 0.24, 0.3),
        lineSecondary,
        15
      );
      strut.position.x = 0.88;
      bayGroup.add(strut);

      const vault = buildServerVault(0.72, 1.38, 0.56, 7, true);
      vault.position.x = 1.48;
      bayGroup.add(vault);

      stationSpin.add(bayGroup);
    }

    // 6. Counter-Rotating Centrifuge / Flywheel Data Ring (y = +0.05)
    const centrifugeGroup = new THREE.Group();
    centrifugeGroup.position.y = 0.05;
    stationSpin.add(centrifugeGroup);

    const ringRadius = 2.78;
    const ringSegments = 12;
    const segArc = (Math.PI * 2) / ringSegments;
    const segLen = 2 * ringRadius * Math.sin(segArc * 0.45);

    for (let i = 0; i < ringSegments; i++) {
      const angle = i * segArc;
      const mod = new THREE.Group();
      mod.rotation.y = angle;

      // Each module bay along the flywheel ring has crisp hidden-line occlusion
      const bay = makeWireSolid(
        new THREE.BoxGeometry(0.42, 0.34, segLen),
        i % 3 === 0 ? linePrimary : lineSecondary,
        15
      );
      bay.position.x = ringRadius;
      mod.add(bay);

      // Subtle inner rib line on each centrifuge module
      const ribSegs = [
        ringRadius + 0.215, 0.0, -segLen * 0.45,
        ringRadius + 0.215, 0.0, segLen * 0.45,
        ringRadius - 0.215, 0.0, -segLen * 0.45,
        ringRadius - 0.215, 0.0, segLen * 0.45,
      ];
      mod.add(makeLineSegments(ribSegs, lineDetail));

      centrifugeGroup.add(mod);
    }

    // 4 Twin-Rail Structural Spokes connecting central bearing to centrifuge ring
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const spokeGroup = new THREE.Group();
      spokeGroup.rotation.y = angle;

      const spokeLen = ringRadius - 0.84;
      const spoke = makeWireSolid(
        new THREE.BoxGeometry(spokeLen, 0.14, 0.16),
        lineSecondary,
        15
      );
      spoke.position.x = 0.72 + spokeLen * 0.5;
      spokeGroup.add(spoke);

      // Cross-bracing tension lines flanking the spoke
      const x0 = 0.8;
      const x1 = ringRadius - 0.24;
      const brace = [
        x0, 0.14, 0.14, x1, 0.14, 0.14,
        x0, -0.14, -0.14, x1, -0.14, -0.14,
        x0, 0.14, -0.14, x1, 0.14, -0.14,
        x0, -0.14, 0.14, x1, -0.14, 0.14,
      ];
      spokeGroup.add(makeLineSegments(brace, lineDetail));

      // Outer radial sensor antenna needle
      const sensorBoom = [
        ringRadius + 0.22, 0, 0,
        ringRadius + 0.76, 0, 0,
        ringRadius + 0.52, -0.12, 0,
        ringRadius + 0.52, 0.12, 0,
      ];
      spokeGroup.add(makeLineSegments(sensorBoom, linePrimary));
      centrifugeGroup.add(spokeGroup);
    }

    // Centrifuge-attached micro-beacons on its 4 outer sensor tips
    const cfBeaconPos = [];
    const cfBeaconCol = [];
    const cfBeaconSize = [];
    const cfBeaconPhase = [];
    const cfWhite = new THREE.Color(0xeef5fa);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      cfBeaconPos.push(Math.cos(a) * (ringRadius + 0.78), 0, -Math.sin(a) * (ringRadius + 0.78));
      cfBeaconCol.push(cfWhite.r, cfWhite.g, cfWhite.b);
      cfBeaconSize.push(2.8);
      cfBeaconPhase.push(i * 1.57);
    }
    const cfBeaconGeo = trackGeo(new THREE.BufferGeometry());
    cfBeaconGeo.setAttribute('position', new THREE.Float32BufferAttribute(cfBeaconPos, 3));
    cfBeaconGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(cfBeaconCol, 3));
    cfBeaconGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(cfBeaconSize, 1));
    cfBeaconGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(cfBeaconPhase, 1));
    const beaconMat = trackMat(createBeaconMaterial());
    centrifugeGroup.add(new THREE.Points(cfBeaconGeo, beaconMat));

    // 7. Elongated Cryo-Thermal Radiator Wings (2 opposing pairs at fore & aft nodes)
    const radiatorConfigs = [
      { y: 2.38, rotY: 0, rotX: 0.28, len: 3.85, w: 0.92, ribs: 11 },
      { y: 2.38, rotY: Math.PI, rotX: -0.28, len: 3.85, w: 0.92, ribs: 11 },
      { y: -2.22, rotY: Math.PI * 0.5, rotX: -0.22, len: 3.15, w: 0.76, ribs: 9 },
      { y: -2.22, rotY: -Math.PI * 0.5, rotX: 0.22, len: 3.15, w: 0.76, ribs: 9 },
    ];

    for (let i = 0; i < radiatorConfigs.length; i++) {
      const cfg = radiatorConfigs[i];
      const wingHolder = new THREE.Group();
      wingHolder.position.y = cfg.y;
      wingHolder.rotation.y = cfg.rotY;

      const wing = buildRadiatorWing(cfg.len, cfg.w, cfg.ribs);
      wing.position.x = 0.54;
      wing.rotation.x = cfg.rotX;
      wingHolder.add(wing);
      stationSpin.add(wingHolder);

      // Wingtip marker beacon
      const tipX = Math.cos(cfg.rotY) * (0.54 + cfg.len + 0.04);
      const tipZ = -Math.sin(cfg.rotY) * (0.54 + cfg.len + 0.04);
      addBeacon(tipX, cfg.y, tipZ, i < 2 ? 0xffaa38 : 0xd5e0e8, 3.0, i * 1.7 + 0.8);
    }

    // 8. Articulated Parabolic Deep-Space Telemetry Dish Assemblies
    const primaryDishRig = new THREE.Group();
    primaryDishRig.position.set(0.0, 2.52, 0.56);
    const dishBoomA = makeWireSolid(new THREE.BoxGeometry(0.14, 0.14, 1.35), lineSecondary, 15);
    dishBoomA.position.z = 0.65;
    primaryDishRig.add(dishBoomA);
    const mainDish = buildCommDish(0.92, 0.3);
    mainDish.position.set(0.0, 0.22, 1.42);
    mainDish.rotation.set(0.92, 0.0, -0.24);
    primaryDishRig.add(mainDish);
    stationSpin.add(primaryDishRig);

    const secondaryDishRig = new THREE.Group();
    secondaryDishRig.position.set(0.0, -2.02, -0.54);
    const dishBoomB = makeWireSolid(new THREE.BoxGeometry(0.12, 0.12, 1.05), lineSecondary, 15);
    dishBoomB.position.z = -0.5;
    secondaryDishRig.add(dishBoomB);
    const auxDish = buildCommDish(0.58, 0.2);
    auxDish.position.set(0.0, -0.14, -1.08);
    auxDish.rotation.set(-1.12, 0.0, 0.35);
    secondaryDishRig.add(auxDish);
    stationSpin.add(secondaryDishRig);

    // Mount station beacon Points
    const stBeaconGeo = trackGeo(new THREE.BufferGeometry());
    stBeaconGeo.setAttribute('position', new THREE.Float32BufferAttribute(beaconPositions, 3));
    stBeaconGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(beaconColors, 3));
    stBeaconGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(beaconSizes, 1));
    stBeaconGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(beaconPhases, 1));
    stationSpin.add(new THREE.Points(stBeaconGeo, beaconMat));

    return {
      stationTilt,
      stationSpin,
      centrifugeGroup,
      mainDish,
      beaconMat,
    };
  }

  /**
   * Builds fine concentric astrometry graticules, degree ticks,
   * inclined elliptical orbital tracks, and 3 orbiting micro relay satellites.
   */
  function buildOrbitalSystem() {
    const orbitalRoot = new THREE.Group();

    // 1. Equatorial Astrometry Concentric Circles
    const ringRadii = [
      { r: 5.3, mat: lineOrbitMajor, segs: 128 },
      { r: 7.45, mat: lineOrbitMajor, segs: 160 },
      { r: 10.2, mat: lineOrbitMinor, segs: 180 },
      { r: 13.6, mat: lineGraticule, segs: 180 },
    ];

    for (const cfg of ringRadii) {
      const pts = [];
      for (let i = 0; i < cfg.segs; i++) {
        const a = (i / cfg.segs) * Math.PI * 2;
        pts.push(Math.cos(a) * cfg.r, 0, Math.sin(a) * cfg.r);
      }
      const geo = trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      orbitalRoot.add(new THREE.LineLoop(geo, cfg.mat));
    }

    // 2. Precision Degree Tick Marks around R = 7.45 astrometry dial
    const minorTicks = [];
    const majorTicks = [];
    for (let deg = 0; deg < 360; deg += 5) {
      const rad = (deg * Math.PI) / 180;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      const isMajor = deg % 30 === 0;
      const rIn = isMajor ? 7.12 : 7.31;
      const rOut = isMajor ? 7.78 : 7.56;
      const target = isMajor ? majorTicks : minorTicks;
      target.push(c * rIn, 0, s * rIn, c * rOut, 0, s * rOut);
    }
    orbitalRoot.add(makeLineSegments(minorTicks, lineOrbitMinor));
    orbitalRoot.add(makeLineSegments(majorTicks, lineOrbitMajor));

    // Subtle cardinal reference axes with clean inner void around the station
    const axisSegs = [
      5.3, 0, 0, 13.6, 0, 0,
      -5.3, 0, 0, -13.6, 0, 0,
      0, 0, 5.3, 0, 0, 13.6,
      0, 0, -5.3, 0, 0, -13.6,
    ];
    orbitalRoot.add(makeLineSegments(axisSegs, lineGraticule));

    // Faint vertical polar meridian arc for spatial scale in ISO & Polar views
    const meridianPts = [];
    for (let i = 0; i < 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      meridianPts.push(Math.cos(a) * 10.2, Math.sin(a) * 10.2, 0);
    }
    const meridianGeo = trackGeo(new THREE.BufferGeometry());
    meridianGeo.setAttribute('position', new THREE.Float32BufferAttribute(meridianPts, 3));
    const meridianLoop = new THREE.LineLoop(meridianGeo, lineGraticule);
    meridianLoop.rotation.y = Math.PI * 0.25;
    orbitalRoot.add(meridianLoop);

    // 3. Inclined Elliptical Orbital Tracks + 3 Orbiting Relay Satellites
    const orbitDefs = [
      {
        a: 6.35,
        b: 5.95,
        incX: 51.64 * (Math.PI / 180),
        rotY: 0.42,
        speed: 0.24,
        phase0: 0.65,
        mat: lineOrbitMajor,
        satColor: 0xffffff,
      },
      {
        a: 8.6,
        b: 7.75,
        incX: -28.4 * (Math.PI / 180),
        rotY: -0.95,
        speed: -0.155,
        phase0: 2.8,
        mat: lineOrbitMinor,
        satColor: 0xffaa38,
      },
      {
        a: 11.4,
        b: 10.55,
        incX: 74.2 * (Math.PI / 180),
        rotY: 1.55,
        speed: 0.11,
        phase0: 4.5,
        mat: lineOrbitMinor,
        satColor: 0x62e6a8,
      },
    ];

    const satellites = [];

    for (let idx = 0; idx < orbitDefs.length; idx++) {
      const def = orbitDefs[idx];
      const planeGroup = new THREE.Group();
      planeGroup.rotation.order = 'YXZ';
      planeGroup.rotation.y = def.rotY;
      planeGroup.rotation.x = def.incX;

      const focusOffset = Math.sqrt(Math.max(0, def.a * def.a - def.b * def.b));

      // Elliptical orbit loop
      const segs = 160;
      const loopPts = [];
      for (let i = 0; i < segs; i++) {
        const th = (i / segs) * Math.PI * 2;
        loopPts.push(Math.cos(th) * def.a - focusOffset, 0, Math.sin(th) * def.b);
      }
      const loopGeo = trackGeo(new THREE.BufferGeometry());
      loopGeo.setAttribute('position', new THREE.Float32BufferAttribute(loopPts, 3));
      planeGroup.add(new THREE.LineLoop(loopGeo, def.mat));

      // Apogee & Perigee precision diamond reticles
      const apoX = -def.a - focusOffset;
      const perX = def.a - focusOffset;
      const r = 0.14;
      const markers = [
        // Apogee diamond
        apoX - r, 0, 0, apoX, 0, r,
        apoX, 0, r, apoX + r, 0, 0,
        apoX + r, 0, 0, apoX, 0, -r,
        apoX, 0, -r, apoX - r, 0, 0,
        // Perigee crosshair tick
        perX - r * 1.1, 0, 0, perX + r * 1.1, 0, 0,
        perX, 0, -r * 1.1, perX, 0, r * 1.1,
      ];
      planeGroup.add(makeLineSegments(markers, lineSecondary));

      // Tiny wireframe relay satellite
      const satGroup = new THREE.Group();
      const satCore = makeWireSolid(new THREE.OctahedronGeometry(0.11, 0), linePrimary, 10);
      satGroup.add(satCore);
      // Micro solar vanes
      const vaneSegs = [
        -0.32, 0, -0.05, 0.32, 0, -0.05,
        -0.32, 0, 0.05, 0.32, 0, 0.05,
        -0.32, 0, -0.05, -0.32, 0, 0.05,
        0.32, 0, -0.05, 0.32, 0, 0.05,
      ];
      satGroup.add(makeLineSegments(vaneSegs, lineSecondary));

      // Satellite crisp beacon pixel
      const satDotGeo = trackGeo(new THREE.BufferGeometry());
      const c = new THREE.Color(def.satColor);
      satDotGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.15, 0], 3));
      satDotGeo.setAttribute('aColor', new THREE.Float32BufferAttribute([c.r, c.g, c.b], 3));
      satDotGeo.setAttribute('aSize', new THREE.Float32BufferAttribute([3.4], 1));
      satDotGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute([idx * 2.1], 1));
      satGroup.add(new THREE.Points(satDotGeo, trackMat(createBeaconMaterial())));

      planeGroup.add(satGroup);

      // Fading orbital motion trail behind each relay satellite
      const trailSamples = 28;
      const trailPositions = new Float32Array(trailSamples * 3);
      const trailColors = new Float32Array(trailSamples * 3);
      const trailBaseColor = new THREE.Color(0x9fb0bc);
      for (let t = 0; t < trailSamples; t++) {
        const fade = Math.pow(1 - t / (trailSamples - 1), 2.1);
        trailColors[t * 3] = trailBaseColor.r * fade;
        trailColors[t * 3 + 1] = trailBaseColor.g * fade;
        trailColors[t * 3 + 2] = trailBaseColor.b * fade;
      }
      const trailGeo = trackGeo(new THREE.BufferGeometry());
      trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
      const trailMat = trackMat(new THREE.LineBasicMaterial({ vertexColors: true }));
      const trailLine = new THREE.Line(trailGeo, trailMat);
      planeGroup.add(trailLine);

      orbitalRoot.add(planeGroup);
      satellites.push({
        satGroup,
        trailGeo,
        trailSamples,
        a: def.a,
        b: def.b,
        focusOffset,
        speed: def.speed,
        phase0: def.phase0,
      });
    }

    // 4. Ultra-sparse Astrometry Background Star Reference Points (pure black stays dominant)
    const starCount = 130;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    let seed = 0x51642a;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < starCount; i++) {
      const u = rand() * 2 - 1;
      const phi = rand() * Math.PI * 2;
      const r = 42 + rand() * 34;
      const s = Math.sqrt(1 - u * u);
      starPos[i * 3] = r * s * Math.cos(phi);
      starPos[i * 3 + 1] = r * u;
      starPos[i * 3 + 2] = r * s * Math.sin(phi);
      const lum = 0.14 + rand() * 0.24;
      starCol[i * 3] = lum * 0.92;
      starCol[i * 3 + 1] = lum * 0.97;
      starCol[i * 3 + 2] = lum;
    }
    const starGeo = trackGeo(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = trackMat(
      new THREE.PointsMaterial({
        size: 1.25,
        sizeAttenuation: false,
        vertexColors: true,
      })
    );
    orbitalRoot.add(new THREE.Points(starGeo, starMat));

    return {
      orbitalRoot,
      satellites,
    };
  }

  return {
    buildOrbitalStation,
    buildOrbitalSystem,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      geometries.length = 0;
      materials.length = 0;
    },
  };
}

// ── Exported Scene 02 Module ────────────────────────────────────────────────

export const scene02 = {
  id: '02',
  title: 'ORBITAL-TERMINAL',
  controls: [
    {
      type: 'segmented',
      key: 'cameraPreset',
      label: 'KAMERA',
      defaultValue: 1,
      options: [
        { label: '01', value: 1 },
        { label: '02', value: 2 },
        { label: '03', value: 3 },
      ],
    },
  ],

  create() {
    let scene = null;
    let camera = null;
    let composer = null;
    let renderTarget = null;
    let renderPass = null;
    let crtPass = null;
    let builder = null;
    let stationRig = null;
    let orbitalRig = null;
    let telemetryHUD = null;
    let syncParamFn = null;
    let onKeyDown = null;
    let rendererRef = null;

    let activePreset = 1;
    let hudAccum = 0;

    // Smooth camera state
    const currentCamPos = new THREE.Vector3();
    const currentCamTarget = new THREE.Vector3();
    const desiredCamPos = new THREE.Vector3();
    const desiredCamTarget = new THREE.Vector3();
    let currentFov = CAMERA_PRESETS[1].fov;

    function normalizePreset(val) {
      const num = Number(val);
      return num === 2 || num === 3 ? num : 1;
    }

    function applyCameraPreset(presetId, snap = false) {
      activePreset = normalizePreset(presetId);
      if (telemetryHUD) {
        telemetryHUD.setCameraPreset(activePreset);
      }
      if (snap && camera) {
        const cfg = CAMERA_PRESETS[activePreset];
        currentCamPos.copy(cfg.position);
        currentCamTarget.copy(cfg.target);
        currentFov = cfg.fov;
        camera.fov = currentFov;
        camera.position.copy(currentCamPos);
        camera.lookAt(currentCamTarget);
        camera.updateProjectionMatrix();
      }
    }

    function updateSatellites(elapsed) {
      if (!orbitalRig) return;
      for (const sat of orbitalRig.satellites) {
        const th = sat.phase0 + elapsed * sat.speed;
        const x = Math.cos(th) * sat.a - sat.focusOffset;
        const z = Math.sin(th) * sat.b;
        sat.satGroup.position.set(x, 0, z);
        sat.satGroup.rotation.y = -th;
        sat.satGroup.rotation.z = elapsed * 0.45;

        // Update fading orbital arc trail behind satellite
        const posAttr = sat.trailGeo.attributes.position;
        const dir = sat.speed >= 0 ? 1 : -1;
        for (let i = 0; i < sat.trailSamples; i++) {
          const arcAngle = th - dir * i * 0.024;
          posAttr.setXYZ(
            i,
            Math.cos(arcAngle) * sat.a - sat.focusOffset,
            0,
            Math.sin(arcAngle) * sat.b
          );
        }
        posAttr.needsUpdate = true;
      }
    }

    return {
      get scene() {
        return scene;
      },
      get camera() {
        return camera;
      },

      init({ renderer, container, width, height, params, syncParam }) {
        rendererRef = renderer;
        syncParamFn = typeof syncParam === 'function' ? syncParam : null;

        // Pure AMOLED black & exact crisp vector luminance (no ACES grey roll-off)
        renderer.setClearColor(0x000000, 1);
        renderer.shadowMap.enabled = false;
        renderer.toneMapping = THREE.NoToneMapping;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x000000);

        camera = new THREE.PerspectiveCamera(38, width / Math.max(height, 1), 0.1, 180);

        builder = createSceneBuilder();
        stationRig = builder.buildOrbitalStation();
        orbitalRig = builder.buildOrbitalSystem();

        scene.add(orbitalRig.orbitalRoot);
        scene.add(stationRig.stationTilt);

        // Postprocessing: WebGL2 MSAA render target for razor-sharp 1px wireframes + subtle CRT scanlines
        const dpr = renderer.getPixelRatio();
        renderTarget = new THREE.WebGLRenderTarget(
          Math.max(1, Math.floor(width * dpr)),
          Math.max(1, Math.floor(height * dpr)),
          {
            type: THREE.HalfFloatType,
            samples: renderer.capabilities.isWebGL2 ? 4 : 0,
          }
        );

        composer = new EffectComposer(renderer, renderTarget);
        composer.setPixelRatio(dpr);
        composer.setSize(width, height);

        renderPass = new RenderPass(scene, camera);
        composer.addPass(renderPass);

        crtPass = new ShaderPass(CRTScanlineShader);
        crtPass.uniforms.uPixelRatio.value = dpr;
        crtPass.uniforms.uResolution.value.set(width * dpr, height * dpr);
        composer.addPass(crtPass);

        // Minimal Cassette-Futurism tabular-numeral telemetry HUD
        telemetryHUD = createTelemetryHUD(container);

        const initialPreset = params && 'cameraPreset' in params ? params.cameraPreset : 1;
        applyCameraPreset(initialPreset, true);
        updateSatellites(0);
        telemetryHUD.update(0, 0, 142.8);

        // Keyboard shortcuts 1–3 for Camera Presets (synced with bottom HUD bar)
        onKeyDown = (event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const tag = event.target?.tagName;
          if (tag === 'TEXTAREA' || (tag === 'INPUT' && event.target.type !== 'range')) {
            return;
          }
          if (event.key === '1' || event.key === '2' || event.key === '3') {
            const preset = Number(event.key);
            event.preventDefault();
            applyCameraPreset(preset, false);
            if (syncParamFn) {
              syncParamFn('cameraPreset', preset);
            }
          }
        };
        window.addEventListener('keydown', onKeyDown);
      },

      setParam(key, value) {
        if (key === 'cameraPreset') {
          applyCameraPreset(value, false);
        }
      },

      update(dt, elapsed) {
        if (!scene || !camera || !stationRig) return;

        // 1. Slow mechanical rotation of the orbital data center & counter-rotating centrifuge
        stationRig.stationSpin.rotation.y = elapsed * 0.085;
        stationRig.centrifugeGroup.rotation.y = -elapsed * 0.34;
        // Subtle station attitude breathing & tracking dish sweep
        stationRig.stationTilt.rotation.x = 0.28 + Math.sin(elapsed * 0.14) * 0.035;
        stationRig.stationTilt.rotation.z = -0.18 + Math.cos(elapsed * 0.11) * 0.03;
        stationRig.mainDish.rotation.z = -0.24 + Math.sin(elapsed * 0.22) * 0.14;

        // Update beacon shader time & pixel ratio
        const dpr = rendererRef ? rendererRef.getPixelRatio() : 1;
        stationRig.beaconMat.uniforms.uTime.value = elapsed;
        stationRig.beaconMat.uniforms.uPixelRatio.value = dpr;

        // 2. Orbiting micro relay satellites + beacon timers
        updateSatellites(elapsed);
        if (orbitalRig) {
          for (const sat of orbitalRig.satellites) {
            const pts = sat.satGroup.children[sat.satGroup.children.length - 1];
            if (pts && pts.material && pts.material.uniforms) {
              pts.material.uniforms.uTime.value = elapsed;
              pts.material.uniforms.uPixelRatio.value = dpr;
            }
          }
        }

        // 3. Smooth damped camera gimbal interpolation between presets 1–3
        const cfg = CAMERA_PRESETS[activePreset] || CAMERA_PRESETS[1];
        const driftAngle = elapsed * cfg.driftSpeed;
        desiredCamPos.copy(cfg.position);
        desiredCamTarget.copy(cfg.target);

        if (activePreset === 1) {
          desiredCamPos.x += Math.sin(driftAngle) * cfg.driftAmp * 2.2;
          desiredCamPos.y += Math.cos(driftAngle * 0.8) * cfg.driftAmp;
        } else if (activePreset === 2) {
          desiredCamPos.x += Math.sin(driftAngle) * cfg.driftAmp * 2.4;
          desiredCamPos.z += Math.cos(driftAngle) * cfg.driftAmp * 1.4;
        } else {
          desiredCamPos.x += Math.sin(driftAngle) * cfg.driftAmp * 1.8;
          desiredCamPos.y += Math.sin(driftAngle * 1.3) * cfg.driftAmp * 0.9;
          desiredCamTarget.y += Math.cos(driftAngle * 0.9) * 0.12;
        }

        const smooth = 1 - Math.exp(-dt * 4.2);
        currentCamPos.lerp(desiredCamPos, smooth);
        currentCamTarget.lerp(desiredCamTarget, smooth);
        currentFov += (cfg.fov - currentFov) * smooth;

        camera.position.copy(currentCamPos);
        camera.lookAt(currentCamTarget);
        if (Math.abs(camera.fov - currentFov) > 0.005) {
          camera.fov = currentFov;
          camera.updateProjectionMatrix();
        }

        // 4. Update CRT shader time uniform
        if (crtPass) {
          crtPass.uniforms.uTime.value = elapsed;
        }

        // 5. Update tabular-numeral telemetry HUD at ~14 Hz
        hudAccum += dt;
        if (telemetryHUD && hudAccum >= 0.07) {
          hudAccum = 0;
          const orbitPhaseDeg = (142.8 + (elapsed / (92.64 * 60)) * 360 * 18) % 360;
          telemetryHUD.update(elapsed, stationRig.stationSpin.rotation.y, orbitPhaseDeg);
        }
      },

      render() {
        if (composer) {
          composer.render();
        }
      },

      resize(width, height) {
        if (!camera || !composer || !rendererRef) return;
        const safeW = Math.max(1, width);
        const safeH = Math.max(1, height);
        const dpr = rendererRef.getPixelRatio();

        camera.aspect = safeW / safeH;
        camera.updateProjectionMatrix();

        composer.setPixelRatio(dpr);
        composer.setSize(safeW, safeH);

        if (crtPass) {
          crtPass.uniforms.uPixelRatio.value = dpr;
          crtPass.uniforms.uResolution.value.set(safeW * dpr, safeH * dpr);
        }
      },

      dispose() {
        if (onKeyDown) {
          window.removeEventListener('keydown', onKeyDown);
          onKeyDown = null;
        }
        if (telemetryHUD) {
          telemetryHUD.dispose();
          telemetryHUD = null;
        }
        if (renderPass) {
          renderPass.dispose();
          renderPass = null;
        }
        if (crtPass) {
          crtPass.dispose();
          crtPass = null;
        }
        if (composer) {
          composer.dispose();
          composer = null;
        }
        if (renderTarget) {
          renderTarget.dispose();
          renderTarget = null;
        }
        if (builder) {
          builder.dispose();
          builder = null;
        }
        stationRig = null;
        orbitalRig = null;
        syncParamFn = null;
        rendererRef = null;
        scene = null;
        camera = null;
      },
    };
  },
};
