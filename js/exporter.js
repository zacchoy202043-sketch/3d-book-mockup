import * as THREE from 'three';

let cachedProResModule = null;

async function loadProResModule() {
  if (cachedProResModule) return cachedProResModule;
  const urls = [
    'https://esm.sh/prores-wasm-encoder',
    'https://cdn.jsdelivr.net/npm/prores-wasm-encoder/+esm',
  ];
  let lastError = null;
  for (const url of urls) {
    try {
      const mod = await import(url);
      if (mod && (mod.createProResEncoder || mod.default?.createProResEncoder)) {
        cachedProResModule = mod.createProResEncoder ? mod : mod.default;
        return cachedProResModule;
      }
    } catch (err) {
      lastError = err;
      console.warn(`Failed to load prores-wasm-encoder from ${url}:`, err);
    }
  }
  throw new Error(
    `無法載入 Apple ProRes WASM 編碼器 (${lastError?.message || 'network/CDN error'})`
  );
}

function resolveProRes4444Profile(ProResProfile) {
  if (!ProResProfile) return 4;
  if (ProResProfile['4444'] !== undefined) return ProResProfile['4444'];
  if (ProResProfile.ProRes_4444 !== undefined) return ProResProfile.ProRes_4444;
  if (ProResProfile.PRORES_4444 !== undefined) return ProResProfile.PRORES_4444;
  const match = Object.entries(ProResProfile).find(
    ([k]) => k.includes('4444') && !k.toUpperCase().includes('XQ')
  );
  return match ? match[1] : 4;
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 4000);
}

function getExportTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function setupExport2DCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: false });
  return { canvas, ctx };
}

function drawFrameTo2D(ctx, renderer, width, height, backgroundMode) {
  if (backgroundMode === 'black') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(renderer.domElement, 0, 0, width, height);
  } else if (backgroundMode === 'white') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(renderer.domElement, 0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(renderer.domElement, 0, 0, width, height);
  }
}

function createExportCamera(sourceCamera, width, height) {
  const exportCamera = sourceCamera.clone();
  exportCamera.aspect = width / height;
  exportCamera.updateProjectionMatrix();
  return exportCamera;
}

function pickWebmMimeType(codec) {
  const candidates =
    codec === 'vp8'
      ? ['video/webm;codecs=vp8', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9', 'video/webm;codecs=vp9,opus', 'video/webm'];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return null;
}

/**
 * Exports a single HD PNG snapshot matching the current camera & lighting.
 */
export async function exportSnapshotPng({
  renderer,
  scene,
  camera,
  width,
  height,
  backgroundMode,
}) {
  const prevSize = new THREE.Vector2();
  renderer.getSize(prevSize);
  const prevPixelRatio = renderer.getPixelRatio();
  const prevBackground = scene.background;
  const prevClearColor = new THREE.Color();
  renderer.getClearColor(prevClearColor);
  const prevClearAlpha = renderer.getClearAlpha();

  const { canvas, ctx } = setupExport2DCanvas(width, height);
  const exportCamera = createExportCamera(camera, width, height);

  try {
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    if (backgroundMode === 'transparent') {
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
    } else if (backgroundMode === 'black') {
      scene.background = new THREE.Color(0x000000);
      renderer.setClearColor(0x000000, 1);
    } else {
      scene.background = new THREE.Color(0xffffff);
      renderer.setClearColor(0xffffff, 1);
    }

    renderer.render(scene, exportCamera);
    drawFrameTo2D(ctx, renderer, width, height, backgroundMode);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG 編碼失敗'))), 'image/png');
    });

    const filename = `book-mockup-${width}x${height}-${backgroundMode}-${getExportTimestamp()}.png`;
    triggerDownload(blob, filename);
    return { filename, sizeBytes: blob.size, format: 'png' };
  } finally {
    scene.background = prevBackground;
    renderer.setClearColor(prevClearColor, prevClearAlpha);
    renderer.setPixelRatio(prevPixelRatio);
    renderer.setSize(prevSize.x, prevSize.y, false);
    renderer.render(scene, camera);
  }
}

/**
 * Exports a seamless 360° HD video as MOV (Apple ProRes 4444) or WebM (VP9 / VP8).
 */
