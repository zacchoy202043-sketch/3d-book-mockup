import * as THREE from 'three';

const LIGHTING_PRESETS = {
  soft: {
    label: '影樓柔和',
    keyColor: 0xfff8f0,
    keyIntensity: 2.1,
    fillColor: 0xdce8ff,
    fillIntensity: 0.95,
    rimColor: 0xeaf2ff,
    rimIntensity: 1.55,
    hemiSky: 0xf4f7ff,
    hemiGround: 0x262933,
    hemiIntensity: 0.55,
    envIntensity: 1.05,
    shadowOpacity: 0.25,
    toneExposure: 1.04,
  },
  dramatic: {
    label: '戲劇對比',
    keyColor: 0xffffff,
    keyIntensity: 2.85,
    fillColor: 0x8ea8d8,
    fillIntensity: 0.35,
    rimColor: 0xd6e6ff,
    rimIntensity: 2.4,
    hemiSky: 0xdbe5ff,
    hemiGround: 0x0c0e14,
    hemiIntensity: 0.22,
    envIntensity: 0.85,
    shadowOpacity: 0.36,
    toneExposure: 1.0,
  },
  highkey: {
    label: '明亮商業',
    keyColor: 0xffffff,
    keyIntensity: 2.0,
    fillColor: 0xf5f8ff,
    fillIntensity: 1.55,
    rimColor: 0xffffff,
    rimIntensity: 1.35,
    hemiSky: 0xffffff,
    hemiGround: 0x8a92a2,
    hemiIntensity: 0.95,
    envIntensity: 1.25,
    shadowOpacity: 0.16,
    toneExposure: 1.12,
  },
  warm: {
    label: '暖調藝廊',
    keyColor: 0xffe4c4,
    keyIntensity: 2.35,
    fillColor: 0xd8e2f5,
    fillIntensity: 0.78,
    rimColor: 0xffd7a8,
    rimIntensity: 1.75,
    hemiSky: 0xfff1de,
    hemiGround: 0x332920,
    hemiIntensity: 0.48,
    envIntensity: 1.0,
    shadowOpacity: 0.26,
    toneExposure: 1.04,
  },
};

function createSoftboxTexture(tintHex = '#ffffff', edgeFalloff = 0.22) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  // Soft studio diffuser gradient (bright center, feathered silk perimeter)
  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.08,
    size * 0.5,
    size * 0.5,
    size * 0.54
  );
  grad.addColorStop(0, tintHex);
  grad.addColorStop(0.62, tintHex);
  grad.addColorStop(1 - edgeFalloff * 0.5, 'rgba(255,255,255,0.38)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal silk diffuser ribs for realistic reflections
  ctx.strokeStyle = 'rgba(0,0,0,0.06)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.33);
  ctx.lineTo(size, size * 0.33);
  ctx.moveTo(0, size * 0.66);
  ctx.lineTo(size, size * 0.66);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an HDRI-like studio softbox environment map via PMREMGenerator.
 */
function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c0e13);

  const texturesToDispose = [];
  const matsToDispose = [];
  const geosToDispose = [];

  const addSoftbox = (w, h, pos, lookTarget, colorHex, intensity) => {
    const tex = createSoftboxTexture(colorHex);
    texturesToDispose.push(tex);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const geo = new THREE.PlaneGeometry(w, h);
    matsToDispose.push(mat);
    geosToDispose.push(geo);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookTarget[0], lookTarget[1], lookTarget[2]);
    envScene.add(mesh);
  };

  const origin = [0, 0, 0];
  // 1. Main Key Softbox (front-left 45°)
  addSoftbox(8.5, 10.5, [-7.5, 4.2, 8.0], origin, '#fff8ef', 3.4);
  // 2. Soft Fill Softbox (front-right, broad & gentle)
  addSoftbox(10.0, 9.5, [8.5, 1.5, 7.2], origin, '#e6eeff', 1.55);
  // 3. Overhead Diffusion Silk
  addSoftbox(12.0, 12.0, [0, 10.5, 1.5], origin, '#ffffff', 2.4);
  // 4. Back-Left Vertical Strip Rim Softbox (creates sweeping spine/bevel highlights)
  addSoftbox(2.4, 13.0, [-7.8, 2.2, -7.8], origin, '#f3f7ff', 4.6);
  // 5. Back-Right Vertical Strip Rim Softbox (edge separation on fore-edge)
  addSoftbox(2.2, 13.0, [8.2, 2.0, -7.2], origin, '#fff4e6', 3.8);
  // 6. Studio table bounce card (illuminates downward edges & bottom pages naturally)
  addSoftbox(14.0, 14.0, [0, -9.5, 2.0], origin, '#6e7688', 1.3);

  const envRT = pmrem.fromScene(envScene, 0.04);

  // Clean up temporary virtual studio scene resources
  texturesToDispose.forEach((t) => t.dispose());
  matsToDispose.forEach((m) => m.dispose());
  geosToDispose.forEach((g) => g.dispose());
  pmrem.dispose();

  return envRT;
}

