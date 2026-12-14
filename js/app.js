import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  SURFACE_PRESETS,
  createDefaultBackCanvas,
  createDefaultFrontCanvas,
  createDefaultSpineCanvas,
  createDemoFrontFoilCanvas,
  createDemoSpineFoilCanvas,
  createFoilPreviewDataUrl,
} from './defaultArtwork.js';
import { buildBookGroup, disposeBookGroup } from './bookMesh.js';
import { StudioLighting } from './studioLighting.js';
import { exportSnapshotPng, exportTurntableVideo } from './exporter.js';

// ==================== STATE ====================
const state = {
  widthMm: 148,
  heightMm: 210,
  thicknessMm: 24,
  binding: 'hardcover', // 'hardcover' | 'paperback'
  spineCurveMm: 1.8,
  surfacePreset: 'smooth-satin',
  textureDepth: 1.0,
  fitMode: 'cover', // 'cover' | 'contain' | 'stretch'
  pageColor: '#f1ece1',

  // Hot-Foil Stamping
  foilColor: '#e6bf64',
  foilThreshold: 0.5,
  foilInvert: false,
  foilSheen: 0.78,

  // Camera
  camDistance: 6.8,
  camLensMm: 50,
  camPitchDeg: 3,
  camYawDeg: 0,
  bookTiltDeg: 0,

  // Turntable
  isPlaying: true,
  loopDurationSec: 12,
  direction: 1, // +1: Front -> Spine -> Back -> Fore-edge (matches reference mp4)
  turntableAngleDeg: 0,

  // Studio Lighting & Background
  backgroundMode: 'transparent', // 'transparent' | 'black' | 'white'
  floorShadow: true,
  lightingPreset: 'soft',
  exposure: 1.0,
  lightAngleDeg: 0,

  // Export
  exportFormat: 'prores4444',
  exportRes: '1920x1080',
  exportFps: 30,
  showGuide: true,
};

const artworkSources = {
  front: { source: createDefaultFrontCanvas(), isCustom: false, label: '預設設計 (1024×1450)' },
  spine: { source: createDefaultSpineCanvas(), isCustom: false, label: '預設設計 (256×1450)' },
  back: { source: createDefaultBackCanvas(), isCustom: false, label: '預設設計 (1024×1450)' },
  frontFoil: { source: null, name: '', label: '未啟用（支援透明PNG / 黑白稿）' },
  spineFoil: { source: null, name: '', label: '未啟用（可單獨上傳書脊燙金）' },
};

// ==================== DOM REFS ====================
const studioStage = document.getElementById('studioStage');
const canvas = document.getElementById('studioCanvas');
const framingGuide = document.getElementById('framingGuide');
const framingBox = document.getElementById('framingBox');
const framingLabel = document.getElementById('framingLabel');
const toggleGuideBtn = document.getElementById('toggleGuideBtn');
const bookSpecBadge = document.getElementById('bookSpecBadge');

const playPauseBtn = document.getElementById('playPauseBtn');
const playPauseIcon = document.getElementById('playPauseIcon');
const angleScrubSlider = document.getElementById('angleScrubSlider');
const angleReadout = document.getElementById('angleReadout');
const resetCamBtn = document.getElementById('resetCamBtn');

const exportStatusText = document.getElementById('exportStatusText');
const exportModal = document.getElementById('exportModal');
const exportModalFormatBadge = document.getElementById('exportModalFormatBadge');
const exportModalMsg = document.getElementById('exportModalMsg');
const exportProgressBar = document.getElementById('exportProgressBar');
const exportFrameCount = document.getElementById('exportFrameCount');
const exportElapsed = document.getElementById('exportElapsed');
const cancelExportBtn = document.getElementById('cancelExportBtn');

// ==================== THREE.JS SCENE ====================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  premultipliedAlpha: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping =
  THREE.NeutralToneMapping !== undefined ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);

const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);

const scene = new THREE.Scene();

function lensMmToFovDeg(lensMm) {
  return 2 * Math.atan(24 / (2 * lensMm)) * (180 / Math.PI);
}

const camera = new THREE.PerspectiveCamera(lensMmToFovDeg(state.camLensMm), 16 / 9, 0.05, 100);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 2.0;
controls.maxDistance = 14.0;
controls.target.set(0, 0, 0);

