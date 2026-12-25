/* ============================================================
 *  Christmas Star · custom interactive scene
 *  - Three.js particle tree (gold + emerald)
 *  - Upload your own photos (kept in this browser session)
 *  - Postcard lightbox, letter, wish star, snapshot, zen mode
 *  - Original lightweight chime (no copyrighted audio bundled)
 * ============================================================ */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  const TREE_HEIGHT = 8;
  const TREE_RADIUS = 2.9;
  const TREE_TIERS = 9;
  const TREE_COUNT_DESKTOP = 80000;
  const TREE_COUNT_MOBILE = 60000;
  const ORNAMENT_COUNT_DESKTOP = 1200;
  const ORNAMENT_COUNT_MOBILE = 800;
  const GARLAND_RATIO = 0.055;
  const MAX_PHOTOS = 24;

  const PHOTO_DATE = 'OUR MEMORY';
  const PHOTO_BACK_DATE = '2025.11.04';
  const POSTCARD_NOTE = '雪花会落，星光会亮，而我会一直在你身旁。';
  const WISH_KEY = 'xmas_wishes_v1';
  const PHOTO_DB_NAME = 'xmas-star-photos';
  const PHOTO_STORE = 'photos';

  const LYRICS = [
    '星光落满树梢，也落进想你的夜里。',
    '2025.11.04，我们的故事正式开场。',
    '谢谢你，让这个冬天有了值得期待的理由。',
    '愿往后的每个圣诞，都有你在身边。',
  ];

  const TREE_VERTEX_SHADER = `
    uniform float uTime;
    uniform float uMorph;
    uniform float uPixelRatio;
    uniform float uOpacity;
    attribute vec3 aGalaxy;
    attribute vec3 aColor;
    attribute float aSize;
    attribute float aPhase;
    attribute float aDelay;
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      float m = smoothstep(aDelay * 0.65, aDelay * 0.65 + 0.35, uMorph);
      vec3 p = mix(position, aGalaxy, m);
      p.x += sin(uTime * 0.35 + aPhase * 6.28318) * 0.06 * m;
      p.y += cos(uTime * 0.29 + aPhase * 6.28318) * 0.06 * m;
      p.z += sin(uTime * 0.32 + aPhase * 6.28318) * 0.06 * m;

      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;

      float twinkle = 0.55 + 0.45 * sin(uTime * (0.9 + aPhase * 1.8) + aPhase * 57.0);
      gl_PointSize = clamp(aSize * uPixelRatio * (420.0 / max(1.0, -mv.z)), 1.0, 64.0);

      vColor = aColor;
      vAlpha = twinkle * uOpacity;
    }
  `;

  const TREE_FRAGMENT_SHADER = `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float d = length(uv);
      if (d > 0.5) discard;

      float soft = smoothstep(0.5, 0.0, d);
      float core = pow(soft, 2.6);
      float cross = max(0.0, 1.0 - abs(uv.x) * 14.0) * max(0.0, 1.0 - abs(uv.y) * 2.2)
                  + max(0.0, 1.0 - abs(uv.y) * 14.0) * max(0.0, 1.0 - abs(uv.x) * 2.2);
      float a = clamp(core + cross * 0.22 * soft, 0.0, 1.0) * vAlpha;

      gl_FragColor = vec4(vColor, a);
    }
  `;

  const BOKEH_FRAGMENT_SHADER = `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float d = length(uv);
      if (d > 0.5) discard;

      float soft = smoothstep(0.5, 0.0, d);
      float a = pow(soft, 1.65) * vAlpha;
      gl_FragColor = vec4(vColor, a);
    }
  `;

  const STARFIELD_VERTEX_SHADER = `
    uniform float uTime;
    uniform float uPixelRatio;
    attribute vec3 aColor;
    attribute float aSize;
    attribute float aPhase;
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(aSize * uPixelRatio * (360.0 / max(1.0, -mv.z)), 1.0, 24.0);

      vColor = aColor;
      vAlpha = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (0.5 + aPhase) + aPhase * 40.0));
    }
  `;

  const STARFIELD_FRAGMENT_SHADER = `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float d = length(uv);
      if (d > 0.5) discard;

      float soft = smoothstep(0.5, 0.0, d);
      float a = pow(soft, 2.2) * vAlpha;
      gl_FragColor = vec4(vColor, a);
    }
  `;

  let appInstance = null;

  async function startChristmasApp(opts = {}) {
    if (appInstance) {
      if (typeof opts.onSceneReady === 'function') opts.onSceneReady();
      return;
    }

    const app = createApp();
    appInstance = app;

    try {
      await app.ready;
    } catch (err) {
      appInstance = null;
      app.dispose();
      throw err;
    }

    if (typeof opts.onSceneReady === 'function') opts.onSceneReady();
    app.begin();
  }

  window.startChristmasApp = startChristmasApp;

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function makeGlowTexture(THREE, size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.58, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function makeDotTexture(THREE, size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.32, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.68, 'rgba(255,255,255,0.2)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function makeStarTexture(THREE) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    glow.addColorStop(0, 'rgba(255,250,225,1)');
    glow.addColorStop(0.12, 'rgba(255,232,160,0.95)');
    glow.addColorStop(0.35, 'rgba(255,205,100,0.35)');
    glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(128, 128);
    ctx.beginPath();
    const points = 5;
    const outer = 96;
    const inner = 44;
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / points - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const lg = ctx.createRadialGradient(0, 0, 0, 0, 0, outer);
    lg.addColorStop(0, 'rgba(255,255,240,1)');
    lg.addColorStop(0.7, 'rgba(255,250,225,1)');
    lg.addColorStop(1, 'rgba(255,225,150,0.65)');
    ctx.fillStyle = lg;
    ctx.shadowColor = 'rgba(255,220,120,0.9)';
    ctx.shadowBlur = 28;
    ctx.fill();
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function writeGalaxyTarget(galaxies, i) {
    const gr = 4.2 + Math.random() * 5.8;
    const gtheta = Math.random() * Math.PI * 2;
    const gphi = Math.acos(2 * Math.random() - 1);
    const sinPhi = Math.sin(gphi);
    let gy = 4.4 + Math.cos(gphi) * gr * 0.75;
    if (gy < 0.2) gy = 0.2 + Math.random() * 1.2;
    galaxies[i * 3] = Math.sin(gphi) * Math.cos(gtheta) * gr * 1.15;
    galaxies[i * 3 + 1] = gy;
    galaxies[i * 3 + 2] = sinPhi * Math.sin(gtheta) * gr * 0.8;
  }

  function buildTreeGeometry(THREE) {
    const isMobile = window.innerWidth < 640;
    const count = isMobile ? TREE_COUNT_MOBILE : TREE_COUNT_DESKTOP;
    const garlandCount = Math.floor(count * GARLAND_RATIO);
    const positions = new Float32Array(count * 3);
    const galaxies = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const delays = new Float32Array(count);

    const palette = {
      greenDark: [0.14, 0.56, 0.30],
      greenMid: [0.22, 0.78, 0.42],
      greenBright: [0.38, 0.96, 0.58],
      gold: [1.0, 0.80, 0.38],
      warm: [1.0, 0.94, 0.75],
      red: [1.0, 0.22, 0.16],
      white: [1.0, 0.98, 0.92],
    };

    for (let i = 0; i < count; i++) {
      let t;
      let angle;
      let radius;
      let y;
      let color;
      let size;

      if (i < garlandCount) {
        // 两条金色波浪光带，沿着树的外缘盘旋
        const strand = i % 2;
        const half = Math.max(1, garlandCount / 2);
        const s = clamp((Math.floor(i / 2) + Math.random()) / half, 0, 1);
        const turns = strand === 0 ? 5.2 : 4.4;
        const phase = strand === 0 ? 0.5 : 2.4;

        t = 0.03 + s * 0.92;
        angle = phase + s * Math.PI * 2 * turns + (Math.random() - 0.5) * 0.06;
        const coneR = TREE_RADIUS * Math.pow(1 - t, 0.75);
        radius =
          coneR * 1.05 +
          0.02 +
          Math.sin(s * Math.PI * 2 * 5.5 + strand) * 0.08 +
          (Math.random() - 0.5) * 0.08;
        y =
          t * TREE_HEIGHT +
          Math.sin(s * Math.PI * 2 * 7 + phase) * 0.20 +
          (Math.random() - 0.5) * 0.06;

        const roll = Math.random();
        if (roll < 0.66) color = palette.gold;
        else if (roll < 0.91) color = palette.warm;
        else color = palette.white;

        size = 0.07 + Math.random() * 0.07;
        if (Math.random() < 0.07) size += 0.07;
      } else {
        t = 1 - Math.sqrt(1 - Math.random());
        const tierPos = t * TREE_TIERS;
        const frac = tierPos - Math.floor(tierPos);
        const coneR = TREE_RADIUS * Math.pow(1 - t, 0.75);
        const skirt = 0.70 + 0.30 * (1 - frac);
        const radial =
          Math.random() < 0.76
            ? 0.92 + Math.random() * 0.09
            : Math.sqrt(Math.random()) * 0.86;
        radius = coneR * skirt * radial;

        if (Math.random() < 0.66) {
          const branches = 14;
          const branch = Math.floor(Math.random() * branches);
          const tierIndex = Math.floor(tierPos);
          angle =
            branch * ((Math.PI * 2) / branches) +
            (tierIndex % 2 ? Math.PI / branches : 0) +
            (Math.random() - 0.5) * ((Math.PI * 2) / branches) * 0.55;
        } else {
          angle = Math.random() * Math.PI * 2;
        }

        y = t * TREE_HEIGHT + (Math.random() - 0.5) * 0.12;

        const roll = Math.random();
        if (roll < 0.18) color = palette.greenDark;
        else if (roll < 0.42) color = palette.greenMid;
        else if (roll < 0.56) color = palette.greenBright;
        else if (roll < 0.70) color = palette.gold;
        else if (roll < 0.88) color = palette.red;
        else if (roll < 0.97) color = palette.warm;
        else color = palette.white;

        if (color === palette.greenDark || color === palette.greenMid) {
          size = 0.034 + Math.random() * 0.040;
        } else if (color === palette.greenBright) {
          size = 0.040 + Math.random() * 0.045;
        } else if (color === palette.gold) {
          size = 0.050 + Math.random() * 0.055;
        } else if (color === palette.red) {
          size = 0.060 + Math.random() * 0.070;
        } else {
          size = 0.045 + Math.random() * 0.055;
        }

        // 每一层裙边附近再撒一些偏大的红色灯串
        if (frac < 0.26 && Math.random() < 0.28) {
          color = palette.red;
          size = 0.065 + Math.random() * 0.060;
        }

        // 少量较大的闪烁光球
        if (Math.random() < 0.012) {
          const pick = Math.random();
          if (pick < 0.45) color = palette.gold;
          else if (pick < 0.8) color = palette.red;
          else color = palette.warm;
          size = 0.12 + Math.random() * 0.10;
        }

        // 树顶的一小段尖塔，让星星有地方落下
        if (i >= count - 260) {
          t = 0.90 + Math.random() * 0.10;
          angle = Math.random() * Math.PI * 2;
          radius = TREE_RADIUS * Math.pow(1 - t, 0.75) * (0.24 + Math.random() * 0.56);
          y = t * TREE_HEIGHT;
          const spirePick = Math.random();
          if (spirePick < 0.45) color = palette.gold;
          else if (spirePick < 0.75) color = palette.warm;
          else color = palette.greenBright;
          size = 0.032 + Math.random() * 0.040;
        }
      }

      y = clamp(y, 0.02, TREE_HEIGHT + 0.06);

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      writeGalaxyTarget(galaxies, i);

      colors[i * 3] = color[0];
      colors[i * 3 + 1] = color[1];
      colors[i * 3 + 2] = color[2];

      sizes[i] = size;
      phases[i] = Math.random();
      delays[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aGalaxy', new THREE.BufferAttribute(galaxies, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aDelay', new THREE.BufferAttribute(delays, 1));
    return geometry;
  }

  function buildOrnamentGeometry(THREE) {
    const isMobile = window.innerWidth < 640;
    const count = isMobile ? ORNAMENT_COUNT_MOBILE : ORNAMENT_COUNT_DESKTOP;
    const positions = new Float32Array(count * 3);
    const galaxies = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const delays = new Float32Array(count);

    const palette = {
      gold: [1.0, 0.80, 0.38],
      warm: [1.0, 0.94, 0.75],
      red: [1.0, 0.22, 0.16],
      white: [1.0, 0.98, 0.92],
      green: [0.38, 0.96, 0.58],
    };

    for (let i = 0; i < count; i++) {
      const t = 1 - Math.sqrt(1 - Math.random());
      const tierPos = t * TREE_TIERS;
      const frac = tierPos - Math.floor(tierPos);
      const coneR = TREE_RADIUS * Math.pow(1 - t, 0.75);
      const skirt = 0.70 + 0.30 * (1 - frac);
      const angle = Math.random() * Math.PI * 2;
      const radius = coneR * skirt * (0.95 + Math.random() * 0.09);
      const y = clamp(t * TREE_HEIGHT + (Math.random() - 0.5) * 0.1, 0.15, TREE_HEIGHT - 0.05);

      let color;
      let size;

      if (i < 6) {
        // 几颗最大、最暖的金色光球
        color = palette.gold;
        size = 0.55 + Math.random() * 0.24;
      } else {
        const roll = Math.random();
        if (roll < 0.46) color = palette.red;
        else if (roll < 0.73) color = palette.gold;
        else if (roll < 0.87) color = palette.warm;
        else if (roll < 0.96) color = palette.white;
        else color = palette.green;

        const sizeRoll = Math.random();
        if (sizeRoll < 0.50) size = 0.045 + Math.random() * 0.055;
        else if (sizeRoll < 0.86) size = 0.095 + Math.random() * 0.085;
        else size = 0.18 + Math.random() * 0.14;
      }

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      writeGalaxyTarget(galaxies, i);

      colors[i * 3] = color[0];
      colors[i * 3 + 1] = color[1];
      colors[i * 3 + 2] = color[2];
      sizes[i] = size;
      phases[i] = Math.random();
      delays[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aGalaxy', new THREE.BufferAttribute(galaxies, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aDelay', new THREE.BufferAttribute(delays, 1));
    return geometry;
  }

  function buildStarfieldGeometry(THREE) {
    const count = 620;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 66;
      positions[i * 3 + 1] = -9 + Math.random() * 36;
      positions[i * 3 + 2] = -40 + Math.random() * 32;

      const roll = Math.random();
      if (roll < 0.62) {
        colors[i * 3] = 1.0;
        colors[i * 3 + 1] = 0.96;
        colors[i * 3 + 2] = 0.82;
      } else if (roll < 0.84) {
        colors[i * 3] = 1.0;
        colors[i * 3 + 1] = 0.8;
        colors[i * 3 + 2] = 0.42;
      } else {
        colors[i * 3] = 0.52;
        colors[i * 3 + 1] = 0.95;
        colors[i * 3 + 2] = 0.7;
      }

      sizes[i] = 0.08 + Math.random() * 0.2;
      phases[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    return geometry;
  }

  function createChime() {
    let audioCtx = null;
    let master = null;
    let timer = null;
    let playing = false;
    let bar = 0;

    // C - Am - F - G，轻柔的分解和弦
    const bars = [
      [261.63, 329.63, 392.0, 523.25],
      [220.0, 261.63, 329.63, 440.0],
      [174.61, 261.63, 349.23, 440.0],
      [196.0, 293.66, 392.0, 493.88],
    ];

    function init() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;

      audioCtx = new AC();
      master = audioCtx.createGain();
      master.gain.value = 0;
      master.connect(audioCtx.destination);

      const delay = audioCtx.createDelay(1.0);
      delay.delayTime.value = 0.38;
      const feedback = audioCtx.createGain();
      feedback.gain.value = 0.28;
      const wet = audioCtx.createGain();
      wet.gain.value = 0.3;
      const dry = audioCtx.createGain();
      dry.gain.value = 0.82;

      master.connect(dry);
      dry.connect(audioCtx.destination);
      master.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wet);
      wet.connect(audioCtx.destination);
      return true;
    }

    function playTone(freq, when, duration, level) {
      if (!audioCtx) return;

      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(level, when + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      osc.connect(g);
      g.connect(master);
      osc.start(when);
      osc.stop(when + duration + 0.06);

      const osc2 = audioCtx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = freq * 2;
      const g2 = audioCtx.createGain();
      g2.gain.setValueAtTime(0.0001, when);
      g2.gain.exponentialRampToValueAtTime(level * 0.16, when + 0.03);
      g2.gain.exponentialRampToValueAtTime(0.0001, when + duration * 0.7);
      osc2.connect(g2);
      g2.connect(master);
      osc2.start(when);
      osc2.stop(when + duration + 0.06);
    }

    function scheduleBar() {
      if (!playing || !audioCtx) return;
      const now = audioCtx.currentTime + 0.08;
      const chord = bars[bar % bars.length];
      const beat = 0.62;

      playTone(chord[0] / 2, now, 2.4, 0.022);
      for (let i = 0; i < chord.length; i++) {
        playTone(chord[i], now + i * beat, 1.9, 0.052);
      }
      playTone(chord[(bar + 2) % chord.length] * 2, now + 2.0, 1.6, 0.022);
      bar++;
      timer = setTimeout(scheduleBar, 2400);
    }

    async function toggle() {
      if (!audioCtx && !init()) return null;
      if (audioCtx.state === 'suspended') {
        try {
          await audioCtx.resume();
        } catch {
          // ignore
        }
      }

      playing = !playing;
      if (playing) {
        const now = audioCtx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(0.9, now, 0.12);
        bar = 0;
        scheduleBar();
      } else {
        const now = audioCtx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(0, now, 0.1);
        clearTimeout(timer);
        timer = null;
      }
      return playing;
    }

    return { toggle, isPlaying: () => playing };
  }

  function openPhotoDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const request = indexedDB.open(PHOTO_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(PHOTO_STORE)) {
          db.createObjectStore(PHOTO_STORE, { keyPath: 'id', autoIncrement: true });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
    });
  }

  async function getStoredPhotos() {
    try {
      const db = await openPhotoDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(PHOTO_STORE, 'readonly');
        const request = tx.objectStore(PHOTO_STORE).getAll();
        request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
        request.onerror = () => resolve([]);
        tx.oncomplete = () => db.close();
        tx.onabort = () => db.close();
      });
    } catch {
      return [];
    }
  }

  async function storePhoto(file) {
    try {
      const db = await openPhotoDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(PHOTO_STORE, 'readwrite');
        tx.objectStore(PHOTO_STORE).add({
          name: file.name || 'photo',
          blob: file,
          createdAt: Date.now(),
        });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error || new Error('IndexedDB write failed'));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error || new Error('IndexedDB write aborted'));
        };
      });
    } catch {
      // 浏览器禁用本地存储时，照片仅在当前页面会话内有效
    }
  }

  function createApp() {
    const THREE = window.THREE;
    if (!THREE) throw new Error('Three.js 还没有加载');

    const stage = $('webgl-stage');
    let renderer = null;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });

      const initialDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(initialDpr);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.setClearColor(0x010302, 1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const canvas = renderer.domElement;
      canvas.style.touchAction = 'none';
      stage.appendChild(canvas);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
        40,
        window.innerWidth / Math.max(1, window.innerHeight),
        0.1,
        200
      );

      // ---------- DOM refs ----------
      const el = {
        header: $('site-header'),
        corner: $('corner-actions'),
        explodeBar: $('explode-bar'),
        photoCounter: $('photo-counter'),
        autocruise: $('btn-autocruise'),
        cruiseIcon: $('cruise-icon'),
        cruiseLabel: $('cruise-label'),
        lyric: $('lyric-whisper'),
        hint: $('gesture-hint'),
        dock: $('hud-dock'),
        morph: $('btn-morph'),
        morphLabel: $('btn-morph-label'),
        upload: $('btn-upload'),
        fileInput: $('photo-file-input'),
        music: $('btn-music'),
        snapshot: $('btn-snapshot'),
        zen: $('btn-zen'),
        zenRestore: $('btn-zen-restore'),
        lightbox: $('lightbox'),
        lightboxImg: $('lightbox-img'),
        lightboxDate: $('lightbox-date'),
        lightboxTitle: $('lightbox-title'),
        lightboxSubtitle: $('lightbox-subtitle'),
        postcardInner: $('postcard-inner'),
        lightboxFront: $('lightbox-front'),
        lightboxBack: $('lightbox-back'),
        lightboxDots: $('lightbox-dots'),
        lightboxPrev: $('lightbox-prev'),
        lightboxNext: $('lightbox-next'),
        lightboxClose: $('lightbox-close'),
        postcardBackDate: $('postcard-back-date'),
        postcardNote: $('postcard-note'),
        letterBtn: $('btn-letter'),
        letterModal: $('letter-modal'),
        letterClose: $('letter-close'),
        wishBtn: $('btn-wish'),
        wishModal: $('wish-modal'),
        wishClose: $('wish-close'),
        wishForm: $('wish-form'),
        wishInput: $('wish-input'),
        wishList: $('wish-list'),
        toast: $('toast'),
      };

      // ---------- scene ----------
      const treeGroup = new THREE.Group();
      scene.add(treeGroup);

      const glowTexture = makeGlowTexture(THREE, 256);
      const dotTexture = makeDotTexture(THREE, 64);
      const starTexture = makeStarTexture(THREE);

      const treeGeometry = buildTreeGeometry(THREE);
      const treeMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uMorph: { value: 0 },
          uPixelRatio: { value: renderer.getPixelRatio() },
          uOpacity: { value: 0.84 },
        },
        vertexShader: TREE_VERTEX_SHADER,
        fragmentShader: TREE_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      });

      const treePoints = new THREE.Points(treeGeometry, treeMaterial);
      treePoints.frustumCulled = false;
      treePoints.renderOrder = 2;
      treeGroup.add(treePoints);

      const ornamentGeometry = buildOrnamentGeometry(THREE);
      const ornamentMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uMorph: { value: 0 },
          uPixelRatio: { value: renderer.getPixelRatio() },
          uOpacity: { value: 0.95 },
        },
        vertexShader: TREE_VERTEX_SHADER,
        fragmentShader: BOKEH_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      });

      const ornamentPoints = new THREE.Points(ornamentGeometry, ornamentMaterial);
      ornamentPoints.frustumCulled = false;
      ornamentPoints.renderOrder = 3;
      treeGroup.add(ornamentPoints);

      const starfieldGeometry = buildStarfieldGeometry(THREE);
      const starfieldMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: renderer.getPixelRatio() },
        },
        vertexShader: STARFIELD_VERTEX_SHADER,
        fragmentShader: STARFIELD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      });
      const starfield = new THREE.Points(starfieldGeometry, starfieldMaterial);
      starfield.frustumCulled = false;
      starfield.renderOrder = -4;
      scene.add(starfield);

      // 绿色光晕（左后方）
      const greenHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0x123a26,
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        })
      );
      greenHalo.position.set(0, 4.6, -5);
      greenHalo.scale.set(15, 15, 1);
      greenHalo.renderOrder = -3;
      scene.add(greenHalo);

      // 顶部星光的暖色光晕
      const starHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0xffc85a,
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        })
      );
      starHalo.position.set(0, TREE_HEIGHT + 0.25, -1.4);
      starHalo.scale.set(7.0, 7.0, 1);
      starHalo.renderOrder = -2;
      scene.add(starHalo);

      // 树顶星星
      const star = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: starTexture,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        })
      );
      star.position.set(0, TREE_HEIGHT + 0.32, 0);
      star.scale.set(1.35, 1.35, 1);
      star.renderOrder = 7;
      treeGroup.add(star);

      // 点击树体的隐藏碰撞体
      const hitCone = new THREE.Mesh(
        new THREE.ConeGeometry(TREE_RADIUS * 1.03, TREE_HEIGHT, 24, 1, true),
        new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          colorWrite: false,
          depthWrite: false,
          depthTest: false,
        })
      );
      hitCone.position.y = TREE_HEIGHT / 2;
      hitCone.renderOrder = -10;
      treeGroup.add(hitCone);

      // 飘雪
      const snowCount = window.innerWidth < 640 ? 240 : 360;
      const snowPositions = new Float32Array(snowCount * 3);
      const snowData = [];
      for (let i = 0; i < snowCount; i++) {
        snowPositions[i * 3] = (Math.random() - 0.5) * 24;
        snowPositions[i * 3 + 1] = Math.random() * 14;
        snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
        snowData.push({
          speed: 0.28 + Math.random() * 0.55,
          drift: 0.1 + Math.random() * 0.35,
          phase: Math.random() * Math.PI * 2,
        });
      }
      const snowGeometry = new THREE.BufferGeometry();
      snowGeometry.setAttribute(
        'position',
        new THREE.BufferAttribute(snowPositions, 3).setUsage(THREE.DynamicDrawUsage)
      );
      const snowMaterial = new THREE.PointsMaterial({
        size: 0.075,
        map: dotTexture,
        color: 0xfff7e6,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      });
      snowMaterial.toneMapped = false;
      const snow = new THREE.Points(snowGeometry, snowMaterial);
      snow.frustumCulled = false;
      snow.renderOrder = 5;
      scene.add(snow);

      // ---------- state ----------
      const view = {
        baseDist: 17,
        zoom: 1,
        camY: 5.1,
        targetY: 4.7,
      };
      const computeBaseDistance = () => {
        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const fitHeight = 10.0 / (2 * tan);
        const fitWidth = 6.2 / (2 * tan * Math.max(aspect, 0.2));
        return Math.max(fitHeight, fitWidth);
      };
      view.baseDist = computeBaseDistance();
      camera.position.set(0, view.camY, view.baseDist);
      camera.lookAt(0, view.targetY, 0);

      const photos = [];
      const flyers = [];
      const visited = new Set();
      const raycaster = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      let currentPhoto = 0;
      let morph = 0;
      let morphTarget = 0;
      let scatterTarget = 0;
      let autoCruise = false;
      let elapsed = 0;
      let lastFrame = performance.now();
      let lyricIndex = 0;
      let lyricTimer = null;
      let toastTimer = null;
      let hintTimer = null;
      let wishes = [];

      // ---------- helpers ----------
      function showToast(message, duration = 2600) {
        if (!el.toast) return;
        el.toast.textContent = message;
        el.toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.toast.classList.remove('show'), duration);
      }

      function updateCounter() {
        if (el.explodeBar) el.explodeBar.classList.toggle('hidden', photos.length === 0);
        if (!el.photoCounter) return;
        if (!photos.length) {
          el.photoCounter.classList.add('hidden');
          el.photoCounter.textContent = '00 / 00';
          return;
        }
        el.photoCounter.classList.remove('hidden');
        const idx = clamp(currentPhoto, 0, photos.length - 1);
        el.photoCounter.textContent =
          String(idx + 1).padStart(2, '0') + ' / ' + String(photos.length).padStart(2, '0');
      }

      function layoutPhotos() {
        const n = photos.length;
        for (let i = 0; i < n; i++) {
          const p = photos[i];
          const t = n === 1 ? 0.46 : 0.14 + (i / (n - 1)) * 0.68;
          const angle = 0.55 + i * 2.399963229728653;
          const radius = TREE_RADIUS * Math.pow(1 - t, 0.75) * 1.03 + 0.28;
          const y = 0.78 + t * (TREE_HEIGHT - 1.25);
          p.sprite.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
          p.sprite.userData.photoIndex = i;
          p.sprite.userData.baseY = y;
          p.sprite.material.rotation = Math.sin((i + 1) * 12.9898) * 0.06;
        }
      }

      function createPhotoSprite(THREE, built) {
        const aspect = built.width / built.height;
        let sw;
        let sh;
        if (aspect >= 1) {
          sw = 0.78;
          sh = sw / aspect;
        } else {
          sh = 0.72;
          sw = sh * aspect;
        }

        const material = new THREE.SpriteMaterial({
          map: built.texture,
          transparent: true,
          depthWrite: false,
          depthTest: true,
          toneMapped: false,
        });
        const sprite = new THREE.Sprite(material);
        sprite.scale.set(sw, sh, 1);
        sprite.renderOrder = 4;
        treeGroup.add(sprite);
        return sprite;
      }

      function buildPhotoTexture(THREE, img) {
        const MAX_EDGE = 720;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) throw new Error('图片尺寸无效');

        const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));

        const pad = Math.max(7, Math.round(Math.min(w, h) * 0.022));
        const cw = w + pad * 2;
        const ch = h + pad * 2;

        const photoCanvas = document.createElement('canvas');
        photoCanvas.width = cw;
        photoCanvas.height = ch;
        const ctx = photoCanvas.getContext('2d');
        const radius = Math.max(9, Math.round(Math.min(cw, ch) * 0.035));

        ctx.clearRect(0, 0, cw, ch);
        roundRectPath(ctx, 2, 2, cw - 4, ch - 4, radius);
        ctx.fillStyle = 'rgba(12, 25, 14, 0.96)';
        ctx.fill();
        ctx.lineWidth = Math.max(2, Math.round(cw * 0.005));
        ctx.strokeStyle = 'rgba(214, 176, 86, 0.95)';
        ctx.stroke();

        ctx.save();
        roundRectPath(ctx, pad, pad, w, h, Math.max(8, radius - 4));
        ctx.clip();
        ctx.drawImage(img, pad, pad, w, h);
        ctx.restore();

        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(255, 230, 153, 0.35)';
        roundRectPath(ctx, pad, pad, w, h, Math.max(8, radius - 4));
        ctx.stroke();

        const texture = new THREE.CanvasTexture(photoCanvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        texture.needsUpdate = true;
        return { texture, width: cw, height: ch };
      }

      function loadImageBlob(blob) {
        return new Promise((resolve, reject) => {
          const url = URL.createObjectURL(blob);
          const img = new Image();
          img.onload = () => resolve({ img, url });
          img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('图片解码失败'));
          };
          img.src = url;
        });
      }

      function loadImageFile(file) {
        return loadImageBlob(file);
      }

      function renderDots() {
        if (!el.lightboxDots) return;
        el.lightboxDots.replaceChildren();
        photos.forEach((_, i) => {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className =
            'dot-star' +
            (i === currentPhoto ? ' active' : '') +
            (visited.has(i) ? ' seen' : '');
          dot.textContent = '★';
          dot.setAttribute('aria-label', '查看第 ' + (i + 1) + ' 张照片');
          if (i === currentPhoto) dot.setAttribute('aria-current', 'true');
          dot.addEventListener('click', () => showPhoto(i));
          el.lightboxDots.appendChild(dot);
        });
      }

      function showPhoto(index) {
        if (!photos.length) return;
        const n = photos.length;
        currentPhoto = ((index % n) + n) % n;
        const photo = photos[currentPhoto];

        if (el.lightboxImg) {
          el.lightboxImg.src = photo.url;
          el.lightboxImg.alt = photo.name ? photo.name + ' · 我们的回忆' : '我们的回忆';
        }
        if (el.lightboxDate) el.lightboxDate.textContent = PHOTO_DATE;
        if (el.lightboxTitle) el.lightboxTitle.textContent = '我们的回忆';
        if (el.lightboxSubtitle) {
          el.lightboxSubtitle.textContent =
            '第 ' + (currentPhoto + 1) + ' 张 · 共 ' + n + ' 张';
        }
        if (el.postcardBackDate) el.postcardBackDate.textContent = PHOTO_BACK_DATE;
        if (el.postcardNote) el.postcardNote.textContent = POSTCARD_NOTE;
        if (el.postcardInner) el.postcardInner.classList.remove('flipped');

        visited.add(currentPhoto);
        renderDots();
        updateCounter();

        if (el.lightboxDots) el.lightboxDots.classList.toggle('hidden', n <= 1);
        if (el.lightboxPrev) el.lightboxPrev.classList.toggle('hidden', n <= 1);
        if (el.lightboxNext) el.lightboxNext.classList.toggle('hidden', n <= 1);
        if (el.lightbox) el.lightbox.classList.remove('hidden');
      }

      function closeLightbox() {
        if (el.lightbox) el.lightbox.classList.add('hidden');
        if (el.postcardInner) el.postcardInner.classList.remove('flipped');
      }

      function openLetter() {
        if (el.letterModal) el.letterModal.classList.remove('hidden');
        if (el.letterBtn) el.letterBtn.classList.remove('unread');
      }

      function openWish() {
        if (el.wishModal) el.wishModal.classList.remove('hidden');
        el.wishInput?.focus();
      }

      function enterZen() {
        document.body.classList.add('zen-mode');
        if (el.zenRestore) el.zenRestore.classList.remove('hidden');
      }

      function exitZen() {
        document.body.classList.remove('zen-mode');
        if (el.zenRestore) el.zenRestore.classList.add('hidden');
      }

      function setScatterTarget(value) {
        scatterTarget = value;
        if (el.morph) el.morph.classList.toggle('active', value === 1);
        if (el.morphLabel) {
          el.morphLabel.textContent = value === 1 ? '聚拢圣诞树' : '绽放星海';
          el.morphLabel.setAttribute('data-short', value === 1 ? '聚拢' : '绽放');
        }
      }

      function toggleScatter() {
        setScatterTarget(scatterTarget === 1 ? 0 : 1);
      }

      // ---------- wishes ----------
      function loadWishes() {
        try {
          const raw = localStorage.getItem(WISH_KEY);
          const arr = raw ? JSON.parse(raw) : [];
          if (Array.isArray(arr)) {
            wishes = arr.filter((x) => typeof x === 'string').slice(-20);
          }
        } catch {
          wishes = [];
        }
        renderWishes();
      }

      function saveWishes() {
        try {
          localStorage.setItem(WISH_KEY, JSON.stringify(wishes));
        } catch {
          // ignore
        }
      }

      function renderWishes() {
        if (!el.wishList) return;
        el.wishList.replaceChildren();
        wishes.forEach((wish) => {
          const li = document.createElement('li');
          li.textContent = wish;
          el.wishList.appendChild(li);
        });
      }

      function spawnWishStar() {
        const material = new THREE.SpriteMaterial({
          map: starTexture,
          color: 0xffd77a,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        });
        const sprite = new THREE.Sprite(material);
        const x = (Math.random() - 0.5) * 2.2;
        sprite.position.set(x, 1.2, 1.5);
        sprite.scale.set(0.45, 0.45, 1);
        sprite.renderOrder = 9;
        scene.add(sprite);
        flyers.push({
          sprite,
          age: 0,
          life: 2.6,
          x,
          startY: 1.2,
        });
      }

      function updateFlyers(dt) {
        for (let i = flyers.length - 1; i >= 0; i--) {
          const f = flyers[i];
          f.age += dt;
          const p = Math.min(1, f.age / f.life);
          f.sprite.position.y = f.startY + p * (TREE_HEIGHT + 0.55);
          f.sprite.position.x = f.x + Math.sin(p * 6 + f.x * 3) * 0.22 * (1 - p * 0.5);
          const pulse = 1 + Math.sin(p * Math.PI) * 0.55;
          f.sprite.scale.set(0.45 * pulse, 0.45 * pulse, 1);
          f.sprite.material.opacity = Math.sin(Math.min(1, p) * Math.PI) * 0.95;

          if (p >= 1) {
            scene.remove(f.sprite);
            f.sprite.material.dispose();
            flyers.splice(i, 1);
          }
        }
      }

      // ---------- photos ----------
      async function handleFiles(fileList) {
        const files = Array.from(fileList || []);
        if (!files.length) return;

        const available = MAX_PHOTOS - photos.length;
        if (available <= 0) {
          showToast('照片已经挂满啦，最多 ' + MAX_PHOTOS + ' 张');
          return;
        }

        const list = files.slice(0, available);
        let added = 0;
        let failed = 0;

        for (const file of list) {
          if (!file || (file.type && !file.type.startsWith('image/'))) {
            failed++;
            continue;
          }

          let url = '';
          try {
            const loaded = await loadImageFile(file);
            url = loaded.url;
            const built = buildPhotoTexture(THREE, loaded.img);
            const sprite = createPhotoSprite(THREE, built);
            photos.push({
              url,
              name: file.name || '',
              texture: built.texture,
              sprite,
            });
            // 先挂到树上，本地保存放到后台，避免存储慢时照片迟迟不出现
            storePhoto(file);
            added++;
          } catch (err) {
            if (url) URL.revokeObjectURL(url);
            failed++;
            console.warn('[Christmas App] 照片添加失败：', err);
          }
        }

        if (added) {
          layoutPhotos();
          currentPhoto = 0;
          updateCounter();
          showToast('已挂上 ' + added + ' 张照片，点击树上的照片可以放大');
        } else {
          showToast(failed ? '这些文件里没有可用的图片' : '没有选择照片');
        }

        if (files.length > available) {
          showToast('最多保留 ' + MAX_PHOTOS + ' 张照片，多余的照片已忽略');
        }
      }

      let restoringPhotos = null;

      function restoreStoredPhotos() {
        if (restoringPhotos) return restoringPhotos;
        restoringPhotos = (async () => {
          const stored = await getStoredPhotos();
          if (!stored.length) return;

          let restored = 0;
          for (const entry of stored) {
            if (photos.length >= MAX_PHOTOS) break;
            if (!entry || !entry.blob) continue;

            let url = '';
            try {
              const loaded = await loadImageBlob(entry.blob);
              url = loaded.url;
              const built = buildPhotoTexture(THREE, loaded.img);
              const sprite = createPhotoSprite(THREE, built);
              photos.push({
                url,
                name: entry.name || '',
                texture: built.texture,
                sprite,
              });
              restored++;
            } catch (err) {
              if (url) URL.revokeObjectURL(url);
              console.warn('[Christmas App] 恢复照片失败：', err);
            }
          }

          if (restored) {
            layoutPhotos();
            currentPhoto = 0;
            updateCounter();
          }
        })();
        return restoringPhotos;
      }

      // ---------- music ----------
      const chime = createChime();
      el.music?.addEventListener('click', async () => {
        const state = await chime.toggle();
        if (state === null) {
          showToast('当前浏览器不支持音频播放');
          return;
        }
        el.music.classList.toggle('playing', state);
        el.music.setAttribute('aria-pressed', String(state));
      });

      // ---------- lyrics ----------
      function startLyrics() {
        if (!el.lyric) return;
        el.lyric.classList.remove('hidden');
        el.lyric.textContent = LYRICS[0];
        requestAnimationFrame(() => el.lyric.classList.add('show'));

        lyricTimer = setInterval(() => {
          el.lyric.classList.remove('show');
          setTimeout(() => {
            lyricIndex = (lyricIndex + 1) % LYRICS.length;
            el.lyric.textContent = LYRICS[lyricIndex];
            el.lyric.classList.add('show');
          }, 600);
        }, 6200);
      }

      // ---------- snapshot ----------
      function takeSnapshot() {
        renderer.render(scene, camera);

        const outW = 1600;
        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        const outH = clamp(Math.round(outW / aspect), 720, 3200);

        const out = document.createElement('canvas');
        out.width = outW;
        out.height = outH;
        const ctx = out.getContext('2d');

        const bg = ctx.createRadialGradient(
          outW / 2,
          outH * 0.42,
          0,
          outW / 2,
          outH * 0.42,
          Math.max(outW, outH) * 0.72
        );
        bg.addColorStop(0, '#0b251b');
        bg.addColorStop(0.55, '#04120d');
        bg.addColorStop(1, '#020806');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, outW, outH);

        ctx.drawImage(renderer.domElement, 0, 0, outW, outH);

        // 细金边
        ctx.strokeStyle = 'rgba(226, 184, 87, 0.4)';
        ctx.lineWidth = 2;
        ctx.strokeRect(28, 28, outW - 56, outH - 56);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const titleSize = Math.round(outW * 0.046);
        ctx.font = 'italic ' + titleSize + 'px Georgia, "Times New Roman", serif';
        const titleGrad = ctx.createLinearGradient(0, outH * 0.04, 0, outH * 0.12);
        titleGrad.addColorStop(0, '#fff8df');
        titleGrad.addColorStop(0.58, '#f0cb6e');
        titleGrad.addColorStop(1, '#c99738');
        ctx.fillStyle = titleGrad;
        ctx.shadowColor = 'rgba(240, 203, 110, 0.35)';
        ctx.shadowBlur = 22;
        ctx.fillText('Merry Christmas', outW / 2, outH * 0.06);
        ctx.shadowBlur = 0;

        ctx.font =
          '600 ' +
          Math.round(outW * 0.016) +
          'px -apple-system, "Microsoft YaHei", "PingFang SC", sans-serif';
        ctx.fillStyle = 'rgba(251, 244, 228, 0.58)';
        ctx.fillText('SINCE 2025.11.04', outW / 2, outH * 0.108);

        ctx.font =
          'italic ' + Math.round(outW * 0.02) + 'px Georgia, "Times New Roman", serif';
        ctx.fillStyle = 'rgba(240, 203, 110, 0.7)';
        ctx.fillText('Christmas Star · 2025', outW / 2, outH * 0.945);

        out.toBlob(
          (blob) => {
            if (!blob) {
              showToast('留念图生成失败，请重试');
              return;
            }
            const a = document.createElement('a');
            const url = URL.createObjectURL(blob);
            a.href = url;
            a.download = 'MerryChristmas-2025.11.04.png';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
            showToast('星夜留念已保存');
          },
          'image/png'
        );
      }

      // ---------- pointer / camera ----------
      const pointers = new Map();
      let primaryId = null;
      let dragging = false;
      let dragMoved = false;
      let wasPinch = false;
      let downX = 0;
      let downY = 0;
      let lastX = 0;
      let lastY = 0;
      let pinchStartDist = 1;
      let pinchStartZoom = 1;
      let lastTapAt = 0;

      function pointerPair() {
        const values = Array.from(pointers.values());
        return [values[0], values[1]];
      }

      function onPointerDown(e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (pointers.size === 1) {
          primaryId = e.pointerId;
          dragging = true;
          dragMoved = false;
          wasPinch = false;
          downX = e.clientX;
          downY = e.clientY;
          lastX = e.clientX;
          lastY = e.clientY;
        } else if (pointers.size === 2) {
          const [a, b] = pointerPair();
          pinchStartDist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
          pinchStartZoom = view.zoom;
          dragging = false;
          wasPinch = true;
          dragMoved = true;
        }
      }

      function onPointerMove(e) {
        if (!pointers.has(e.pointerId)) return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (pointers.size === 2) {
          const [a, b] = pointerPair();
          const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
          view.zoom = clamp(pinchStartZoom * (pinchStartDist / dist), 0.62, 1.65);
          return;
        }

        if (!dragging || e.pointerId !== primaryId) return;

        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) {
          dragMoved = true;
        }

        treeGroup.rotation.y += dx * 0.006;
        view.camY = clamp(view.camY - dy * 0.012, 3.2, 7.0);
      }

      function raycastAt(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

        scene.updateMatrixWorld(true);
        raycaster.setFromCamera(ndc, camera);

        const sprites = photos.map((p) => p.sprite);
        if (sprites.length) {
          const photoHits = raycaster.intersectObjects(sprites, false);
          if (photoHits.length) {
            const hit = photoHits[0].object;
            showPhoto(Number(hit.userData.photoIndex) || 0);
            return;
          }
        }

        if (scatterTarget === 1) {
          setScatterTarget(0);
          return;
        }

        const treeHits = raycaster.intersectObject(hitCone, false);
        if (treeHits.length) toggleScatter();
      }

      function onPointerUp(e) {
        if (!pointers.has(e.pointerId)) return;
        const wasPrimary = e.pointerId === primaryId && pointers.size === 1;
        pointers.delete(e.pointerId);

        if (pointers.size < 2) {
          if (pointers.size === 1) {
            const remaining = Array.from(pointers.values())[0];
            lastX = remaining.x;
            lastY = remaining.y;
          }
          dragging = false;
        }

        if (wasPrimary) {
          primaryId = null;
          if (!dragMoved && !wasPinch) {
            const now = performance.now();
            if (now - lastTapAt > 250) raycastAt(e.clientX, e.clientY);
            lastTapAt = now;
          }
        }

        if (pointers.size === 0) {
          wasPinch = false;
          dragMoved = false;
          dragging = false;
          primaryId = null;
        }
      }

      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      canvas.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          view.zoom = clamp(view.zoom + e.deltaY * 0.0009, 0.62, 1.65);
        },
        { passive: false }
      );
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      // ---------- UI events ----------
      el.morph?.addEventListener('click', toggleScatter);

      el.upload?.addEventListener('click', () => el.fileInput?.click());
      el.fileInput?.addEventListener('change', (e) => {
        const files = Array.from(el.fileInput.files || []);
        el.fileInput.value = '';
        handleFiles(files);
      });

      el.snapshot?.addEventListener('click', takeSnapshot);

      el.zen?.addEventListener('click', enterZen);
      el.zenRestore?.addEventListener('click', exitZen);

      el.autocruise?.addEventListener('click', () => {
        autoCruise = !autoCruise;
        el.autocruise.classList.toggle('active', autoCruise);
        el.autocruise.setAttribute('aria-pressed', String(autoCruise));
        if (el.cruiseIcon) el.cruiseIcon.textContent = autoCruise ? '⏸' : '▶';
        if (el.cruiseLabel) el.cruiseLabel.textContent = autoCruise ? '漫游中' : '自动漫游';
      });

      el.letterBtn?.addEventListener('click', openLetter);
      el.letterClose?.addEventListener('click', () => el.letterModal?.classList.add('hidden'));
      el.letterModal?.addEventListener('click', (e) => {
        if (e.target === el.letterModal) el.letterModal.classList.add('hidden');
      });

      el.wishBtn?.addEventListener('click', openWish);
      el.wishClose?.addEventListener('click', () => el.wishModal?.classList.add('hidden'));
      el.wishModal?.addEventListener('click', (e) => {
        if (e.target === el.wishModal) el.wishModal.classList.add('hidden');
      });
      el.wishForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = (el.wishInput?.value || '').trim();
        if (!text) return;
        wishes.push(text);
        if (wishes.length > 20) wishes = wishes.slice(wishes.length - 20);
        saveWishes();
        renderWishes();
        el.wishInput.value = '';
        spawnWishStar();
        showToast('心愿星已经飞上圣诞树');
      });

      el.lightboxPrev?.addEventListener('click', () => showPhoto(currentPhoto - 1));
      el.lightboxNext?.addEventListener('click', () => showPhoto(currentPhoto + 1));
      el.lightboxClose?.addEventListener('click', closeLightbox);
      el.lightbox?.addEventListener('click', (e) => {
        if (e.target === el.lightbox) closeLightbox();
      });

      const flipCard = (e) => {
        if (e.target && e.target.closest && e.target.closest('.lightbox-nav, .lightbox-close')) {
          return;
        }
        el.postcardInner?.classList.toggle('flipped');
      };
      el.lightboxFront?.addEventListener('click', flipCard);
      el.lightboxBack?.addEventListener('click', flipCard);

      window.addEventListener('keydown', (e) => {
        const lightboxOpen = el.lightbox && !el.lightbox.classList.contains('hidden');
        const letterOpen = el.letterModal && !el.letterModal.classList.contains('hidden');
        const wishOpen = el.wishModal && !el.wishModal.classList.contains('hidden');

        if (lightboxOpen) {
          if (e.key === 'Escape') {
            closeLightbox();
            e.preventDefault();
          } else if (e.key === 'ArrowLeft') {
            showPhoto(currentPhoto - 1);
            e.preventDefault();
          } else if (e.key === 'ArrowRight') {
            showPhoto(currentPhoto + 1);
            e.preventDefault();
          }
          return;
        }

        if (e.key === 'Escape') {
          if (letterOpen) {
            el.letterModal.classList.add('hidden');
            e.preventDefault();
          } else if (wishOpen) {
            el.wishModal.classList.add('hidden');
            e.preventDefault();
          } else if (document.body.classList.contains('zen-mode')) {
            exitZen();
            e.preventDefault();
          }
        }
      });

      // ---------- resize ----------
      function onResize() {
        const w = window.innerWidth;
        const h = Math.max(1, window.innerHeight);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        view.baseDist = computeBaseDistance();
        treeMaterial.uniforms.uPixelRatio.value = dpr;
        ornamentMaterial.uniforms.uPixelRatio.value = dpr;
        starfieldMaterial.uniforms.uPixelRatio.value = dpr;
      }
      window.addEventListener('resize', onResize);

      // ---------- reveal / animation ----------
      loadWishes();

      function revealUI() {
        stage.classList.add('visible');
        if (el.header) {
          el.header.classList.remove('hidden');
          requestAnimationFrame(() => el.header.classList.add('visible'));
        }
        el.corner?.classList.remove('hidden');
        if (el.explodeBar) el.explodeBar.classList.toggle('hidden', photos.length === 0);
        el.dock?.classList.remove('hidden');
        el.hint?.classList.remove('hidden');
        if (!photos.length) el.photoCounter?.classList.add('hidden');
      }

      function updateSnow(dt, time) {
        const pos = snowGeometry.attributes.position.array;
        for (let i = 0; i < snowCount; i++) {
          const d = snowData[i];
          pos[i * 3 + 1] -= d.speed * dt;
          pos[i * 3] += Math.sin(time * 0.7 + d.phase) * d.drift * dt;
          if (pos[i * 3 + 1] < -0.8) {
            pos[i * 3 + 1] = 14;
            pos[i * 3] = (Math.random() - 0.5) * 24;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 14;
          }
        }
        snowGeometry.attributes.position.needsUpdate = true;
      }

      let firstFrame = true;
      let stopped = false;
      let resolveReady;
      let rejectReady;
      const ready = new Promise((resolve, reject) => {
        resolveReady = resolve;
        rejectReady = reject;
      });

      function animate(now) {
        if (stopped) return;
        requestAnimationFrame(animate);

        try {
          const dt = clamp((now - lastFrame) / 1000, 0, 0.05);
          lastFrame = now;
          elapsed = now / 1000;

          // 树自转 + 自动漫游
          if (!dragging) {
            treeGroup.rotation.y += (autoCruise ? 0.28 : 0.055) * dt;
          }

          // 树 ↔ 星海
          morph += (scatterTarget - morph) * Math.min(1, dt * 3.2);
          if (Math.abs(scatterTarget - morph) < 0.0005) morph = scatterTarget;

          treeMaterial.uniforms.uTime.value = elapsed;
          treeMaterial.uniforms.uMorph.value = morph;
          treeMaterial.uniforms.uOpacity.value = 0.84;
          ornamentMaterial.uniforms.uTime.value = elapsed;
          ornamentMaterial.uniforms.uMorph.value = morph;
          ornamentMaterial.uniforms.uOpacity.value = 0.95;
          starfieldMaterial.uniforms.uTime.value = elapsed;

          const pulse = 1 + Math.sin(elapsed * 1.6) * 0.055;
          const starFade = 1 - morph * 0.7;
          star.scale.set(1.35 * pulse * (1 - morph * 0.2), 1.35 * pulse * (1 - morph * 0.2), 1);
          star.material.opacity = starFade;
          starHalo.material.opacity = 0.32 * (1 - morph * 0.55);
          greenHalo.material.opacity = 0.18 * (1 - morph * 0.35);

          // 照片轻微漂浮
          for (let i = 0; i < photos.length; i++) {
            const p = photos[i];
            p.sprite.position.y =
              (p.sprite.userData.baseY || 0) + Math.sin(elapsed * 0.9 + i * 1.7) * 0.045;
          }

          // 相机平滑
          const targetZ = view.baseDist * view.zoom;
          camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 7);
          camera.position.y += (view.camY - camera.position.y) * Math.min(1, dt * 7);
          camera.lookAt(0, view.targetY, 0);

          updateSnow(dt, elapsed);
          updateFlyers(dt);

          renderer.render(scene, camera);

          if (firstFrame) {
            firstFrame = false;
            revealUI();
            resolveReady();
          }
        } catch (err) {
          if (firstFrame) {
            firstFrame = false;
            stopped = true;
            rejectReady(err);
          } else {
            console.error('[Christmas App] 渲染异常：', err);
          }
        }
      }

      requestAnimationFrame(animate);

      function begin() {
        startLyrics();

        restoreStoredPhotos().catch((err) => {
          console.warn('[Christmas App] 恢复照片失败：', err);
        });

        hintTimer = setTimeout(() => {
          if (!el.hint || el.hint.classList.contains('hidden')) return;
          el.hint.style.opacity = '0';
          setTimeout(() => el.hint.classList.add('hidden'), 500);
        }, 12000);
      }

      function dispose() {
        stopped = true;
        clearInterval(lyricTimer);
        clearTimeout(hintTimer);
        clearTimeout(toastTimer);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        renderer.dispose();
        stage.replaceChildren();
      }

      return { ready, begin, dispose };
    } catch (err) {
      stage.replaceChildren();
      if (renderer) {
        try {
          renderer.dispose();
        } catch {
          // ignore
        }
      }
      throw err;
    }
  }
})();