export async function exportTurntableVideo({
  renderer,
  scene,
  camera,
  bookPivot,
  startAngleRad,
  direction, // +1 or -1
  format, // 'prores4444' | 'webm-vp9' | 'webm-vp8'
  width,
  height,
  fps,
  durationSec,
  backgroundMode, // 'transparent' | 'black' | 'white'
  onProgress,
  abortSignal,
}) {
  const totalFrames = Math.max(2, Math.round(fps * durationSec));
  const prevSize = new THREE.Vector2();
  renderer.getSize(prevSize);
  const prevPixelRatio = renderer.getPixelRatio();
  const prevBackground = scene.background;
  const prevClearColor = new THREE.Color();
  renderer.getClearColor(prevClearColor);
  const prevClearAlpha = renderer.getClearAlpha();
  const prevRotationY = bookPivot.rotation.y;

  const { canvas: exportCanvas, ctx: ctx2d } = setupExport2DCanvas(width, height);
  const exportCamera = createExportCamera(camera, width, height);

  const renderSingleFrame = (frameIndex) => {
    const progress = frameIndex / totalFrames;
    bookPivot.rotation.y = startAngleRad + direction * progress * Math.PI * 2;
    bookPivot.updateMatrixWorld(true);
    renderer.render(scene, exportCamera);
    drawFrameTo2D(ctx2d, renderer, width, height, backgroundMode);
  };

  try {
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    if (backgroundMode === 'transparent') {
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
    } else if (backgroundMode === 'black') {
      scene.background = new THREE.Color(0x000000);
      renderer.setClearColor(0x000000, 1);
    } else {
      scene.background = new THREE.Color(0xffffff);
      renderer.setClearColor(0xffffff, 1);
    }

    if (format === 'prores4444') {
      onProgress?.({
        phase: 'loading',
        frame: 0,
        totalFrames,
        message: '正在載入 Apple ProRes 4444 WASM 編碼器...',
      });

      const mod = await loadProResModule();
      if (abortSignal?.aborted) throw new DOMException('Export cancelled', 'AbortError');

      const { createProResEncoder, ProResProfile } = mod;
      const profile4444 = resolveProRes4444Profile(ProResProfile);
      const encoder = await createProResEncoder();

      try {
        await Promise.resolve(
          encoder.initialize({
            width,
            height,
            frameRate: fps,
            profile: profile4444,
          })
        );

        for (let i = 0; i < totalFrames; i++) {
          if (abortSignal?.aborted) {
            throw new DOMException('Export cancelled', 'AbortError');
          }
          renderSingleFrame(i);
          await Promise.resolve(encoder.addFrameFromCanvas(exportCanvas));
          onProgress?.({
            phase: 'encoding',
            frame: i + 1,
            totalFrames,
            message: `正在編碼 Apple ProRes 4444 (${i + 1} / ${totalFrames})`,
          });
          // Yield to UI loop for responsive progress & cancel
          await new Promise((r) => setTimeout(r, 0));
        }

        if (abortSignal?.aborted) {
          throw new DOMException('Export cancelled', 'AbortError');
        }

        onProgress?.({
          phase: 'finalizing',
          frame: totalFrames,
          totalFrames,
          message: '正在封裝 QuickTime .mov 容器...',
        });

        const movBytes = await Promise.resolve(encoder.finalize());
        const uint8 = movBytes instanceof Uint8Array ? movBytes : new Uint8Array(movBytes);
        const blob = new Blob([uint8], { type: 'video/quicktime' });
        const filename = `book-mockup-prores4444-${width}x${height}-${backgroundMode}-${getExportTimestamp()}.mov`;
        triggerDownload(blob, filename);

        // Quick header inspection for diagnostics
        let ftypTag = '';
        if (uint8.length >= 12) {
          ftypTag = String.fromCharCode(uint8[4], uint8[5], uint8[6], uint8[7]);
        }
        return {
          filename,
          sizeBytes: blob.size,
          format: 'mov-prores4444',
          frames: totalFrames,
          ftypTag,
        };
      } finally {
        try {
          await Promise.resolve(encoder.destroy());
        } catch {
          // Ignore destroy errors
        }
      }
    }

    // WebM (VP9 or VP8)
    const codec = format === 'webm-vp8' ? 'vp8' : 'vp9';
    const mimeType = pickWebmMimeType(codec);
    if (!mimeType) {
      throw new Error(`此瀏覽器不支援 ${codec.toUpperCase()} WebM 錄製`);
    }

    const bitrate = width * height >= 1920 * 1080 ? 16_000_000 : 10_000_000;
    const stream = exportCanvas.captureStream(0);
    const videoTrack = stream.getVideoTracks()[0];
    const hasRequestFrame = Boolean(videoTrack && typeof videoTrack.requestFrame === 'function');

    const activeStream = hasRequestFrame ? stream : exportCanvas.captureStream(fps);
    const chunks = [];

    const recorder = new MediaRecorder(activeStream, {
      mimeType,
      videoBitsPerSecond: bitrate,
    });

    const stoppedPromise = new Promise((resolve, reject) => {
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onerror = (ev) => reject(ev.error || new Error('MediaRecorder 編碼錯誤'));
      recorder.onstop = () => resolve();
    });

    recorder.start(250);

    const frameIntervalMs = 1000 / fps;
    const startTime = performance.now();

    for (let i = 0; i < totalFrames; i++) {
      if (abortSignal?.aborted) {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
        await stoppedPromise.catch(() => {});
        throw new DOMException('Export cancelled', 'AbortError');
      }

      renderSingleFrame(i);
      if (hasRequestFrame) {
        videoTrack.requestFrame();
      }

      onProgress?.({
        phase: 'encoding',
        frame: i + 1,
        totalFrames,
        message: `正在錄製 WebM ${codec.toUpperCase()} (${i + 1} / ${totalFrames})`,
      });

      const targetTime = startTime + (i + 1) * frameIntervalMs;
      const delay = Math.max(0, targetTime - performance.now());
      await new Promise((r) => setTimeout(r, delay));
    }

    // Wait one final frame duration so the last frame is flushed into the stream
    await new Promise((r) => setTimeout(r, frameIntervalMs));

    onProgress?.({
      phase: 'finalizing',
      frame: totalFrames,
      totalFrames,
      message: '正在封裝 WebM 影片檔案...',
    });

    recorder.stop();
    await stoppedPromise;

    const blob = new Blob(chunks, { type: 'video/webm' });
    const filename = `book-mockup-${codec}-${width}x${height}-${backgroundMode}-${getExportTimestamp()}.webm`;
    triggerDownload(blob, filename);

    return {
      filename,
      sizeBytes: blob.size,
      format: `webm-${codec}`,
      mimeType,
      frames: totalFrames,
    };
  } finally {
    bookPivot.rotation.y = prevRotationY;
    bookPivot.updateMatrixWorld(true);
    scene.background = prevBackground;
    renderer.setClearColor(prevClearColor, prevClearAlpha);
    renderer.setPixelRatio(prevPixelRatio);
    renderer.setSize(prevSize.x, prevSize.y, false);
    renderer.render(scene, camera);
  }
}