const studioLighting = new StudioLighting(scene, renderer);

const tiltPivot = new THREE.Group();
const turntablePivot = new THREE.Group();
tiltPivot.add(turntablePivot);
scene.add(tiltPivot);

let currentBookGroup = null;
let isSyncingFromControls = false;
let isExporting = false;
let exportAbortController = null;
let rebuildTimer = null;

// ==================== ARTWORK & BOOK REBUILD ====================
function updateThumbPreview(slot, source) {
  const thumbEl = document.getElementById(
    slot === 'front' ? 'thumbFront' : slot === 'spine' ? 'thumbSpine' : 'thumbBack'
  );
  const dimEl = document.getElementById(
    slot === 'front' ? 'dimFront' : slot === 'spine' ? 'dimSpine' : 'dimBack'
  );
  if (thumbEl) {
    if (source instanceof HTMLCanvasElement) {
      thumbEl.style.backgroundImage = `url(${source.toDataURL('image/png')})`;
    } else if (source?.src) {
      thumbEl.style.backgroundImage = `url(${source.src})`;
    }
  }
  if (dimEl) {
    dimEl.textContent = artworkSources[slot].label;
  }
}

function updateFoilThumbPreview(slot) {
  const isFront = slot === 'frontFoil';
  const thumbEl = document.getElementById(isFront ? 'thumbFrontFoil' : 'thumbSpineFoil');
  const dimEl = document.getElementById(isFront ? 'dimFrontFoil' : 'dimSpineFoil');
  const entry = artworkSources[slot];

  if (!entry.source) {
    if (thumbEl) thumbEl.style.backgroundImage = '';
    if (dimEl) {
      dimEl.textContent = isFront
        ? '未啟用（支援透明PNG / 黑白稿）'
        : '未啟用（可單獨上傳書脊燙金）';
    }
    return;
  }

  const { dataUrl, modeLabel } = createFoilPreviewDataUrl(entry.source, state.foilColor, {
    threshold: state.foilThreshold,
    invert: state.foilInvert,
  });
  if (thumbEl) {
    thumbEl.style.backgroundImage = `url(${dataUrl})`;
  }
  if (dimEl) {
    dimEl.textContent = `自動偵測：${modeLabel}${entry.name ? ` · ${entry.name}` : ''}`;
  }
}

function updateTextureControlsVisibility() {
  const preset = SURFACE_PRESETS[state.surfacePreset];
  const depthRow = document.getElementById('textureDepthRow');
  if (depthRow) {
    depthRow.classList.toggle('hidden', !preset?.textured);
  }
  const curveRow = document.getElementById('spineCurveRow');
  if (curveRow) {
    curveRow.classList.toggle('hidden', state.binding !== 'paperback');
  }
}

function rebuildBook() {
  if (currentBookGroup) {
    turntablePivot.remove(currentBookGroup);
    disposeBookGroup(currentBookGroup);
  }

  currentBookGroup = buildBookGroup(
    {
      widthMm: state.widthMm,
      heightMm: state.heightMm,
      thicknessMm: state.thicknessMm,
      binding: state.binding,
      spineCurveMm: state.spineCurveMm,
      surfacePreset: state.surfacePreset,
      textureDepth: state.textureDepth,
      fitMode: state.fitMode,
      pageColor: state.pageColor,
      foilColor: state.foilColor,
      foilThreshold: state.foilThreshold,
      foilInvert: state.foilInvert,
      foilSheen: state.foilSheen,
    },
    {
      front: artworkSources.front.source,
      spine: artworkSources.spine.source,
      back: artworkSources.back.source,
      frontFoil: artworkSources.frontFoil.source,
      spineFoil: artworkSources.spineFoil.source,
    },
    maxAnisotropy
  );

  turntablePivot.add(currentBookGroup);
  applyTiltAndFloor();
  updateSpecBadge();
  updateTextureControlsVisibility();
}

function scheduleRebuild(delayMs = 45) {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => rebuildBook(), delayMs);
}

function applyTiltAndFloor() {
  tiltPivot.rotation.z = THREE.MathUtils.degToRad(state.bookTiltDeg);
  studioLighting.updateFloorForBook(tiltPivot);
}

