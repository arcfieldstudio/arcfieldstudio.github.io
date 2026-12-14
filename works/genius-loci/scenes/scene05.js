const viewport = document.getElementById('stage');
import * as THREE from 'three';

/**
 * Scene 05 — Kinetischer Pavillon
 * Parametric architectural pavilion inspired by Santiago Calatrava, Peter Zumthor,
 * and kinetic media architecture:
 *  - Hyperbolic catenary colonnade built from 420 articulated anodized graphite-titanium
 *    louvers (InstancedMesh) with live multi-frequency harmonic wave kinematics and
 *    cursor-driven wind/ripple influence
 *  - Warm board-formed architectural concrete plinth, cantilevered edge beams,
 *    monolithic thresholds, and warm linear under-rib uplighting
 *  - Shallow dark obsidian reflection water pool catching crisp moving louver shadows
 *    with animated procedural normal/roughness ripples and subtle caustic shimmer
 *  - High-contrast architectural sunlight (2048x2048 PCFSoftShadowMap), cool skylight
 *    fill, dense dark horizon fog (#060708), and slow poetic architectural orbit
 */

const BAYS = 30;
const RIBS_PER_WING = 7;
const TOTAL_LOUVERS = BAYS * RIBS_PER_WING * 2; // 420 articulated kinetic ribs
const PAVILION_HALF_LENGTH = 21.0;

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

/**
 * Hyperbolic catenary profile helpers shared by the kinetic louvers,
 * concrete edge beams, and structural buttress piers so every element
 * aligns with exact tectonic precision.
 */
function pavilionHalfSpan(u) {
  return 7.3 + 2.85 * u * u;
}

function pavilionApexHeight(u) {
  return 8.6 + 3.5 * u * u;
}

function evaluateShellPoint(u, t, side, out) {
  const halfSpan = pavilionHalfSpan(u);
  const apex = pavilionApexHeight(u);
  const oculusGap = 0.65 + 0.55 * u * u;
  const xMag = THREE.MathUtils.lerp(halfSpan, oculusGap, Math.pow(t, 0.86));
  const y = 1.55 + apex * Math.sin(t * Math.PI * 0.52) + 0.45 * (1 - t) * u * u;
  const z = u * PAVILION_HALF_LENGTH;
  return out.set(side * xMag, y, z);
}

/**
 * Procedural warm cast architectural concrete textures (board-formed grain,
 * subtle formwork lift joints, tie-rod dimples, mineral travertine warmth).
 */
