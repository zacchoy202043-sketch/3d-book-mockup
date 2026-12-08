import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  SURFACE_PRESETS,
  bakeFacePBRMaps,
  composePaperbackFoilMask,
  composePaperbackSpread,
  createPageBlockTexture,
  extractFoilMaskData,
  renderSourceToCanvas,
} from './defaultArtwork.js';

export const MM_TO_UNIT = 0.01; // 100 mm = 1.0 Three.js world unit

/**
 * Samples an average border color from an image/canvas source so board bevel edges
 * blend naturally with the uploaded cover artwork.
 */
function sampleEdgeColorFromSource(source, fallback = 0x162238) {
  try {
    if (!source) return new THREE.Color(fallback);
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d');
    ctx.drawImage(source, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (x === 0 || x === 15 || y === 0 || y === 15) {
          const i = (y * 16 + x) * 4;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count++;
        }
      }
    }
    if (count > 0) {
      return new THREE.Color(r / (255 * count), g / (255 * count), b / (255 * count));
    }
  } catch {
    // Ignore readback errors
  }
  return new THREE.Color(fallback);
}

function createPBRCoverMaterial(bakedMaps, surfacePresetKey, fallbackEdgeColor = null) {
  const preset = SURFACE_PRESETS[surfacePresetKey] || SURFACE_PRESETS['smooth-satin'];
  const hasFoil = Boolean(bakedMaps?.hasFoil);

  const mat = new THREE.MeshPhysicalMaterial({
    map: bakedMaps?.map || null,
    color: bakedMaps?.map ? 0xffffff : (fallbackEdgeColor || 0x18253d),
    metalnessMap: bakedMaps?.metalnessMap || null,
    roughnessMap: bakedMaps?.roughnessMap || null,
    normalMap: bakedMaps?.normalMap || null,
    normalScale: bakedMaps?.normalMap
      ? new THREE.Vector2(bakedMaps.normalScaleValue ?? 1.0, bakedMaps.normalScaleValue ?? 1.0)
      : new THREE.Vector2(1, 1),
    metalness: hasFoil ? 1.0 : 0.02,
    roughness: bakedMaps?.roughnessMap ? 1.0 : preset.roughness,
    // Keep clearcoat subtle when foil is active so metallic reflection contrasts sharply with paper
    clearcoat: hasFoil ? Math.min(preset.clearcoat, 0.12) : preset.clearcoat,
    clearcoatRoughness: preset.clearcoatRoughness,
    envMapIntensity: hasFoil ? Math.max(preset.envMapIntensity, 1.38) : preset.envMapIntensity,
  });
  return mat;
}

/**
 * Creates a subtly crowned curved spine geometry on the -X face spanning Z in [-halfT, +halfT]
 * and Y in [-halfH, +halfH], with clean upright UVs from -Z (u=0) to +Z (u=1).
 */
