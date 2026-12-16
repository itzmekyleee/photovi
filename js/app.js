import {
  FILTERS,
  ORIENTATIONS,
  LAYOUTS,
  layoutById,
  THEMES,
  RES_OPTIONS,
  EXPORT_WIDTH,
} from './config.js';
import { sound, isMuted, setMuted } from './audio.js';
import {
  camera,
  cameraErrorMessage,
  syncDpr,
  getDpr,
  drawCover,
  coverRegion,
  sizeCaptureCanvas,
} from './camera.js';
import { wait, runCountdown, flashOverlay } from './capture.js';
import { composeStrip, computeGeometry, headerMetrics } from './composer.js';
import { STICKERS, makeSticker, preloadStickers, stickerSrc } from './stickers.js';
import {
  saveStrip,
  putStrip,
  listStrips,
  getStrip,
  deleteStrip,
  dataURLtoBlob,
  blobToDataURL,
} from './gallery.js';
import {
  downloadCanvas,
  copyCanvas,
  shareCanvas,
  buildGIF,
  downloadGIFBlob,
} from './share.js';

(() => {
  'use strict';

  // ---------- State ----------
  const STYLE_KEY = 'photovi_style';

  function loadStyle() {
    try {
      return JSON.parse(localStorage.getItem(STYLE_KEY)) || {};
    } catch {
      return {};
    }
  }
  function saveStyle() {
    localStorage.setItem(
      STYLE_KEY,
      JSON.stringify({
        themeId: state.themeId,
        accent: state.accent,
        bg: state.bg,
        title: state.title,
        subtitle: state.subtitle,
        filterId: state.filter.id,
        orientation: state.orientation,
        layoutId: state.layout.id,
        shots: state.shots,
        customActive: state.customActive,
        customShots: state.customShots,
        res: state.res,
        mirror: state.mirror,
      }),
    );
  }

  const saved = loadStyle();
  const baseTheme = THEMES.find((t) => t.id === saved.themeId) || THEMES[0];
  const baseLayout = LAYOUTS.find((l) => l.id === saved.layoutId) || LAYOUTS[0];
  const savedShots = Number(saved.shots);
  const validShots = Number.isInteger(savedShots) && savedShots >= 1 && savedShots <= 12;
  const savedCustom = saved.customActive === true && baseLayout.id === 'strip';
  const savedCount = validShots
    ? (savedCustom || baseLayout.shots.includes(savedShots)
        ? savedShots
        : baseLayout.shots[0])
    : baseLayout.shots[0];

  const state = {
    filter: FILTERS.find((f) => f.id === saved.filterId) || FILTERS[0],
    orientation: ORIENTATIONS[saved.orientation] ? saved.orientation : 'landscape',
    layout: baseLayout,
    shots: savedCount,
    res: RES_OPTIONS.some((r) => r.id === saved.res) ? saved.res : 'auto',
    mirror: saved.mirror !== false,
    themeId: baseTheme.id,
    accent: saved.accent || baseTheme.accent,
    bg: saved.bg || baseTheme.bg,
    title: saved.title || 'PHOTOVI',
    subtitle: saved.subtitle || '',
    frames: [],
    stickerMap: {},
    sessionRunning: false,
    selectedFrame: 0,
    selectedSticker: null, // { i, idx }
    stripNumber: 0,
    record: null, // { id, rec, urls, canvas }
    recordIndex: 0,
    galleryFilter: 'all',
    galleryPages: {},
    customShots: savedCustom ? savedCount : 6,
    customActive: savedCustom,
    liveInterval: null,
    renderToken: 0,
  };

  // ---------- DOM helpers ----------
  const $ = (id) => document.getElementById(id);
  const video = $('video');
  const liveCanvas = $('live-canvas');
  const liveCtx = liveCanvas.getContext('2d');
  const captureCanvas = $('capture-canvas');
  const captureCtx = captureCanvas.getContext('2d');
  const viewfinder = $('viewfinder');
  const countdownEl = $('countdown');
  const gate = $('permission-gate');
  const gateError = $('gate-error');
  const startBtn = $('start-capture');
  const shotCounter = $('shot-counter');
  const liveStrip = $('live-strip');
  const liveStripWrap = $('live-strip-wrap');
  const resultCanvas = $('result-canvas');
  const recordCanvas = $('record-canvas');
  const toastEl = $('toast');
  const stripError = $('strip-error');
  const muteBtn = $('mute-btn');
  const muteGlyph = $('mute-glyph');
  const themeBtn = $('theme-btn');
  const themeGlyph = $('theme-glyph');
  const aboutBtn = $('about-btn');
  const galleryBtn = $('gallery-btn');

  const confirmModal = $('confirm-modal');
  const confirmTitle = $('confirm-title');
  const confirmText = $('confirm-text');
  const confirmOk = $('confirm-ok');
  const confirmCancel = $('confirm-cancel');

  const screens = {
    booth: $('screen-booth'),
    result: $('screen-result'),
    gallery: $('screen-gallery'),
    record: $('screen-record'),
    about: $('screen-about'),
  };

  const galleryGrid = $('gallery-grid');
  const galleryEmpty = $('gallery-empty');
  const galleryFilters = $('gallery-filters');
  let galleryRecords = [];
  let galleryFiltered = [];
  let galleryView = [];

  const recordPos = $('record-pos');
  const shotStepper = $('shot-stepper');
  const shotValue = $('shot-value');

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  const SPRITE = 'assets/icons/ui-icon-sprite.svg';

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `${SPRITE}#${name}`);
    svg.appendChild(use);
    return svg;
  }

  function setIcon(svg, name) {
    svg.firstElementChild.setAttribute('href', `${SPRITE}#${name}`);
  }

  function adoptCanvas(target, src) {
    target.width = src.width;
    target.height = src.height;
    target.getContext('2d').drawImage(src, 0, 0);
  }

  let toastTimer = null;
  function toast(msg, isError = false) {
    toastEl.textContent = msg;
    toastEl.classList.toggle('toast-error', isError);
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  // ---------- Filter fallback ----------
  // Filters depend on CanvasRenderingContext2D.filter. When a browser cannot
  // apply one, fall back to the original feed and explain it once per filter.
  const failedFilters = new Set();

  function syncFilterChips() {
    [...$('filter-row').children].forEach((c) =>
      c.classList.toggle('active', c.dataset.filter === state.filter.id));
  }

  function applyFilter(ctx, filter, report = true) {
    const wanted = filter && filter.css ? filter.css : 'none';
    const supported = 'filter' in ctx;
    if (supported) ctx.filter = wanted;
    const applied = supported
      && (wanted === 'none' || (ctx.filter && ctx.filter !== 'none'));
    if (applied) {
      if (report) failedFilters.delete(filter.id);
      return true;
    }
    if (supported) ctx.filter = 'none';
    if (report && !failedFilters.has(filter.id)) {
      failedFilters.add(filter.id);
      toast(`"${filter.label}" is not available here. Showing the original view.`, true);
      if (state.filter.id === filter.id) {
        state.filter = FILTERS[0];
        syncFilterChips();
        saveStyle();
      }
    }
    return false;
  }

  function confirmDialog({ title, message, confirmText: okLabel = 'Confirm' }) {
    return new Promise((resolve) => {
      confirmTitle.textContent = title;
      confirmText.textContent = message;
      confirmOk.textContent = okLabel;
      confirmModal.classList.add('show');
      const close = (val) => {
        confirmModal.classList.remove('show');
        confirmOk.removeEventListener('click', onOk);
        confirmCancel.removeEventListener('click', onCancel);
        document.removeEventListener('keydown', onKey);
        confirmModal.removeEventListener('click', onOverlay);
        resolve(val);
      };
      const onOk = () => close(true);
      const onCancel = () => close(false);
      const onKey = (e) => {
        if (e.key === 'Escape') close(false);
      };
      const onOverlay = (e) => {
        if (e.target === confirmModal) close(false);
      };
      confirmOk.addEventListener('click', onOk);
      confirmCancel.addEventListener('click', onCancel);
      document.addEventListener('keydown', onKey);
      confirmModal.addEventListener('click', onOverlay);
    });
  }

  let currentScreen = 'booth';
  let screenBeforeAbout = 'booth';

  const DIRECTION_MAP = {
    'booth,result': 'up',
    'booth,gallery': 'right',
    'gallery,record': 'left',
    'gallery,booth': 'left',
    'gallery,result': 'right',
    'record,gallery': 'right',
    'record,booth': 'right',
    'result,booth': 'right',
    'result,gallery': 'left',
  };

  function showScreen(name, direction) {
    if (name !== 'result') disarmSticker();
    if (name === currentScreen) return;
    const prev = screens[currentScreen];
    const next = screens[name];

    if (!direction) {
      direction = DIRECTION_MAP[`${currentScreen},${name}`] || 'left';
    }

    if (prev === next) return;

    const inClass = `slide-${direction}-in`;
    const outClass = `slide-${direction}-out`;

    prev.classList.remove('active');
    prev.classList.add(outClass);

    const cleanup = () => {
      prev.classList.remove(outClass);
      prev.removeEventListener('animationend', cleanup);
    };
    prev.addEventListener('animationend', cleanup);

    next.classList.add(inClass);
    const finish = () => {
      next.classList.remove(inClass);
      next.classList.add('active');
      next.removeEventListener('animationend', finish);
      if (name === 'booth') recoverCamera();
    };
    next.addEventListener('animationend', finish);

    currentScreen = name;
    syncNavState();
  }

  // ---------- Header active state ----------
  // Page buttons (About / Strips) light up while their screen is open; the
  // toggles (Sound / Theme) show a lit dot while the option is on.
  function syncNavState() {
    const onAbout = currentScreen === 'about';
    const onStrips = currentScreen === 'gallery' || currentScreen === 'record';

    aboutBtn.classList.toggle('is-active', onAbout);
    if (onAbout) aboutBtn.setAttribute('aria-current', 'page');
    else aboutBtn.removeAttribute('aria-current');

    galleryBtn.classList.toggle('is-active', onStrips);
    if (onStrips) galleryBtn.setAttribute('aria-current', 'page');
    else galleryBtn.removeAttribute('aria-current');

    const soundOn = !isMuted();
    muteBtn.classList.toggle('is-active', soundOn);
    muteBtn.setAttribute('aria-pressed', String(soundOn));

    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    themeBtn.classList.toggle('is-active', dark);
    themeBtn.setAttribute('aria-pressed', String(dark));
  }

  function theme() {
    const t = THEMES.find((x) => x.id === state.themeId) || THEMES[0];
    return {
      bg: state.bg,
      header: t.header,
      accent: state.accent,
      caption: t.caption,
      cellStroke: t.cellStroke,
    };
  }

  // ---------- Chip builders ----------
  function buildTextChips(root, items, opts) {
    root.innerHTML = '';
    items.forEach((it) => {
      const btn = el('button', 'chip');
      btn.textContent = it.label;
      btn.classList.toggle('active', it.id === opts.active());
      btn.addEventListener('click', () => opts.onSelect(it));
      root.appendChild(btn);
    });
  }

  function buildShotChips() {
    const row = $('shot-row');
    row.innerHTML = '';
    const custom = state.layout.id === 'strip' && state.customActive;
    state.layout.shots.forEach((n) => {
      const btn = el('button', 'chip');
      btn.textContent = n;
      btn.classList.toggle('active', !custom && n === state.shots);
      btn.addEventListener('click', () => {
        if (state.sessionRunning) return;
        state.customActive = false;
        state.shots = n;
        buildShotChips();
        buildDots();
        saveStyle();
      });
      row.appendChild(btn);
    });
    if (state.layout.id === 'strip') {
      const btn = el('button', 'chip');
      btn.textContent = 'Custom';
      btn.classList.toggle('active', custom);
      btn.addEventListener('click', () => {
        if (state.sessionRunning) return;
        state.customActive = true;
        state.shots = state.customShots || 6;
        buildShotChips();
        buildDots();
        saveStyle();
      });
      row.appendChild(btn);
    }
    if (!custom) {
      shotStepper.classList.add('hidden');
      shotStepper.classList.remove('shot-stepper-show');
    } else {
      shotStepper.classList.remove('hidden');
      shotStepper.classList.add('shot-stepper-show');
    }
    shotValue.textContent = custom ? state.shots : '';
  }

  function wireShotStepper() {
    $('shot-minus').addEventListener('click', () => {
      if (state.sessionRunning) return;
      const n = Math.max(2, state.shots - 1);
      state.customActive = true;
      state.customShots = n;
      state.shots = n;
      buildShotChips();
      buildDots();
      saveStyle();
    });
    $('shot-plus').addEventListener('click', () => {
      if (state.sessionRunning) return;
      const n = Math.min(12, state.shots + 1);
      state.customActive = true;
      state.customShots = n;
      state.shots = n;
      buildShotChips();
      buildDots();
      saveStyle();
    });
  }

  function buildFilterChips() {
    const row = $('filter-row');
    row.innerHTML = '';
    FILTERS.forEach((f) => {
      const chip = el('button', 'filter-chip');
      chip.dataset.filter = f.id;
      chip.classList.toggle('active', f.id === state.filter.id);
      const thumb = document.createElement('canvas');
      thumb.width = 56;
      thumb.height = 56;
      thumb.className = 'filter-thumb';
      const label = el('span', null, f.label);
      chip.appendChild(thumb);
      chip.appendChild(label);
      chip.addEventListener('click', () => {
        if (state.sessionRunning) return;
        state.filter = f;
        syncFilterChips();
        updateThumbnails();
        saveStyle();
      });
      row.appendChild(chip);
    });
  }

  function buildLayoutChips() {
    const row = $('layout-row');
    row.innerHTML = '';
    LAYOUTS.forEach((l) => {
      const btn = el('button', 'chip');
      btn.textContent = l.label;
      btn.classList.toggle('active', l.id === state.layout.id);
      btn.addEventListener('click', () => {
        if (state.sessionRunning) return;
        state.layout = l;
        if (!l.shots.includes(state.shots)) state.shots = l.shots[0];
        if (l.id !== 'strip') state.customActive = false;
        buildLayoutChips();
        buildShotChips();
        buildDots();
        syncStyleToPanel();
        saveStyle();
      });
      row.appendChild(btn);
    });
  }

  function buildOrientationChips() {
    const row = $('orientation-row');
    row.innerHTML = '';
    Object.values(ORIENTATIONS).forEach((o) => {
      const btn = el('button', 'chip');
      btn.textContent = o.label;
      btn.classList.toggle('active', o.id === state.orientation);
      btn.addEventListener('click', () => {
        if (state.sessionRunning) return;
        state.orientation = o.id;
        buildOrientationChips();
        applyOrientationClass();
        animateOrientationSwitch();
        saveStyle();
      });
      row.appendChild(btn);
    });
  }

  function buildThemeChips() {
    const row = $('theme-row');
    const customControls = $('custom-theme-controls');
    row.innerHTML = '';
    THEMES.forEach((t) => {
      const btn = el('button', 'chip');
      btn.textContent = t.label;
      btn.classList.toggle('active', t.id === state.themeId);
      btn.addEventListener('click', () => {
        const previousThemeId = state.themeId;
        state.themeId = t.id;
        if (t.id === 'custom') {
          // Seed Custom from the colors of the theme you were just viewing, so
          // Custom starts as an editable copy of that look.
          const previous = THEMES.find((x) => x.id === previousThemeId) || THEMES[0];
          state.custom = {
            bg: state.bg,
            header: previous.header,
            accent: state.accent,
            caption: previous.caption,
            cellStroke: previous.cellStroke,
          };
          state.customTouched = true;
          state.accent = state.custom.accent;
          state.bg = state.custom.bg;
        } else {
          // Presets lock their colors — they cannot be overridden by the color
          // inputs until Custom is selected.
          state.accent = t.accent;
          state.bg = t.bg;
        }
        buildThemeChips();
        syncStyleToPanel();
        saveStyle();
      });
      row.appendChild(btn);
    });
    // Only allow custom color editing when the Custom theme is selected.
    customControls.classList.toggle('hidden', state.themeId !== 'custom');
  }

  function buildResChips() {
    buildTextChips($('resolution-row'), RES_OPTIONS, {
      active: () => state.res,
      onSelect: async (it) => {
        if (state.sessionRunning) return;
        state.res = it.id;
        camera.resolution = it.id;
        saveStyle();
        buildResChips();
        if (camera.isRunning()) {
          try {
            await camera.restart(video);
            resizeLive();
            updateThumbnails();
            updateTorchUI();
          } catch (e) {
            gateError.textContent = cameraErrorMessage(e);
          }
        }
      },
    });
  }

  function syncMirrorUI() {
    const btn = $('mirror-toggle');
    const label = `Mirror: ${state.mirror ? 'on' : 'off'}`;
    btn.textContent = label;
    btn.setAttribute('aria-label', `Mirror preview is ${state.mirror ? 'on' : 'off'}`);
  }

  function syncStyleToPanel() {
    $('title-input').value = state.title;
    $('subtitle-input').value = state.subtitle;
    const presetLocked = state.themeId !== 'custom';
    $('accent-color').value = state.accent;
    $('bg-color').value = state.bg;
    $('accent-color').disabled = presetLocked;
    $('bg-color').disabled = presetLocked;
    buildThemeChips();
  }

  // ---------- Viewfinder / preview ----------
  let orientationAnimEnd = null;

  function animateOrientationSwitch() {
    if (orientationAnimEnd) {
      viewfinder.removeEventListener('animationend', orientationAnimEnd);
    }
    viewfinder.classList.remove('is-switching');
    void viewfinder.offsetWidth;
    viewfinder.classList.add('is-switching');

    orientationAnimEnd = (event) => {
      if (event.target !== viewfinder || event.animationName !== 'viewfinderSwitch') return;
      viewfinder.classList.remove('is-switching');
      viewfinder.removeEventListener('animationend', orientationAnimEnd);
      orientationAnimEnd = null;
      resizeLive();
    };
    viewfinder.addEventListener('animationend', orientationAnimEnd);
  }

  function applyOrientationClass() {
    viewfinder.classList.toggle('viewfinder-portrait', state.orientation === 'portrait');
    viewfinder.classList.toggle('viewfinder-landscape', state.orientation === 'landscape');
    const frameList = $('frame-list');
    if (frameList) frameList.dataset.orientation = state.orientation;
    resizeLive();
    updateThumbnails();
  }

  function resizeLive() {
    syncDpr();
    // clientWidth/Height are layout px and ignore the CSS `zoom` used to scale
    // the UI on tablets and phones, so the backing store always matches the
    // displayed size (getBoundingClientRect would come back pre-scaled).
    const w = Math.max(1, Math.round(viewfinder.clientWidth * getDpr()));
    const h = Math.max(1, Math.round(viewfinder.clientHeight * getDpr()));
    if (liveCanvas.width === w && liveCanvas.height === h) return;
    liveCanvas.width = w;
    liveCanvas.height = h;
  }

  function liveLoop() {
    // Keep the backing store in step with the frame while it morphs, so the
    // cover crop stays proportional instead of stretching the preview.
    if (viewfinder.classList.contains('is-switching')) resizeLive();
    if (video.readyState >= 2) {
      const dpr = getDpr();
      liveCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      applyFilter(liveCtx, state.filter);
      drawCover(liveCtx, video, liveCanvas.width / dpr, liveCanvas.height / dpr, state.mirror);
    }
    requestAnimationFrame(liveLoop);
  }

  function updateThumbnails() {
    if (!video.videoWidth) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    // Crop a square from the same region the live view uses, so the filter
    // preview shows the same framing as the main camera in either orientation.
    const region = coverRegion(vw, vh, ORIENTATIONS[state.orientation].aspect);
    const side = Math.min(region.sw, region.sh);
    const sx = region.sx + (region.sw - side) / 2;
    const sy = region.sy + (region.sh - side) / 2;

    [...$('filter-row').children].forEach((chip, i) => {
      const thumb = chip.querySelector('canvas');
      const tctx = thumb.getContext('2d');
      tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.save();
      applyFilter(tctx, FILTERS[i], false);
      // Match the mirror setting of the live preview and captured frames.
      if (state.mirror) {
        tctx.translate(thumb.width, 0);
        tctx.scale(-1, 1);
      }
      tctx.drawImage(video, sx, sy, side, side, 0, 0, thumb.width, thumb.height);
      tctx.restore();
    });
  }

  // ---------- Dots ----------
  function buildDots() {
    shotCounter.innerHTML = '';
    for (let i = 0; i < state.shots; i++) {
      shotCounter.appendChild(el('span', 'dot'));
    }
  }

  // ---------- Camera ----------
  let cameraWanted = false;

  function suspendCamera() {
    if (camera.isRunning()) {
      camera.stop();
      gate.style.display = '';
      startBtn.disabled = true;
      viewfinder.classList.remove('live');
    }
  }

  async function recoverCamera() {
    if (!cameraWanted) return;
    // Camera is running but video may be frozen/paused after being hidden.
    if (camera.isRunning()) {
      try {
        await video.play();
        resizeLive();
        updateThumbnails();
        updateTorchUI();
        return;
      } catch {
        // Video play failed, restart camera below.
        camera.stop();
      }
    }
    gateError.textContent = '';
    if (!window.isSecureContext) {
      gateError.textContent =
        'The camera needs a secure page. Open this page with https:// or http://localhost, not as a file.';
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      gateError.textContent = 'This browser does not support the camera.';
      return;
    }
    try {
      await camera.start(video);
      gate.style.display = 'none';
      startBtn.disabled = false;
      viewfinder.classList.add('live');
      resizeLive();
      if (!state.liveInterval) state.liveInterval = setInterval(updateThumbnails, 220);
      updateThumbnails();
      updateTorchUI();
    } catch (err) {
      gateError.textContent = cameraErrorMessage(err);
      gate.style.display = '';
      startBtn.disabled = true;
    }
  }

  async function startCamera() {
    gateError.textContent = '';
    if (!window.isSecureContext) {
      gateError.textContent =
        'The camera needs a secure page. Open this page with https:// or http://localhost, not as a file.';
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      gateError.textContent = 'This browser does not support the camera.';
      return;
    }
    try {
      await camera.start(video);
      cameraWanted = true;
      gate.style.display = 'none';
      startBtn.disabled = false;
      viewfinder.classList.add('live');
      resizeLive();
      requestAnimationFrame(liveLoop);
      state.liveInterval = setInterval(updateThumbnails, 220);
      updateTorchUI();
    } catch (err) {
      gateError.textContent = cameraErrorMessage(err);
    }
  }

  async function flipCamera() {
    if (!camera.isRunning() || state.sessionRunning) return;
    camera.facing = camera.facing === 'front' ? 'back' : 'front';
    try {
      await camera.restart(video);
      resizeLive();
      updateThumbnails();
      updateTorchUI();
    } catch (e) {
      toast('Could not switch the camera.', true);
    }
  }

  function updateTorchUI() {
    const btn = $('torch-btn');
    const sup = camera.torchSupported();
    btn.classList.toggle('hidden', !sup);
    btn.classList.toggle('active', sup && camera.torqueState);
  }

  async function toggleTorch() {
    if (!camera.torchSupported()) return;
    await camera.setTorch(!camera.torqueState);
    updateTorchUI();
    toast(camera.torqueState ? 'Light on' : 'Light off');
  }

  function toggleMirror() {
    state.mirror = !state.mirror;
    syncMirrorUI();
    updateThumbnails();
    saveStyle();
  }

  // ---------- Capturing ----------
  function captureFrame(i) {
    const aspect = ORIENTATIONS[state.orientation].aspect;
    sizeCaptureCanvas(captureCanvas, video.videoWidth, video.videoHeight, aspect);
    captureCtx.setTransform(1, 0, 0, 1, 0, 0);
    applyFilter(captureCtx, state.filter);
    drawCover(captureCtx, video, captureCanvas.width, captureCanvas.height, state.mirror);
    state.frames[i] = captureCanvas.toDataURL('image/jpeg', 0.92);
  }

  function markDot(i) {
    const dot = shotCounter.children[i];
    if (dot) dot.classList.add('done');
  }

  async function renderLiveStrip() {
    const filled = state.frames.some(Boolean);
    if (!filled || !state.sessionRunning) {
      liveStripWrap.classList.add('hidden');
      return;
    }
    liveStripWrap.classList.remove('hidden');
    try {
      const canvas = await composeStrip({
        width: 150,
        frames: state.frames,
        layout: layoutById(state.layout.id),
        orientation: ORIENTATIONS[state.orientation],
        theme: theme(),
        title: state.title,
        subtitle: state.subtitle,
        stickerMap: state.stickerMap,
        stripNumber: state.stripNumber || '',
        dateLabel: '',
      });
      adoptCanvas(liveStrip, canvas);
    } catch {
      // The live preview is a convenience; it must never abort a session.
      liveStripWrap.classList.add('hidden');
    }
  }

  async function startSession() {
    if (!camera.isRunning() || state.sessionRunning) return;
    clearStripError();
    state.sessionRunning = true;
    startBtn.disabled = true;
    syncFrameActions();
    state.frames = new Array(state.shots).fill(null);
    state.stickerMap = {};
    buildDots();
    sound.ready();
    await wait(200);

    for (let i = 0; i < state.shots; i++) {
      await runCountdown({
        from: 3,
        el: countdownEl,
        tick: (n) => sound.tick(3, n),
      });
      captureFrame(i);
      await flashOverlay(viewfinder);
      sound.shutter();
      markDot(i);
      await renderLiveStrip();
      if (i < state.shots - 1) await wait(320);
    }

    finalizeSession();
  }

  async function finalizeSession() {
    state.sessionRunning = false;
    startBtn.disabled = false;
    syncFrameActions();
    state.stripNumber = nextStripNumber();
    sound.finish();
    celebrate();
    await renderLiveStrip();
    await composeResult();
    const saved = await saveSessionToGallery();
    if (saved && saved.id) {
      state.record = { id: saved.id, rec: saved, urls: [], canvas: null };
    }
    showScreen('result', 'up');
    state.selectedFrame = 0;
    renderFrameList();
  }

  function nextStripNumber() {
    const n = (Number(localStorage.getItem('photovi_count')) || 0) + 1;
    localStorage.setItem('photovi_count', String(n));
    return n;
  }

  // ---------- Composition (token-guarded) ----------
  function showStripError() {
    stripError.classList.remove('hidden');
    resultCanvas.classList.add('hidden');
  }

  function clearStripError() {
    stripError.classList.add('hidden');
    resultCanvas.classList.remove('hidden');
  }

  async function composeResult() {
    const token = ++state.renderToken;
    try {
      if (!state.frames.length || state.frames.some((f) => !f)) {
        throw new Error('Missing photos');
      }
      const canvas = await composeStrip({
        width: EXPORT_WIDTH[state.orientation],
        frames: state.frames,
        layout: layoutById(state.layout.id),
        orientation: ORIENTATIONS[state.orientation],
        theme: theme(),
        title: state.title,
        subtitle: state.subtitle,
        stickerMap: state.stickerMap,
        stripNumber: state.stripNumber || null,
      });
      if (token !== state.renderToken) return;
      if (!canvas || !canvas.width || !canvas.height) {
        throw new Error('Empty strip');
      }
      adoptCanvas(resultCanvas, canvas);
      clearStripError();
    } catch (err) {
      if (token !== state.renderToken) return;
      showStripError();
    }
  }

  // ---------- Session editing ----------
  function markFrameSelected(i) {
    if (i == null || i < 0 || i >= state.frames.length) return;
    state.selectedFrame = i;
    state.selectedSticker = null;
    const list = $('frame-list');
    if (list) {
      Array.from(list.children).forEach((item, idx) => {
        const on = idx === i;
        item.classList.toggle('selected', on);
        const btn = item.querySelector('.frame-select');
        if (btn) btn.setAttribute('aria-pressed', String(on));
      });
    }
    syncFrameActions();
    syncStickerControls();
  }

  function syncFrameActions() {
    const label = $('frame-selected-label');
    const bar = $('frame-selected-bar');
    const i = state.selectedFrame;
    const has = i != null && i >= 0 && i < state.frames.length;
    if (!label || !bar) return;

    bar.classList.toggle('is-empty', !has);
    label.textContent = has ? `Photo ${i + 1} of ${state.frames.length} selected` : 'No photo selected';

    const setState = (id, disabled, onClick) => {
      const btn = $(id);
      if (!btn) return;
      btn.disabled = !!disabled;
      btn.classList.toggle('is-empty', !!disabled);
      btn.onclick = (ev) => {
        ev.preventDefault();
        if (btn.disabled) return;
        onClick();
      };
    };

    if (!has) {
      setState('frame-action-retake', true, () => {});
      setState('frame-action-left', true, () => {});
      setState('frame-action-right', true, () => {});
      setState('frame-action-remove', true, () => {});
      return;
    }

    setState('frame-action-retake', state.sessionRunning || !camera.isRunning(), () => retakeFrame(i));
    setState('frame-action-left', i === 0 || state.sessionRunning, () => moveFrame(i, -1));
    setState('frame-action-right', i === state.frames.length - 1 || state.sessionRunning, () => moveFrame(i, 1));
    setState('frame-action-remove', state.sessionRunning || state.frames.length <= 1, () => deleteFrame(i));
  }

  function wireFrameActions() {
    // Buttons are wired dynamically in syncFrameActions() so they always target the selected frame.
    syncFrameActions();
  }

  function renderFrameList() {
    const list = $('frame-list');
    const scrollTop = list.scrollTop;
    list.innerHTML = '';
    list.dataset.orientation = state.orientation;
    state.frames.forEach((src, i) => {
      const selected = state.selectedFrame === i;
      const item = el('div', 'frame-item' + (selected ? ' selected' : ''));

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'frame-select';
      selectBtn.setAttribute('aria-pressed', String(selected));
      selectBtn.setAttribute('aria-label', `Select photo ${i + 1}`);
      selectBtn.title = `Select photo ${i + 1}`;

      const thumb = el('div', 'frame-thumb');
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      if (src) img.src = src;
      else img.style.visibility = 'hidden';
      thumb.appendChild(img);

      const badge = el('span', 'frame-badge', String(i + 1));

      selectBtn.append(thumb, badge);
      item.appendChild(selectBtn);

      const select = () => {
        // While a sticker is armed, tapping a photo places it here (centred).
        if (armedStickerId) {
          addStickerToCell(armedStickerId, i, { x: 0.5, y: 0.5 }, { x: 0, y: 0, w: 1, h: 1 });
          return;
        }
        if (state.selectedFrame === i) return;
        markFrameSelected(i);
      };
      item.addEventListener('click', select);
      selectBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        select();
      });
      list.appendChild(item);
    });

    syncFrameActions();
    list.scrollTop = scrollTop;

    const info = $('result-strip-info');
    if (info) {
      const orient = ORIENTATIONS[state.orientation];
      info.textContent = `${state.frames.length} photo${state.frames.length !== 1 ? 's' : ''} • ${orient.label}`;
    }
  }

  async function retakeFrame(i) {
    if (state.sessionRunning || !camera.isRunning()) return;
    state.sessionRunning = true;
    startBtn.disabled = true;
    syncFrameActions();
    showScreen('booth', null);
    sound.ready();
    await wait(160);
    await runCountdown({ from: 3, el: countdownEl, tick: (n) => sound.tick(3, n) });
    captureFrame(i);
    await flashOverlay(viewfinder);
    sound.shutter();
    state.sessionRunning = false;
    startBtn.disabled = false;
    renderFrameList();
    await composeResult();
    showScreen('result', 'up');
  }

  function moveFrame(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= state.frames.length) return;
    [state.frames[i], state.frames[j]] = [state.frames[j], state.frames[i]];
    swapStickers(i, j);
    state.selectedFrame = j;
    renderFrameList();
    composeResult();
  }

  function swapStickers(i, j) {
    const a = state.stickerMap[i];
    const b = state.stickerMap[j];
    if (a) state.stickerMap[i] = b;
    else delete state.stickerMap[i];
    if (b) state.stickerMap[j] = a;
    else delete state.stickerMap[j];
  }

  async function deleteFrame(i) {
    if (state.sessionRunning || state.frames.length <= 1) return;
    const ok = await confirmDialog({
      title: `Remove photo ${i + 1}?`,
      message: 'This photo will be removed from the strip. This cannot be undone.',
      confirmText: 'Remove photo',
    });
    if (!ok) return;
    state.frames.splice(i, 1);
    // Re-key stickers above the removed cell.
    const remap = {};
    Object.entries(state.stickerMap).forEach(([k, v]) => {
      const key = Number(k);
      const kk = key < i ? key : key - 1;
      if (kk >= 0) remap[kk] = v;
    });
    state.stickerMap = remap;
    if (state.selectedFrame >= state.frames.length) state.selectedFrame = state.frames.length - 1;
    state.selectedSticker = null;
    syncStickerControls();
    renderFrameList();
    await composeResult();
  }

  // ---------- Stickers ----------
  // Stamp mode: a sticker stays "armed" until it is placed on a photo by
  // tapping that photo on the strip. Keeps 10+ shot strips to two taps.
  let armedStickerId = null;

  function selectedStickerObj() {
    const sel = state.selectedSticker;
    if (!sel) return null;
    const arr = state.stickerMap[sel.i];
    return (arr && arr[sel.idx]) || null;
  }

  // Values render as sign / number / unit spans so the two readouts line up
  // digit-for-digit; the sign slot stops negative angles from shifting them.
  function renderReadout(id, value, unit) {
    const el = $(id);
    if (!el) return;
    const rounded = Math.round(value);
    const sign = el.querySelector('.stick-sign');
    const num = el.querySelector('.stick-num');
    const un = el.querySelector('.stick-unit');
    if (!sign || !num || !un) {
      el.textContent = `${rounded}${unit}`;
      return;
    }
    sign.textContent = rounded < 0 ? '\u2212' : '';
    num.textContent = String(Math.abs(rounded));
    un.textContent = unit;
  }

  function setRotateReadout(deg) {
    renderReadout('stick-rotate-val', deg, '°');
  }

  function setSizeReadout(pct) {
    renderReadout('stick-size-val', pct, '%');
  }

  // Keep the size / rotate sliders in step with whichever sticker is selected,
  // so moving them edits that sticker instead of jumping to a new value.
  function syncStickerControls() {
    const st = selectedStickerObj();
    if (st) {
      const sizeInput = $('stick-size');
      const pct = Math.round(st.size * 100);
      if (sizeInput) sizeInput.value = pct;
      setSizeReadout(pct);
      const rotInput = $('stick-rotate');
      const deg = Math.round(st.rot || 0);
      if (rotInput) rotInput.value = deg;
      setRotateReadout(deg);
    }
    updateStickerHint();
  }

  function updateStickerHint() {
    const hint = $('sticker-hint');
    if (hint) {
      hint.textContent = armedStickerId
        ? 'Tap a photo to place'
        : selectedStickerObj()
          ? 'Drag to move • rotate below'
          : 'Pick, then tap a photo';
    }
    const done = $('sticker-done');
    if (done) done.classList.toggle('hidden', !armedStickerId);
    const row = $('sticker-row');
    if (row) {
      row.querySelectorAll('.sticker-btn').forEach((b) => {
        b.classList.toggle('armed', b.dataset.stickerId === armedStickerId);
      });
    }
    const canvas = $('result-canvas');
    if (canvas) canvas.classList.toggle('placing', !!armedStickerId);
  }

  function setArmedSticker(id) {
    armedStickerId = armedStickerId === id ? null : id;
    updateStickerHint();
  }

  function disarmSticker() {
    if (!armedStickerId) return;
    armedStickerId = null;
    updateStickerHint();
  }

  function buildStickerRow() {
    const row = $('sticker-row');
    STICKERS.forEach(({ id, label }) => {
      const b = el('button', 'sticker-btn');
      b.dataset.stickerId = id;
      b.title = `Stick ${/^[aeiou]/.test(label) ? 'an' : 'a'} ${label}`;
      b.setAttribute('aria-label', b.title);
      const thumb = el('img', 'sticker-thumb');
      thumb.src = stickerSrc(id);
      thumb.alt = '';
      b.appendChild(thumb);
      b.addEventListener('click', () => setArmedSticker(id));
      row.appendChild(b);
    });
    updateStickerHint();
  }

  function addStickerToCell(id, i, pt, rect) {
    if (i == null || i < 0 || i >= state.frames.length) return false;
    if (state.frames[i] == null) return false;
    if (!state.stickerMap[i]) state.stickerMap[i] = [];
    const size = Number($('stick-size').value) / 100;
    const rot = Number($('stick-rotate').value) || 0;
    const st = makeSticker(id, size, rot);
    const min = Math.min(rect.w, rect.h);
    const halfX = rect.w ? (size * min) / 2 / rect.w : 0;
    const halfY = rect.h ? (size * min) / 2 / rect.h : 0;
    const nx = rect.w ? (pt.x - rect.x) / rect.w : 0.5;
    const ny = rect.h ? (pt.y - rect.y) / rect.h : 0.5;
    st.x = Math.max(halfX, Math.min(1 - halfX, nx));
    st.y = Math.max(halfY, Math.min(1 - halfY, ny));
    state.stickerMap[i].push(st);
    markFrameSelected(i);
    state.selectedSticker = { i, idx: state.stickerMap[i].length - 1 };
    syncStickerControls();
    composeResult();
    schedulePersist();
    return true;
  }

  function onStickSize() {
    const pct = Number($('stick-size').value) || 0;
    setSizeReadout(pct);
    const sel = state.selectedSticker;
    if (!sel) return; // no selection: value becomes the default for the next sticker
    const arr = state.stickerMap[sel.i];
    if (!arr || !arr[sel.idx]) return;
    arr[sel.idx].size = pct / 100;
    composeResult();
    schedulePersist();
  }

  function onStickRotate() {
    const input = $('stick-rotate');
    if (!input) return;
    const deg = Number(input.value) || 0;
    setRotateReadout(deg);
    const st = selectedStickerObj();
    if (!st) return; // no selection: value becomes the default for the next sticker
    st.rot = deg;
    composeResult();
    schedulePersist();
  }

  function removeSelectedSticker() {
    const sel = state.selectedSticker;
    if (!sel) return;
    const arr = state.stickerMap[sel.i];
    if (arr) {
      arr.splice(sel.idx, 1);
      if (!arr.length) delete state.stickerMap[sel.i];
    }
    state.selectedSticker = null;
    syncStickerControls();
    composeResult();
    schedulePersist();
  }

  function clearStickers() {
    state.stickerMap = {};
    state.selectedSticker = null;
    syncStickerControls();
    composeResult();
    schedulePersist();
  }

  // ---------- Sticker dragging ----------
  function canvasPoint(ev, canvas) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function cellRects(canvas, frames) {
    const geo = computeGeometry({
      width: canvas.width,
      layout: layoutById(state.layout.id),
      orientation: ORIENTATIONS[state.orientation],
      count: frames.length,
    });
    const hdr = headerMetrics(canvas.width, state.title, state.subtitle);
    const gridX = Math.round((canvas.width - geo.gridW) / 2);
    const gridY = geo.pad + hdr.headerH + geo.gap;
    const cols = geo.cols || 1;
    const rects = [];
    for (let i = 0; i < frames.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      rects.push({
        x: gridX + col * (geo.cellW + geo.gap),
        y: gridY + row * (geo.cellH + geo.gap),
        w: geo.cellW,
        h: geo.cellH,
      });
    }
    return rects;
  }

  function hitCell(pt, rects) {
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
        return i;
      }
    }
    return -1;
  }

  function hitSticker(pt, rects) {
    for (let i = 0; i < rects.length; i++) {
      const rect = rects[i];
      const stickies = state.stickerMap[i];
      if (!stickies) continue;
      for (let idx = stickies.length - 1; idx >= 0; idx--) {
        const st = stickies[idx];
        const cx = rect.x + st.x * rect.w;
        const cy = rect.y + st.y * rect.h;
        const half = (st.size * Math.min(rect.w, rect.h)) / 2;
        // Rotate the point into the sticker's own frame so rotated corners hit.
        const a = ((st.rot || 0) * Math.PI) / 180;
        const dx = pt.x - cx;
        const dy = pt.y - cy;
        const lx = dx * Math.cos(a) + dy * Math.sin(a);
        const ly = -dx * Math.sin(a) + dy * Math.cos(a);
        if (Math.abs(lx) <= half && Math.abs(ly) <= half) {
          return { frame: i, idx };
        }
      }
    }
    return null;
  }

  function wireStickerDrag() {
    let drag = null;
    let dragPointerId = null;
    let recomposeQueued = false;

    const scheduleRecompose = () => {
      if (recomposeQueued) return;
      recomposeQueued = true;
      requestAnimationFrame(async () => {
        recomposeQueued = false;
        await composeResult();
      });
    };

    const endDrag = (ev) => {
      if (!drag || ev.pointerId !== dragPointerId) return;
      drag = null;
      dragPointerId = null;
      resultCanvas.classList.remove('dragging');
      schedulePersist();
      try {
        resultCanvas.releasePointerCapture(ev.pointerId);
      } catch {
        /* no-op */
      }
    };

    resultCanvas.addEventListener('pointerdown', (ev) => {
      if (!resultCanvas.width || !state.frames.length) return;
      const pt = canvasPoint(ev, resultCanvas);
      const rects = cellRects(resultCanvas, state.frames);

      // Stamp mode: place the armed sticker on the tapped photo.
      if (armedStickerId) {
        const cell = hitCell(pt, rects);
        if (cell < 0) return;
        ev.preventDefault();
        addStickerToCell(armedStickerId, cell, pt, rects[cell]);
        return;
      }

      const hit = hitSticker(pt, rects);
      if (hit) {
        ev.preventDefault();
        drag = hit;
        dragPointerId = ev.pointerId;
        state.selectedSticker = { i: hit.frame, idx: hit.idx };
        syncStickerControls();
        resultCanvas.setPointerCapture(ev.pointerId);
        resultCanvas.classList.add('dragging');
        return;
      }

      // A plain tap on a photo selects it, ready for the next sticker.
      const cell = hitCell(pt, rects);
      if (cell >= 0 && cell !== state.selectedFrame) {
        markFrameSelected(cell);
      }
    });

    resultCanvas.addEventListener('pointermove', (ev) => {
      if (!drag || ev.pointerId !== dragPointerId) return;
      const pt = canvasPoint(ev, resultCanvas);
      const rects = cellRects(resultCanvas, state.frames);
      const rect = rects[drag.frame];
      const st = state.stickerMap[drag.frame] && state.stickerMap[drag.frame][drag.idx];
      if (!rect || !st) return;
      const px = Math.min(resultCanvas.width, Math.max(0, pt.x));
      const py = Math.min(resultCanvas.height, Math.max(0, pt.y));
      st.x = (px - rect.x) / rect.w;
      st.y = (py - rect.y) / rect.h;
      scheduleRecompose();
    });

    resultCanvas.addEventListener('pointerup', endDrag);
    resultCanvas.addEventListener('pointercancel', endDrag);
  }

  // ---------- Celebration ----------
  function celebrate() {
    if (typeof window.confetti !== 'function') return;
    window.confetti({ particleCount: 120, spread: 78, origin: { y: 0.62 } });
    setTimeout(() => window.confetti({ particleCount: 50, angle: 60, spread: 55, origin: { x: 0 } }), 220);
    setTimeout(() => window.confetti({ particleCount: 50, angle: 120, spread: 55, origin: { x: 1 } }), 380);
  }

  // ---------- Persistence ----------
  function recordPalette() {
    const t = THEMES.find((x) => x.id === state.themeId) || THEMES[0];
    return {
      bg: state.bg,
      header: t.header,
      accent: state.accent,
      caption: t.caption,
      cellStroke: t.cellStroke,
    };
  }

  async function saveSessionToGallery() {
    try {
      const saved = await saveStrip({
        ts: Date.now(),
        stripNumber: state.stripNumber,
        title: state.title,
        subtitle: state.subtitle,
        themeId: state.themeId,
        palette: recordPalette(),
        layout: state.layout.id,
        orientation: state.orientation,
        stickerMap: state.stickerMap,
        frames: state.frames.filter(Boolean).map(dataURLtoBlob),
      });
      return saved;
    } catch (e) {
      toast('Could not save to your strips.', true);
      return null;
    }
  }

  // ---------- Sticker autosave ----------
  function buildPersistRecord() {
    return {
      id: state.record.id,
      ts: state.record.rec.ts,
      stripNumber: state.stripNumber,
      title: state.title,
      subtitle: state.subtitle,
      themeId: state.themeId,
      palette: recordPalette(),
      layout: state.layout.id,
      orientation: state.orientation,
      stickerMap: { ...state.stickerMap },
      frames: state.record.rec.frames,
    };
  }

  let persistTimer = null;
  function schedulePersist(wait = 400) {
    if (!state.record || !state.record.id) return;
    clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      persistTimer = null;
      putStrip(buildPersistRecord()).catch(() => {});
    }, wait);
  }

  function flushPersist() {
    clearTimeout(persistTimer);
    persistTimer = null;
    if (!state.record || !state.record.id) return;
    putStrip(buildPersistRecord()).catch(() => {});
  }

  function cmpHeight(rec) {
    return (rec.frames ? rec.frames.length : 0) * (rec.orientation === 'landscape' ? 1 : 1.5);
  }

  async function openGallery(dir) {
    flushPersist();
    showScreen('gallery', dir);
    galleryRecords = await listStrips();
    buildGalleryFilters();
    renderGallery();
  }

  function buildGalleryFilters() {
    galleryFilters.innerHTML = '';
    const options = [
      { id: 'all', label: 'All strips' },
      ...Object.values(ORIENTATIONS).map((o) => ({ id: o.id, label: o.label })),
      ...LAYOUTS.map((l) => ({ id: l.id, label: l.label })),
    ];
    options.forEach((opt) => {
      const chip = el('button', 'chip');
      chip.textContent = opt.label;
      chip.setAttribute('aria-label', 'Show ' + opt.label);
      chip.classList.toggle('active', opt.id === state.galleryFilter);
      chip.addEventListener('click', () => {
        state.galleryFilter = opt.id;
        renderGallery();
      });
      galleryFilters.appendChild(chip);
    });
  }

  function renderGallery() {
    const grid = galleryGrid;
    const sub = $('gallery-sub');
    const filtered = galleryRecords.filter((rec) => {
      if (state.galleryFilter === 'all') return true;
      if (Object.prototype.hasOwnProperty.call(ORIENTATIONS, state.galleryFilter)) {
        return (rec.orientation || 'portrait') === state.galleryFilter;
      }
      return (rec.layout || LAYOUTS[0].id) === state.galleryFilter;
    });
    galleryFiltered = filtered;
    grid.innerHTML = '';
    sub.textContent = galleryRecords.length
      ? `${galleryRecords.length} strip${galleryRecords.length === 1 ? '' : 's'} saved on this device`
      : '';
    galleryFilters.querySelectorAll('.chip').forEach((c) => {
      c.classList.toggle('active', c.textContent === filterChipLabel(state.galleryFilter));
    });

    const buildCard = (rec, idx) => {
      const card = el('div', 'gallery-card');
      card.style.animationDelay = `${Math.min((idx || 0) * 45, 360)}ms`;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      const dateLabel = new Date(rec.ts).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
      card.setAttribute('aria-label', `Open strip ${rec.stripNumber} from ${dateLabel}`);
      const thumb = el('div', 'gallery-thumb');
      const c = document.createElement('canvas');
      const meta = el('div', 'gallery-card-meta');
      meta.appendChild(el('span', 'gallery-card-num', `#${rec.stripNumber}`));
      meta.appendChild(
        el(
          'span',
          null,
          dateLabel,
        ),
      );
      card.append(thumb, meta);
      thumb.appendChild(c);
      card.addEventListener('click', () => openRecord(rec.id, 0, true));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openRecord(rec.id, 0, true);
        }
      });
      composeThumb(c, rec);
      return card;
    };

    galleryEmpty.querySelector('p').textContent = galleryRecords.length
      ? 'No strips match this filter. Try another filter.'
      : 'No strips yet. Take your first one and it will show up here.';
    galleryEmpty.classList.toggle('hidden', filtered.length > 0);
    galleryView = [];

    const GALLERY_PAGE_SIZE = 10;

    const groups = new Map();
    filtered.forEach((rec) => {
      const id = rec.layout || LAYOUTS[0].id;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(rec);
    });

    LAYOUTS.forEach((l) => {
      const group = groups.get(l.id);
      if (!group || !group.length) return;
      const section = el('div', 'gallery-section');
      const head = el('div', 'gallery-section-head');
      const page = state.galleryPages[l.id] ?? 0;
      const totalPages = Math.max(1, Math.ceil(group.length / GALLERY_PAGE_SIZE));
      head.appendChild(el('h3', 'gallery-section-title', l.label));
      head.appendChild(
        el(
          'span',
          'gallery-section-count',
          `${group.length} strip${group.length === 1 ? '' : 's'} · Page ${page + 1} of ${totalPages}`,
        ),
      );
      const groupGrid = el('div', 'gallery-grid');
      const ordered = group.slice().sort((a, b) => cmpHeight(a) - cmpHeight(b));
      const pageStart = page * GALLERY_PAGE_SIZE;
      const pageItems = ordered.slice(pageStart, pageStart + GALLERY_PAGE_SIZE);
      pageItems.forEach((rec, idx) => groupGrid.appendChild(buildCard(rec, idx)));
      ordered.forEach((rec) => galleryView.push(rec));

      section.append(head, groupGrid);

      // Page buttons — only show when there is more than one page.
      if (totalPages > 1) {
        const pageBar = el('div', 'gallery-page-bar');
        for (let p = 0; p < totalPages; p++) {
          const btn = el('button', 'page-btn');
          btn.textContent = String(p + 1);
          btn.setAttribute('aria-label', `Page ${p + 1}`);
          if (p === page) {
            btn.classList.add('active');
            btn.setAttribute('aria-current', 'true');
          }
          btn.addEventListener('click', () => {
            state.galleryPages[l.id] = p;
            renderGallery();
          });
          pageBar.appendChild(btn);
        }
        section.append(pageBar);
      }

      grid.appendChild(section);
    });
  }

  function filterChipLabel(id) {
    if (id === 'all') return 'All strips';
    const o = ORIENTATIONS[id];
    if (o) return o.label;
    const l = layoutById(id);
    if (l) return l.label;
    return id;
  }

  async function composeThumb(canvas, rec) {
    const srcs = [];
    for (const blob of rec.frames) srcs.push(await blobToDataURL(blob));
    const layout = layoutById(rec.layout);
    const orientation = ORIENTATIONS[rec.orientation] || ORIENTATIONS.portrait;
    try {
      const out = await composeStrip({
        width: 300,
        frames: srcs,
        layout,
        orientation,
        theme: rec.palette || theme(),
        title: rec.title,
        subtitle: rec.subtitle,
        stickerMap: rec.stickerMap || {},
        stripNumber: rec.stripNumber,
        dateLabel: '',
      });
      adoptCanvas(canvas, out);
    } catch {
      /* broken record — skip thumbnail */
    }
  }

  async function openRecord(id, dir = 0, initNav = false) {
    const rec = await getStrip(id);
    if (!rec) return;
    if (initNav) galleryView = galleryFiltered.length ? galleryFiltered.slice() : [];
    if (state.record) {
      state.record.urls.forEach((u) => URL.revokeObjectURL(u));
      state.record = null;
    }
    const urls = rec.frames.map((b) => URL.createObjectURL(b));
    state.record = { id, rec, urls, canvas: null };
    if (!galleryView.length) galleryView = [rec];
    state.recordIndex = Math.max(0, galleryView.findIndex((r) => r.id === id));

    $('record-title').textContent = `Strip #${rec.stripNumber}`;
    $('record-meta').textContent = [
      `Saved on ${new Date(rec.ts).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })}`,
      layoutById(rec.layout).label,
      ORIENTATIONS[rec.orientation] ? ORIENTATIONS[rec.orientation].label : 'Portrait',
    ].join(' · ');
    recordPos.textContent =
      galleryView.length > 1 ? `${state.recordIndex + 1} / ${galleryView.length}` : '';

    if (!screens.record.classList.contains('active')) showScreen('record', 'left');

    const orientation = ORIENTATIONS[rec.orientation] || ORIENTATIONS.portrait;
    const out = await composeStrip({
      width: EXPORT_WIDTH[orientation.id],
      frames: urls,
      layout: layoutById(rec.layout),
      orientation,
      theme: rec.palette || theme(),
      title: rec.title,
      subtitle: rec.subtitle,
      stickerMap: rec.stickerMap || {},
      stripNumber: rec.stripNumber,
    });
    adoptCanvas(recordCanvas, out);
    if (state.record) state.record.canvas = recordCanvas;
    requestAnimationFrame(placeNav);
    const slide = dir === 1 ? 'slide-right' : dir === -1 ? 'slide-left' : 'slide-up';
    recordCanvas.classList.remove('slide-left', 'slide-right', 'slide-up');
    void recordCanvas.offsetWidth;
    recordCanvas.classList.add(slide);
    if (galleryView.length > 1) {
      recordPos.classList.remove('pop');
      void recordPos.offsetWidth;
      recordPos.classList.add('pop');
    }
  }

  function releaseRecord() {
    if (state.record) {
      state.record.urls.forEach((u) => URL.revokeObjectURL(u));
      state.record = null;
    }
  }

  function placeNav() {
    // Buttons are positioned via CSS (absolute within .result-wrap);
    // nothing to compute dynamically.
  }

  function navRecord(dir) {
    if (!state.record || !galleryView.length) return;
    const n = galleryView.length;
    const idx = (state.recordIndex + dir + n) % n;
    openRecord(galleryView[idx].id, dir);
  }

  function scopeRecordKeys(e) {
    if (screens.record.classList.contains('active') && state.record) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navRecord(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navRecord(1);
      }
    }
  }

  async function deleteCurrentRecord() {
    if (!state.record) return;
    const ok = await confirmDialog({
      title: 'Delete this strip?',
      message: 'This strip will be permanently removed from your gallery.',
      confirmText: 'Delete',
    });
    if (!ok) return;
    const id = state.record.id;
    const removed = state.recordIndex;
    try {
      await deleteStrip(id);
    } catch {
      toast('Could not delete this strip.', true);
      return;
    }
    releaseRecord();
    galleryView = galleryView.filter((r) => r.id !== id);
    toast('Strip deleted.');
    if (galleryView.length) {
      openRecord(galleryView[Math.min(removed, galleryView.length - 1)].id, 1);
    } else {
      openGallery('right');
    }
  }

  function recordFilename(ext) {
    const n = state.record ? state.record.rec.stripNumber : state.stripNumber;
    return ext ? `photovi-strip-${n || Date.now()}.${ext}` : `photovi-strip-${n || Date.now()}`;
  }

  // ---------- Actions (result + record) ----------
  function wireAction(btnId, fn) {
    $(btnId).addEventListener('click', fn);
  }

  async function doExport(kind) {
    if (!state.frames.length) return;
    await composeResult();
    downloadCanvas(resultCanvas, recordFilename(kind), kind);
    toast('Saved to your downloads.');
  }

  async function doCopy() {
    await composeResult();
    const ok = await copyCanvas(resultCanvas);
    toast(ok ? 'Image copied.' : 'Could not copy the image.', !ok);
  }

  async function doShare() {
    await composeResult();
    if (state.frames.length < 1) return;
    const ok = await shareCanvas(resultCanvas, recordFilename());
    toast(
      ok ? 'Opening the share menu…' : 'Sharing is not available in this browser.',
      !ok,
    );
  }

  async function doGIF() {
    await composeResult();
    try {
      toast('Making GIF…');
      const { blob } = await buildGIF({
        frames: state.frames,
        orientation: ORIENTATIONS[state.orientation],
        stickerMap: state.stickerMap,
      });
      downloadGIFBlob(blob, recordFilename('gif'));
      toast('GIF saved.');
    } catch (e) {
      toast('Could not make the GIF. Try a PNG or JPG instead.', true);
    }
  }

  async function recordExport(kind) {
    if (!state.record || !state.record.canvas) return;
    downloadCanvas(state.record.canvas, recordFilename(kind), kind);
    toast('Saved to your downloads.');
  }

  async function recordCopy() {
    if (!state.record || !state.record.canvas) return;
    const ok = await copyCanvas(state.record.canvas);
    toast(ok ? 'Image copied.' : 'Could not copy the image.', !ok);
  }

  async function recordShare() {
    if (!state.record || !state.record.canvas) return;
    const ok = await shareCanvas(state.record.canvas, `photovi-strip-${state.record.rec.stripNumber}`);
    toast(
      ok ? 'Opening the share menu…' : 'Sharing is not available in this browser.',
      !ok,
    );
  }

  async function recordGIF() {
    if (!state.record) return;
    try {
      toast('Making GIF…');
      const orientation = ORIENTATIONS[state.record.rec.orientation] || ORIENTATIONS.portrait;
      const { blob } = await buildGIF({
        frames: state.record.urls,
        orientation,
        stickerMap: state.record.rec.stickerMap || {},
      });
      downloadGIFBlob(blob, recordFilename('gif'));
      toast('GIF saved.');
    } catch (e) {
      toast('Could not make the GIF. Try a PNG or JPG instead.', true);
    }
  }

  // ---------- Style wiring ----------
  function wireStyle() {
    $('title-input').addEventListener('input', (e) => {
      state.title = e.target.value;
      saveStyle();
    });
    $('subtitle-input').addEventListener('input', (e) => {
      state.subtitle = e.target.value;
      saveStyle();
    });
    $('accent-color').addEventListener('input', (e) => {
      state.accent = e.target.value;
      buildThemeChips();
      saveStyle();
    });
    $('bg-color').addEventListener('input', (e) => {
      state.bg = e.target.value;
      buildThemeChips();
      saveStyle();
    });
  }

  // ---------- Viewfinder tap feedback ----------
  function wireViewfinderTap() {
    const pulse = $('tap-pulse');
    viewfinder.addEventListener('pointerdown', (e) => {
      if (viewfinder.classList.contains('live')) return;
      const rect = viewfinder.getBoundingClientRect();
      pulse.style.left = `${e.clientX - rect.left}px`;
      pulse.style.top = `${e.clientY - rect.top}px`;
      pulse.classList.remove('pulse');
      void pulse.offsetWidth;
      pulse.classList.add('pulse');
    });
  }

  // ---------- Panel tabs ----------
  function wireTabs() {
    const tabsEl = document.querySelector('.panel-tabs');
    document.querySelectorAll('.panel-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.panel-tab').forEach((t) => t.classList.toggle('active', t === tab));
        tabsEl.classList.toggle('tab-style', tab.dataset.tab === 'style');
        const name = tab.dataset.tab;
        document.querySelectorAll('[data-tabbody]').forEach((b) =>
          b.classList.toggle('hidden', b.dataset.tabbody !== name),
        );
      });
    });
  }

  // ---------- UI theme ----------
  const UI_THEME_KEY = 'photovi_theme';

  function applyUiTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    setIcon(themeGlyph, t === 'dark' ? 'moon' : 'sun');
    localStorage.setItem(UI_THEME_KEY, t);
    syncNavState();
  }

  function currentUiTheme() {
    const saved = localStorage.getItem(UI_THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    const prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }

  function initUiTheme() {
    applyUiTheme(currentUiTheme());
    themeBtn.addEventListener('click', () => {
      const next =
        document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyUiTheme(next);
    });
  }

  // ---------- Mute ----------
  function refreshMute() {
    setIcon(muteGlyph, isMuted() ? 'sound-off' : 'sound-on');
    syncNavState();
  }

  // ---------- Init ----------
  function init() {
    syncDpr();
    camera.resolution = state.res;
    syncMirrorUI();
    buildOrientationChips();
    applyOrientationClass();
    buildLayoutChips();
    buildShotChips();
    wireShotStepper();
    buildFilterChips();
    buildResChips();
    buildThemeChips();
    buildStickerRow();
    preloadStickers();
    syncStyleToPanel();
    wireStyle();
    wireTabs();
    wireFrameActions();

    // Wire collapsible panel sections
    document.querySelectorAll('.panel-section-header[data-toggle]').forEach(header => {
      header.addEventListener('click', () => {
        const section = document.getElementById(header.dataset.toggle);
        if (section) section.classList.toggle('collapsed');
      });
    });

    wireViewfinderTap();
    initUiTheme();

    $('request-camera').addEventListener('click', startCamera);
    startBtn.addEventListener('click', startSession);
    $('flip-camera').addEventListener('click', flipCamera);
    $('torch-btn').addEventListener('click', toggleTorch);
    $('mirror-toggle').addEventListener('click', toggleMirror);

    $('strip-retry').addEventListener('click', composeResult);
    $('retake-all').addEventListener('click', () => {
      flushPersist();
      if (state.frames.length) {
        showScreen('booth', 'up');
        startSession();
      }
    });
    $('new-session').addEventListener('click', () => {
      flushPersist();
      clearStripError();
      renderLiveStrip();
      showScreen('booth', 'right');
      buildDots();
    });

    $('stick-size').addEventListener('input', onStickSize);
    $('stick-rotate').addEventListener('input', onStickRotate);
    $('remove-sticker').addEventListener('click', removeSelectedSticker);
    $('clear-stickers').addEventListener('click', clearStickers);
    $('sticker-done').addEventListener('click', disarmSticker);
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') disarmSticker();
    });
    wireStickerDrag();

    wireAction('dl-png', () => doExport('png'));
    wireAction('dl-jpg', () => doExport('jpg'));
    wireAction('copy-btn', doCopy);
    wireAction('share-btn', doShare);
    wireAction('gif-btn', doGIF);

    wireAction('rec-dl-png', () => recordExport('png'));
    wireAction('rec-dl-jpg', () => recordExport('jpg'));
    wireAction('rec-copy-btn', recordCopy);
    wireAction('rec-share-btn', recordShare);
    wireAction('rec-gif-btn', recordGIF);
    $('record-back').addEventListener('click', () => {
      releaseRecord();
      openGallery('right');
    });
    $('record-delete').addEventListener('click', deleteCurrentRecord);
    $('record-prev').addEventListener('click', (e) => {
      e.currentTarget.blur();
      navRecord(-1);
    });
    $('record-next').addEventListener('click', (e) => {
      e.currentTarget.blur();
      navRecord(1);
    });

    document.addEventListener('keydown', scopeRecordKeys);
    const recordWrap = recordCanvas ? recordCanvas.closest('.result-wrap') : null;
    if (recordWrap) {
      let swipeX = null;
      let swipeY = null;
      recordWrap.addEventListener('touchstart', (e) => {
        swipeX = e.touches[0].clientX;
        swipeY = e.touches[0].clientY;
      }, { passive: true });
      recordWrap.addEventListener('touchend', (e) => {
        if (swipeX == null || !state.record) return;
        const dx = e.changedTouches[0].clientX - swipeX;
        const dy = e.changedTouches[0].clientY - swipeY;
        swipeX = null;
        swipeY = null;
        if (Math.abs(dx) < 40 || Math.abs(dy) > Math.abs(dx)) return;
        navRecord(dx < 0 ? 1 : -1);
      }, { passive: true });
    }

    $('gallery-btn').addEventListener('click', () => openGallery('right'));
    $('gallery-back').addEventListener('click', () => showScreen('booth', 'left'));
    $('result-back').addEventListener('click', () => showScreen('booth', 'left'));
    $('about-btn').addEventListener('click', () => {
      screenBeforeAbout = currentScreen;
      showScreen('about', 'up');
    });
    $('about-back').addEventListener('click', () => showScreen(screenBeforeAbout, 'down'));
    document.querySelectorAll('[data-screen-link]').forEach((a) =>
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const target = a.dataset.screenLink;
        const from = currentScreen;
        const dir = DIRECTION_MAP[`${from},${target}`] || 'left';
        showScreen(target, dir);
      }),
    );

    muteBtn.addEventListener('click', () => {
      setMuted(!isMuted());
      refreshMute();
    });
    refreshMute();

    window.addEventListener('resize', resizeLive);
    window.addEventListener('resize', placeNav);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        resizeLive();
        updateThumbnails();
      });
    }

    // Suspend camera when the tab is hidden, recover when it comes back.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        suspendCamera();
      } else {
        recoverCamera();
      }
    });
    window.addEventListener('pagehide', suspendCamera);
    window.addEventListener('pageshow', () => {
      if (cameraWanted) setTimeout(() => recoverCamera(), 120);
    });

    buildDots();
  }

  init();
})();