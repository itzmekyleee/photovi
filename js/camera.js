// Camera management + shared canvas/draw helpers.

const MAX_CAPTURE = 1920;

export const camera = {
  stream: null,
  facing: 'front', // 'front' | 'back'
  resolution: 'auto',
  torqueState: false,

  isRunning() {
    return !!this.stream;
  },

  track() {
    return this.stream ? this.stream.getVideoTracks()[0] : null;
  },

  async start(video) {
    this.stop();
    const stream = await navigator.mediaDevices.getUserMedia(this.constraints());
    this.stream = stream;
    const track = stream.getVideoTracks()[0];
    if (track) {
      track.addEventListener('ended', () => {
        if (this.stream === stream) this.stream = null;
      });
    }
    if (video) {
      video.srcObject = stream;
      try {
        await video.play();
      } catch (err) {
        // AbortError is expected when a new source replaces an old one quickly.
        if (!err || err.name !== 'AbortError') {
          this.stop();
          try {
            video.srcObject = null;
          } catch {
            /* no-op */
          }
          throw err;
        }
      }
    }
    await this.enableAutoFocus();
    return stream;
  },

  async restart(video) {
    this.stop();
    return this.start(video);
  },

  stop() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
  },

  // Keep focus, exposure and white balance continuous after the stream starts.
  async enableAutoFocus() {
    const track = this.track();
    if (!track || !track.getCapabilities) return;
    let caps;
    try {
      caps = track.getCapabilities();
    } catch {
      return;
    }
    const advanced = {};
    if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
      advanced.focusMode = 'continuous';
    }
    if (Array.isArray(caps.exposureMode) && caps.exposureMode.includes('continuous')) {
      advanced.exposureMode = 'continuous';
    }
    if (Array.isArray(caps.whiteBalanceMode) && caps.whiteBalanceMode.includes('continuous')) {
      advanced.whiteBalanceMode = 'continuous';
    }
    if (!Object.keys(advanced).length) return;
    try {
      await track.applyConstraints({ advanced: [advanced] });
    } catch {
      /* Not every browser allows advanced constraints. */
    }
  },

  // Focus on a normalised point of the video frame (0–1). Uses points of
  // interest when the device exposes them and falls back to a one-shot focus
  // cycle, then hands control back to continuous autofocus.
  async focusAt(x, y) {
    const track = this.track();
    if (!track || !track.getCapabilities) return false;
    let caps;
    try {
      caps = track.getCapabilities();
    } catch {
      return false;
    }
    const modes = Array.isArray(caps.focusMode) ? caps.focusMode : [];
    const point = {
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y)),
    };
    const advanced = {};
    if (caps.pointsOfInterest) advanced.pointsOfInterest = [point];
    if (modes.includes('single-shot')) advanced.focusMode = 'single-shot';
    else if (modes.includes('continuous')) advanced.focusMode = 'continuous';
    if (!Object.keys(advanced).length) return false;
    try {
      await track.applyConstraints({ advanced: [advanced] });
    } catch {
      // Retry with just the point if the mode combination was rejected.
      if (advanced.pointsOfInterest) {
        try {
          await track.applyConstraints({
            advanced: [{ pointsOfInterest: advanced.pointsOfInterest }],
          });
        } catch {
          return false;
        }
      } else {
        return false;
      }
    }
    if (advanced.focusMode === 'single-shot') {
      setTimeout(() => {
        if (this.track() === track) this.enableAutoFocus();
      }, 1400);
    }
    return true;
  },

  constraints() {
    const video = {};
    video.facingMode = this.facing === 'front' ? 'user' : 'environment';
    if (this.resolution === 'hd') {
      video.width = { ideal: 1280 };
      video.height = { ideal: 720 };
    } else if (this.resolution === 'max') {
      video.width = { ideal: 3840 };
      video.height = { ideal: 2160 };
    }
    return { video, audio: false };
  },

  torchSupported() {
    const track = this.track();
    if (!track) return false;
    const caps = track.getCapabilities && track.getCapabilities();
    return !!(caps && 'torch' in caps);
  },

  async setTorch(on) {
    const track = this.track();
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: on }] });
      this.torqueState = on;
    } catch {
      /* torch unsupported at runtime */
    }
  },
};

export function cameraErrorMessage(err) {
  const name = err && err.name;
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Your browser blocked the camera. Click the camera icon in the address bar, allow access, then try again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera was found on this device.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Another app is using the camera. Close it and try again.';
  }
  if (name === 'OverconstrainedError') {
    return 'This camera does not support these settings.';
  }
  if (name === 'SecurityError' || name === 'TypeError') {
    return 'The camera needs a secure page. Open this page with https:// or http://localhost.';
  }
  return 'The camera did not turn on. Check your browser settings and try again.';
}

// The cover-crop source region of (vw × vh) that matches `aspect` (w/h).
export function coverRegion(vw, vh, aspect) {
  const srcRatio = vw / vh;
  let sx, sy, sw, sh;
  if (srcRatio > aspect) {
    sh = vh;
    sw = vh * aspect;
    sx = (vw - sw) / 2;
    sy = 0;
  } else {
    sw = vw;
    sh = vw / aspect;
    sx = 0;
    sy = (vh - sh) / 2;
  }
  return { sx, sy, sw, sh };
}

let currentDpr = 1;
export function getDpr() {
  return currentDpr;
}

export function syncDpr() {
  currentDpr = window.devicePixelRatio || 1;
}

// Draw `source` (video/image/htmlCanvas) cover-fitted into (destW × destH),
// optionally mirrored along X (preview & captures are mirrored by default so
// the export matches how the user saw themselves).
export function drawCover(ctx, source, destW, destH, mirror = true, filter = null) {
  const vw = source.videoWidth || source.naturalWidth || source.width;
  const vh = source.videoHeight || source.naturalHeight || source.height;
  if (!vw || !vh) return;
  const { sx, sy, sw, sh } = coverRegion(vw, vh, destW / destH);
  ctx.save();
  if (filter) ctx.filter = filter;
  if (mirror) {
    ctx.translate(destW, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, destW, destH);
  ctx.restore();
}

// Size an offscreen canvas to the exact source pixels of the cover region for
// `aspect`, scaling down (never up) to MAX_CAPTURE. Returns {w, h}.
export function sizeCaptureCanvas(canvas, vw, vh, aspect) {
  const reg = coverRegion(vw, vh, aspect);
  const longSide = Math.max(reg.sw, reg.sh);
  const scale = Math.min(1, MAX_CAPTURE / longSide);
  canvas.width = Math.max(1, Math.round(reg.sw * scale));
  canvas.height = Math.max(1, Math.round(reg.sh * scale));
  return { w: canvas.width, h: canvas.height };
}