function createConcreteTextures() {
  const size = 512;
  const rng = createRng(50519);

  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  // Warm Zumthor cast concrete base
  cCtx.fillStyle = '#a89f92';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Broad mineral tone mottling
  for (let i = 0; i < 180; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const radius = 16 + rng() * 68;
    const shade = Math.floor(148 + (rng() - 0.5) * 34);
    const warmR = Math.min(255, shade + 9);
    const warmG = Math.min(255, shade + 2);
    const warmB = Math.max(0, shade - 9);
    const grad = cCtx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, `rgba(${warmR},${warmG},${warmB},0.16)`);
    grad.addColorStop(1, `rgba(${warmR},${warmG},${warmB},0)`);
    cCtx.fillStyle = grad;
    cCtx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

    const rShade = Math.floor(195 + (rng() - 0.5) * 44);
    rCtx.fillStyle = `rgba(${rShade},${rShade},${rShade},0.14)`;
    rCtx.beginPath();
    rCtx.arc(x, y, radius * 0.75, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Horizontal board-formed concrete panel joints
  const panelCount = 8;
  const panelH = size / panelCount;
  for (let p = 0; p < panelCount; p++) {
    const y = p * panelH;
    const plankDelta = Math.floor((rng() - 0.5) * 14);
    cCtx.fillStyle = `rgba(${162 + plankDelta},${154 + plankDelta},${142 + plankDelta},0.24)`;
    cCtx.fillRect(0, y, size, panelH);

    // Recessed joint line
    cCtx.fillStyle = 'rgba(54,48,42,0.44)';
    cCtx.fillRect(0, y, size, 2);
    cCtx.fillStyle = 'rgba(218,210,198,0.18)';
    cCtx.fillRect(0, y + 2, size, 1);

    bCtx.fillStyle = 'rgba(32,32,32,0.75)';
    bCtx.fillRect(0, y, size, 2);

    // Fine wood-formwork horizontal striations
    for (let s = 0; s < 6; s++) {
      const sy = y + 3 + rng() * (panelH - 6);
      cCtx.fillStyle = `rgba(92,86,78,${0.05 + rng() * 0.08})`;
      cCtx.fillRect(0, sy, size, 1);
      bCtx.fillStyle = `rgba(110,110,110,${0.08 + rng() * 0.12})`;
      bCtx.fillRect(0, sy, size, 1);
    }
  }

  // Vertical formwork seams & tie-rod cone holes
  const cols = 4;
  const colW = size / cols;
  for (let c = 0; c < cols; c++) {
    const x = c * colW;
    cCtx.fillStyle = 'rgba(60,55,48,0.28)';
    cCtx.fillRect(x, 0, 1.5, size);
    bCtx.fillStyle = 'rgba(48,48,48,0.55)';
    bCtx.fillRect(x, 0, 2, size);

    for (let r = 0; r < 4; r++) {
      const ty = (r + 0.5) * (size / 4);
      const tx = x + colW * 0.5;
      cCtx.fillStyle = 'rgba(46,42,38,0.52)';
      cCtx.beginPath();
      cCtx.arc(tx, ty, 3.0, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = 'rgba(20,20,20,0.85)';
      bCtx.beginPath();
      bCtx.arc(tx, ty, 3.2, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Fine mineral aggregate speckle
  for (let i = 0; i < 3200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 1 + rng() * 1.4;
    const bright = rng() > 0.5;
    cCtx.fillStyle = bright ? 'rgba(222,215,204,0.12)' : 'rgba(62,58,52,0.14)';
    cCtx.fillRect(x, y, s, s);
    bCtx.fillStyle = bright ? 'rgba(175,175,175,0.16)' : 'rgba(90,90,90,0.18)';
    bCtx.fillRect(x, y, s, s);
  }

  const configure = (canvas, isSRGB) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.anisotropy = 4;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configure(colorCanvas, true),
    bumpMap: configure(bumpCanvas, false),
    roughnessMap: configure(roughCanvas, false),
  };
}

/**
 * Procedural brushed dark graphite-titanium roughness/bump texture for kinetic louvers.
 */
function createAnodizedMetalTexture() {
  const size = 256;
  const rng = createRng(88421);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#5a5a5a';
  ctx.fillRect(0, 0, size, size);

  // Fine longitudinal brushed grain
  for (let i = 0; i < 700; i++) {
    const y = rng() * size;
    const v = Math.floor(66 + rng() * 48);
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.fillRect(0, y, size, 1 + rng() * 1.2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural tileable water normal & roughness maps generated from multi-octave
 * periodic harmonic waves (zero seams when scrolling across the obsidian pool).
 */
function createWaterTextures() {
  const size = 256;
  const heightField = new Float32Array(size * size);

  const waves = [
    { fx: 2, fy: 1, amp: 0.34, phase: 0.4 },
    { fx: -3, fy: 2, amp: 0.24, phase: 1.7 },
    { fx: 4, fy: -3, amp: 0.18, phase: 2.9 },
    { fx: 1, fy: 5, amp: 0.14, phase: 0.8 },
    { fx: -6, fy: -4, amp: 0.09, phase: 4.1 },
    { fx: 7, fy: 3, amp: 0.07, phase: 5.2 },
    { fx: -5, fy: 8, amp: 0.05, phase: 2.2 },
    { fx: 9, fy: -7, amp: 0.04, phase: 1.1 },
  ];

  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let h = 0;
      for (let w = 0; w < waves.length; w++) {
        const wave = waves[w];
        h += Math.sin(twoPi * (wave.fx * u + wave.fy * v) + wave.phase) * wave.amp;
      }
      heightField[y * size + x] = h;
    }
  }

  const normalCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  normalCanvas.width = roughCanvas.width = size;
  normalCanvas.height = roughCanvas.height = size;

  const nCtx = normalCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const strength = 1.95;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * strength;
      const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * strength;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + nz * nz);

      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      // Subtle glossy roughness modulation (dark obsidian mirror with micro-ripples)
      const hNorm = heightField[y * size + x] * 0.5 + 0.5;
      const rVal = Math.round(THREE.MathUtils.clamp(22 + hNorm * 38 + Math.abs(dx) * 18, 16, 95));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const setup = (canvas) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 14);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    normalMap: setup(normalCanvas),
    roughnessMap: setup(roughCanvas),
  };
}

/**
 * Custom tapered architectural louver-blade BufferGeometry.
 * Sculpted diamond-airfoil cross section with chamfered spine and tapered wingtip
 * so grazing sunlight produces sharp highlights along every rotating rib.
 * Pivot lies cleanly at local origin (0, 0, 0); rib extends along +Y [0..1],
 * chord runs along Z [-0.5..0.5], thickness along X [-0.5..0.5].
 */
function createLouverBladeGeometry() {
  const shape = new THREE.Shape();
  // Sleek asymmetric architectural fin section (X = thickness, Y = chord)
  shape.moveTo(0, 0.52);
  shape.lineTo(0.46, 0.14);
  shape.lineTo(0.32, -0.44);
  shape.lineTo(0, -0.52);
  shape.lineTo(-0.32, -0.44);
  shape.lineTo(-0.46, 0.14);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    steps: 4,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 1,
  });

  // Rotate so extrusion length runs along +Y (0..1), chord along Z, thickness along X
  extrudeGeo.rotateX(-Math.PI * 0.5);

  // Subtle architectural taper from hinge root (y=0) to slender wingtip (y=1)
  const pos = extrudeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y, 0, 1);
    const chordScale = 1.0 - t * 0.42;
    const thickScale = 1.0 - t * 0.34;
    // Slight sculptural sweep backward along the blade chord
    const sweepZ = -0.12 * t * t;
    pos.setX(i, pos.getX(i) * thickScale);
    pos.setZ(i, pos.getZ(i) * chordScale + sweepZ);
  }
  pos.needsUpdate = true;
  extrudeGeo.computeVertexNormals();
  extrudeGeo.computeBoundingSphere();
  return extrudeGeo;
}

/**
 * Creates a lofted structural concrete edge beam following the exact hyperbolic
 * colonnade curve on either the West (-1) or East (+1) side.
 */
