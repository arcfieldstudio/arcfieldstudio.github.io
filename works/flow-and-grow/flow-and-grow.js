import {whenVisible} from '../viewer-gate.js';
let THREE;
/* ==========================================================================
   Flow & Grow — festival supply system | Orbit 3D Viewer + Zoom Lightbox
   - Zero-CDN local Three.js + DRACOLoader (decoder: ../ceu-2147/vendor/three/draco/)
   - Calibrated views, roof lift, section and BIM details
   - Patterns adapted from ew2/ew2.js (switcher, lightbox, loader, error note)
   ========================================================================== */

const MODEL_URL = 'assets/flow-and-grow.glb';
const DRACO_PATH = '../ceu-2147/vendor/three/draco/';
const SKY_COLOR = '#efefeb';

const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ==================== 1. PORTFOLIO PROJECT SWITCHER ======================= */
function initProjectSwitcher() {
  const btn = document.getElementById('project-switcher-btn');
  const menu = document.getElementById('project-switcher-menu');
  if (!btn || !menu) return;

  const close = () => {
    btn.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!open));
    menu.hidden = open;
  });

  document.addEventListener('click', (e) => {
    if (!menu.hidden && !menu.contains(e.target) && e.target !== btn) close();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      close();
      btn.focus();
    }
  });
}

/* ==================== 2. ZOOM & PAN LIGHTBOX ============================== */
function initLightbox() {
  const lb = document.getElementById('lightbox');
  const stage = document.getElementById('lightboxStage');
  const img = document.getElementById('lightboxImg');
  const cap = document.getElementById('lightboxCap');
  const closeBtn = document.getElementById('lightboxClose');
  const zoomBtns = Array.from(document.querySelectorAll('[data-lb-zoom]'));
  if (!lb || !stage || !img) return;

  let scale = 1;
  let tx = 0;
  let ty = 0;
  let dragging = false;
  let sx = 0;
  let sy = 0;

  function applyTransform() {
    if (scale <= 1.01) {
      tx = 0;
      ty = 0;
    }
    img.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    zoomBtns.forEach((b) => {
      const zv = parseFloat(b.dataset.lbZoom);
      b.setAttribute('aria-pressed', String(Math.abs(zv - scale) < 0.15));
    });
  }

  function setZoom(z) {
    scale = Math.max(1, Math.min(14, z));
    applyTransform();
  }

  function open(src, caption) {
    img.src = src;
    img.alt = caption || '';
    if (cap) cap.textContent = caption || '';
    scale = 1;
    tx = 0;
    ty = 0;
    applyTransform();
    lb.hidden = false;
    document.body.classList.add('lightbox-open');
    closeBtn?.focus();
  }

  function close() {
    lb.hidden = true;
    document.body.classList.remove('lightbox-open');
  }

  closeBtn?.addEventListener('click', close);
  lb.addEventListener('click', (e) => {
    if (e.target === lb || e.target === stage) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !lb.hidden) close();
  });

  zoomBtns.forEach((b) => {
    b.addEventListener('click', () => setZoom(parseFloat(b.dataset.lbZoom)));
  });

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    setZoom(scale * (e.deltaY < 0 ? 1.18 : 0.85));
  }, { passive: false });

  stage.addEventListener('dblclick', () => setZoom(scale > 1.3 ? 1 : 2));

  stage.addEventListener('pointerdown', (e) => {
    if (scale <= 1.01) return;
    dragging = true;
    sx = e.clientX - tx;
    sy = e.clientY - ty;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    tx = e.clientX - sx;
    ty = e.clientY - sy;
    applyTransform();
  });
  stage.addEventListener('pointerup', () => { dragging = false; });
  stage.addEventListener('pointercancel', () => { dragging = false; });

  document.querySelectorAll('[data-lightbox-src]').forEach((btn) => {
    btn.addEventListener('click', () => {
      open(btn.dataset.lightboxSrc, btn.dataset.lightboxCap || '');
    });
  });
}