function updateSpecBadge() {
  const bindText = state.binding === 'hardcover' ? '精裝' : '平裝';
  const surfLabel = SURFACE_PRESETS[state.surfacePreset]?.label || '';
  const hasFoil = Boolean(artworkSources.frontFoil.source || artworkSources.spineFoil.source);
  bookSpecBadge.textContent = `${state.widthMm} × ${state.heightMm} × ${state.thicknessMm} mm · ${bindText} · ${surfLabel}${hasFoil ? ' · 燙金' : ''}`;
}

// ==================== CAMERA SYNC ====================
function applyCameraFromState() {
  camera.fov = lensMmToFovDeg(state.camLensMm);
  camera.updateProjectionMatrix();

  const phi = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(90 - state.camPitchDeg, 5, 175));
  const theta = THREE.MathUtils.degToRad(state.camYawDeg);
  const r = state.camDistance;

  const x = r * Math.sin(phi) * Math.sin(theta);
  const y = r * Math.cos(phi);
  const z = r * Math.sin(phi) * Math.cos(theta);

  isSyncingFromControls = true;
  camera.position.set(x, y, z);
  controls.target.set(0, 0, 0);
  controls.update();
  isSyncingFromControls = false;
}

controls.addEventListener('change', () => {
  if (isSyncingFromControls || isExporting) return;
  const offset = camera.position.clone().sub(controls.target);
  const r = offset.length();
  if (r < 0.1) return;

  const spherical = new THREE.Spherical().setFromVector3(offset);
  const pitch = THREE.MathUtils.clamp(90 - THREE.MathUtils.radToDeg(spherical.phi), -45, 60);
  const yaw = THREE.MathUtils.radToDeg(spherical.theta);

  state.camDistance = Number(THREE.MathUtils.clamp(r, 2.4, 12.0).toFixed(2));
  state.camPitchDeg = Math.round(pitch);
  state.camYawDeg = Math.round(yaw);

  document.getElementById('camDistRange').value = state.camDistance;
  document.getElementById('camDistVal').textContent = state.camDistance.toFixed(2);
  document.getElementById('camPitchRange').value = state.camPitchDeg;
  document.getElementById('camPitchVal').textContent = `${state.camPitchDeg}°`;
  document.getElementById('camYawRange').value = state.camYawDeg;
  document.getElementById('camYawVal').textContent = `${state.camYawDeg}°`;
  syncRangeFill(document.getElementById('camDistRange'));
  syncRangeFill(document.getElementById('camPitchRange'));
  syncRangeFill(document.getElementById('camYawRange'));
});

// ==================== BACKGROUND & LIGHTING ====================
function applyBackgroundMode(mode) {
  state.backgroundMode = mode;
  studioStage.setAttribute('data-bg', mode);

  if (mode === 'transparent') {
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
  } else if (mode === 'black') {
    scene.background = new THREE.Color(0x000000);
    renderer.setClearColor(0x000000, 1);
  } else {
    scene.background = new THREE.Color(0xffffff);
    renderer.setClearColor(0xffffff, 1);
  }
}

// ==================== RESIZE & FRAMING GUIDE ====================
function parseExportResolution() {
  const [wStr, hStr] = state.exportRes.split('x');
  return { width: Number(wStr) || 1920, height: Number(hStr) || 1080 };
}

function updateFramingGuide() {
  const rect = studioStage.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const { width: ew, height: eh } = parseExportResolution();
  const targetAspect = ew / eh;
  const padW = Math.max(120, rect.width - 72);
  const padH = Math.max(120, rect.height - 110);

  let boxW = padW;
  let boxH = boxW / targetAspect;
  if (boxH > padH) {
    boxH = padH;
    boxW = boxH * targetAspect;
  }

  framingBox.style.width = `${Math.round(boxW)}px`;
  framingBox.style.height = `${Math.round(boxH)}px`;
  const ratioName = ew === eh ? '1:1' : ew > eh ? '16:9' : '9:16';
  framingLabel.textContent = `HD ${ew} × ${eh} (${ratioName})`;
  framingGuide.classList.toggle('hidden', !state.showGuide);
}

function resizeViewport() {
  const rect = studioStage.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  camera.aspect = rect.width / rect.height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(rect.width, rect.height, false);
  updateFramingGuide();
}

const resizeObserver = new ResizeObserver(() => {
  if (!isExporting) resizeViewport();
});
resizeObserver.observe(studioStage);

