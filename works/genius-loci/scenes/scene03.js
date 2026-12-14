const viewport = document.getElementById('stage');
import * as THREE from 'three';

const TERRAIN_WIDTH = 138;
const TERRAIN_DEPTH = 122;
const TERRAIN_SEG_X = 280;
const TERRAIN_SEG_Z = 280;
const TERRAIN_Z_OFFSET = -16;

const BASE_CAM_POS = new THREE.Vector3(0, 15.8, 34.0);
const BASE_CAM_TARGET = new THREE.Vector3(0, 1.7, -14.5);

const VERTEX_SHADER = /* glsl */ `
  uniform float uFlowOffset;
  uniform float uMorphPhase;
  uniform float uTime;
  uniform float uAmplitude;
  uniform vec2 uMouseWorld;
  uniform float uMouseActive;
  uniform float uMouseStrength;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vElev;
  varying float vMouseInflu;

  // Ashima / Gustavson 2D Simplex Noise
  vec3 mod289(vec3 x) {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
  }

  vec2 mod289(vec2 x) {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
  }

  vec3 permute(vec3 x) {
    return mod289(((x * 34.0) + 1.0) * x);
  }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,  // (3.0 - sqrt(3.0)) / 6.0
      0.366025403784439,  // 0.5 * (sqrt(3.0) - 1.0)
      -0.577350269189626, // -1.0 + 2.0 * C.x
      0.024390243902439   // 1.0 / 41.0
    );

    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);

    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;

    i = mod289(i);
    vec3 p = permute(
      permute(i.y + vec3(0.0, i1.y, 1.0)) +
      i.x + vec3(0.0, i1.x, 1.0)
    );

    vec3 m = max(
      0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)),
      0.0
    );
    m = m * m;
    m = m * m;

    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;

    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);

    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float sampleBaseTerrain(vec2 xz) {
    // Domain-advected along -Z so mountain ranges glide endlessly toward the viewer (+Z)
    vec2 p = vec2(xz.x, xz.y - uFlowOffset) * 0.036;

    // Gentle geological domain warp for organic curved alpine chains
    vec2 warp = vec2(
      snoise(p * 0.62 + vec2(3.17, uMorphPhase * 0.34)),
      snoise(p * 0.62 + vec2(-5.83, 2.41 - uMorphPhase * 0.26))
    );
    vec2 pw = p + warp * 0.42;

    // Broad rolling mountain massifs (3-octave FBM)
    float broad = 0.0;
    broad += 0.56 * snoise(pw * 0.85 + vec2(0.0, uMorphPhase * 0.14));
    broad += 0.29 * snoise(pw * 1.78 + vec2(12.3, -7.1));
    broad += 0.15 * snoise(pw * 3.52 + vec2(-8.4, 15.2));

    // Weighted ridged multifractal (4 octaves with rotated frames for authentic watersheds)
    float ridge = 0.0;
    float amp = 0.58;
    float freq = 1.12;
    float weight = 1.0;
    vec2 rp = pw;
    const mat2 octRot = mat2(0.80, -0.60, 0.60, 0.80);

    for (int i = 0; i < 4; i++) {
      float n = 1.0 - abs(snoise(rp * freq));
      n = n * n;
      n *= weight;
      weight = clamp(n * 1.82, 0.22, 1.0);
      ridge += n * amp;
      rp = octRot * rp;
      freq *= 2.08;
      amp *= 0.49;
    }

    // Subtle meandering valley corridor framing the perspective
    float meander = sin((xz.y - uFlowOffset) * 0.042) * 10.2;
    float corridorDist = abs(xz.x - meander) / 36.0;
    float valleyProfile = smoothstep(0.0, 1.35, corridorDist) * 0.44 - 0.14;

    float h = broad * 0.54 + (ridge - 0.42) * 1.18 + valleyProfile;
    return h * uAmplitude;
  }

  float sampleMouseDeform(vec2 xz, out float gaussOut) {
    vec2 toMouse = xz - uMouseWorld;
    float dist = length(toMouse);

    float sigma = 6.6;
    float gauss = exp(-(dist * dist) / (2.0 * sigma * sigma));
    gaussOut = gauss;

    // Organic Gaussian topographic uplift + subtle harmonic synth ripple
    float ripple = cos(dist * 0.72 - uTime * 2.2) * exp(-dist * 0.14) * 0.16;
    float liftScale = 1.28 + uAmplitude * 0.36;
    return (gauss + ripple * gauss) * uMouseActive * uMouseStrength * liftScale;
  }

  float evalTotalHeight(vec2 xz) {
    float unusedGauss;
    return sampleBaseTerrain(xz) + sampleMouseDeform(xz, unusedGauss);
  }

  void main() {
    vec4 worldBase = modelMatrix * vec4(position, 1.0);
    vec2 xz = worldBase.xz;

    float mouseGauss = 0.0;
    float elev = sampleBaseTerrain(xz) + sampleMouseDeform(xz, mouseGauss);

    // Central finite differences for crisp analytical surface normals
    float eps = 0.36;
    float hL = evalTotalHeight(xz - vec2(eps, 0.0));
    float hR = evalTotalHeight(xz + vec2(eps, 0.0));
    float hD = evalTotalHeight(xz - vec2(0.0, eps));
    float hU = evalTotalHeight(xz + vec2(0.0, eps));
    vec3 worldNormal = normalize(vec3(hL - hR, 2.0 * eps, hD - hU));

    vec3 displacedWorld = vec3(xz.x, elev, xz.y);

    vWorldPos = displacedWorld;
    vNormal = worldNormal;
    vElev = elev;
    vMouseInflu = mouseGauss * uMouseActive;

    gl_Position = projectionMatrix * viewMatrix * vec4(displacedWorld, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uContourSpacing;
  uniform float uAmplitude;
  uniform float uFlowOffset;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec2 uMouseWorld;
  uniform float uMouseActive;
  uniform float uMouseStrength;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vElev;
  varying float vMouseInflu;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = max(dot(N, V), 0.0);

    // Scale line width slightly with DPR so lines remain crisp on both 1x and Retina displays
    float dprScale = mix(1.0, uPixelRatio, 0.62);

    // ── 1. Razor-Sharp Iso-Elevation Contours via Screen-Space fwidth() ──
    float spacing = max(uContourSpacing, 0.08);
    float scaled = vElev / spacing;

    // Minor contour hairlines (every 1x interval)
    float minorDist = abs(fract(scaled - 0.5) - 0.5);
    float fwMinor = max(fwidth(scaled), 1e-4);
    float minorPx = minorDist / fwMinor;
    float minorHalf = 0.52 * dprScale;
    float minorLine = 1.0 - smoothstep(max(0.0, minorHalf - 0.50), minorHalf + 0.55, minorPx);
    // Nyquist anti-moire fade when lines compress tightly on steep distant cliffs
    float minorAA = smoothstep(1.38, 0.28, fwMinor);
    minorLine *= minorAA;

    // Major index contours (every 5th interval, bolder plotter ink)
    float majorScaled = scaled * 0.2;
    float majorDist = abs(fract(majorScaled - 0.5) - 0.5);
    float fwMajor = max(fwidth(majorScaled), 1e-4);
    float majorPx = majorDist / fwMajor;
    float majorHalf = 0.96 * dprScale;
    float majorLine = 1.0 - smoothstep(max(0.0, majorHalf - 0.52), majorHalf + 0.58, majorPx);
    float majorAA = smoothstep(1.58, 0.30, fwMajor);
    majorLine *= majorAA;

    // ── 2. Subtle Advected Survey Registration Crosses (+) ──
    vec2 advXZ = vec2(vWorldPos.x, vWorldPos.z - uFlowOffset);
    float gridStep = 8.0;
    vec2 g = advXZ / gridStep;
    vec2 gDist = abs(fract(g - 0.5) - 0.5);
    vec2 gFw = max(fwidth(g), vec2(1e-4));
    vec2 gPx = gDist / gFw;
    float crossWidth = 0.95 * dprScale;
    float armX = (1.0 - smoothstep(0.0, crossWidth, gPx.y)) *
                 (1.0 - smoothstep(0.24, 0.34, gDist.x * gridStep));
    float armZ = (1.0 - smoothstep(0.0, crossWidth, gPx.x)) *
                 (1.0 - smoothstep(0.24, 0.34, gDist.y * gridStep));
    float surveyCross = max(armX, armZ) * smoothstep(0.42, 0.08, max(gFw.x, gFw.y));

    // ── 3. Elevation Luminance Ramp & Plotter Ink Palette ──
    float ampNorm = max(uAmplitude, 0.8);
    float elevNorm = clamp((vElev / ampNorm + 0.72) / 1.92, 0.0, 1.0);
    float valleyToPeak = mix(0.24, 1.0, smoothstep(0.0, 0.95, elevNorm));

    // Subtle slope crispness boost on steep rock escarpments
    float slopeBoost = 1.0 + 0.16 * (1.0 - clamp(N.y, 0.0, 1.0));

    // Survey Plotter x 80s Sci-Fi monochrome-cool ink palette
    vec3 minorInk = mix(vec3(0.46, 0.58, 0.65), vec3(0.84, 0.92, 0.96), elevNorm);
    vec3 majorInk = mix(vec3(0.76, 0.84, 0.88), vec3(1.00, 1.00, 1.00), smoothstep(0.12, 0.88, elevNorm));
    vec3 probeInk = vec3(0.72, 0.95, 1.00);

    // Local cursor contour illumination
    float probeBoost = vMouseInflu * (0.45 + 0.25 * (uMouseStrength - 1.0));
    vec3 minorColor = mix(minorInk, probeInk, clamp(vMouseInflu * 0.55, 0.0, 0.65));
    vec3 majorColor = mix(majorInk, vec3(1.0), clamp(vMouseInflu * 0.5, 0.0, 0.5));

    vec3 color = vec3(0.0);

    // Layer 1: Faint cartographic fiducial ticks
    color += vec3(0.22, 0.30, 0.35) * surveyCross * (0.30 + 0.35 * elevNorm);

    // Layer 2: Crisp minor contours
    float minorLum = valleyToPeak * slopeBoost * (0.76 + probeBoost * 0.42);
    color = mix(color, minorColor * min(minorLum, 1.15), minorLine);

    // Layer 3: Bolder major index contours (every 5th elevation band)
    float majorLum = mix(0.50, 1.08, smoothstep(0.0, 0.92, elevNorm)) * (1.0 + probeBoost * 0.32);
    color = mix(color, majorColor * min(majorLum, 1.20), majorLine);

    // Layer 4: Whisper-thin silhouette ridge Fresnel to separate stacked mountain crests
    float ridgeRim = pow(1.0 - ndotv, 4.2) * smoothstep(0.32, 0.96, elevNorm);
    color += vec3(0.14, 0.21, 0.25) * ridgeRim * 0.42;

    // ── 4. Interactive Plotter Reticle Conforming to 3D Terrain ──
    if (uMouseActive > 0.002) {
      vec2 dm = vWorldPos.xz - uMouseWorld;
      float r = length(dm);
      float fwR = max(fwidth(r), 1e-4);

      // Outer segmented surveyor ring with subtle breathing radius
      float ringRadius = 2.65 + sin(uTime * 2.1) * 0.06 + (uMouseStrength - 1.0) * 0.55;
      float outerRing = 1.0 - smoothstep(0.0, 1.15 * dprScale, abs(r - ringRadius) / fwR);
      float angle = atan(dm.y, dm.x);
      // 4 clean diagonal gaps leaving 4 technical arc brackets
      float bracketMask = smoothstep(0.22, 0.34, abs(sin(angle * 2.0)));
      outerRing *= bracketMask;

      // Tiny inner center pip ring
      float innerRing = 1.0 - smoothstep(0.0, 1.05 * dprScale, abs(r - 0.38) / fwR);

      // Delicate cardinal ticks just outside the outer ring
      vec2 absDm = abs(dm);
      vec2 fwDm = max(fwidth(dm), vec2(1e-4));
      float tickBand = smoothstep(ringRadius - 0.28, ringRadius - 0.14, r) *
                       (1.0 - smoothstep(ringRadius + 0.34, ringRadius + 0.48, r));
      float tickX = (1.0 - smoothstep(0.0, 1.0 * dprScale, absDm.y / fwDm.y)) * tickBand;
      float tickZ = (1.0 - smoothstep(0.0, 1.0 * dprScale, absDm.x / fwDm.x)) * tickBand;

      float reticle = max(max(outerRing * 0.72, innerRing * 0.85), max(tickX, tickZ) * 0.65);
      reticle *= uMouseActive * smoothstep(1.2, 0.12, fwR);
      color = max(color, probeInk * reticle * 0.88);
    }

    // ── 5. Seamless Void Dissolve into Pure #000000 ──
    float farFade  = smoothstep(-73.5, -20.0, vWorldPos.z);
    float nearFade = 1.0 - smoothstep(25.0, 39.5, vWorldPos.z);
    float sideFade = 1.0 - smoothstep(38.0, 66.0, abs(vWorldPos.x));
    float camDist  = length(cameraPosition - vWorldPos);
    float distFog  = clamp(exp(-max(camDist - 22.0, 0.0) * 0.0115), 0.0, 1.0);

    float visibility = farFade * nearFade * sideFade * distFog;
    // Opaque pure-black back-faces guarantee crisp hidden-line occlusion without breaking fwidth() quads
    float frontMask = gl_FrontFacing ? 1.0 : 0.0;
    color *= visibility * frontMask;

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

export const scene03 = {
  id: '03',
  title: 'TOPOGRAFIE-SYNTHESIZER',
  controls: [
    {
      key: 'contourSpacing',
      label: 'LINIENABSTAND',
      min: 0.18,
      max: 1.4,
      step: 0.02,
      defaultValue: 0.45,
      format: (v) => `${Number(v).toFixed(2)}M`,
    },
    {
      key: 'speed',
      label: 'GESCHWINDIGKEIT',
      min: 0.0,
      max: 2.5,
      step: 0.05,
      defaultValue: 0.65,
      format: (v) => `${Number(v).toFixed(2)}×`,
    },
    {
      key: 'amplitude',
      label: 'AMPLITUDE',
      min: 0.8,
      max: 9.0,
      step: 0.1,
      defaultValue: 4.4,
      format: (v) => `${Number(v).toFixed(1)}M`,
    },
  ],

  create() {
    let scene = null;
    let camera = null;
    let terrainGeometry = null;
    let terrainMaterial = null;
    let terrainMesh = null;
    let overlayEl = null;
    let telemetryLine1 = null;
    let telemetryLine2 = null;

    // Smoothed parameter state
    let targetSpacing = 0.45;
    let targetSpeed = 0.65;
    let targetAmplitude = 4.4;
    let smoothSpacing = 0.45;
    let smoothSpeed = 0.65;
    let smoothAmplitude = 4.4;

    // Monotonically integrated terrain advection phases (changing speed never causes jumps)
    let flowOffset = 0;
    let morphPhase = 0;
    let hudAccum = 0;

    // Pointer & parallax state
    const targetMouseNdc = new THREE.Vector2(0, 0);
    const smoothMouseNdc = new THREE.Vector2(0, 0);
    const targetMouseWorld = new THREE.Vector2(0, -10);
    const smoothMouseWorld = new THREE.Vector2(0, -10);
    let targetMouseActive = 0;
    let smoothMouseActive = 0;
    let targetMouseStrength = 1.0;
    let smoothMouseStrength = 1.0;
    let pointerInside = false;

    const raycaster = new THREE.Raycaster();
    const hitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.5);
    const hitPoint = new THREE.Vector3();
    const camTarget = new THREE.Vector3();

    // Event listener refs for clean disposal
    let onPointerMove = null;
    let onPointerDown = null;
    let onPointerUp = null;
    let onPointerLeave = null;
    let onWindowBlur = null;

    function createTelemetryOverlay(container) {
      const el = document.createElement('div');
      el.className = 'scene-hud';
      el.setAttribute('aria-hidden', 'true');
      el.style.cssText = [
        'position:absolute',
        'top:16px',
        'left:18px',
        'z-index:12',
        'pointer-events:none',
        'display:flex',
        'flex-direction:column',
        'gap:5px',
        'font-family:var(--font-mono)',
        'font-size:10px',
        'line-height:1.1',
        'letter-spacing:0.12em',
        'text-transform:uppercase',
        'font-variant-numeric:tabular-nums',
        'color:#7e8e96',
      ].join(';');

      const line1 = document.createElement('div');
      line1.style.color = '#b8c8d0';
      const line2 = document.createElement('div');
      line2.style.color = '#58666e';

      el.append(line1, line2);
      container.appendChild(el);
      overlayEl = el;
      telemetryLine1 = line1;
      telemetryLine2 = line2;
      updateTelemetryText();
    }

    function updateTelemetryText() {
      if (!telemetryLine1 || !telemetryLine2) return;
      const northing = (flowOffset + 1000).toFixed(1).padStart(6, '0');
      const eastVal = smoothMouseActive > 0.08 ? smoothMouseWorld.x : 0;
      const eastSign = eastVal >= 0 ? '+' : '-';
      const eastStr = `${eastSign}${Math.abs(eastVal).toFixed(1).padStart(4, '0')}`;
      const probeTag = smoothMouseActive > 0.08 ? 'PROBE' : 'SCAN ';
      const idxStep = (smoothSpacing * 5).toFixed(2);

      telemetryLine1.textContent = `${probeTag} // N ${northing}  E ${eastStr}  ΔZ ${smoothSpacing.toFixed(2)}M`;
      telemetryLine2.textContent = `IDX 5× ${idxStep}M · AMP ${smoothAmplitude.toFixed(1)}M · VEL ${smoothSpeed.toFixed(2)}×`;
    }

    function updatePointerTarget(clientX, clientY) {
      const w = viewport.clientWidth || 1;
      const h = viewport.clientHeight || 1;
      const ndcX = (clientX / w) * 2 - 1;
      const ndcY = -(clientY / h) * 2 + 1;
      targetMouseNdc.set(
        THREE.MathUtils.clamp(ndcX, -1, 1),
        THREE.MathUtils.clamp(ndcY, -1, 1)
      );
    }

    function projectPointerToTerrain() {
      if (!camera) return;
      raycaster.setFromCamera(targetMouseNdc, camera);
      const hit = raycaster.ray.intersectPlane(hitPlane, hitPoint);
      if (hit) {
        targetMouseWorld.set(
          THREE.MathUtils.clamp(hitPoint.x, -44, 44),
          THREE.MathUtils.clamp(hitPoint.z, -52, 22)
        );
      }
    }

    return {
      get scene() {
        return scene;
      },
      get camera() {
        return camera;
      },

      init({ container, width, height, params }) {
        // Hydrate initial parameter state
        if (params) {
          if (typeof params.contourSpacing === 'number') {
            targetSpacing = smoothSpacing = params.contourSpacing;
          }
          if (typeof params.speed === 'number') {
            targetSpeed = smoothSpeed = params.speed;
          }
          if (typeof params.amplitude === 'number') {
            targetAmplitude = smoothAmplitude = params.amplitude;
          }
        }

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x000000);

        camera = new THREE.PerspectiveCamera(38, width / height, 0.2, 220);
        camera.position.copy(BASE_CAM_POS);
        camera.lookAt(BASE_CAM_TARGET);

        terrainGeometry = new THREE.PlaneGeometry(
          TERRAIN_WIDTH,
          TERRAIN_DEPTH,
          TERRAIN_SEG_X,
          TERRAIN_SEG_Z
        );
        terrainGeometry.rotateX(-Math.PI / 2);

        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        terrainMaterial = new THREE.ShaderMaterial({
          vertexShader: VERTEX_SHADER,
          fragmentShader: FRAGMENT_SHADER,
          side: THREE.DoubleSide,
          depthWrite: true,
          depthTest: true,
          transparent: false,
          uniforms: {
            uFlowOffset: { value: 0 },
            uMorphPhase: { value: 0 },
            uTime: { value: 0 },
            uContourSpacing: { value: smoothSpacing },
            uAmplitude: { value: smoothAmplitude },
            uPixelRatio: { value: dpr },
            uMouseWorld: { value: smoothMouseWorld.clone() },
            uMouseActive: { value: 0 },
            uMouseStrength: { value: 1.0 },
          },
        });

        terrainMesh = new THREE.Mesh(terrainGeometry, terrainMaterial);
        terrainMesh.position.set(0, 0, TERRAIN_Z_OFFSET);
        terrainMesh.frustumCulled = false;
        scene.add(terrainMesh);

        if (container) {
          createTelemetryOverlay(container);
        }

        onPointerMove = (event) => {
          const overHud = Boolean(event.target?.closest?.('.hud-root, .hud-restore'));
          updatePointerTarget((event.clientX - viewport.getBoundingClientRect().left), (event.clientY - viewport.getBoundingClientRect().top));
          pointerInside = !overHud;
          targetMouseActive = overHud ? 0 : 1;
          if (!overHud) {
            projectPointerToTerrain();
          }
        };

        onPointerDown = (event) => {
          const overHud = Boolean(event.target?.closest?.('.hud-root, .hud-restore'));
          if (overHud) return;
          updatePointerTarget((event.clientX - viewport.getBoundingClientRect().left), (event.clientY - viewport.getBoundingClientRect().top));
          pointerInside = true;
          targetMouseActive = 1;
          targetMouseStrength = 1.48;
          projectPointerToTerrain();
        };

        onPointerUp = () => {
          targetMouseStrength = 1.0;
        };

        onPointerLeave = () => {
          pointerInside = false;
          targetMouseActive = 0;
          targetMouseStrength = 1.0;
          targetMouseNdc.set(0, 0);
        };

        onWindowBlur = () => {
          pointerInside = false;
          targetMouseActive = 0;
          targetMouseStrength = 1.0;
          targetMouseNdc.set(0, 0);
        };

        window.addEventListener('pointermove', onPointerMove, { passive: true });
        window.addEventListener('pointerdown', onPointerDown, { passive: true });
        window.addEventListener('pointerup', onPointerUp, { passive: true });
        window.addEventListener('pointercancel', onPointerUp, { passive: true });
        document.documentElement.addEventListener('pointerleave', onPointerLeave);
        window.addEventListener('blur', onWindowBlur);
      },

      setParam(key, value) {
        const num = Number(value);
        if (!Number.isFinite(num)) return;
        if (key === 'contourSpacing') targetSpacing = num;
        else if (key === 'speed') targetSpeed = num;
        else if (key === 'amplitude') targetAmplitude = num;
      },

      update(dt, elapsed) {
        if (!terrainMaterial || !camera) return;

        // Frame-rate independent exponential smoothing
        const paramAlpha = 1 - Math.exp(-16.0 * dt);
        smoothSpacing += (targetSpacing - smoothSpacing) * paramAlpha;
        smoothSpeed += (targetSpeed - smoothSpeed) * paramAlpha;
        smoothAmplitude += (targetAmplitude - smoothAmplitude) * paramAlpha;

        // Smooth continuous terrain flow (zero phase jumps on slider edits)
        flowOffset += dt * smoothSpeed * 4.2;
        morphPhase += dt * smoothSpeed * 0.14;

        // Smooth pointer parallax & terrain deformation influence
        const parallaxAlpha = 1 - Math.exp(-4.2 * dt);
        smoothMouseNdc.lerp(targetMouseNdc, parallaxAlpha);

        const activeAlpha = 1 - Math.exp(-6.5 * dt);
        smoothMouseActive += (targetMouseActive - smoothMouseActive) * activeAlpha;
        smoothMouseStrength += (targetMouseStrength - smoothMouseStrength) * activeAlpha;

        // Subtle orbital camera parallax + horizon tilt
        camera.position.set(
          BASE_CAM_POS.x + smoothMouseNdc.x * 3.4,
          BASE_CAM_POS.y + smoothMouseNdc.y * 1.45,
          BASE_CAM_POS.z - smoothMouseNdc.y * 0.65
        );
        camTarget.set(
          BASE_CAM_TARGET.x + smoothMouseNdc.x * 2.1,
          BASE_CAM_TARGET.y + smoothMouseNdc.y * 0.65,
          BASE_CAM_TARGET.z
        );
        const roll = -smoothMouseNdc.x * 0.018;
        camera.up.set(Math.sin(roll), Math.cos(roll), 0);
        camera.lookAt(camTarget);
        camera.updateMatrixWorld();

        // Keep cursor ray projection accurate while camera gently shifts
        if (pointerInside) {
          projectPointerToTerrain();
        }
        const worldAlpha = 1 - Math.exp(-9.5 * dt);
        smoothMouseWorld.lerp(targetMouseWorld, worldAlpha);

        // Push uniforms
        const u = terrainMaterial.uniforms;
        u.uFlowOffset.value = flowOffset;
        u.uMorphPhase.value = morphPhase;
        u.uTime.value = elapsed;
        u.uContourSpacing.value = smoothSpacing;
        u.uAmplitude.value = smoothAmplitude;
        u.uMouseWorld.value.copy(smoothMouseWorld);
        u.uMouseActive.value = smoothMouseActive;
        u.uMouseStrength.value = smoothMouseStrength;

        // Throttle minimal telemetry HUD updates (~15Hz)
        hudAccum += dt;
        if (hudAccum >= 0.066) {
          hudAccum = 0;
          updateTelemetryText();
        }
      },

      resize(width, height) {
        if (!camera) return;
        camera.aspect = width / Math.max(height, 1);
        camera.updateProjectionMatrix();
        if (terrainMaterial) {
          terrainMaterial.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
        }
      },

      dispose() {
        if (onPointerMove) window.removeEventListener('pointermove', onPointerMove);
        if (onPointerDown) window.removeEventListener('pointerdown', onPointerDown);
        if (onPointerUp) {
          window.removeEventListener('pointerup', onPointerUp);
          window.removeEventListener('pointercancel', onPointerUp);
        }
        if (onPointerLeave) {
          document.documentElement.removeEventListener('pointerleave', onPointerLeave);
        }
        if (onWindowBlur) window.removeEventListener('blur', onWindowBlur);

        onPointerMove = null;
        onPointerDown = null;
        onPointerUp = null;
        onPointerLeave = null;
        onWindowBlur = null;

        if (overlayEl) {
          overlayEl.remove();
          overlayEl = null;
          telemetryLine1 = null;
          telemetryLine2 = null;
        }

        if (terrainGeometry) {
          terrainGeometry.dispose();
          terrainGeometry = null;
        }
        if (terrainMaterial) {
          terrainMaterial.dispose();
          terrainMaterial = null;
        }

        terrainMesh = null;
        scene = null;
        camera = null;
      },
    };
  },
};
