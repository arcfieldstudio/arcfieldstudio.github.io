import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * Unified Normalized Benchmark Viewer for SCULTA / GLB submissions (01–06).
 * Features:
 * - GLTFLoader with Auto-Center (XZ = 0, base resting on Y = 0) & Auto-Scale
 * - PCFSoftShadowMap + ACESFilmicToneMapping + tight architectural studio lighting
 * - OrbitControls with smooth damping
 * - Live Sun Angle slider & Wireframe toggle
 * - Spotless GPU disposal & abort-safe async loading
 */
export function createNormalizedGltfScene({ glbUrl, title, compressed, ready }) {
  let scene = null;
  let camera = null;
  let controls = null;
  let sunLight = null;
  let hemiLight = null;
  let rimLight = null;
  let modelRoot = null;
  let studioGroup = null;
  let statusEl = null;

  const trackedGeometries = [];
  const trackedMaterials = [];
  const originalWireframes = new Map();

  let disposed = false;
  let draco;
  let loadToken = 0;

  let currentParams = {
    sunAngle: 36,
    wireframe: false,
  };

  function disposeObject3D(root) {
    if (!root) return;
    root.traverse((obj) => {
      if (obj.geometry) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          for (const key of Object.keys(mat)) {
            const val = mat[key];
            if (val && typeof val === 'object' && val.isTexture) {
              val.dispose();
            }
          }
          mat.dispose();
        }
      }
    });
  }

  function applySunAngle(angleDeg) {
    if (!sunLight) return;
    const clamped = THREE.MathUtils.clamp(Number(angleDeg) || 36, 8, 82);
    const el = THREE.MathUtils.degToRad(clamped);
    const az = THREE.MathUtils.degToRad(38 + (clamped - 8) * 0.55);
    const dist = 22;

    sunLight.position.set(
      Math.cos(el) * Math.sin(az) * dist,
      Math.sin(el) * dist,
      Math.cos(el) * Math.cos(az) * dist
    );
    sunLight.target.position.set(0, 1.2, 0);
    sunLight.target.updateMatrixWorld();

    // Subtle solar temperature shift from grazing warm gold to crisp overhead studio white
    const t = THREE.MathUtils.clamp((clamped - 8) / 74, 0, 1);
    const lowCol = new THREE.Color('#ffdcb5');
    const highCol = new THREE.Color('#fffdf8');
    sunLight.color.lerpColors(lowCol, highCol, Math.pow(t, 0.7));
    sunLight.intensity = THREE.MathUtils.lerp(2.7, 3.6, Math.pow(t, 0.55));
  }

  function applyWireframe(enabled) {
    if (!modelRoot) return;
    modelRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!originalWireframes.has(mat)) {
          originalWireframes.set(mat, Boolean(mat.wireframe));
        }
        mat.wireframe = enabled ? true : originalWireframes.get(mat);
      }
    });
  }

  function buildStudioStage() {
    studioGroup = new THREE.Group();

    // Matte architectural plinth floor catching crisp PCFSoftShadowMap shadows
    const floorGeo = new THREE.PlaneGeometry(80, 80);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0e0f11,
      roughness: 0.94,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.004;
    floor.receiveShadow = true;
    studioGroup.add(floor);
    trackedGeometries.push(floorGeo);
    trackedMaterials.push(floorMat);

    // Subtle 1px architectural datum ring & axis hairlines (radius 6.2)
    const ringPts = [];
    const segs = 128;
    const radius = 6.2;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a) * radius, 0.002, Math.sin(a) * radius));
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = new THREE.LineBasicMaterial({
      color: 0x2a2d32,
      transparent: true,
      opacity: 0.85,
    });
    const ring = new THREE.Line(ringGeo, ringMat);
    studioGroup.add(ring);
    trackedGeometries.push(ringGeo);
    trackedMaterials.push(ringMat);

    // Subtle architectural grid lines
    const gridPts = [];
    const half = 6.2;
    for (let i = -6; i <= 6; i += 2) {
      if (i === 0) continue;
      const span = Math.sqrt(Math.max(0, half * half - i * i));
      gridPts.push(
        new THREE.Vector3(i, 0.001, -span),
        new THREE.Vector3(i, 0.001, span),
        new THREE.Vector3(-span, 0.001, i),
        new THREE.Vector3(span, 0.001, i)
      );
    }
    const gridGeo = new THREE.BufferGeometry().setFromPoints(gridPts);
    const gridMat = new THREE.LineBasicMaterial({
      color: 0x1a1c20,
      transparent: true,
      opacity: 0.75,
    });
    studioGroup.add(new THREE.LineSegments(gridGeo, gridMat));
    trackedGeometries.push(gridGeo);
    trackedMaterials.push(gridMat);

    scene.add(studioGroup);
  }

  function showStatus(container, message) {
    if (!container) return;
    if (!statusEl) {
      statusEl = document.createElement('div');
      statusEl.className = 'viewer-status scene-hud';
      container.appendChild(statusEl);
    }
    statusEl.textContent = message;
    statusEl.hidden = !message;
  }

  function removeStatus() {
    if (statusEl && statusEl.parentNode) {
      statusEl.parentNode.removeChild(statusEl);
    }
    statusEl = null;
  }

  return {
    get scene() {
      return scene;
    },
    get camera() {
      return camera;
    },

    init({ renderer, container, width, height, params }) {
      disposed = false;
      loadToken += 1;
      const activeToken = loadToken;

      currentParams = { ...currentParams, ...params };

      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x090a0c);
      scene.fog = new THREE.FogExp2(0x090a0c, 0.018);

      camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 250);
      camera.position.set(11.5, 7.6, 12.2);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI * 0.492;
      controls.minDistance = 2.2;
      controls.maxDistance = 42;
      controls.target.set(0, 1.4, 0);
      controls.update();

      // Studio lighting setup
      sunLight = new THREE.DirectionalLight(0xfff5e6, 3.2);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(2048, 2048);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 55;
      const half = 9.5;
      sunLight.shadow.camera.left = -half;
      sunLight.shadow.camera.right = half;
      sunLight.shadow.camera.top = half;
      sunLight.shadow.camera.bottom = -half;
      sunLight.shadow.bias = -0.00025;
      sunLight.shadow.normalBias = 0.025;
      sunLight.shadow.radius = 2.4;
      scene.add(sunLight);
      scene.add(sunLight.target);

      hemiLight = new THREE.HemisphereLight(0xc2ccd8, 0x1a1c20, 0.65);
      scene.add(hemiLight);

      rimLight = new THREE.DirectionalLight(0x88a4c2, 0.55);
      rimLight.position.set(-14, 9, -12);
      scene.add(rimLight);

      buildStudioStage();
      applySunAngle(currentParams.sunAngle);

      // Load GLB asset
      showStatus(container, `LADE GLB // ${title}...`);
      const loader = new GLTFLoader();
      if (compressed) {
        draco = new DRACOLoader();
        draco.setDecoderPath(new URL('./vendor/examples/jsm/libs/draco/gltf/', import.meta.url).href);
        draco.setWorkerLimit(2);
        loader.setDRACOLoader(draco);
      }
      loader.load(
        glbUrl,
        (gltf) => {
          if (disposed || activeToken !== loadToken) {
            disposeObject3D(gltf.scene);
            return;
          }

          modelRoot = gltf.scene;

          // Normalize scale & center model cleanly onto Y = 0 studio datum
          const rawBox = new THREE.Box3().setFromObject(modelRoot);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          rawBox.getSize(size);
          rawBox.getCenter(center);

          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const targetExtent = 10.0;
          const scale = targetExtent / maxDim;

          modelRoot.scale.setScalar(scale);
          modelRoot.position.set(
            -center.x * scale,
            -rawBox.min.y * scale,
            -center.z * scale
          );

          modelRoot.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.geometry && !obj.geometry.attributes.normal) {
                obj.geometry.computeVertexNormals();
              }
            }
          });

          scene.add(modelRoot);

          // Fit camera target neatly to normalized model height
          const normBox = new THREE.Box3().setFromObject(modelRoot);
          const normSize = new THREE.Vector3();
          const normCenter = new THREE.Vector3();
          normBox.getSize(normSize);
          normBox.getCenter(normCenter);

          controls.target.set(0, Math.max(0.6, normCenter.y * 0.85), 0);
          const radius = Math.max(normSize.length() * 0.5, 4.0);
          camera.position.set(radius * 1.42, radius * 0.92, radius * 1.48);
          controls.update();

          applyWireframe(currentParams.wireframe);
          ready();
          removeStatus();
        },
        undefined,
        (err) => {
          if (disposed || activeToken !== loadToken) return;
          console.error('[NormalizedViewer] GLB load failed:', err);
          showStatus(container, `FEHLER BEIM LADEN: ${glbUrl}`);
        }
      );
    },

    setParam(key, value) {
      currentParams[key] = value;
      if (key === 'sunAngle') {
        applySunAngle(value);
      } else if (key === 'wireframe') {
        applyWireframe(Boolean(value));
      }
    },

    update() {
      if (controls) {
        controls.update();
      }
    },

    resize(width, height) {
      if (!camera) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },

    dispose() {
      disposed = true;
      draco?.dispose();
      loadToken += 1;
      removeStatus();

      if (controls) {
        controls.dispose();
        controls = null;
      }

      if (modelRoot) {
        if (scene) scene.remove(modelRoot);
        disposeObject3D(modelRoot);
        modelRoot = null;
      }
      originalWireframes.clear();

      if (studioGroup) {
        if (scene) scene.remove(studioGroup);
        studioGroup = null;
      }

      for (const g of trackedGeometries) g.dispose();
      for (const m of trackedMaterials) m.dispose();
      trackedGeometries.length = 0;
      trackedMaterials.length = 0;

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

      scene = null;
      camera = null;
    },
  };
}