export class StudioLighting {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.currentPreset = 'soft';
    this.exposureMultiplier = 1.0;
    this.lightAngleDeg = 0;

    // Generate studio softbox environment once
    this.envRenderTarget = buildStudioEnvironment(renderer);
    this.scene.environment = this.envRenderTarget.texture;
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = 1.05;
    }

    // Rotatable light rig so user can sweep studio lights around the book
    this.lightRig = new THREE.Group();
    this.lightRig.name = 'StudioLightRig';
    this.scene.add(this.lightRig);

    // Key Light (2048x2048 PCFSoftShadow)
    this.keyLight = new THREE.DirectionalLight(0xfff8f0, 2.1);
    this.keyLight.position.set(-4.2, 5.2, 5.4);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 20;
    this.keyLight.shadow.camera.left = -2.8;
    this.keyLight.shadow.camera.right = 2.8;
    this.keyLight.shadow.camera.top = 2.8;
    this.keyLight.shadow.camera.bottom = -2.8;
    this.keyLight.shadow.bias = -0.0003;
    this.keyLight.shadow.normalBias = 0.014;
    this.keyLight.shadow.radius = 4;
    this.lightRig.add(this.keyLight);

    // Fill Light (front-right soft lift)
    this.fillLight = new THREE.DirectionalLight(0xdce8ff, 0.95);
    this.fillLight.position.set(5.0, 2.0, 4.4);
    this.lightRig.add(this.fillLight);

    // Rim / Back Edge Light (back-right & slightly elevated)
    this.rimLight = new THREE.DirectionalLight(0xeaf2ff, 1.55);
    this.rimLight.position.set(3.8, 3.6, -5.6);
    this.lightRig.add(this.rimLight);

    // Secondary Left Rim for crisp spine silhouette on black background
    this.rimLeftLight = new THREE.DirectionalLight(0xf4f7ff, 0.9);
    this.rimLeftLight.position.set(-4.8, 2.5, -4.8);
    this.lightRig.add(this.rimLeftLight);

    // Subtle Studio Table Upward Bounce (reveals bottom page block & underside detail)
    this.underBounceLight = new THREE.DirectionalLight(0xf0f4fc, 0.62);
    this.underBounceLight.position.set(1.2, -5.2, 2.6);
    this.lightRig.add(this.underBounceLight);

    // Ambient studio hemisphere bounce
    this.hemiLight = new THREE.HemisphereLight(0xf4f7ff, 0x262933, 0.55);
    this.scene.add(this.hemiLight);

    // Studio Floor Shadow Catcher (transparent alpha shadows!)
    const floorGeo = new THREE.PlaneGeometry(24, 24);
    this.shadowMat = new THREE.ShadowMaterial({
      color: 0x000000,
      opacity: 0.25,
      transparent: true,
    });
    this.shadowFloor = new THREE.Mesh(floorGeo, this.shadowMat);
    this.shadowFloor.rotation.x = -Math.PI * 0.5;
    this.shadowFloor.position.y = -1.1;
    this.shadowFloor.receiveShadow = true;
    this.scene.add(this.shadowFloor);

    this.applyPreset('soft');
  }

  applyPreset(presetKey) {
    const p = LIGHTING_PRESETS[presetKey] || LIGHTING_PRESETS.soft;
    this.currentPreset = presetKey;

    this.keyLight.color.setHex(p.keyColor);
    this.keyLight.intensity = p.keyIntensity;

    this.fillLight.color.setHex(p.fillColor);
    this.fillLight.intensity = p.fillIntensity;

    this.rimLight.color.setHex(p.rimColor);
    this.rimLight.intensity = p.rimIntensity;
    this.rimLeftLight.color.setHex(p.rimColor);
    this.rimLeftLight.intensity = p.rimIntensity * 0.58;

    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;

    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = p.envIntensity;
    }
    this.shadowMat.opacity = p.shadowOpacity;
    this.updateExposure();
  }

  setExposureMultiplier(mult) {
    this.exposureMultiplier = mult;
    this.updateExposure();
  }

  updateExposure() {
    const p = LIGHTING_PRESETS[this.currentPreset] || LIGHTING_PRESETS.soft;
    this.renderer.toneMappingExposure = p.toneExposure * this.exposureMultiplier;
  }

  setLightAngle(deg) {
    this.lightAngleDeg = deg;
    const rad = THREE.MathUtils.degToRad(deg);
    this.lightRig.rotation.y = rad;
    if (this.scene.environmentRotation) {
      this.scene.environmentRotation.y = rad;
    }
  }

  setShadowEnabled(enabled) {
    this.shadowFloor.visible = Boolean(enabled);
  }

  updateFloorForBook(bookGroup) {
    if (!bookGroup) return;
    bookGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(bookGroup);
    if (Number.isFinite(box.min.y)) {
      this.shadowFloor.position.y = box.min.y - 0.004;
    }
  }

  dispose() {
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
    }
    this.shadowFloor.geometry.dispose();
    this.shadowMat.dispose();
  }
}