function createHardcoverCurvedSpineGeometry(height, thickness, crownDepth, spineThickness, segmentsZ = 18) {
  const halfH = height * 0.5;
  const halfT = thickness * 0.5;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= 1; iy++) {
    const v = iy;
    const y = -halfH + iy * height;
    for (let iz = 0; iz <= segmentsZ; iz++) {
      const u = iz / segmentsZ;
      const zNorm = u * 2 - 1;
      const z = zNorm * halfT;
      const bulge = Math.sqrt(Math.max(0, 1 - zNorm * zNorm * 0.88)) * crownDepth;
      const x = -bulge;
      positions.push(x, y, z);

      const nx = -1;
      const nz = (zNorm * crownDepth) / Math.max(0.005, halfT);
      const len = Math.hypot(nx, nz);
      normals.push(nx / len, 0, nz / len);
      uvs.push(u, v);
    }
  }

  const row = segmentsZ + 1;
  for (let iz = 0; iz < segmentsZ; iz++) {
    const a = iz;
    const b = iz + 1;
    const c = row + iz;
    const d = row + iz + 1;
    indices.push(a, b, d, a, d, c);
  }

  const baseOffset = positions.length / 3;
  for (let iy = 0; iy <= 1; iy++) {
    const v = iy;
    const y = -halfH + iy * height;
    for (let iz = 0; iz <= segmentsZ; iz++) {
      const u = iz / segmentsZ;
      const zNorm = u * 2 - 1;
      const z = zNorm * (halfT - spineThickness * 0.45);
      const bulge = Math.sqrt(Math.max(0, 1 - zNorm * zNorm * 0.88)) * crownDepth;
      const x = -bulge + spineThickness;
      positions.push(x, y, z);
      normals.push(1, 0, 0);
      uvs.push(u, v);
    }
  }
  for (let iz = 0; iz < segmentsZ; iz++) {
    const a = baseOffset + iz;
    const b = baseOffset + iz + 1;
    const c = baseOffset + row + iz;
    const d = baseOffset + row + iz + 1;
    indices.push(a, d, b, a, c, d);
  }

  const addCap = (y, ny) => {
    const start = positions.length / 3;
    for (let iz = 0; iz <= segmentsZ; iz++) {
      const u = iz / segmentsZ;
      const zNorm = u * 2 - 1;
      const bulge = Math.sqrt(Math.max(0, 1 - zNorm * zNorm * 0.88)) * crownDepth;
      positions.push(-bulge, y, zNorm * halfT);
      normals.push(0, ny, 0);
      uvs.push(u, 0.02);

      positions.push(-bulge + spineThickness, y, zNorm * (halfT - spineThickness * 0.45));
      normals.push(0, ny, 0);
      uvs.push(u, 0.05);
    }
    for (let iz = 0; iz < segmentsZ; iz++) {
      const o0 = start + iz * 2;
      const i0 = o0 + 1;
      const o1 = o0 + 2;
      const i1 = o0 + 3;
      if (ny > 0) {
        indices.push(o0, o1, i1, o0, i1, i0);
      } else {
        indices.push(o0, i1, o1, o0, i0, i1);
      }
    }
  };
  addCap(halfH, 1);
  addCap(-halfH, -1);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

/**
 * Builds ONE C¹-smooth U-shaped wraparound Paperback cover geometry from
 * Back fore-edge (+W/2, -T/2) -> Back-Spine fillet -> Spine (-X) -> Spine-Front fillet -> Front fore-edge (+W/2, +T/2),
 * with exact arc-length UVs [0..1] and watertight inner shell + end caps.
 */