/* ==================== 3. ORBIT 3D VIEWER ================================== */
async function initStudio() {
  await whenVisible(document.getElementById('viewer'));
  const [engine, {OrbitControls}, {GLTFLoader}, {DRACOLoader}, {RoomEnvironment}] = await Promise.all([
    import('three'),
    import('../ceu-2147/vendor/three/OrbitControls.js'),
    import('../ceu-2147/vendor/three/GLTFLoader.js'),
    import('../ceu-2147/vendor/three/DRACOLoader.js'),
    import('../ceu-2147/vendor/three/RoomEnvironment.js')
  ]);
  THREE = engine;

  const viewerEl = document.getElementById('viewer');
  const canvas = document.getElementById('model-canvas');
  const loaderEl = document.getElementById('viewer-loader');
  const loaderText = document.getElementById('viewer-loader-text');

  const noteEl = document.getElementById('viewer-note');
  const rotateBtn = document.getElementById('rotateBtn');
  const resetBtn = document.getElementById('resetBtn');
  if (!viewerEl || !canvas) return;

  const showError = (msg) => {
    if (loaderEl) loaderEl.classList.add('is-hidden');
    if (noteEl) {
      if (msg) noteEl.textContent = msg;
      noteEl.hidden = false;
    }
  };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    showError('WebGL konnte in diesem Browser nicht initialisiert werden.');
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_COLOR);


  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.72;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(38, 16 / 10, 0.25, 5000);
  camera.position.set(120, 70, 120);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  // K3 looks up from eye level. Its polar angle is greater than 90 degrees.
  controls.maxPolarAngle = Math.PI * .6;
  controls.autoRotateSpeed = 0.6;
  controls.update();

  /* --- Lighting --- */
  const hemiLight = new THREE.HemisphereLight('#F2F7FD', '#8A939C', 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#FFF7EA', 2.3);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const fillLight = new THREE.DirectionalLight('#C8DCF0', 0.42);
  fillLight.position.set(140, 85, -160);
  scene.add(fillLight);

  const $ = id => document.getElementById(id);
  const buttons = [...document.querySelectorAll('[data-camera]')];
  const filters = [...document.querySelectorAll('[data-filter]')];
  const press = (el, state) => el.setAttribute('aria-pressed', String(state));
  const mix = $('mix'), cut = $('cut'), overlay = $('fg-render');
  const pin = $('fg-pin'), detail = $('fg-detail');
  const draco = new DRACOLoader().setDecoderPath(DRACO_PATH);
  draco.setDecoderConfig({type:'wasm'});
  const read = async file => {
    const response = await fetch('assets/' + file);
    if (!response.ok) throw Error(file);
    return response.json();
  };
  let model, presets, bim;
  try {
    [model, {presets}, bim] = await Promise.all([
      new GLTFLoader().setDRACOLoader(draco).loadAsync(MODEL_URL, (xhr) => {
        if (!loaderText) return;
        if (xhr.total > 0) {
          const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
          loaderText.textContent = `3D-Modell wird geladen (${pct} %) …`;
        } else if (xhr.loaded > 0) {
          // Ohne total (z. B. komprimierte Antwort) kein Prozent erfinden:
          // übertragene KB anzeigen (EW2-Muster ew2.js Z. 1049-1052 setzt
          // im total-Fall ebenfalls nur den Loader-Text, gedeckelt bei 99 %).
          loaderText.textContent = `3D-Modell wird geladen (${Math.round(xhr.loaded / 1024)} KB) …`;
        }
      }),
      read('cameras.json'), read('flow-and-grow-bim.json')
    ]);
  } catch (error) {
    showError('Modell oder Begleitdaten konnten nicht geladen werden.');
    return;
  } finally { draco.dispose(); }

  const plane = new THREE.Plane(new THREE.Vector3(0,-1,0), 12);
  renderer.localClippingEnabled = true;
  const meshes = [];
  // Innere Hülle (statt initStudio().catch): showError ist nur in initStudio
  // verfügbar. Fängt synchrone Throws im Post-Load-Initialpfad (Traverse bis
  // is-ready/Loader-Verstecken und Loop-Registrierung; die Loop läuft als
  // Closure über die blocklokalen Zustände weiter). Gleicher showError-Pfad
  // wie beim Ladefehler oben, statt unhandled rejection + hängendem Loader.
  // Einrückung der folgenden Zeilen bleibt zum minimalen Diff unverändert.
  try {
  model.scene.traverse(obj => {
    if (!obj.isMesh) return;
    const mat = obj.material, name = obj.name;
    const screen = name === '04_Streckmetall';
    const pc = ['04_Paneele','04_Polycarbonat'].includes(name);
    const roof = name.startsWith('03_');
    const skin = name.startsWith('04_');
    if (screen) {
      // Sample coverage preserves small diamonds at distance and writes depth only on the strands.
      mat.transparent = false;
      mat.depthWrite = true;
      mat.side = THREE.DoubleSide;
      mat.alphaToCoverage = renderer.getContext().getContextAttributes().antialias;
      if (!mat.alphaToCoverage) mat.alphaHash = true;
      if (mat.map) mat.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    if (pc) {
      mat.depthWrite = false;
      mat.transparent = true;
      mat.side = THREE.DoubleSide;
      obj.renderOrder = name === '04_Paneele' ? 1 : 2;
    }
    mat.clippingPlanes = [plane];
    mat.clipShadows = true;
    obj.castShadow = !pc && !screen;
    obj.receiveShadow = !pc && !screen;
    const clayMat = mat.clone();
    clayMat.color.set('#ded9ce');
    clayMat.metalness = 0;
    clayMat.roughness = .82;
    meshes.push({obj,mat,clayMat,roof,skin,screen,pc,base:obj.position.y});
  });
  scene.add(model.scene);

  sunLight.position.set(-45,82,39);
  sunLight.target.position.set(27,0,-22);
  Object.assign(sunLight.shadow.camera,{left:-51,right:51,top:51,bottom:-51,near:1,far:220});
  sunLight.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.autoUpdate = false;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),
    new THREE.MeshStandardMaterial({color:'#dedbd4'}));
  ground.rotation.x = -Math.PI/2;
  ground.position.y = -.409;
  ground.receiveShadow = true;
  scene.add(ground);
  controls.minDistance = .45;
  controls.maxDistance = 250;
  controls.enableDamping = false;
  camera.near = .055;
  camera.far = 1500;
  let index = 0, clay = false, lifted = false, lift = 0, dirty = true;
  let active = null, group = [], cursor = 0, aligned = true;
  const invalidate = () => { dirty = true; };
  controls.addEventListener('change', invalidate);
  const rotation = on => {
    controls.autoRotate = on;
    press(rotateBtn,on);
    invalidate();
  };
  function materials() {
    for (const {obj,mat,clayMat,roof,skin,screen,pc,base} of meshes) {
      const m = obj.material = clay ? clayMat : mat;
      if (!roof && !skin) continue;
      obj.visible = lift < .999;
      if (roof) obj.position.y = base + 3.6 * lift;
      const fade = roof ? lift : Math.max(0, lift*2-1);
      // Keep the perforated screen depth-tested throughout the transition.
      const transparent = pc || (!screen && fade > 0);
      if (m.transparent !== transparent) {
        m.transparent = transparent;
        m.depthWrite = !transparent;
        m.needsUpdate = true;
      }
      m.opacity = 1-fade;
    }
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }
  function positionPin() {
    if (!active || +mix.value || active.anchor[1]>plane.constant) { pin.hidden=true; return; }
    const p = new THREE.Vector3(...active.anchor).project(camera);
    pin.hidden = Math.abs(p.x)>.98 || Math.abs(p.y)>.96 || Math.abs(p.z)>1;
    pin.style.left = (p.x+1)*50+'%';
    pin.style.top = (1-p.y)*50+'%';
  }
  function draw() {
    camera.updateMatrixWorld();
    renderer.render(scene,camera);
    positionPin();
    dirty = false;
  }
  function resetBlend() {
    mix.value = 0;
    overlay.style.opacity = 0;
    controls.enabled = true;
    invalidate();
  }
  function closeDetails() {
    active = null;
    detail.hidden = pin.hidden = true;
    filters.forEach(el=>press(el,el.dataset.filter==='off'));
  }
  function select(i, animate=true) {
    index = i;
    const preset = presets[i];
    closeDetails();
    resetBlend();
    rotation(false);
    controls.maxPolarAngle = i===2 ? Math.PI*.6 : Math.PI*.499;
    controls.target.fromArray(preset.target);
    camera.position.fromArray(preset.position);
    camera.fov = preset.fov;
    camera.updateProjectionMatrix();
    controls.update();
    lifted = preset.hiddenPrefixes.includes('03_');
    if (!animate || reducedMotion) lift = Number(lifted);
    press($('roof'),lifted);
    plane.constant = 12;
    cut.value = 100;
    materials();
    buttons.forEach((b,j)=>press(b,i===j));
    $('viewName').textContent = buttons[i].textContent;
    const url = 'assets/'+preset.baseRender.replace('.png','.webp');
    if (overlay.getAttribute('src')!==url) {
      overlay.hidden = true;
      overlay.onload = () => { overlay.hidden=false; };
      overlay.src = url;
    }
    aligned = true;
  }
  function blend(value) {
    if (value && (!aligned || active || lift!==Number(lifted) || controls.autoRotate)) {
      select(index,false);
      draw();
    }
    mix.value = value;
    controls.enabled = !value;
    overlay.style.opacity = value/100;
    invalidate();
  }
  mix.oninput = () => blend(+mix.value);
  $('to3d').onclick = () => blend(0);
  $('toRender').onclick = () => blend(100);
  buttons.forEach((b,i)=>b.onclick=()=>select(i));
  resetBtn.onclick = () => select(index);
  rotateBtn.onclick = () => {
    resetBlend();
    aligned=false;
    rotation(!controls.autoRotate);
  };
  controls.addEventListener('start',()=>{ aligned=false; rotation(false); });
  $('roof').onclick = () => {
    resetBlend();
    lifted = !lifted;
    aligned=false;
    press($('roof'),lifted);
    if (reducedMotion) { lift=Number(lifted); materials(); }
  };
  $('clay').onclick = () => {
    resetBlend();
    clay = !clay;
    press($('clay'),clay);
    $('clay').firstChild.nodeValue = clay ? 'Material ' : 'Clay ';
    materials();
  };
  cut.oninput = () => {
    resetBlend();
    plane.constant = .03 + .12 * Number(cut.value);
    aligned = false;
    materials();
  };

  const columns = bim.structure.columnsXZ.map(([x,z],i)=>({
    label:'Baumstütze B'+(i+1),anchor:[x,4,z],structure:true
  }));
  function category(p) {
    if (/^(chill|refill|gate)/.test(p.id)) return 'green';
    if (/^(charge|action|grab)/.test(p.id)) return 'paths';
    return 'food';
  }
  const facts = {
    charge:'Das Ladefeld sitzt direkt am Sitzpodest. Die Laufspur bleibt frei.',
    chill:'Breite Holzpodeste liegen im Winkel der eingefassten Pflanzbeete.',
    grab:'Kühltruhen am südlichen Rand lassen die direkte Spur zum Verkauf frei.',
    supply:'Freistehende Auslagen für den schnellen Einkauf zwischen den beiden Ausgabepaaren.',
    action:'Stehtische und ein Spannsegel markieren die offene Aktionsfläche.',
    refill:'Die freistehende Säule bietet Platz zum Auffüllen einer Trinkflasche.',
    gate:'Ein schmaler Rahmen überspannt den Weg. Düsen im oberen Riegel verteilen Wassernebel.',
    'flow-1':'Die Beer Bar bedient die schnelle Spur direkt am Eingang.',
    'grow-2':'Die offene Theke unter Holzlamellen bildet mit der Beer Bar das erste Ausgabepaar.',
    drinks:'Drei Getränkespender stehen direkt an der Tea Bar.',
    'flow-3':'Am zweiten Ausgabepaar liegt die warme Ausgabe auf der Seite der Stehtische.',
    'grow-4':'Die pflanzliche Ausgabe liegt gegenüber den letzten Sitzwinkeln.',
    bowls:'Am Ende der Theke folgt die Ausgabe für Bowls vor der Zusammenführung beider Wege.'
  };
  function inspect(step) {
    cursor = (cursor+step+group.length)%group.length;
    active = group[cursor];
    rotation(false);
    const list = active.structure ? columns : bim.pois;
    const pad = x => String(x).padStart(2,'0');
    $('count').textContent = pad(list.indexOf(active)+1)+' / '+pad(list.length);
    $('topic').textContent = active.label;
    $('description').textContent = active.structure ?
      'Vier Äste verbinden den Stahlstamm mit dem MERO-Raumfachwerk im 2,50-m-Raster.' :
      active.route.toUpperCase()+' · '+(facts[active.id] || facts[active.id.split('-')[0]]);
    detail.hidden = false;
    invalidate();
  }
  filters.forEach(btn=>btn.onclick=()=>{
    const key = btn.dataset.filter;
    if (key==='off') return closeDetails();
    select(key==='structure'?1:3,false);
    group = key==='structure' ? columns : bim.pois.filter(p=>category(p)===key);
    filters.forEach(el=>press(el,el===btn));
    cursor = key==='food' ? group.findIndex(p=>p.id==='grow-2') : 0;
    inspect(0);
  });
  $('dismiss').onclick=closeDetails;
  $('prev').onclick=()=>inspect(-1);
  $('next').onclick=()=>inspect(1);
  document.addEventListener('keydown',e=>{
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || !$('lightbox').hidden ||
        e.target.matches('input:not([type=range]),textarea,select,[contenteditable=true]')) return;
    const rect = viewerEl.getBoundingClientRect();
    if (rect.bottom < 60 || rect.top>innerHeight-60) return;
    if (/^[1-4]$/.test(e.key)) select(+e.key-1);
    else if (e.key.toLowerCase()==='m') $('clay').click();
    else if (e.key.toLowerCase()==='r') $('roof').click();
    else if (e.code==='Space' && (!e.target.closest('a,button') || e.target.closest('.fg-dock, a[href="#modell"]'))) {
      e.preventDefault();
      blend(+mix.value>=50?0:100);
    }
  });
  function resize() {
    const w=viewerEl.clientWidth, h=viewerEl.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    invalidate();
  }
  new ResizeObserver(resize).observe(viewerEl);
  resize();
  select(0,false);
  draw();
  viewerEl.classList.add('is-ready');
  loaderEl.classList.add('is-hidden');
  let visible=true, last=0;
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;}).observe(viewerEl);
  renderer.setAnimationLoop(time=>{
    const dt = Math.min(.09,(time-last)/1000);
    last=time;
    if (!visible) return;
    if (lift!==Number(lifted)) {
      lift = THREE.MathUtils.damp(lift,Number(lifted),6,dt);
      if (Math.abs(lift-Number(lifted))<.005) lift=Number(lifted);
      materials();
    }
    if (controls.autoRotate) controls.update(dt);
    if (dirty) draw();
  });
  } catch (error) {
    showError('Modell oder Begleitdaten konnten nicht geladen werden.');
    return;
  }

}

/* ==================== BOOT ================================================ */
initProjectSwitcher();
initLightbox();
initStudio();