// ==================== RANGE SLIDER FILL & ACCORDIONS ====================
function syncRangeFill(el) {
  if (!el) return;
  const min = Number(el.min || 0);
  const max = Number(el.max || 100);
  const val = Number(el.value || 0);
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  el.style.setProperty('--pct', `${Math.max(0, Math.min(100, pct)).toFixed(2)}%`);
}

function syncAllRangeFills() {
  document.querySelectorAll('input[type="range"]').forEach(syncRangeFill);
}

function bindAccordions() {
  document.querySelectorAll('.accordion-trigger').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const section = trigger.closest('.accordion-section');
      if (!section) return;
      const collapsed = section.classList.toggle('collapsed');
      trigger.setAttribute('aria-expanded', String(!collapsed));
    });
  });
}

// ==================== TURNTABLE LOOP ====================
function setTurntableAngleDeg(deg) {
  const wrapped = ((deg % 360) + 360) % 360;
  state.turntableAngleDeg = wrapped;
  turntablePivot.rotation.y = THREE.MathUtils.degToRad(wrapped);
  angleScrubSlider.value = wrapped.toFixed(1);
  syncRangeFill(angleScrubSlider);
  angleReadout.textContent = `${Math.round(wrapped)}°`;
}

function updatePlayButtonUI() {
  playPauseIcon.textContent = state.isPlaying ? '❚❚' : '▶';
}

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  if (isExporting) return;

  if (state.isPlaying) {
    const degPerSec = 360 / Math.max(1, state.loopDurationSec);
    setTurntableAngleDeg(state.turntableAngleDeg + state.direction * degPerSec * dt);
  }

  controls.update();
  renderer.render(scene, camera);
}

// ==================== FILE UPLOADS ====================
function handleImageFile(slot, file) {
  if (!file || !file.type.startsWith('image/')) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      if (slot === 'frontFoil' || slot === 'spineFoil') {
        artworkSources[slot] = {
          source: img,
          name: file.name.slice(0, 14),
          label: `${file.name.slice(0, 14)} (${img.naturalWidth}×${img.naturalHeight})`,
        };
        updateFoilThumbPreview(slot);
      } else {
        artworkSources[slot] = {
          source: img,
          isCustom: true,
          label: `${file.name.slice(0, 14)} (${img.naturalWidth}×${img.naturalHeight})`,
        };
        updateThumbPreview(slot, img);
      }
      rebuildBook();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function resetSlotToDefault(slot) {
  const canvasFn =
    slot === 'front'
      ? createDefaultFrontCanvas
      : slot === 'spine'
        ? createDefaultSpineCanvas
        : createDefaultBackCanvas;
  const c = canvasFn();
  artworkSources[slot] = {
    source: c,
    isCustom: false,
    label: `預設設計 (${c.width}×${c.height})`,
  };
  updateThumbPreview(slot, c);
  rebuildBook();
}

// ==================== UI EVENT BINDINGS ====================
function bindUploadCards() {
  const inputMap = {
    front: document.getElementById('uploadFront'),
    spine: document.getElementById('uploadSpine'),
    back: document.getElementById('uploadBack'),
  };

  document.querySelectorAll('[data-pick]').forEach((btn) => {
    btn.addEventListener('click', () => inputMap[btn.dataset.pick]?.click());
  });

  document.querySelectorAll('[data-reset]').forEach((btn) => {
    btn.addEventListener('click', () => resetSlotToDefault(btn.dataset.reset));
  });

  Object.entries(inputMap).forEach(([slot, input]) => {
    input.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) handleImageFile(slot, file);
      input.value = '';
    });
  });

  document.querySelectorAll('.upload-card[data-slot]').forEach((card) => {
    const slot = card.dataset.slot;
    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      card.classList.add('dragover');
    });
    card.addEventListener('dragleave', () => card.classList.remove('dragover'));
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      card.classList.remove('dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleImageFile(slot, file);
    });
  });
}