function createSeamlessPaperbackCoverGeometry(W, H, T, coverT, bendRadius, spineCrown) {
  const halfW = W * 0.5;
  const halfH = H * 0.5;
  const halfT = T * 0.5;

  const R = THREE.MathUtils.clamp(bendRadius, 0.005, Math.min(halfT * 0.88, W * 0.25));
  const crown = THREE.MathUtils.clamp(spineCrown, 0.0, 0.012);
  const spineSpanZ = Math.max(0.001, T - 2 * R);

  const profile = []; // { x, z, nx, nz }

  // 1. Back flat (+W/2 -> -W/2 + R along z = -halfT)
  const flatSteps = 10;
  for (let i = 0; i <= flatSteps; i++) {
    const t = i / flatSteps;
    const x = halfW - t * (W - R);
    profile.push({ x, z: -halfT, nx: 0, nz: -1 });
  }

  // 2. Back-Spine 90° fillet arc: center (-halfW + R, -halfT + R), theta from -PI/2 to -PI
  const filletSteps = 16;
  for (let i = 1; i <= filletSteps; i++) {
    const t = i / filletSteps;
    const theta = -Math.PI * 0.5 - t * Math.PI * 0.5;
    const cx = -halfW + R;
    const cz = -halfT + R;
    const nx = Math.cos(theta);
    const nz = Math.sin(theta);
    profile.push({
      x: cx + R * nx,
      z: cz + R * nz,
      nx,
      nz,
    });
  }

  // 3. Spine span (-halfT + R -> +halfT - R) with C¹ zero-slope crown
  const spineSteps = 14;
  for (let i = 1; i < spineSteps; i++) {
    const s = i / spineSteps;
    const z = -halfT + R + s * spineSpanZ;
    const x = -halfW - crown * 0.5 * (1 - Math.cos(Math.PI * 2 * s));
    const dxDz = -(crown * Math.PI / spineSpanZ) * Math.sin(Math.PI * 2 * s);
    let nx = -1;
    let nz = dxDz;
    const len = Math.hypot(nx, nz);
    nx /= len;
    nz /= len;
    profile.push({ x, z, nx, nz });
  }

  // 4. Spine-Front 90° fillet arc: center (-halfW + R, +halfT - R), theta from +PI to +PI/2
  for (let i = 0; i <= filletSteps; i++) {
    const t = i / filletSteps;
    const theta = Math.PI - t * Math.PI * 0.5;
    const cx = -halfW + R;
    const cz = halfT - R;
    const nx = Math.cos(theta);
    const nz = Math.sin(theta);
    profile.push({
      x: cx + R * nx,
      z: cz + R * nz,
      nx,
      nz,
    });
  }

  // 5. Front flat (-W/2 + R -> +W/2 along z = +halfT)
  for (let i = 1; i <= flatSteps; i++) {
    const t = i / flatSteps;
    const x = -halfW + R + t * (W - R);
    profile.push({ x, z: halfT, nx: 0, nz: 1 });
  }

  // Cumulative arc-length parameterization for distortion-free spread UV mapping
  const N = profile.length;
  const arcLen = new Float32Array(N);
  arcLen[0] = 0;
  for (let i = 1; i < N; i++) {
    arcLen[i] =
      arcLen[i - 1] +
      Math.hypot(profile[i].x - profile[i - 1].x, profile[i].z - profile[i - 1].z);
  }
  const totalArc = Math.max(0.001, arcLen[N - 1]);

  // Exact boundary ratios matching the 45° fillet midpoints
  const filletLen = (Math.PI * 0.5) * R;
  const flatLen = W - R;
  const backLen = flatLen + filletLen * 0.5;
  const spineLen = Math.max(0.005, totalArc - 2 * backLen);
  const backArcRatio = backLen / totalArc;
  const spineArcRatio = spineLen / totalArc;
  const frontArcRatio = backLen / totalArc;

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  // A. Outer cover surface (v=0 at -halfH, v=1 at +halfH)
  for (let iy = 0; iy <= 1; iy++) {
    const y = -halfH + iy * H;
    for (let ip = 0; ip < N; ip++) {
      const p = profile[ip];
      positions.push(p.x, y, p.z);
      normals.push(p.nx, 0, p.nz);
      uvs.push(arcLen[ip] / totalArc, iy);
    }
  }
  for (let ip = 0; ip < N - 1; ip++) {
    const a = ip;
    const b = ip + 1;
    const c = N + ip;
    const d = N + ip + 1;
    indices.push(a, b, d, a, d, c);
  }

  // B. Inner cover surface (offset inward by coverT)
  const innerBase = positions.length / 3;
  for (let iy = 0; iy <= 1; iy++) {
    const y = -halfH + iy * H;
    for (let ip = 0; ip < N; ip++) {
      const p = profile[ip];
      positions.push(p.x - p.nx * coverT, y, p.z - p.nz * coverT);
      normals.push(-p.nx, 0, -p.nz);
      uvs.push(arcLen[ip] / totalArc, iy);
    }
  }
  for (let ip = 0; ip < N - 1; ip++) {
    const a = innerBase + ip;
    const b = innerBase + ip + 1;
    const c = innerBase + N + ip;
    const d = innerBase + N + ip + 1;
    indices.push(a, d, b, a, c, d);
  }

  // C. Top (+H/2) and Bottom (-H/2) thickness caps connecting outer & inner shells
  const addEndCap = (y, ny) => {
    const start = positions.length / 3;
    for (let ip = 0; ip < N; ip++) {
      const p = profile[ip];
      const u = arcLen[ip] / totalArc;
      positions.push(p.x, y, p.z);
      normals.push(0, ny, 0);
      uvs.push(u, ny > 0 ? 0.99 : 0.01);

      positions.push(p.x - p.nx * coverT, y, p.z - p.nz * coverT);
      normals.push(0, ny, 0);
      uvs.push(u, ny > 0 ? 0.98 : 0.02);
    }
    for (let ip = 0; ip < N - 1; ip++) {
      const o0 = start + ip * 2;
      const i0 = o0 + 1;
      const o1 = o0 + 2;
      const i1 = o0 + 3;
      if (ny > 0) {
        indices.push(o0, o1, i1, o0, i1, i0);
      } else {
        indices.push(o0, i1, o1, o0, i0, i1);
      }
    }
  };
  addEndCap(halfH, 1);
  addEndCap(-halfH, -1);

  // D. Fore-edge thickness caps at Back (ip=0) and Front (ip=N-1)
  const addForeCap = (p, uVal, flip) => {
    const start = positions.length / 3;
    const ox = p.x;
    const oz = p.z;
    const ix = p.x - p.nx * coverT;
    const iz = p.z - p.nz * coverT;
    positions.push(ox, -halfH, oz, ix, -halfH, iz, ox, halfH, oz, ix, halfH, iz);
    for (let k = 0; k < 4; k++) {
      normals.push(1, 0, 0);
      uvs.push(uVal, k >= 2 ? 0.98 : 0.02);
    }
    if (flip) {
      indices.push(start, start + 3, start + 1, start, start + 2, start + 3);
    } else {
      indices.push(start, start + 1, start + 3, start, start + 3, start + 2);
    }
  };
  addForeCap(profile[0], 0.01, false);
  addForeCap(profile[N - 1], 0.99, true);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  return { geometry, backArcRatio, spineArcRatio, frontArcRatio };
}

