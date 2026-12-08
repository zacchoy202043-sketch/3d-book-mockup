import * as THREE from 'three';

export const SURFACE_PRESETS = {
  // Smooth (無紋)
  'smooth-matte': {
    label: '無紋啞面',
    group: 'smooth',
    textured: false,
    roughness: 0.78,
    clearcoat: 0.03,
    clearcoatRoughness: 0.65,
    envMapIntensity: 0.85,
    normalStrength: 0.0,
    repeat: [4, 5],
  },
  'smooth-satin': {
    label: '無紋絲光',
    group: 'smooth',
    textured: false,
    roughness: 0.40,
    clearcoat: 0.26,
    clearcoatRoughness: 0.34,
    envMapIntensity: 1.08,
    normalStrength: 0.0,
    repeat: [4, 5],
  },
  'smooth-glossy': {
    label: '無紋光面',
    group: 'smooth',
    textured: false,
    roughness: 0.13,
    clearcoat: 0.94,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
    normalStrength: 0.0,
    repeat: [4, 5],
  },
  // Textured (有紋)
  'uncoated-fine': {
    label: '微細紙紋',
    group: 'textured',
    textured: true,
    roughness: 0.84,
    clearcoat: 0.0,
    clearcoatRoughness: 0.8,
    envMapIntensity: 0.82,
    normalStrength: 0.45,
    repeat: [5, 7],
  },
  'watercolor-cotton': {
    label: '水彩棉紙',
    group: 'textured',
    textured: true,
    roughness: 0.88,
    clearcoat: 0.0,
    clearcoatRoughness: 0.85,
    envMapIntensity: 0.78,
    normalStrength: 0.90,
    repeat: [3, 4],
  },
  'laid-ribbed': {
    label: '直條萊妮',
    group: 'textured',
    textured: true,
    roughness: 0.76,
    clearcoat: 0.05,
    clearcoatRoughness: 0.6,
    envMapIntensity: 0.90,
    normalStrength: 0.75,
    repeat: [4, 5],
  },
  'linen-cloth': {
    label: '精裝布紋',
    group: 'textured',
    textured: true,
    roughness: 0.86,
    clearcoat: 0.0,
    clearcoatRoughness: 0.85,
    envMapIntensity: 0.80,
    normalStrength: 0.98,
    repeat: [6, 8],
  },
  'leather-grain': {
    label: '荔枝皮紋',
    group: 'textured',
    textured: true,
    roughness: 0.50,
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
    envMapIntensity: 1.05,
    normalStrength: 1.05,
    repeat: [4, 5],
  },
};

function createHiResCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function addSubtlePaperGrain(ctx, width, height, alpha = 0.025) {
  const step = 4;
  ctx.save();
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const v = Math.abs(n);
      ctx.fillStyle = v > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.15})`;
      ctx.fillRect(x, y, step, step);
    }
  }
  ctx.restore();
}

/**
 * Generates a refined editorial default Front Cover canvas (1024 x 1450).
 */
export function createDefaultFrontCanvas() {
  const w = 1024;
  const h = 1450;
  const canvas = createHiResCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#102454');
  grad.addColorStop(0.55, '#0c1c44');
  grad.addColorStop(1, '#081330');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(215, 228, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 72, w - 144, h - 144);

  ctx.beginPath();
  ctx.moveTo(72, 310);
  ctx.lineTo(w - 72, 310);
  ctx.moveTo(72, h - 250);
  ctx.lineTo(w - 72, h - 250);
  ctx.stroke();

  ctx.fillStyle = 'rgba(220, 232, 255, 0.72)';
  ctx.font = '600 22px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('MONOGRAPH SERIES  NO. 04', 104, 132);
  ctx.textAlign = 'right';
  ctx.fillText('TOKYO · ZÜRICH', w - 104, 132);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#f5f7fc';
  ctx.font = '700 112px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('FORM &', 100, 445);
  ctx.fillText('LIGHT', 100, 565);

  ctx.fillStyle = 'rgba(216, 228, 255, 0.78)';
  ctx.font = '400 30px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('Studies in Studio Geometry & Material Surface', 104, 628);

  const cx = w * 0.5;
  const cy = 925;
  const radius = 210;
  const orbGrad = ctx.createRadialGradient(cx - 65, cy - 75, 18, cx, cy, radius);
  orbGrad.addColorStop(0, '#9fc1ff');
  orbGrad.addColorStop(0.42, '#2d5ab8');
  orbGrad.addColorStop(0.85, '#122960');
  orbGrad.addColorStop(1, 'rgba(12, 28, 68, 0)');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(235, 242, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(104, cy);
  ctx.lineTo(w - 104, cy);
  ctx.stroke();

  ctx.fillStyle = '#e7eefc';
  ctx.font = '600 26px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('ATELIER EDITION', 104, h - 170);
  ctx.fillStyle = 'rgba(210, 224, 252, 0.65)';
  ctx.font = '400 22px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('Hardcover Photographic Volume · 288 Pages', 104, h - 130);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#d4a853';
  ctx.font = '600 24px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('2026', w - 104, h - 148);
  ctx.textAlign = 'left';

  addSubtlePaperGrain(ctx, w, h, 0.025);
  return canvas;
}

/**
 * Generates a matching default Spine canvas (256 x 1450).
 */
export function createDefaultSpineCanvas() {
  const w = 256;
  const h = 1450;
  const canvas = createHiResCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#091534');
  grad.addColorStop(0.5, '#102454');
  grad.addColorStop(1, '#081330');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#d4a853';
  ctx.fillRect(0, 86, w, 6);
  ctx.fillRect(0, h - 170, w, 6);

  ctx.fillStyle = 'rgba(232, 240, 255, 0.85)';
  ctx.font = '600 26px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('04', w / 2, 145);

  ctx.save();
  ctx.translate(w / 2, h * 0.48);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#f5f7fc';
  ctx.font = '700 46px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FORM & LIGHT', 0, -14);
  ctx.fillStyle = 'rgba(210, 224, 252, 0.65)';
  ctx.font = '500 22px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('ATELIER MONOGRAPH', 0, 28);
  ctx.restore();

  ctx.strokeStyle = 'rgba(235, 242, 255, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w / 2, h - 110, 22, 0, Math.PI * 2);
  ctx.stroke();

  addSubtlePaperGrain(ctx, w, h, 0.025);
  return canvas;
}

/**
 * Generates a matching default Back Cover canvas (1024 x 1450).
 */
export function createDefaultBackCanvas() {
  const w = 1024;
  const h = 1450;
  const canvas = createHiResCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0a183b');
  grad.addColorStop(1, '#071029');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(215, 228, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 72, w - 144, h - 144);

  ctx.fillStyle = '#d4a853';
  ctx.font = '600 22px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('EDITORIAL NOTE', 112, 165);

  ctx.fillStyle = 'rgba(238, 243, 255, 0.88)';
  ctx.font = '400 32px "Inter", "Helvetica Neue", Arial, sans-serif';
  const lines = [
    'An architectural study of form, paper',
    'texture, and directional studio light.',
    'Designed for contemporary bookmakers,',
    'editorial studios, and art directors.',
  ];
  lines.forEach((line, idx) => {
    ctx.fillText(line, 112, 238 + idx * 50);
  });

  ctx.strokeStyle = 'rgba(215, 228, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(112, 480);
  ctx.lineTo(w - 112, 480);
  ctx.stroke();

  ctx.fillStyle = 'rgba(210, 224, 252, 0.62)';
  ctx.font = '500 22px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('EDITION     FIRST PRINTING · ARCHIVAL BINDING', 112, 545);
  ctx.fillText('PAPER       140 GSM UNCOATED MUNKEN', 112, 588);
  ctx.fillText('PRINTED     KYOTO · MILANO', 112, 631);

  const bx = w - 372;
  const by = h - 275;
  ctx.fillStyle = '#f2f4f8';
  ctx.fillRect(bx, by, 260, 140);
  ctx.fillStyle = '#11151f';
  ctx.font = '600 18px monospace';
  ctx.fillText('ISBN 978-4-909123-04-8', bx + 16, by + 28);
  let xCursor = bx + 20;
  const barWidths = [3, 2, 5, 2, 4, 2, 2, 6, 3, 2, 4, 3, 2, 5, 2, 4, 2, 3, 6, 2, 3, 4, 2, 3, 5, 2];
  barWidths.forEach((bw, idx) => {
    if (idx % 2 === 0) {
      ctx.fillRect(xCursor, by + 40, bw * 2.1, 72);
    }
    xCursor += bw * 2.7;
  });
  ctx.font = '500 17px monospace';
  ctx.fillText('9  784909  123048', bx + 24, by + 130);

  ctx.fillStyle = 'rgba(220, 232, 255, 0.72)';
  ctx.font = '600 22px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('ATELIER PRESS', 112, h - 160);
  ctx.fillStyle = 'rgba(210, 224, 252, 0.55)';
  ctx.font = '400 19px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('www.atelier-monograph.studio', 112, h - 128);

  addSubtlePaperGrain(ctx, w, h, 0.025);
  return canvas;
}

/**
 * Generates demo Front Foil transparent PNG canvas matching default cover typography & ring.
 */
export function createDemoFrontFoilCanvas() {
  const w = 1024;
  const h = 1450;
  const canvas = createHiResCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';

  // Inner crisp hairline frame
  ctx.lineWidth = 3;
  ctx.strokeRect(72, 72, w - 144, h - 144);

  // Main title
  ctx.font = '700 112px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('FORM &', 100, 445);
  ctx.fillText('LIGHT', 100, 565);

  // Geometric orbital ring & horizon line
  const cx = w * 0.5;
  const cy = 925;
  const radius = 210;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(104, cy);
  ctx.lineTo(w - 104, cy);
  ctx.stroke();

  // Year mark
  ctx.textAlign = 'right';
  ctx.font = '600 24px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('2026', w - 104, h - 148);
  ctx.textAlign = 'left';

  return canvas;
}

/**
 * Generates demo Spine Foil transparent PNG canvas matching default spine bands & title.
 */
export function createDemoSpineFoilCanvas() {
  const w = 256;
  const h = 1450;
  const canvas = createHiResCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.fillRect(0, 86, w, 7);
  ctx.fillRect(0, h - 170, w, 7);

  ctx.save();
  ctx.translate(w / 2, h * 0.48);
  ctx.rotate(Math.PI / 2);
  ctx.font = '700 46px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FORM & LIGHT', 0, -14);
  ctx.restore();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w / 2, h - 110, 22, 0, Math.PI * 2);
  ctx.stroke();

  return canvas;
}

/**
 * Generates high-detail stacked paper edge textures for fore-edge, top, and bottom page blocks.
 */
export function createPageBlockTexture(baseHex = '#f1ece1', orientation = 'vertical') {
  const size = 512;
  const canvas = createHiResCanvas(size, size);
  const ctx = canvas.getContext('2d');

  const baseColor = new THREE.Color(baseHex);
  const r = Math.round(baseColor.r * 255);
  const g = Math.round(baseColor.g * 255);
  const b = Math.round(baseColor.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);

  const count = 240;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const pos = t * size;
    const wave = Math.sin(i * 1.73) * 0.5 + Math.cos(i * 0.47) * 0.5;
    const delta = Math.round(wave * 13);
    const cr = Math.max(0, Math.min(255, r + delta));
    const cg = Math.max(0, Math.min(255, g + delta));
    const cb = Math.max(0, Math.min(255, b + delta - 1));
    ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
    if (orientation === 'vertical') {
      ctx.fillRect(pos, 0, size / count + 0.8, size);
    } else {
      ctx.fillRect(0, pos, size, size / count + 0.8);
    }
  }

  if (orientation === 'vertical') {
    const ao = ctx.createLinearGradient(0, 0, size, 0);
    ao.addColorStop(0, 'rgba(0,0,0,0.22)');
    ao.addColorStop(0.08, 'rgba(0,0,0,0.03)');
    ao.addColorStop(0.5, 'rgba(255,255,255,0.03)');
    ao.addColorStop(0.92, 'rgba(0,0,0,0.03)');
    ao.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = ao;
    ctx.fillRect(0, 0, size, size);
  } else {
    const ao = ctx.createLinearGradient(0, 0, 0, size);
    ao.addColorStop(0, 'rgba(0,0,0,0.22)');
    ao.addColorStop(0.08, 'rgba(0,0,0,0.03)');
    ao.addColorStop(0.5, 'rgba(255,255,255,0.03)');
    ao.addColorStop(0.92, 'rgba(0,0,0,0.03)');
    ao.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = ao;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

// ==================== PROCEDURAL TILEABLE SURFACE NORMAL TILES ====================
const surfaceTileCache = new Map();

function hash2D(ix, iy, period) {
  const px = ((ix % period) + period) % period;
  const py = ((iy % period) + period) % period;
  const n = Math.sin(px * 127.1 + py * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function periodicValueNoise(u, v, period) {
  const fx = u * period;
  const fy = v * period;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);

  const n00 = hash2D(ix, iy, period);
  const n10 = hash2D(ix + 1, iy, period);
  const n01 = hash2D(ix, iy + 1, period);
  const n11 = hash2D(ix + 1, iy + 1, period);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function periodicVoronoiPebble(u, v, cells) {
  const fx = u * cells;
  const fy = v * cells;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  let minD2 = 99;
  let secD2 = 99;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dy;
      const jx = 0.15 + 0.7 * hash2D(cx, cy, cells);
      const jy = 0.15 + 0.7 * hash2D(cx + 17, cy + 53, cells);
      const px = cx + jx - fx;
      const py = cy + jy - fy;
      const d2 = px * px + py * py;
      if (d2 < minD2) {
        secD2 = minD2;
        minD2 = d2;
      } else if (d2 < secD2) {
        secD2 = d2;
      }
    }
  }
  // Smooth dome with sharp valley creases between leather cells
  const edgeDist = Math.sqrt(secD2) - Math.sqrt(minD2);
  return Math.min(1, Math.pow(edgeDist * 1.45, 0.55));
}

/**
 * Builds & caches a seamless tileable height field [0..1] for a given surface preset.
 */
export function getSurfaceHeightTile(presetKey, size = 256) {
  const key = `${presetKey}:${size}`;
  if (surfaceTileCache.has(key)) return surfaceTileCache.get(key);

  const height = new Float32Array(size * size);
  const preset = SURFACE_PRESETS[presetKey] || SURFACE_PRESETS['smooth-satin'];

  if (!preset.textured) {
    height.fill(0.5);
  } else {
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        let h = 0.5;

        if (presetKey === 'uncoated-fine') {
          const n1 = periodicValueNoise(u, v, 32);
          const n2 = periodicValueNoise(u, v, 64);
          h = 0.25 + 0.45 * n1 + 0.30 * n2;
        } else if (presetKey === 'watercolor-cotton') {
          const n1 = periodicValueNoise(u, v, 8);
          const n2 = periodicValueNoise(u, v, 16);
          const n3 = periodicValueNoise(u, v, 32);
          h = 0.52 * n1 + 0.32 * n2 + 0.16 * n3;
        } else if (presetKey === 'laid-ribbed') {
          // Crisp parallel laid ribs + subtle vertical chain marks + paper tooth
          const rib = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 40);
          const chain = 0.5 + 0.5 * Math.cos(u * Math.PI * 2 * 8);
          const tooth = periodicValueNoise(u, v, 32);
          h = 0.62 * Math.pow(rib, 0.75) + 0.14 * chain + 0.24 * tooth;
        } else if (presetKey === 'linen-cloth') {
          // Interlaced woven warp & weft threads
          const threads = 28;
          const gx = u * threads;
          const gy = v * threads;
          const ix = Math.floor(gx);
          const iy = Math.floor(gy);
          const fx = gx - ix;
          const fy = gy - iy;
          const overWarp = (ix + iy) % 2 === 0;
          const warpProfile = Math.sin(fx * Math.PI);
          const weftProfile = Math.sin(fy * Math.PI);
          const fiber = periodicValueNoise(u, v, 64) * 0.18;
          h = (overWarp ? warpProfile * 0.75 + weftProfile * 0.2 : weftProfile * 0.75 + warpProfile * 0.2) + fiber;
        } else if (presetKey === 'leather-grain') {
          const pebble = periodicVoronoiPebble(u, v, 14);
          const micro = periodicValueNoise(u, v, 48) * 0.12;
          h = pebble * 0.88 + micro;
        }

        height[y * size + x] = Math.max(0, Math.min(1, h));
      }
    }
  }

  // Also precompute tileable Sobel normal canvas for untextured-foil standalone edges
  const normalCanvas = createHiResCanvas(size, size);
  const nCtx = normalCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const strength = (preset.normalStrength || 0) * 3.2;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dX = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dY = (height[yp * size + x] - height[ym * size + x]) * strength;

      let nx = -dX;
      let ny = dY; // Canvas Y goes down, Three.js UV V goes up
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const result = { height, normalCanvas, size };
  surfaceTileCache.set(key, result);
  return result;
}

// ==================== ARTWORK CANVAS HELPERS ====================
/**
 * Draws any image or canvas source cleanly onto a new canvas of (dstW, dstH)
 * using the specified fitMode ('cover' | 'contain' | 'stretch').
 */
export function renderSourceToCanvas(source, dstW, dstH, fitMode = 'cover', fillBg = '#121620') {
  const srcW = source.naturalWidth || source.videoWidth || source.width || 1024;
  const srcH = source.naturalHeight || source.videoHeight || source.height || 1450;
  const targetAspect = dstW / Math.max(1, dstH);
  const srcAspect = srcW / Math.max(1, srcH);

  const canvas = createHiResCanvas(dstW, dstH);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (fillBg === null) {
    ctx.clearRect(0, 0, dstW, dstH);
  } else {
    ctx.fillStyle = fillBg;
    ctx.fillRect(0, 0, dstW, dstH);
  }

  if (fitMode === 'stretch') {
    ctx.drawImage(source, 0, 0, dstW, dstH);
  } else if (fitMode === 'contain') {
    let drawW = dstW;
    let drawH = dstH;
    if (srcAspect > targetAspect) {
      drawH = dstW / srcAspect;
    } else {
      drawW = dstH * srcAspect;
    }
    const dx = (dstW - drawW) * 0.5;
    const dy = (dstH - drawH) * 0.5;
    ctx.drawImage(source, dx, dy, drawW, drawH);
  } else {
    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;
    if (srcAspect > targetAspect) {
      sw = srcH * targetAspect;
      sx = (srcW - sw) * 0.5;
    } else {
      sh = srcW / targetAspect;
      sy = (srcH - sh) * 0.5;
    }
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, dstW, dstH);
  }

  return canvas;
}

/**
 * Legacy helper for simple sRGB CanvasTexture creation.
 */
export function prepareArtworkTexture(source, targetAspect, fitMode = 'cover', maxAnisotropy = 8, isSpine = false) {
  const baseHeight = 1280;
  const maxWidth = isSpine ? 384 : 1280;
  let dstH = baseHeight;
  let dstW = Math.round(dstH * targetAspect);
  if (dstW > maxWidth) {
    dstW = maxWidth;
    dstH = Math.max(256, Math.round(dstW / Math.max(0.05, targetAspect)));
  }
  dstW = Math.max(96, dstW);
  dstH = Math.max(256, dstH);

  const canvas = renderSourceToCanvas(source, dstW, dstH, fitMode);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// ==================== SMART HOT-FOIL AUTO-DETECTION ====================
/**
 * Classifies the foil source directly (ignoring any contain letterbox padding)
 * so opaque white/black plates and transparent PNGs are detected reliably.
 */
function classifyFoilSource(source) {
  const sw = 96;
  const sh = 96;
  const sampleCanvas = createHiResCanvas(sw, sh);
  const sCtx = sampleCanvas.getContext('2d');
  sCtx.clearRect(0, 0, sw, sh);
  sCtx.drawImage(source, 0, 0, sw, sh);
  const data = sCtx.getImageData(0, 0, sw, sh).data;
  const total = sw * sh;

  let semiOrTransparentCount = 0;
  let visibleAlphaCount = 0;
  let borderLumaSum = 0;
  let borderCount = 0;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const a = data[i + 3];
      if (a < 240) semiOrTransparentCount++;
      if (a > 40) visibleAlphaCount++;

      if (x < 3 || x >= sw - 3 || y < 3 || y >= sh - 3) {
        const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        borderLumaSum += luma;
        borderCount++;
      }
    }
  }

  const isTransparentMode =
    semiOrTransparentCount / total > 0.03 && visibleAlphaCount / total > 0.001;
  const borderLuma = borderCount > 0 ? borderLumaSum / borderCount : 255;
  const isLightBg = borderLuma >= 128;

  let modeLabel = '透明背景 PNG';
  if (!isTransparentMode) {
    modeLabel = isLightBg ? '白底深色菲林' : '黑底淺色遮罩';
  }
  return { isTransparentMode, isLightBg, borderLuma, modeLabel };
}

/**
 * Automatically detects foil regions from an uploaded image:
 *  - Transparent PNG: uses alpha channel
 *  - Light/white background: extracts dark ink/vector artwork
 *  - Dark/black background: extracts bright artwork
 */
export function extractFoilMaskData(
  source,
  dstW,
  dstH,
  fitMode = 'cover',
  { threshold = 0.5, invert = false } = {}
) {
  const { isTransparentMode, isLightBg, borderLuma, modeLabel } = classifyFoilSource(source);
  const bgVal = Math.round(borderLuma);
  const fillBg = isTransparentMode ? null : `rgb(${bgVal},${bgVal},${bgVal})`;

  const canvas = renderSourceToCanvas(source, dstW, dstH, fitMode, fillBg);
  const ctx = canvas.getContext('2d');
  const data = ctx.getImageData(0, 0, dstW, dstH).data;
  const totalPixels = dstW * dstH;

  const mask = new Float32Array(totalPixels);
  const edge = Math.max(0.08, Math.min(0.92, threshold));
  const lo = Math.max(0, edge - 0.14);
  const hi = Math.min(1, edge + 0.14);
  const span = Math.max(0.02, hi - lo);

  for (let p = 0; p < totalPixels; p++) {
    const i = p * 4;
    let raw = 0;
    if (isTransparentMode) {
      raw = data[i + 3] / 255;
    } else {
      const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const alphaFactor = data[i + 3] / 255;
      if (isLightBg) {
        raw = ((borderLuma - luma) / Math.max(32, borderLuma - 15)) * alphaFactor;
      } else {
        raw = ((luma - borderLuma) / Math.max(32, 240 - borderLuma)) * alphaFactor;
      }
    }

    raw = Math.max(0, Math.min(1, raw));
    let m = (raw - lo) / span;
    m = Math.max(0, Math.min(1, m));
    m = m * m * (3 - 2 * m);
    if (invert) m = 1 - m;
    mask[p] = m;
  }

  return { mask, modeLabel };
}

/**
 * Generates a small crisp gold-on-dark preview dataURL for the UI upload card.
 */
export function createFoilPreviewDataUrl(source, foilColorHex = '#e6bf64', { threshold = 0.5, invert = false } = {}) {
  const pw = 84;
  const ph = 112;
  const { mask, modeLabel } = extractFoilMaskData(source, pw, ph, 'contain', { threshold, invert });
  const c = createHiResCanvas(pw, ph);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(pw, ph);
  const col = new THREE.Color(foilColorHex);
  const fr = Math.round(col.r * 255);
  const fg = Math.round(col.g * 255);
  const fb = Math.round(col.b * 255);

  for (let p = 0; p < pw * ph; p++) {
    const m = mask[p];
    const i = p * 4;
    img.data[i] = Math.round(14 * (1 - m) + fr * m);
    img.data[i + 1] = Math.round(18 * (1 - m) + fg * m);
    img.data[i + 2] = Math.round(28 * (1 - m) + fb * m);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { dataUrl: c.toDataURL('image/png'), modeLabel };
}

// ==================== PAPERBACK SEAMLESS SPREAD COMPOSITING ====================
/**
 * Composes Back + Spine + Front cover sources horizontally into a single spread canvas
 * whose horizontal bands exactly match the outer curve arc-length ratios.
 */
export function composePaperbackSpread({
  backSrc,
  spineSrc,
  frontSrc,
  backArcRatio,
  spineArcRatio,
  frontArcRatio,
  totalW,
  totalH,
  fitMode = 'cover',
}) {
  const backW = Math.max(16, Math.round(totalW * backArcRatio));
  const spineW = Math.max(8, Math.round(totalW * spineArcRatio));
  const frontW = Math.max(16, totalW - backW - spineW);

  const canvas = createHiResCanvas(totalW, totalH);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const backCanvas = renderSourceToCanvas(backSrc, backW, totalH, fitMode);
  const spineCanvas = renderSourceToCanvas(spineSrc, spineW, totalH, fitMode);
  const frontCanvas = renderSourceToCanvas(frontSrc, frontW, totalH, fitMode);

  ctx.drawImage(backCanvas, 0, 0);
  ctx.drawImage(spineCanvas, backW, 0);
  ctx.drawImage(frontCanvas, backW + spineW, 0);

  return { canvas, backW, spineW, frontW };
}

/**
 * Composes Back (none) + Spine Foil + Front Foil masks into matching spread Float32Array.
 */
export function composePaperbackFoilMask({
  spineFoilSrc,
  frontFoilSrc,
  backW,
  spineW,
  frontW,
  totalW,
  totalH,
  fitMode,
  foilOptions,
}) {
  const fullMask = new Float32Array(totalW * totalH);
  const detectedModes = [];

  if (spineFoilSrc) {
    const { mask, modeLabel } = extractFoilMaskData(spineFoilSrc, spineW, totalH, fitMode, foilOptions);
    detectedModes.push(`書脊:${modeLabel}`);
    for (let y = 0; y < totalH; y++) {
      const dstRow = y * totalW + backW;
      const srcRow = y * spineW;
      for (let x = 0; x < spineW; x++) {
        fullMask[dstRow + x] = mask[srcRow + x];
      }
    }
  }

  if (frontFoilSrc) {
    const { mask, modeLabel } = extractFoilMaskData(frontFoilSrc, frontW, totalH, fitMode, foilOptions);
    detectedModes.push(`封面:${modeLabel}`);
    for (let y = 0; y < totalH; y++) {
      const dstRow = y * totalW + backW + spineW;
      const srcRow = y * frontW;
      for (let x = 0; x < frontW; x++) {
        fullMask[dstRow + x] = mask[srcRow + x];
      }
    }
  }

  return { mask: fullMask, hasFoil: Boolean(spineFoilSrc || frontFoilSrc), detectedModes };
}

// ==================== PBR SURFACE + FOIL MAP BAKER ====================
/**
 * Bakes synchronized map, metalnessMap, roughnessMap, and normalMap CanvasTextures
 * for a cover face (or full paperback spread) combining paper grain and metallic hot-foil relief.
 */
export function bakeFacePBRMaps({
  artworkCanvas,
  foilMask = null,
  foilColorHex = '#e6bf64',
  foilSheen = 0.78,
  surfacePresetKey = 'smooth-satin',
  textureDepth = 1.0,
  repeatScaleX = 4,
  repeatScaleY = 5,
  maxAnisotropy = 8,
}) {
  const w = artworkCanvas.width;
  const h = artworkCanvas.height;
  const preset = SURFACE_PRESETS[surfacePresetKey] || SURFACE_PRESETS['smooth-satin'];
  const hasFoil = Boolean(foilMask);

  // Fast path when no surface texture and no foil: return simple sRGB texture!
  if (!preset.textured && !hasFoil) {
    const mapTex = new THREE.CanvasTexture(artworkCanvas);
    mapTex.colorSpace = THREE.SRGBColorSpace;
    mapTex.anisotropy = maxAnisotropy;
    mapTex.generateMipmaps = true;
    mapTex.minFilter = THREE.LinearMipmapLinearFilter;
    mapTex.magFilter = THREE.LinearFilter;
    mapTex.needsUpdate = true;
    return {
      map: mapTex,
      metalnessMap: null,
      roughnessMap: null,
      normalMap: null,
      hasFoil: false,
    };
  }

  // Fast path when textured paper WITHOUT foil: use GPU-tiled normalMap + crisp artwork map!
  if (preset.textured && !hasFoil) {
    const mapTex = new THREE.CanvasTexture(artworkCanvas);
    mapTex.colorSpace = THREE.SRGBColorSpace;
    mapTex.anisotropy = maxAnisotropy;
    mapTex.generateMipmaps = true;
    mapTex.minFilter = THREE.LinearMipmapLinearFilter;
    mapTex.magFilter = THREE.LinearFilter;
    mapTex.needsUpdate = true;

    const tile = getSurfaceHeightTile(surfacePresetKey, 256);
    const normalTex = new THREE.CanvasTexture(tile.normalCanvas);
    normalTex.wrapS = THREE.RepeatWrapping;
    normalTex.wrapT = THREE.RepeatWrapping;
    normalTex.repeat.set(repeatScaleX, repeatScaleY);
    normalTex.anisotropy = maxAnisotropy;
    normalTex.needsUpdate = true;

    return {
      map: mapTex,
      metalnessMap: null,
      roughnessMap: null,
      normalMap: normalTex,
      hasFoil: false,
      normalScaleValue: Math.max(0, textureDepth) * 0.9,
    };
  }

  // Full baked PBR pass (hot-foil stamping active)
  const artCtx = artworkCanvas.getContext('2d');
  const artData = artCtx.getImageData(0, 0, w, h).data;

  const outColorCanvas = createHiResCanvas(w, h);
  const outMetalCanvas = createHiResCanvas(w, h);
  const outRoughCanvas = createHiResCanvas(w, h);
  const outNormalCanvas = createHiResCanvas(w, h);

  const colorCtx = outColorCanvas.getContext('2d');
  const metalCtx = outMetalCanvas.getContext('2d');
  const roughCtx = outRoughCanvas.getContext('2d');
  const normalCtx = outNormalCanvas.getContext('2d');

  const colorImg = colorCtx.createImageData(w, h);
  const metalImg = metalCtx.createImageData(w, h);
  const roughImg = roughCtx.createImageData(w, h);
  const normalImg = normalCtx.createImageData(w, h);

  const foilCol = new THREE.Color(foilColorHex);
  const fr = Math.round(foilCol.r * 255);
  const fg = Math.round(foilCol.g * 255);
  const fb = Math.round(foilCol.b * 255);

  // Foil roughness: 0.12 (mirror) to 0.28 (brushed satin foil)
  const foilRoughness = 0.28 - Math.max(0, Math.min(1, foilSheen)) * 0.16;
  const paperRoughness = preset.roughness;

  // Blur/smooth pass on foilMask for clean debossed metallic bevel rim
  const totalPixels = w * h;
  const blurredMask = new Float32Array(totalPixels);
  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(w - 1, x + 1);
      const sum =
        foilMask[ym * w + x] +
        foilMask[yp * w + x] +
        foilMask[y * w + xm] +
        foilMask[y * w + xp] +
        foilMask[y * w + x] * 2;
      blurredMask[y * w + x] = sum / 6;
    }
  }

  const tile = preset.textured ? getSurfaceHeightTile(surfacePresetKey, 256) : null;
  const tileSize = tile ? tile.size : 256;
  const paperSlopeStrength = preset.textured ? (preset.normalStrength || 0.7) * textureDepth * 2.8 : 0;
  const debossStrength = 2.6;

  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(h - 1, y + 1);
    const vNorm = y / h;
    const ty = Math.floor(((vNorm * repeatScaleY) % 1) * tileSize);
    const tym = (ty - 1 + tileSize) % tileSize;
    const typ = (ty + 1) % tileSize;

    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      const m = foilMask[p];
      const invM = 1 - m;

      // 1. Albedo Color (blend paper ink + metallic foil tint)
      const ar = artData[i];
      const ag = artData[i + 1];
      const ab = artData[i + 2];
      colorImg.data[i] = Math.round(ar * invM + fr * m);
      colorImg.data[i + 1] = Math.round(ag * invM + fg * m);
      colorImg.data[i + 2] = Math.round(ab * invM + fb * m);
      colorImg.data[i + 3] = 255;

      // 2. Metalness
      const metalByte = Math.round(m * 246);
      metalImg.data[i] = metalByte;
      metalImg.data[i + 1] = metalByte;
      metalImg.data[i + 2] = metalByte;
      metalImg.data[i + 3] = 255;

      // 3. Roughness
      let paperH = 0.5;
      let pdX = 0;
      let pdY = 0;
      if (tile) {
        const uNorm = x / w;
        const tx = Math.floor(((uNorm * repeatScaleX) % 1) * tileSize);
        const txm = (tx - 1 + tileSize) % tileSize;
        const txp = (tx + 1) % tileSize;
        paperH = tile.height[ty * tileSize + tx];
        pdX = (tile.height[ty * tileSize + txp] - tile.height[ty * tileSize + txm]) * paperSlopeStrength;
        pdY = (tile.height[typ * tileSize + tx] - tile.height[tym * tileSize + tx]) * paperSlopeStrength;
      }

      const localPaperRough = Math.max(0.08, Math.min(0.98, paperRoughness + (0.5 - paperH) * 0.08));
      const finalRough = localPaperRough * invM + foilRoughness * m;
      const roughByte = Math.round(finalRough * 255);
      roughImg.data[i] = roughByte;
      roughImg.data[i + 1] = roughByte;
      roughImg.data[i + 2] = roughByte;
      roughImg.data[i + 3] = 255;

      // 4. Normal Map (paper texture flattened 75% inside stamped die + crisp deboss bevel)
      const xm = Math.max(0, x - 1);
      const xp = Math.min(w - 1, x + 1);
      const foilDx = (blurredMask[y * w + xp] - blurredMask[y * w + xm]) * debossStrength;
      const foilDy = (blurredMask[yp * w + x] - blurredMask[ym * w + x]) * debossStrength;

      const flatten = 1 - m * 0.75;
      // Deboss slopes inward around stamped boundary (+foilDx pushes normal inward)
      let nx = -(pdX * flatten - foilDx);
      let ny = pdY * flatten - foilDy;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      normalImg.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      normalImg.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalImg.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalImg.data[i + 3] = 255;
    }
  }

  colorCtx.putImageData(colorImg, 0, 0);
  metalCtx.putImageData(metalImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  normalCtx.putImageData(normalImg, 0, 0);

  const makeTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: makeTex(outColorCanvas, true),
    metalnessMap: makeTex(outMetalCanvas, false),
    roughnessMap: makeTex(outRoughCanvas, false),
    normalMap: makeTex(outNormalCanvas, false),
    hasFoil: true,
    normalScaleValue: 1.0,
  };
}