function bindFoilControls() {
  const foilInputMap = {
    frontFoil: document.getElementById('uploadFrontFoil'),
    spineFoil: document.getElementById('uploadSpineFoil'),
  };

  document.querySelectorAll('[data-foil-pick]').forEach((btn) => {
    btn.addEventListener('click', () => foilInputMap[btn.dataset.foilPick]?.click());
  });

  document.querySelectorAll('[data-foil-demo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = btn.dataset.foilDemo;
      const demoCanvas =
        slot === 'frontFoil' ? createDemoFrontFoilCanvas() : createDemoSpineFoilCanvas();
      artworkSources[slot] = {
        source: demoCanvas,
        name: '範例燙金',
        label: '範例燙金',
      };
      updateFoilThumbPreview(slot);
      rebuildBook();
    });
  });

  document.querySelectorAll('[data-foil-clear]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = btn.dataset.foilClear;
      artworkSources[slot] = { source: null, name: '', label: '' };
      updateFoilThumbPreview(slot);
      rebuildBook();
    });
  });

  Object.entries(foilInputMap).forEach(([slot, input]) => {
    input.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) handleImageFile(slot, file);
      input.value = '';
    });
  });

  document.querySelectorAll('.upload-card[data-foil-slot]').forEach((card) => {
    const slot = card.dataset.foilSlot;
    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      card.classList.add('dragover');
    });
    card.addEventListener('dragleave', () => card.classList.remove('dragover'));
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      card.classList.remove('dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleImageFile(slot, file);
    });
  });

  const foilSwatches = document.querySelectorAll('.foil-swatch[data-foil-color]');
  const foilPicker = document.getElementById('foilColorPicker');
  const foilHexVal = document.getElementById('foilHexVal');
  const refreshFoilPreviewsAndBook = () => {
    if (foilHexVal) foilHexVal.textContent = state.foilColor.toUpperCase();
    updateFoilThumbPreview('frontFoil');
    updateFoilThumbPreview('spineFoil');
    scheduleRebuild(50);
  };

  foilSwatches.forEach((sw) => {
    sw.addEventListener('click', () => {
      foilSwatches.forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
      state.foilColor = sw.dataset.foilColor;
      foilPicker.value = state.foilColor;
      refreshFoilPreviewsAndBook();
    });
  });

  foilPicker.addEventListener('input', () => {
    foilSwatches.forEach((s) => s.classList.remove('active'));
    state.foilColor = foilPicker.value;
    refreshFoilPreviewsAndBook();
  });

  document.getElementById('foilThresholdRange').addEventListener('input', (e) => {
    const pct = Number(e.target.value);
    state.foilThreshold = pct / 100;
    document.getElementById('foilThresholdVal').textContent = `${pct}%`;
    refreshFoilPreviewsAndBook();
  });

  document.getElementById('foilInvertToggle').addEventListener('change', (e) => {
    state.foilInvert = e.target.checked;
    refreshFoilPreviewsAndBook();
  });

  document.getElementById('foilSheenRange').addEventListener('input', (e) => {
    const pct = Number(e.target.value);
    state.foilSheen = pct / 100;
    document.getElementById('foilSheenVal').textContent = `${pct}%`;
    scheduleRebuild(50);
  });
}

function bindSegmentedGroup(groupId, attr, onSelect) {
  const group = document.getElementById(groupId);
  if (!group) return;
  const btns = group.querySelectorAll('button');
  btns.forEach((btn) => {
    btn.addEventListener('click', () => {
      btns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      onSelect(btn.dataset[attr], btn);
    });
  });
}

function bindDimensionControls() {
  const pairs = [
    { range: 'widthMmRange', num: 'widthMmInput', key: 'widthMm', min: 80, max: 350 },
    { range: 'heightMmRange', num: 'heightMmInput', key: 'heightMm', min: 100, max: 420 },
    { range: 'thicknessMmRange', num: 'thicknessMmInput', key: 'thicknessMm', min: 4, max: 90 },
  ];

  pairs.forEach(({ range, num, key, min, max }) => {
    const rEl = document.getElementById(range);
    const nEl = document.getElementById(num);
    rEl.addEventListener('input', () => {
      const val = Number(rEl.value);
      state[key] = val;
      nEl.value = val;
      clearPresetActive('sizePresetGroup');
      scheduleRebuild(35);
    });
    nEl.addEventListener('change', () => {
      const val = THREE.MathUtils.clamp(Math.round(Number(nEl.value) || min), min, max);
      state[key] = val;
      nEl.value = val;
      rEl.value = val;
      syncRangeFill(rEl);
      clearPresetActive('sizePresetGroup');
      rebuildBook();
    });
  });

  const presetBtns = document.querySelectorAll('#sizePresetGroup .preset-pill');
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      presetBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.widthMm = Number(btn.dataset.w);
      state.heightMm = Number(btn.dataset.h);
      state.thicknessMm = Number(btn.dataset.t);
      document.getElementById('widthMmRange').value = state.widthMm;
      document.getElementById('widthMmInput').value = state.widthMm;
      document.getElementById('heightMmRange').value = state.heightMm;
      document.getElementById('heightMmInput').value = state.heightMm;
      document.getElementById('thicknessMmRange').value = state.thicknessMm;
      document.getElementById('thicknessMmInput').value = state.thicknessMm;
      syncAllRangeFills();
      rebuildBook();
    });
  });
}