/**
 * Creates a rounded-spine page block mesh fitting tightly inside the curved Paperback cover
 * with zero gaps at the top/bottom curved corners and crisp paper-edge striations.
 */
function createRoundedPaperbackPageBlock(W, H, T, coverT, bendRadius, foreMat, topBottomMat) {
  const halfW = W * 0.5;
  const innerT = Math.max(0.008, T - coverT * 2);
  const halfInnerT = innerT * 0.5;
  const innerH = Math.max(0.05, H - 0.0024);
  const halfInnerH = innerH * 0.5;
  const R = THREE.MathUtils.clamp(bendRadius - coverT, 0.003, halfInnerT * 0.85);

  const xFore = halfW - 0.0008;
  const xSpine = -halfW + coverT * 0.95;
  const innerW = Math.max(0.04, xFore - xSpine);

  // Build curved 2D outline (in X, Z) of the page block
  const outline = [];
  outline.push([xFore, -halfInnerT]);
  const filletSteps = 10;
  for (let i = 0; i <= filletSteps; i++) {
    const theta = -Math.PI * 0.5 - (i / filletSteps) * Math.PI * 0.5;
    outline.push([xSpine + R + R * Math.cos(theta), -halfInnerT + R + R * Math.sin(theta)]);
  }
  for (let i = 0; i <= filletSteps; i++) {
    const theta = Math.PI - (i / filletSteps) * Math.PI * 0.5;
    outline.push([xSpine + R + R * Math.cos(theta), halfInnerT - R + R * Math.sin(theta)]);
  }
  outline.push([xFore, halfInnerT]);

  const group = new THREE.Group();

  // 1. Fore-edge face (+X)
  const foreGeo = new THREE.PlaneGeometry(innerT, innerH);
  const foreMesh = new THREE.Mesh(foreGeo, foreMat);
  foreMesh.rotation.y = Math.PI * 0.5;
  foreMesh.position.set(xFore, 0, 0);
  foreMesh.castShadow = true;
  foreMesh.receiveShadow = true;
  group.add(foreMesh);

  // 2. Top (+Y) and Bottom (-Y) page-edge caps matching curved spine outline
  const shape = new THREE.Shape();
  shape.moveTo(outline[0][0], outline[0][1]);
  for (let i = 1; i < outline.length; i++) {
    shape.lineTo(outline[i][0], outline[i][1]);
  }
  shape.closePath();

  const capGeo = new THREE.ShapeGeometry(shape);
  // ShapeGeometry sits in XY; map UV v directly to Z (shape Y) so paper striations align with covers!
  const posAttr = capGeo.getAttribute('position');
  const uvAttr = capGeo.getAttribute('uv');
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const pz = posAttr.getY(i);
    uvAttr.setXY(i, (px - xSpine) / innerW, (pz + halfInnerT) / innerT);
  }
  uvAttr.needsUpdate = true;

  // ShapeGeometry normal is +Z: rotate -PI/2 around X so normal points +Y (upward),
  // and +PI/2 around X so normal points -Y (downward).
  const topMesh = new THREE.Mesh(capGeo, topBottomMat);
  topMesh.rotation.x = -Math.PI * 0.5;
  topMesh.position.y = halfInnerH;
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  group.add(topMesh);

  const bottomMesh = new THREE.Mesh(capGeo.clone(), topBottomMat);
  bottomMesh.rotation.x = Math.PI * 0.5;
  bottomMesh.position.y = -halfInnerH;
  bottomMesh.castShadow = true;
  bottomMesh.receiveShadow = true;
  group.add(bottomMesh);

  return group;
}