function createSweepingEdgeBeamGeometry(side, segments = 48) {
  const halfW = 0.62;
  const halfH = 0.44;
  // Cross-section profile (4 corners around beam centerline)
  const profile = [
    [-halfW, -halfH],
    [halfW, -halfH],
    [halfW * 0.86, halfH],
    [-halfW * 0.86, halfH],
  ];

  const positions = [];
  const uvs = [];
  const indices = [];

  const ringCount = segments + 1;
  for (let i = 0; i < ringCount; i++) {
    const f = i / segments;
    const u = f * 2 - 1;
    const cx = side * (pavilionHalfSpan(u) + 0.15);
    const cy = 1.48 + 0.45 * u * u;
    const cz = u * (PAVILION_HALF_LENGTH + 1.4);

    for (let j = 0; j < 4; j++) {
      const [px, py] = profile[j];
      positions.push(cx + px, cy + py, cz);
      uvs.push(f * 10, j / 4);
    }
  }

  for (let i = 0; i < segments; i++) {
    const rowA = i * 4;
    const rowB = (i + 1) * 4;
    for (let j = 0; j < 4; j++) {
      const jNext = (j + 1) % 4;
      indices.push(rowA + j, rowB + j, rowB + jNext);
      indices.push(rowA + j, rowB + jNext, rowA + jNext);
    }
  }

  // End caps
  indices.push(0, 2, 1, 0, 3, 2);
  const last = segments * 4;
  indices.push(last, last + 1, last + 2, last, last + 2, last + 3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const nonIndexed = geo.toNonIndexed();
  geo.dispose();
  nonIndexed.computeVertexNormals();
  nonIndexed.computeBoundingSphere();
  return nonIndexed;
}

/**
 * Atmospheric dark architectural sky dome matching #060708 horizon fog
 * with subtle slate zenith and warm solar corona aligned to sun direction.
 */
function createSkyDome() {
  const geo = new THREE.SphereGeometry(220, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uHorizonColor: { value: new THREE.Color(0x060708) },
      uMidSkyColor: { value: new THREE.Color(0x0b1017) },
      uZenithColor: { value: new THREE.Color(0x131d2a) },
      uSunDir: { value: new THREE.Vector3(0.6, 0.5, 0.4).normalize() },
      uSunColor: { value: new THREE.Color(0xffd49e) },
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
      uniform vec3 uHorizonColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uZenithColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uMidSkyColor, smoothstep(0.0, 0.24, h));
        sky = mix(sky, uZenithColor, smoothstep(0.22, 0.85, h));

        float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
        float halo = pow(sunCos, 10.0) * 0.22 + pow(sunCos, 96.0) * 0.45;
        float horizonGlow = exp(-abs(dir.y) * 9.5) * pow(max(dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 3.0) * 0.16;
        sky += uSunColor * (halo + horizonGlow) * smoothstep(-0.08, 0.06, dir.y);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Subtle animated caustic shimmer & cursor wind-ripple shader floating just above
 * the dark obsidian reflection pool.
 */
function createCausticOverlay() {
  const geo = new THREE.PlaneGeometry(16.8, 45.2, 1, 1);
  geo.rotateX(-Math.PI * 0.5);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFreq: { value: 1.0 },
      uAmp: { value: 0.65 },
      uSunColor: { value: new THREE.Color(0xffe1b8) },
      uSunDir: { value: new THREE.Vector3(0.6, 0.5, 0.4).normalize() },
      uWindCenter: { value: new THREE.Vector2(0, 0) },
      uWindStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFreq;
      uniform float uAmp;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec2 uWindCenter;
      uniform float uWindStrength;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float causticPattern(vec2 p, float t) {
        vec2 a = p * 0.55 + vec2(t * 0.18, -t * 0.14);
        vec2 b = p * 0.82 - vec2(t * 0.13, t * 0.21);
        float w1 = sin(a.x * 2.7 + sin(a.y * 2.1 + t * 0.9));
        float w2 = sin(b.y * 3.1 + cos(b.x * 2.4 - t * 1.1));
        float w3 = sin((a.x + b.y) * 1.9 + t * 0.65);
        float c = abs(w1 + w2 * 0.8 + w3 * 0.5);
        return pow(clamp(1.0 - c * 0.52, 0.0, 1.0), 4.5);
      }

      void main() {
        float t = uTime * (0.45 + uFreq * 0.45);
        vec2 p = vWorldPos.xz;

        float caust = causticPattern(p, t) * 0.65 + causticPattern(p * 1.45 + 3.1, -t * 0.85) * 0.35;

        // Subtle longitudinal louver-wave shimmer band under the pavilion spine
        float waveBand = 0.5 + 0.5 * sin(p.y * 0.42 - uTime * uFreq * 2.2 + p.x * 0.25);
        float centerMask = exp(-(p.x * p.x) * 0.018);

        // Cursor-driven expanding water ripple ring
        float dWind = length(p - uWindCenter);
        float ripple = sin(dWind * 1.65 - uTime * 5.8) * exp(-dWind * 0.18) * uWindStrength;
        float rippleHighlight = max(ripple, 0.0) * 0.36;

        // Soft pool edge vignette
        float edgeX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float edgeY = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float edgeMask = edgeX * edgeY;

        float sunFactor = clamp(uSunDir.y * 1.2 + 0.25, 0.25, 1.0);
        float intensity = (caust * (0.075 + 0.055 * uAmp * waveBand) * (0.45 + 0.55 * centerMask) + rippleHighlight) * edgeMask * sunFactor;

        vec3 col = mix(vec3(0.45, 0.62, 0.78), uSunColor, 0.65) * intensity;
        gl_FragColor = vec4(col, clamp(intensity * 1.4, 0.0, 0.45));
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.012;
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Generates a lightweight procedural PMREM environment texture so the anodized
 * graphite-titanium louvers and obsidian water reflect a moody architectural sky
 * and warm grazing sunlight without any external HDR assets.
 */
function createProceduralEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060708);

  const domeGeo = new THREE.SphereGeometry(20, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 lower = vec3(0.02, 0.025, 0.032);
        vec3 horizon = vec3(0.06, 0.075, 0.095);
        vec3 zenith = vec3(0.16, 0.23, 0.34);
        vec3 col = y < 0.0
          ? mix(horizon, lower, smoothstep(0.0, -0.5, y))
          : mix(horizon, zenith, smoothstep(0.0, 0.85, y));

        // Subtle warm architectural uplight reflection band near low horizon
        float warmBand = exp(-pow((y + 0.06) * 8.0, 2.0)) * 0.14;
        col += vec3(1.0, 0.72, 0.42) * warmBand;

        // Key specular solar highlight lobe
        vec3 sunDir = normalize(vec3(0.68, 0.52, 0.48));
        float sunLobe = pow(max(dot(vDir, sunDir), 0.0), 28.0) * 2.4;
        col += vec3(1.0, 0.90, 0.76) * sunLobe;

        // Cool skylight fill strip opposite sun
        vec3 fillDir = normalize(vec3(-0.65, 0.42, -0.55));
        float fillLobe = pow(max(dot(vDir, fillDir), 0.0), 8.0) * 0.42;
        col += vec3(0.55, 0.72, 0.92) * fillLobe;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  envScene.add(dome);

  const envRT = pmrem.fromScene(envScene, 0.035);
  domeGeo.dispose();
  domeMat.dispose();
  pmrem.dispose();
  return envRT;
}

export const scene05 = {
  id: '05',
  title: 'KINETISCHER PAVILLON',
  controls: [
    {
      key: 'freq',
      label: 'FREQUENZ',
      min: 0.2,
      max: 2.5,
      step: 0.05,
      defaultValue: 1.0,
      format: (v) => `${v.toFixed(2)} HZ`,
    },
    {
      key: 'amp',
      label: 'AMPLITUDE',
      min: 0.0,
      max: 1.0,
      step: 0.02,
      defaultValue: 0.65,
      format: (v) => `${Math.round(v * 100)}%`,
    },
    {
      key: 'sunAngle',
      label: 'SONNENWINKEL',
      min: 10,
      max: 78,
      step: 1,
      defaultValue: 32,
      format: (v) => `${Math.round(v)}°`,
    },
  ],

  create() {
    let scene = null;
    let camera = null;
    let envRenderTarget = null;

    let skyDome = null;
    let sunLight = null;
    let hemiLight = null;
    let rimLight = null;
    let uplights = [];

    let concreteTextures = null;
    let metalTexture = null;
    let waterTextures = null;

    let louverMesh = null;
    let hingeMesh = null;
    let causticMesh = null;
    let waterMesh = null;

    const trackedGeometries = [];
    const trackedMaterials = [];
    const louverMeta = [];

    // Continuous wave phase & camera orbit state
    let wavePhase = 0;
    let orbitAngle = 0.58;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let pointerSpeed = 0;
    let windStrength = 0;
    const windCenter = new THREE.Vector2(0, 0);
    const prevPointer = new THREE.Vector2(0, 0);

    // Reusable scratch objects (zero per-frame allocations)
    const dummy = new THREE.Object3D();
    const tmpPos = new THREE.Vector3();
    const tmpPosNext = new THREE.Vector3();
    const tmpTangent = new THREE.Vector3();
    const tmpNormal = new THREE.Vector3();
    const tmpColor = new THREE.Color();
    const sunDir = new THREE.Vector3();
    const sunColorLow = new THREE.Color(0xffbe7a);
    const sunColorHigh = new THREE.Color(0xfff4e6);
    const lookTarget = new THREE.Vector3();

    let currentParams = {
      freq: 1.0,
      amp: 0.65,
      sunAngle: 32,
    };

    function trackGeo(geo) {
      trackedGeometries.push(geo);
      return geo;
    }

    function trackMat(mat) {
      trackedMaterials.push(mat);
      return mat;
    }

    function updateSunLighting() {
      if (!sunLight) return;

      const elevDeg = THREE.MathUtils.clamp(currentParams.sunAngle, 10, 78);
      const elevRad = THREE.MathUtils.degToRad(elevDeg);
      // Azimuth angled across the colonnade so louver ribs cast dramatic diagonal stripes across the pool
      const azimRad = THREE.MathUtils.degToRad(52);

      const cosE = Math.cos(elevRad);
      sunDir.set(Math.sin(azimRad) * cosE, Math.sin(elevRad), Math.cos(azimRad) * cosE).normalize();

      sunLight.position.copy(sunDir).multiplyScalar(58);
      sunLight.target.position.set(0, 1.5, 0);
      sunLight.target.updateMatrixWorld();

      const t = THREE.MathUtils.clamp((elevDeg - 10) / 68, 0, 1);
      sunLight.color.copy(sunColorLow).lerp(sunColorHigh, Math.pow(t, 0.72));
      sunLight.intensity = THREE.MathUtils.lerp(4.4, 3.3, t);

      if (hemiLight) {
        hemiLight.intensity = THREE.MathUtils.lerp(0.42, 0.68, t);
      }

      if (rimLight) {
        rimLight.position.set(-sunDir.x * 42, 16 + t * 10, -sunDir.z * 42);
      }

      if (skyDome) {
        skyDome.material.uniforms.uSunDir.value.copy(sunDir);
        skyDome.material.uniforms.uSunColor.value.copy(sunLight.color);
      }

      if (causticMesh) {
        causticMesh.material.uniforms.uSunDir.value.copy(sunDir);
        causticMesh.material.uniforms.uSunColor.value.copy(sunLight.color);
      }
    }

    function buildArchitecture(concreteMat, basaltMat, darkMetalMat, warmEmissiveMat) {
      const archGroup = new THREE.Group();

      // 1. Expansive dark architectural datum ground fading into #060708 horizon fog
      const groundGeo = trackGeo(new THREE.PlaneGeometry(360, 360));
      groundGeo.rotateX(-Math.PI * 0.5);
      const groundMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x090b0d,
          roughness: 0.94,
          metalness: 0.08,
        })
      );
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.position.y = -0.56;
      ground.receiveShadow = true;
      archGroup.add(ground);

      // 2. Submerged dark obsidian basalt pool bed catching underwater louver shadows
      const poolBedGeo = trackGeo(new THREE.PlaneGeometry(17.2, 45.6));
      poolBedGeo.rotateX(-Math.PI * 0.5);
      const poolBedMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x07090b,
          roughness: 0.85,
          metalness: 0.1,
        })
      );
      const poolBed = new THREE.Mesh(poolBedGeo, poolBedMat);
      poolBed.position.y = -0.38;
      poolBed.receiveShadow = true;
      archGroup.add(poolBed);

      // 3. Dark honed basalt coping rim framing the reflection basin
      const rimLongGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.58, 46.8));
      const rimShortGeo = trackGeo(new THREE.BoxGeometry(18.6, 0.58, 0.72));
      for (const side of [-1, 1]) {
        const longRim = new THREE.Mesh(rimLongGeo, basaltMat);
        longRim.position.set(side * 8.65, -0.14, 0);
        longRim.castShadow = true;
        longRim.receiveShadow = true;
        archGroup.add(longRim);

        const shortRim = new THREE.Mesh(rimShortGeo, basaltMat);
        shortRim.position.set(0, -0.14, side * 23.05);
        shortRim.castShadow = true;
        shortRim.receiveShadow = true;
        archGroup.add(shortRim);
      }

      // 4. Warm cast architectural concrete cantilevered promenade plinths (West & East)
      // Hovering slightly over the basalt water rim with crisp shadow reveal
      const promenadeGeo = trackGeo(new THREE.BoxGeometry(4.8, 0.56, 49.4));
      const subPlinthGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.46, 48.2));
      const parapetGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.92, 48.6));
      const lightSlotGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.05, 43.2));

      for (const side of [-1, 1]) {
        const deck = new THREE.Mesh(promenadeGeo, concreteMat);
        deck.position.set(side * 10.6, 0.42, 0);
        deck.castShadow = true;
        deck.receiveShadow = true;
        archGroup.add(deck);

        // Recessed shadow-gap sub-plinth
        const sub = new THREE.Mesh(subPlinthGeo, basaltMat);
        sub.position.set(side * 11.1, -0.08, 0);
        sub.receiveShadow = true;
        archGroup.add(sub);

        // Low Zumthor outer monolithic concrete parapet
        const parapet = new THREE.Mesh(parapetGeo, concreteMat);
        parapet.position.set(side * 12.75, 1.05, 0);
        parapet.castShadow = true;
        parapet.receiveShadow = true;
        archGroup.add(parapet);

        // Subtle recessed warm linear uplight strip along inner pool-facing concrete curb
        const strip = new THREE.Mesh(lightSlotGeo, warmEmissiveMat);
        strip.position.set(side * 8.32, 0.71, 0);
        archGroup.add(strip);
      }

      // 5. Ceremonial stepped concrete threshold causeways at North & South portals
      const bridgeGeo = trackGeo(new THREE.BoxGeometry(25.8, 0.56, 4.2));
      const stepGeo = trackGeo(new THREE.BoxGeometry(27.0, 0.28, 5.4));
      const portalWallGeo = trackGeo(new THREE.BoxGeometry(5.6, 1.55, 0.62));
      for (const end of [-1, 1]) {
        const bridge = new THREE.Mesh(bridgeGeo, concreteMat);
        bridge.position.set(0, 0.42, end * 25.1);
        bridge.castShadow = true;
        bridge.receiveShadow = true;
        archGroup.add(bridge);

        const step = new THREE.Mesh(stepGeo, basaltMat);
        step.position.set(0, -0.02, end * 25.8);
        step.receiveShadow = true;
        archGroup.add(step);

        for (const side of [-1, 1]) {
          const pWall = new THREE.Mesh(portalWallGeo, concreteMat);
          pWall.position.set(side * 10.2, 1.46, end * 26.8);
          pWall.castShadow = true;
          pWall.receiveShadow = true;
          archGroup.add(pWall);
        }
      }

      // 6. Sweeping hyperbolic cantilevered concrete framing beams + angled raking piers
      const pierGeo = trackGeo(new THREE.BoxGeometry(0.46, 2.55, 0.68));
      for (const side of [-1, 1]) {
        const beamGeo = trackGeo(createSweepingEdgeBeamGeometry(side, 56));
        const beam = new THREE.Mesh(beamGeo, concreteMat);
        beam.castShadow = true;
        beam.receiveShadow = true;
        archGroup.add(beam);

        // Structural raking piers transferring hyperbolic beam loads into the concrete plinth
        const pierCount = 11;
        for (let i = 0; i < pierCount; i++) {
          const u = (i / (pierCount - 1)) * 2 - 1;
          const beamX = side * (pavilionHalfSpan(u) + 0.15);
          const beamY = 1.42 + 0.45 * u * u;
          const z = u * PAVILION_HALF_LENGTH;

          const pier = new THREE.Mesh(pierGeo, concreteMat);
          pier.position.set(beamX + side * 0.42, beamY * 0.52 + 0.16, z);
          pier.rotation.z = side * 0.32;
          pier.castShadow = true;
          pier.receiveShadow = true;
          archGroup.add(pier);
        }

        // Slender dark titanium tension tie-rod rail hovering beneath the kinetic edge beam
        const railGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 43.2, 10));
        railGeo.rotateX(Math.PI * 0.5);
        const rail = new THREE.Mesh(railGeo, darkMetalMat);
        rail.position.set(side * 8.15, 0.96, 0);
        rail.castShadow = true;
        archGroup.add(rail);
      }

      // 7. Subtle dark basalt stepping-stone datum islands emerging slightly inside the pool ends
      const stoneGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.18, 1.35));
      for (const zPos of [-17.5, 0.0, 17.5]) {
        const stone = new THREE.Mesh(stoneGeo, basaltMat);
        stone.position.set(0, -0.04, zPos);
        stone.receiveShadow = true;
        stone.castShadow = true;
        archGroup.add(stone);
      }

      scene.add(archGroup);
    }

    function buildKineticPavilion(louverMat, hingeMat) {
      const louverGeo = trackGeo(createLouverBladeGeometry());
      const hingeGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 8));
      hingeGeo.rotateX(Math.PI * 0.5);

      louverMesh = new THREE.InstancedMesh(louverGeo, louverMat, TOTAL_LOUVERS);
      louverMesh.castShadow = true;
      louverMesh.receiveShadow = true;
      louverMesh.frustumCulled = false;

      hingeMesh = new THREE.InstancedMesh(hingeGeo, hingeMat, TOTAL_LOUVERS);
      hingeMesh.castShadow = false;
      hingeMesh.receiveShadow = true;
      hingeMesh.frustumCulled = false;

      louverMeta.length = 0;
      const rng = createRng(99052);
      let idx = 0;

      for (let b = 0; b < BAYS; b++) {
        const u = (b / (BAYS - 1)) * 2 - 1; // [-1, 1] along Z

        for (const side of [-1, 1]) {
          for (let r = 0; r < RIBS_PER_WING; r++) {
            const t = r / (RIBS_PER_WING - 1); // 0 = concrete edge beam, 1 = oculus crown
            const t0 = Math.max(0, t - 0.04);
            const t1 = Math.min(1, t + 0.04);

            evaluateShellPoint(u, t, side, tmpPos);
            evaluateShellPoint(u, t0, side, tmpNormal);
            evaluateShellPoint(u, t1, side, tmpPosNext);

            // Tangent pointing upward/inward along the hyperbolic catenary shell
            tmpTangent.subVectors(tmpPosNext, tmpNormal).normalize();
            const baseRollZ = Math.atan2(-tmpTangent.x, tmpTangent.y);
            // Outward-upward normal perpendicular to the catenary shell in the XY plane
            const normalX = side * tmpTangent.y;
            const normalY = -side * tmpTangent.x;

            // Architectural taper & sculptural wing length variation
            const endFlare = 1.0 + 0.16 * u * u;
            const archProfile = Math.sin(t * Math.PI * 0.82 + 0.22);
            const bladeLength = THREE.MathUtils.lerp(2.05, 3.15, archProfile) * endFlare;
            const bladeThick = THREE.MathUtils.lerp(0.17, 0.11, t);
            const bladeChord = THREE.MathUtils.lerp(0.86, 0.64, t) * (1.0 - 0.1 * u * u);

            // Subtle longitudinal splay angle so portals fan gracefully outward
            const baseYawY = side * u * 0.11 * (0.35 + t * 0.65);

            louverMeta.push({
              index: idx,
              u,
              t,
              side,
              baseX: tmpPos.x,
              baseY: tmpPos.y,
              baseZ: tmpPos.z,
              normalX,
              normalY,
              baseRollZ,
              baseYawY,
              length: bladeLength,
              thick: bladeThick,
              chord: bladeChord,
              phaseOffset: (rng() - 0.5) * 0.08,
            });

            // Anodized dark graphite-titanium instance tonal gradient:
            // deep architectural charcoal near base, cool titanium sheen at upper ribs,
            // whisper of warm bronze-titanium patina on the oculus crest
            const shade = THREE.MathUtils.lerp(0.22, 0.42, t) + (rng() - 0.5) * 0.03;
            const crestWarm = Math.pow(t, 2.4) * 0.055;
            tmpColor.setRGB(
              THREE.MathUtils.clamp(shade + crestWarm, 0.16, 0.56),
              THREE.MathUtils.clamp(shade + 0.012 + crestWarm * 0.45, 0.16, 0.56),
              THREE.MathUtils.clamp(shade + 0.032 - crestWarm * 0.35, 0.18, 0.58)
            );
            louverMesh.setColorAt(idx, tmpColor);

            // Static machined hinge collar at each louver pivot
            dummy.position.set(tmpPos.x, tmpPos.y, tmpPos.z);
            dummy.rotation.set(0, baseYawY, baseRollZ);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            hingeMesh.setMatrixAt(idx, dummy.matrix);

            idx++;
          }
        }
      }

      if (louverMesh.instanceColor) louverMesh.instanceColor.needsUpdate = true;
      hingeMesh.instanceMatrix.needsUpdate = true;

      scene.add(louverMesh);
      scene.add(hingeMesh);
    }

    function updateKineticLouvers(elapsed) {
      if (!louverMesh) return;

      const amp = currentParams.amp;
      const wx = windCenter.x;
      const wz = windCenter.y;
      const wStr = windStrength;

      for (let i = 0; i < louverMeta.length; i++) {
        const m = louverMeta[i];

        // Multi-frequency travelling harmonic waves along the hyperbolic colonnade
        const w1 = Math.sin(m.u * 5.0 - wavePhase * 2.1 + m.t * 1.85 + m.phaseOffset);
        const w2 = Math.sin(m.u * 9.4 + m.side * m.t * 3.6 - wavePhase * 3.35) * 0.46;
        const w3 = Math.cos(m.u * 2.6 - wavePhase * 1.1 - m.t * 2.1) * 0.24;
        const harmonic = (w1 + w2 + w3) / 1.7;

        // Cursor-driven localized wind gust & radial ripple across louvers
        let windGust = 0;
        if (wStr > 0.002) {
          const dx = m.baseX - wx;
          const dz = m.baseZ - wz;
          const distSq = dx * dx + dz * dz;
          if (distSq < 260) {
            const dist = Math.sqrt(distSq);
            const envelope = Math.exp(-distSq * 0.022);
            windGust = Math.sin(dist * 0.62 - elapsed * 5.6) * envelope * wStr;
          }
        }

        const totalWave = harmonic * amp + windGust * (0.45 + 0.55 * amp);

        // Articulated rotation:
        // - Dramatic pitch/tilt twist along the shell tangent
        // - Responsive louver yaw opening/closing sunlight slots
        // - Subtle breathing lift perpendicular to the catenary vault
        const pitchX = totalWave * 0.42;
        const rollZ = m.baseRollZ + m.side * totalWave * 0.34;
        const yawY = m.baseYawY + totalWave * 0.58 * (0.55 + m.t * 0.45);

        const lift = totalWave * 0.34 * (0.35 + m.t * 0.65);

        dummy.position.set(
          m.baseX + m.normalX * lift,
          m.baseY + m.normalY * lift,
          m.baseZ
        );
        dummy.rotation.set(pitchX, yawY, rollZ, 'YXZ');
        dummy.scale.set(m.thick, m.length, m.chord);
        dummy.updateMatrix();

        louverMesh.setMatrixAt(m.index, dummy.matrix);
      }

      louverMesh.instanceMatrix.needsUpdate = true;
    }

    function onPointerMove(e) {
      const nx = ((e.clientX - viewport.getBoundingClientRect().left) / viewport.clientWidth - 0.5) * 2;
      const ny = ((e.clientY - viewport.getBoundingClientRect().top) / viewport.clientHeight - 0.5) * 2;
      const dx = nx - prevPointer.x;
      const dy = ny - prevPointer.y;
      prevPointer.set(nx, ny);

      pointerTargetX = nx;
      pointerTargetY = ny;
      pointerSpeed = Math.min(1.8, pointerSpeed + Math.hypot(dx, dy) * 4.5);
    }

    function onPointerLeave() {
      pointerTargetX = 0;
      pointerTargetY = 0;
    }

    return {
      get scene() {
        return scene;
      },
      get camera() {
        return camera;
      },

      init({ renderer, width, height, params }) {
        currentParams = { ...currentParams, ...params };

        // High-contrast architectural rendering settings
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x060708);
        scene.fog = new THREE.FogExp2(0x060708, 0.0148);

        // Procedural dark-horizon architectural environment map for metallic & water reflections
        envRenderTarget = createProceduralEnvMap(renderer);
        scene.environment = envRenderTarget.texture;

        camera = new THREE.PerspectiveCamera(44, width / height, 0.3, 360);
        camera.position.set(22, 7.5, 24);

        // Textures
        concreteTextures = createConcreteTextures();
        metalTexture = createAnodizedMetalTexture();
        waterTextures = createWaterTextures();

        // Materials
        const concreteMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xd0c6b8,
            map: concreteTextures.map,
            bumpMap: concreteTextures.bumpMap,
            bumpScale: 0.09,
            roughnessMap: concreteTextures.roughnessMap,
            roughness: 0.9,
            metalness: 0.04,
          })
        );

        const basaltMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x1b1e23,
            bumpMap: concreteTextures.bumpMap,
            bumpScale: 0.035,
            roughness: 0.62,
            metalness: 0.16,
          })
        );

        const louverMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xffffff, // Tinted per instance via instanceColor
            roughnessMap: metalTexture,
            bumpMap: metalTexture,
            bumpScale: 0.015,
            roughness: 0.34,
            metalness: 0.86,
            envMapIntensity: 1.25,
          })
        );

        const hingeMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x626b75,
            roughness: 0.28,
            metalness: 0.92,
            envMapIntensity: 1.15,
          })
        );

        const warmEmissiveMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xffd199,
            emissive: 0xffa752,
            emissiveIntensity: 1.8,
            roughness: 0.4,
            metalness: 0.0,
          })
        );

        // 1. Concrete plinth, basalt pool rim, cantilevered framing beams
        buildArchitecture(concreteMat, basaltMat, hingeMat, warmEmissiveMat);

        // 2. 420 articulated kinetic louvers + pivot collars
        buildKineticPavilion(louverMat, hingeMat);

        // 3. Shallow dark obsidian reflection water pool
        const waterGeo = trackGeo(new THREE.PlaneGeometry(16.8, 45.2, 1, 1));
        waterGeo.rotateX(-Math.PI * 0.5);
        const waterMat = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0x05070a,
            roughness: 0.08,
            metalness: 0.26,
            clearcoat: 1.0,
            clearcoatRoughness: 0.055,
            reflectivity: 0.96,
            normalMap: waterTextures.normalMap,
            normalScale: new THREE.Vector2(0.18, 0.18),
            roughnessMap: waterTextures.roughnessMap,
            envMapIntensity: 1.45,
            transparent: true,
            opacity: 0.88,
          })
        );
        waterMesh = new THREE.Mesh(waterGeo, waterMat);
        waterMesh.position.y = 0.0;
        waterMesh.receiveShadow = true;
        scene.add(waterMesh);

        // Subtle animated caustic shimmer & cursor ripple layer
        causticMesh = createCausticOverlay();
        scene.add(causticMesh);

        // 4. Atmospheric sky dome
        skyDome = createSkyDome();
        scene.add(skyDome);

        // 5. High-contrast architectural lighting
        sunLight = new THREE.DirectionalLight(0xffe7c6, 3.8);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(2048, 2048);
        sunLight.shadow.camera.near = 10;
        sunLight.shadow.camera.far = 128;
        const frustum = 30;
        sunLight.shadow.camera.left = -frustum;
        sunLight.shadow.camera.right = frustum;
        sunLight.shadow.camera.top = frustum;
        sunLight.shadow.camera.bottom = -frustum;
        sunLight.shadow.bias = -0.00025;
        sunLight.shadow.normalBias = 0.038;
        sunLight.shadow.radius = 2.0;
        scene.add(sunLight);
        scene.add(sunLight.target);

        // Cool skylight hemisphere fill
        hemiLight = new THREE.HemisphereLight(0x7c97b5, 0x111316, 0.54);
        scene.add(hemiLight);

        // Cool opposing rim light carving metallic edges out of dark horizon fog
        rimLight = new THREE.DirectionalLight(0x6e8fb0, 0.48);
        scene.add(rimLight);

        // Warm subtle architectural uplight bounce under the pavilion ribs
        uplights = [];
        for (const zPos of [-13.5, 0.0, 13.5]) {
          const pl = new THREE.PointLight(0xffad5e, 14.0, 26, 1.75);
          pl.position.set(0, 1.85, zPos);
          scene.add(pl);
          uplights.push(pl);
        }

        wavePhase = 0;
        orbitAngle = 0.56;
        pointerX = 0;
        pointerY = 0;
        pointerTargetX = 0;
        pointerTargetY = 0;
        pointerSpeed = 0;
        windStrength = 0;

        updateSunLighting();
        updateKineticLouvers(0);

        window.addEventListener('pointermove', onPointerMove, { passive: true });
        window.addEventListener('pointerleave', onPointerLeave, { passive: true });
      },

      setParam(key, value) {
        currentParams[key] = value;
        if (key === 'sunAngle') {
          updateSunLighting();
        }
      },

      update(dt, elapsed, params) {
        if (!scene || !camera) return;
        if (params) {
          currentParams.freq = params.freq ?? currentParams.freq;
          currentParams.amp = params.amp ?? currentParams.amp;
          if (params.sunAngle !== undefined && params.sunAngle !== currentParams.sunAngle) {
            currentParams.sunAngle = params.sunAngle;
            updateSunLighting();
          }
        }

        // Advance wave kinematics smoothly using integrated phase (no jumps when freq slider moves)
        wavePhase += dt * currentParams.freq * 1.35;

        // Smooth mouse parallax & cursor-driven wind field
        const damp = Math.min(1, dt * 3.4);
        pointerX += (pointerTargetX - pointerX) * damp;
        pointerY += (pointerTargetY - pointerY) * damp;

        pointerSpeed = Math.max(0, pointerSpeed - dt * 1.45);
        const targetWind = Math.min(1.0, pointerSpeed * 0.65 + (Math.abs(pointerX) + Math.abs(pointerY)) * 0.14);
        windStrength += (targetWind - windStrength) * Math.min(1, dt * 4.5);

        // Map cursor coordinates across the pavilion footprint (rotated roughly with camera yaw)
        const sinO = Math.sin(orbitAngle);
        const cosO = Math.cos(orbitAngle);
        const targetWX = (pointerX * cosO - pointerY * sinO) * 11.5;
        const targetWZ = (pointerX * sinO + pointerY * cosO) * 18.0;
        windCenter.x += (targetWX - windCenter.x) * Math.min(1, dt * 4.0);
        windCenter.y += (targetWZ - windCenter.y) * Math.min(1, dt * 4.0);

        // Update 420 kinetic louvers
        updateKineticLouvers(elapsed);

        // Animate dark obsidian reflection water ripples
        if (waterTextures) {
          const drift = dt * (0.018 + currentParams.freq * 0.012);
          waterTextures.normalMap.offset.x = (waterTextures.normalMap.offset.x + drift * 0.65) % 1;
          waterTextures.normalMap.offset.y = (waterTextures.normalMap.offset.y - drift * 1.1) % 1;
          waterTextures.roughnessMap.offset.x = (waterTextures.roughnessMap.offset.x - drift * 0.4) % 1;
          waterTextures.roughnessMap.offset.y = (waterTextures.roughnessMap.offset.y + drift * 0.75) % 1;
        }

        if (waterMesh) {
          const nScale = 0.15 + currentParams.amp * 0.07 + windStrength * 0.09;
          waterMesh.material.normalScale.set(nScale, nScale);
        }

        if (causticMesh) {
          const u = causticMesh.material.uniforms;
          u.uTime.value = elapsed;
          u.uFreq.value = currentParams.freq;
          u.uAmp.value = currentParams.amp;
          u.uWindCenter.value.copy(windCenter);
          u.uWindStrength.value = windStrength;
        }

        // Subtle warm uplight breathing coupled to louver undulation
        for (let i = 0; i < uplights.length; i++) {
          const pulse = 1.0 + Math.sin(wavePhase * 1.4 + i * 1.7) * 0.14 * currentParams.amp;
          uplights[i].intensity = 13.5 * pulse;
        }

        // Slow poetic architectural orbit with subtle elevation swell & mouse parallax
        orbitAngle += dt * 0.078;
        const radius = 29.5 + Math.sin(orbitAngle * 0.65) * 3.8;
        const camY = 6.8 + Math.sin(orbitAngle * 0.5 - 0.4) * 3.4 - pointerY * 2.2;
        const camX = Math.sin(orbitAngle) * radius + pointerX * 2.8;
        const camZ = Math.cos(orbitAngle) * (radius * 1.18) + pointerY * 1.4;

        camera.position.set(camX, Math.max(2.1, camY), camZ);
        lookTarget.set(
          pointerX * 1.8,
          4.1 + Math.sin(orbitAngle * 0.4) * 0.9 - pointerY * 1.1,
          Math.sin(orbitAngle * 0.35) * 2.5
        );
        camera.lookAt(lookTarget);

        if (skyDome) {
          skyDome.position.copy(camera.position);
        }
      },

      resize(width, height) {
        if (!camera) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      },

      dispose() {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerleave', onPointerLeave);

        if (louverMesh) {
          if (scene) scene.remove(louverMesh);
          louverMesh.dispose();
          louverMesh = null;
        }

        if (hingeMesh) {
          if (scene) scene.remove(hingeMesh);
          hingeMesh.dispose();
          hingeMesh = null;
        }

        if (causticMesh) {
          if (scene) scene.remove(causticMesh);
          causticMesh.geometry.dispose();
          causticMesh.material.dispose();
          causticMesh = null;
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

        for (const pl of uplights) {
          if (scene) scene.remove(pl);
        }
        uplights = [];

        for (const geo of trackedGeometries) {
          geo.dispose();
        }
        trackedGeometries.length = 0;

        for (const mat of trackedMaterials) {
          mat.dispose();
        }
        trackedMaterials.length = 0;

        if (concreteTextures) {
          concreteTextures.map.dispose();
          concreteTextures.bumpMap.dispose();
          concreteTextures.roughnessMap.dispose();
          concreteTextures = null;
        }

        if (metalTexture) {
          metalTexture.dispose();
          metalTexture = null;
        }

        if (waterTextures) {
          waterTextures.normalMap.dispose();
          waterTextures.roughnessMap.dispose();
          waterTextures = null;
        }

        if (envRenderTarget) {
          envRenderTarget.dispose();
          envRenderTarget = null;
        }

        if (scene) {
          scene.clear();
        }

        louverMeta.length = 0;
        waterMesh = null;
        scene = null;
        camera = null;
      },
    };
  },
};