function clearPresetActive(groupId) {
  document.querySelectorAll(`#${groupId} .preset-pill`).forEach((b) => b.classList.remove('active'));
}

function syncCameraUIInputs() {
  document.getElementById('camDistRange').value = state.camDistance;
  document.getElementById('camDistVal').textContent = state.camDistance.toFixed(2);
  document.getElementById('camLensRange').value = state.camLensMm;
  document.getElementById('camLensVal').textContent = `${state.camLensMm} mm`;
  document.getElementById('camPitchRange').value = state.camPitchDeg;
  document.getElementById('camPitchVal').textContent = `${state.camPitchDeg}°`;
  document.getElementById('camYawRange').value = state.camYawDeg;
  document.getElementById('camYawVal').textContent = `${state.camYawDeg}°`;
  document.getElementById('bookTiltRange').value = state.bookTiltDeg;
  document.getElementById('bookTiltVal').textContent = `${state.bookTiltDeg}°`;
  syncAllRangeFills();
}

function bindCameraControls() {
  const bindSlider = (id, key, valId, fmt, cb) => {
    const el = document.getElementById(id);
    const valEl = document.getElementById(valId);
    el.addEventListener('input', () => {
      state[key] = Number(el.value);
      valEl.textContent = fmt(state[key]);
      clearPresetActive('camPresetGroup');
      cb();
    });
  };

  bindSlider('camDistRange', 'camDistance', 'camDistVal', (v) => v.toFixed(2), applyCameraFromState);
  bindSlider('camLensRange', 'camLensMm', 'camLensVal', (v) => `${v} mm`, applyCameraFromState);
  bindSlider('camPitchRange', 'camPitchDeg', 'camPitchVal', (v) => `${v}°`, applyCameraFromState);
  bindSlider('camYawRange', 'camYawDeg', 'camYawVal', (v) => `${v}°`, applyCameraFromState);
  bindSlider('bookTiltRange', 'bookTiltDeg', 'bookTiltVal', (v) => `${v}°`, applyTiltAndFloor);

  const presetBtns = document.querySelectorAll('#camPresetGroup .preset-pill');
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      presetBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.camDistance = Number(btn.dataset.dist);
      state.camPitchDeg = Number(btn.dataset.pitch);
      state.camYawDeg = Number(btn.dataset.yaw);
      state.bookTiltDeg = Number(btn.dataset.tilt);
      state.camLensMm = Number(btn.dataset.lens);
      syncCameraUIInputs();
      applyCameraFromState();
      applyTiltAndFloor();
    });
  });

  resetCamBtn.addEventListener('click', () => {
    const defaultBtn = document.querySelector('#camPresetGroup .preset-pill[data-yaw="0"]');
    defaultBtn?.click();
  });

  document.getElementById('panelResetCamBtn')?.addEventListener('click', () => {
    resetCamBtn.click();
  });
}