/**
 * Builds the complete parametric 3D book group centered at (0, 0, 0),
 * supporting smooth curved Paperback wraps, tactile surface textures, and hot-foil stamping.
 */
export function buildBookGroup(config, sources, maxAnisotropy = 8) {
  const group = new THREE.Group();
  group.name = 'BookRoot';

  const W = config.widthMm * MM_TO_UNIT;
  const H = config.heightMm * MM_TO_UNIT;
  const T = config.thicknessMm * MM_TO_UNIT;
  const isHardcover = config.binding !== 'paperback';
  const preset = SURFACE_PRESETS[config.surfacePreset] || SURFACE_PRESETS['smooth-satin'];

  const pageVertTex = createPageBlockTexture(config.pageColor, 'vertical');
  pageVertTex.anisotropy = maxAnisotropy;
  const pageHorizTex = createPageBlockTexture(config.pageColor, 'horizontal');
  pageHorizTex.anisotropy = maxAnisotropy;

  const pageForeMat = new THREE.MeshStandardMaterial({
    map: pageVertTex,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.55,
  });
  const pageTopBottomMat = new THREE.MeshStandardMaterial({
    map: pageHorizTex,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.5,
  });

  const foilOptions = {
    threshold: config.foilThreshold ?? 0.5,
    invert: Boolean(config.foilInvert),
  };

  const detectedModes = [];

  if (isHardcover) {
    const boardT = THREE.MathUtils.clamp(T * 0.095, 0.015, 0.026);
    const overhang = THREE.MathUtils.clamp(Math.min(W, H) * 0.018, 0.018, 0.032);
    const crownDepth = THREE.MathUtils.clamp(T * 0.075, 0.006, 0.018);
    const hingeGap = THREE.MathUtils.clamp(boardT * 1.45, 0.022, 0.036);
    const bevelRadius = Math.min(boardT * 0.24, 0.0045);

    const boardXMin = -W * 0.5 + crownDepth + hingeGap;
    const boardW = Math.max(0.08, W * 0.5 - boardXMin);
    const boardCenterX = (boardXMin + W * 0.5) * 0.5;

    // Face canvas resolution (capped nicely for fast snappy baking)
    const faceH = 1120;
    const frontAspect = Math.max(0.2, boardW / H);
    const frontW = Math.max(256, Math.min(1280, Math.round(faceH * frontAspect)));
    const spineAspect = Math.max(0.03, T / H);
    const spineW = Math.max(96, Math.min(360, Math.round(faceH * spineAspect)));

    const frontCanvas = renderSourceToCanvas(sources.front, frontW, faceH, config.fitMode);
    const backCanvas = renderSourceToCanvas(sources.back, frontW, faceH, config.fitMode);
    const spineCanvas = renderSourceToCanvas(sources.spine, spineW, faceH, config.fitMode);

    let frontFoilMask = null;
    if (sources.frontFoil) {
      const res = extractFoilMaskData(sources.frontFoil, frontW, faceH, config.fitMode, foilOptions);
      frontFoilMask = res.mask;
      detectedModes.push(`封面:${res.modeLabel}`);
    }

    let spineFoilMask = null;
    if (sources.spineFoil) {
      const res = extractFoilMaskData(sources.spineFoil, spineW, faceH, config.fitMode, foilOptions);
      spineFoilMask = res.mask;
      detectedModes.push(`書脊:${res.modeLabel}`);
    }

    const repX = preset.repeat[0];
    const repY = preset.repeat[1];

    const frontMaps = bakeFacePBRMaps({
      artworkCanvas: frontCanvas,
      foilMask: frontFoilMask,
      foilColorHex: config.foilColor,
      foilSheen: config.foilSheen,
      surfacePresetKey: config.surfacePreset,
      textureDepth: config.textureDepth,
      repeatScaleX: repX,
      repeatScaleY: repY,
      maxAnisotropy,
    });

    const backMaps = bakeFacePBRMaps({
      artworkCanvas: backCanvas,
      foilMask: null,
      foilColorHex: config.foilColor,
      foilSheen: config.foilSheen,
      surfacePresetKey: config.surfacePreset,
      textureDepth: config.textureDepth,
      repeatScaleX: repX,
      repeatScaleY: repY,
      maxAnisotropy,
    });

    const spineMaps = bakeFacePBRMaps({
      artworkCanvas: spineCanvas,
      foilMask: spineFoilMask,
      foilColorHex: config.foilColor,
      foilSheen: config.foilSheen,
      surfacePresetKey: config.surfacePreset,
      textureDepth: config.textureDepth,
      repeatScaleX: Math.max(0.8, repX * (T / W)),
      repeatScaleY: repY,
      maxAnisotropy,
    });

    const frontEdgeColor = sampleEdgeColorFromSource(sources.front, 0x0e1d44);
    const backEdgeColor = sampleEdgeColorFromSource(sources.back, 0x0b1636);
    const spineEdgeColor = sampleEdgeColorFromSource(sources.spine, 0x0c193c);

    const frontCoverMat = createPBRCoverMaterial(frontMaps, config.surfacePreset);
    const backCoverMat = createPBRCoverMaterial(backMaps, config.surfacePreset);
    const spineCoverMat = createPBRCoverMaterial(spineMaps, config.surfacePreset);
    const frontBoardEdgeMat = createPBRCoverMaterial(null, config.surfacePreset, frontEdgeColor);
    const backBoardEdgeMat = createPBRCoverMaterial(null, config.surfacePreset, backEdgeColor);
    const spineGrooveMat = createPBRCoverMaterial(
      null,
      config.surfacePreset,
      spineEdgeColor.clone().multiplyScalar(0.84)
    );

    // 1. Page Block
    const pageXMin = -W * 0.5 + boardT * 0.85;
    const pageXMax = W * 0.5 - overhang;
    const pageW = Math.max(0.05, pageXMax - pageXMin);
    const pageH = Math.max(0.05, H - overhang * 2);
    const pageT = Math.max(0.01, T - boardT * 2);
    const pageCenterX = (pageXMin + pageXMax) * 0.5;

    const pageGeo = new THREE.BoxGeometry(pageW, pageH, pageT);
    const pageMesh = new THREE.Mesh(pageGeo, [
      pageForeMat,
      spineGrooveMat,
      pageTopBottomMat,
      pageTopBottomMat,
      pageTopBottomMat,
      pageTopBottomMat,
    ]);
    pageMesh.position.set(pageCenterX, 0, 0);
    pageMesh.castShadow = true;
    pageMesh.receiveShadow = true;
    group.add(pageMesh);

    // 2. Front & Back Rigid Boards
    const frontBoardGeo = new RoundedBoxGeometry(boardW, H, boardT, 2, bevelRadius);
    const frontBoardMesh = new THREE.Mesh(frontBoardGeo, frontBoardEdgeMat);
    frontBoardMesh.position.set(boardCenterX, 0, T * 0.5 - boardT * 0.5);
    frontBoardMesh.castShadow = true;
    frontBoardMesh.receiveShadow = true;
    group.add(frontBoardMesh);

    const frontFaceGeo = new THREE.PlaneGeometry(boardW - bevelRadius * 0.8, H - bevelRadius * 0.8);
    const frontFaceMesh = new THREE.Mesh(frontFaceGeo, frontCoverMat);
    frontFaceMesh.position.set(boardCenterX, 0, T * 0.5 + 0.0004);
    frontFaceMesh.castShadow = false;
    frontFaceMesh.receiveShadow = true;
    group.add(frontFaceMesh);

    const backBoardGeo = new RoundedBoxGeometry(boardW, H, boardT, 2, bevelRadius);
    const backBoardMesh = new THREE.Mesh(backBoardGeo, backBoardEdgeMat);
    backBoardMesh.position.set(boardCenterX, 0, -T * 0.5 + boardT * 0.5);
    backBoardMesh.castShadow = true;
    backBoardMesh.receiveShadow = true;
    group.add(backBoardMesh);

    const backFaceGeo = new THREE.PlaneGeometry(boardW - bevelRadius * 0.8, H - bevelRadius * 0.8);
    const backFaceMesh = new THREE.Mesh(backFaceGeo, backCoverMat);
    backFaceMesh.position.set(boardCenterX, 0, -T * 0.5 - 0.0004);
    backFaceMesh.rotation.y = Math.PI;
    backFaceMesh.castShadow = false;
    backFaceMesh.receiveShadow = true;
    group.add(backFaceMesh);

    // 3. Recessed French-groove hinge strip
    const hingeW = hingeGap * 1.15;
    const hingeGeo = new THREE.BoxGeometry(hingeW, H - 0.001, T - boardT * 0.25);
    const hingeMesh = new THREE.Mesh(hingeGeo, spineGrooveMat);
    hingeMesh.position.set(-W * 0.5 + crownDepth + hingeGap * 0.55, 0, 0);
    hingeMesh.castShadow = true;
    hingeMesh.receiveShadow = true;
    group.add(hingeMesh);

    // 4. Gently Curved Spine Wrap (-X)
    const spineGeo = createHardcoverCurvedSpineGeometry(H, T - boardT * 0.08, crownDepth, boardT * 0.9, 18);
    const spineMesh = new THREE.Mesh(spineGeo, spineCoverMat);
    spineMesh.position.set(-W * 0.5 + crownDepth, 0, 0);
    spineMesh.castShadow = true;
    spineMesh.receiveShadow = true;
    group.add(spineMesh);

    // 5. Woven cloth Headband & Tailband accents
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xd9cfb8,
      roughness: 0.92,
      metalness: 0.0,
    });
    const bandGeo = new THREE.BoxGeometry(boardT * 0.8, 0.012, pageT * 0.92);
    const topBand = new THREE.Mesh(bandGeo, bandMat);
    topBand.position.set(pageXMin + boardT * 0.25, pageH * 0.5 + 0.003, 0);
    const bottomBand = new THREE.Mesh(bandGeo.clone(), bandMat);
    bottomBand.position.set(pageXMin + boardT * 0.25, -pageH * 0.5 - 0.003, 0);
    group.add(topBand, bottomBand);
  } else {
    // SEAMLESS CONTINUOUS CURVED PAPERBACK WRAPAROUND
    const coverT = 0.0045;
    const bendRadius = (config.spineCurveMm ?? 1.8) * MM_TO_UNIT;
    const spineCrown = Math.min(T * 0.035, 0.0035);

    const { geometry: coverGeo, backArcRatio, spineArcRatio, frontArcRatio } =
      createSeamlessPaperbackCoverGeometry(W, H, T, coverT, bendRadius, spineCrown);

    // Compose seamless Back | Spine | Front spread matching exact outer arc-length ratios
    const spreadH = 1024;
    const totalArcAspect = (2 * W + T) / H;
    const spreadW = Math.max(768, Math.min(2400, Math.round(spreadH * totalArcAspect)));

    const { canvas: spreadCanvas, backW, spineW, frontW } = composePaperbackSpread({
      backSrc: sources.back,
      spineSrc: sources.spine,
      frontSrc: sources.front,
      backArcRatio,
      spineArcRatio,
      frontArcRatio,
      totalW: spreadW,
      totalH: spreadH,
      fitMode: config.fitMode,
    });

    const foilRes = composePaperbackFoilMask({
      spineFoilSrc: sources.spineFoil,
      frontFoilSrc: sources.frontFoil,
      backW,
      spineW,
      frontW,
      totalW: spreadW,
      totalH: spreadH,
      fitMode: config.fitMode,
      foilOptions,
    });
    detectedModes.push(...foilRes.detectedModes);

    const repX = preset.repeat[0] * (2 + T / Math.max(0.1, W));
    const repY = preset.repeat[1];

    const spreadMaps = bakeFacePBRMaps({
      artworkCanvas: spreadCanvas,
      foilMask: foilRes.hasFoil ? foilRes.mask : null,
      foilColorHex: config.foilColor,
      foilSheen: config.foilSheen,
      surfacePresetKey: config.surfacePreset,
      textureDepth: config.textureDepth,
      repeatScaleX: repX,
      repeatScaleY: repY,
      maxAnisotropy,
    });

    const coverMat = createPBRCoverMaterial(spreadMaps, config.surfacePreset);
    const coverMesh = new THREE.Mesh(coverGeo, coverMat);
    coverMesh.castShadow = true;
    coverMesh.receiveShadow = true;
    group.add(coverMesh);

    const pageGroup = createRoundedPaperbackPageBlock(
      W,
      H,
      T,
      coverT,
      bendRadius,
      pageForeMat,
      pageTopBottomMat
    );
    group.add(pageGroup);
  }

  group.userData.detectedFoilModes = detectedModes;
  return group;
}

/**
 * Disposes all geometries, materials, and internally baked textures cleanly.
 */
export function disposeBookGroup(group) {
  if (!group) return;
  const disposedMaterials = new Set();
  const disposedTextures = new Set();

  group.traverse((obj) => {
    if (obj.isMesh) {
      if (obj.geometry) {
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat || disposedMaterials.has(mat)) continue;
        disposedMaterials.add(mat);
        for (const texKey of ['map', 'bumpMap', 'roughnessMap', 'metalnessMap', 'normalMap']) {
          const tex = mat[texKey];
          if (tex && !disposedTextures.has(tex)) {
            disposedTextures.add(tex);
            tex.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}