function bindControls() {
  bindAccordions();
  document.querySelectorAll('input[type="range"]').forEach((el) => {
    el.addEventListener('input', () => syncRangeFill(el));
  });
  bindUploadCards();
  bindFoilControls();
  bindDimensionControls();
  bindCameraControls();

  document.getElementById('artworkFitSelect').addEventListener('change', (e) => {
    state.fitMode = e.target.value;
    rebuildBook();
  });

  document.getElementById('bindingSelect').addEventListener('change', (e) => {
    state.binding = e.target.value;
    rebuildBook();
  });

  document.getElementById('spineCurveRange').addEventListener('input', (e) => {
    state.spineCurveMm = Number(e.target.value);
    document.getElementById('spineCurveVal').textContent = `${state.spineCurveMm.toFixed(1)} mm`;
    scheduleRebuild(25);
  });

  bindSegmentedGroup('surfacePresetGroup', 'surface', (surfaceKey) => {
    state.surfacePreset = surfaceKey;
    rebuildBook();
  });

  document.getElementById('textureDepthRange').addEventListener('input', (e) => {
    const pct = Number(e.target.value);
    state.textureDepth = pct / 100;
    document.getElementById('textureDepthVal').textContent = `${pct}%`;
    scheduleRebuild(45);
  });

  const swatches = document.querySelectorAll('.swatch[data-page-color]');
  const pagePicker = document.getElementById('pageColorPicker');
  const pageHexVal = document.getElementById('pageHexVal');
  swatches.forEach((sw) => {
    sw.addEventListener('click', () => {
      swatches.forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
      state.pageColor = sw.dataset.pageColor;
      pagePicker.value = state.pageColor;
      if (pageHexVal) pageHexVal.textContent = state.pageColor.toUpperCase();
      rebuildBook();
    });
  });
  pagePicker.addEventListener('input', () => {
    swatches.forEach((s) => s.classList.remove('active'));
    state.pageColor = pagePicker.value;
    if (pageHexVal) pageHexVal.textContent = state.pageColor.toUpperCase();
    scheduleRebuild(45);
  });

  // Turntable bar
  playPauseBtn.addEventListener('click', () => {
    state.isPlaying = !state.isPlaying;
    updatePlayButtonUI();
  });

  document.querySelectorAll('.angle-pill[data-angle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.isPlaying = false;
      updatePlayButtonUI();
      setTurntableAngleDeg(Number(btn.dataset.angle));
    });
  });

  angleScrubSlider.addEventListener('input', () => {
    state.isPlaying = false;
    updatePlayButtonUI();
    setTurntableAngleDeg(Number(angleScrubSlider.value));
  });

  document.getElementById('loopDurationRange').addEventListener('input', (e) => {
    state.loopDurationSec = Number(e.target.value);
    document.getElementById('loopDurationVal').textContent = `${state.loopDurationSec} s`;
  });

  bindSegmentedGroup('directionGroup', 'dir', (dir) => {
    state.direction = Number(dir) || 1;
  });

  // Background & Studio Lighting
  bindSegmentedGroup('bgGroup', 'bg', (bg) => {
    applyBackgroundMode(bg);
  });

  document.getElementById('floorShadowToggle').addEventListener('change', (e) => {
    state.floorShadow = e.target.checked;
    studioLighting.setShadowEnabled(state.floorShadow);
  });

  bindSegmentedGroup('lightingPresetGroup', 'light', (preset) => {
    state.lightingPreset = preset;
    studioLighting.applyPreset(preset);
  });

  document.getElementById('exposureRange').addEventListener('input', (e) => {
    state.exposure = Number(e.target.value);
    document.getElementById('exposureVal').textContent = state.exposure.toFixed(2);
    studioLighting.setExposureMultiplier(state.exposure);
  });

  document.getElementById('lightAngleRange').addEventListener('input', (e) => {
    state.lightAngleDeg = Number(e.target.value);
    document.getElementById('lightAngleVal').textContent = `${state.lightAngleDeg}°`;
    studioLighting.setLightAngle(state.lightAngleDeg);
  });

  // Framing Guide
  toggleGuideBtn.addEventListener('click', () => {
    state.showGuide = !state.showGuide;
    toggleGuideBtn.classList.toggle('active', state.showGuide);
    toggleGuideBtn.textContent = state.showGuide ? '構圖框線 ON' : '構圖框線 OFF';
    updateFramingGuide();
  });

  // Export options
  document.getElementById('exportFormatSelect').addEventListener('change', (e) => {
    state.exportFormat = e.target.value;
  });
  document.getElementById('exportResSelect').addEventListener('change', (e) => {
    state.exportRes = e.target.value;
    updateFramingGuide();
  });
  document.getElementById('exportFpsSelect').addEventListener('change', (e) => {
    state.exportFps = Number(e.target.value);
  });

  document.getElementById('exportPngBtn').addEventListener('click', handleExportPng);
  document.getElementById('exportVideoBtn').addEventListener('click', handleExportVideo);
  cancelExportBtn.addEventListener('click', () => {
    exportAbortController?.abort();
  });
}

// ==================== EXPORT HANDLERS ====================
async function handleExportPng() {
  if (isExporting) return;
  const { width, height } = parseExportResolution();
  isExporting = true;
  exportStatusText.textContent = `正在擷取 ${width}×${height} HD PNG...`;
  try {
    const res = await exportSnapshotPng({
      renderer,
      scene,
      camera,
      width,
      height,
      backgroundMode: state.backgroundMode,
    });
    const kb = (res.sizeBytes / 1024).toFixed(1);
    exportStatusText.textContent = `已匯出 PNG：${res.filename} (${kb} KB)`;
    window.__lastExportResult = res;
  } catch (err) {
    console.error(err);
    exportStatusText.textContent = `匯出失敗：${err.message}`;
  } finally {
    isExporting = false;
  }
}

async function handleExportVideo() {
  if (isExporting) return;
  const { width, height } = parseExportResolution();
  const fps = state.exportFps;
  const durationSec = state.loopDurationSec;
  const format = state.exportFormat;

  const formatLabels = {
    prores4444: 'MOV · Apple ProRes 4444',
    'webm-vp9': 'WebM · VP9',
    'webm-vp8': 'WebM · VP8',
  };

  isExporting = true;
  const wasPlaying = state.isPlaying;
  state.isPlaying = false;
  updatePlayButtonUI();

  exportAbortController = new AbortController();
  exportModalFormatBadge.textContent = `${formatLabels[format] || format} · ${width}×${height}`;
  exportModalMsg.textContent = '正在初始化算圖與編碼器...';
  exportProgressBar.style.width = '0%';
  exportFrameCount.textContent = `Frame 0 / ${Math.round(fps * durationSec)}`;
  exportElapsed.textContent = '0.0s';
  exportModal.classList.remove('hidden');

  const t0 = performance.now();
  const elapsedTimer = setInterval(() => {
    exportElapsed.textContent = `${((performance.now() - t0) / 1000).toFixed(1)}s`;
  }, 150);

  try {
    const result = await exportTurntableVideo({
      renderer,
      scene,
      camera,
      bookPivot: turntablePivot,
      startAngleRad: THREE.MathUtils.degToRad(state.turntableAngleDeg),
      direction: state.direction,
      format,
      width,
      height,
      fps,
      durationSec,
      backgroundMode: state.backgroundMode,
      abortSignal: exportAbortController.signal,
      onProgress: ({ frame, totalFrames, message }) => {
        const pct = totalFrames > 0 ? Math.min(100, (frame / totalFrames) * 100) : 0;
        exportProgressBar.style.width = `${pct.toFixed(1)}%`;
        exportFrameCount.textContent = `Frame ${frame} / ${totalFrames}`;
        exportModalMsg.textContent = message;
      },
    });

    const mb = (result.sizeBytes / (1024 * 1024)).toFixed(2);
    exportStatusText.textContent = `匯出完成：${result.filename} (${mb} MB · ${result.frames} 格)`;
    window.__lastExportResult = result;
  } catch (err) {
    if (err?.name === 'AbortError') {
      exportStatusText.textContent = '已取消影片匯出。';
    } else {
      console.error(err);
      exportStatusText.textContent = `匯出失敗：${err.message}`;
    }
  } finally {
    clearInterval(elapsedTimer);
    exportModal.classList.add('hidden');
    exportAbortController = null;
    isExporting = false;
    state.isPlaying = wasPlaying;
    updatePlayButtonUI();
    resizeViewport();
  }
}

// ==================== INIT ====================
function init() {
  updateThumbPreview('front', artworkSources.front.source);
  updateThumbPreview('spine', artworkSources.spine.source);
  updateThumbPreview('back', artworkSources.back.source);
  updateFoilThumbPreview('frontFoil');
  updateFoilThumbPreview('spineFoil');

  bindControls();
  syncAllRangeFills();
  applyBackgroundMode(state.backgroundMode);
  studioLighting.setShadowEnabled(state.floorShadow);
  rebuildBook();
  applyCameraFromState();
  resizeViewport();
  updatePlayButtonUI();

  requestAnimationFrame(animate);
}

init();
