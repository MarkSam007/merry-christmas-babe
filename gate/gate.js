(function () {
  'use strict';

  /* ============================================================
   *  口令设置：修改下面这一行的 8 位数字即可
   * ============================================================ */
  const PASSCODE = '20251104';

  const gateCanvas = document.getElementById('gate-canvas');
  const trailCanvas = document.getElementById('trail-canvas');
  const gateOverlay = document.getElementById('gate-overlay');
  const gateCard = document.getElementById('gate-card');
  const gateForm = document.getElementById('gate-form');
  const passcodeInput = document.getElementById('passcode-input');
  const toggleEyeBtn = document.getElementById('toggle-eye');
  const gateSubmitBtn = document.getElementById('gate-submit');
  const gateError = document.getElementById('gate-error');

  let ambientRunning = true;
  const ctx = gateCanvas.getContext('2d');
  const stars = [];
  let meteorState = null;
  let busy = false;
  let appLaunched = false;
  let appLoading = null;

  function resizeGateCanvas() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    gateCanvas.width = w > 10 ? w : 1280;
    gateCanvas.height = h > 10 ? h : 720;
    trailCanvas.width = gateCanvas.width;
    trailCanvas.height = gateCanvas.height;
  }

  function initAmbientStars() {
    resizeGateCanvas();
    stars.length = 0;
    for (let i = 0; i < 85; i++) {
      stars.push({
        x: Math.random() * gateCanvas.width,
        y: Math.random() * gateCanvas.height,
        r: Math.random() * 1.9 + 0.5,
        vy: Math.random() * 0.35 + 0.12,
        vx: (Math.random() - 0.5) * 0.18,
        phase: Math.random() * Math.PI * 2,
        gold: Math.random() > 0.28,
      });
    }
  }

  function drawAmbientStars(now) {
    if (!ambientRunning) return;
    if (gateCanvas.width < 10) resizeGateCanvas();

    const w = gateCanvas.width;
    const h = gateCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const t = now * 0.0014;
    for (const s of stars) {
      s.y += s.vy;
      s.x += s.vx + Math.sin(t + s.phase) * 0.12;
      if (s.y > h + 6) {
        s.y = -6;
        s.x = Math.random() * w;
      }
      if (s.x < -6) s.x = w + 6;
      if (s.x > w + 6) s.x = -6;

      const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.4 + s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.gold
        ? `rgba(255, 223, 132, ${alpha.toFixed(3)})`
        : `rgba(110, 219, 165, ${(alpha * 0.72).toFixed(3)})`;
      ctx.fill();
    }

    if (meteorState) {
      const p = Math.min(1, (now - meteorState.start) / meteorState.duration);
      const ease = 1 - Math.pow(1 - p, 2.2);
      const sx = w * 0.12;
      const sy = h * 0.14;
      const ex = w * 0.5;
      const ey = h * 0.23;

      const cx = sx + (ex - sx) * ease;
      const cy = sy + (ey - sy) * ease - Math.sin(ease * Math.PI) * (h * 0.12);

      const prevEase = Math.max(0, ease - 0.16);
      const tx = sx + (ex - sx) * prevEase;
      const ty = sy + (ey - sy) * prevEase - Math.sin(prevEase * Math.PI) * (h * 0.12);

      const grad = ctx.createLinearGradient(tx, ty, cx, cy);
      grad.addColorStop(0, 'rgba(255, 228, 140, 0)');
      grad.addColorStop(1, `rgba(255, 245, 200, ${(1 - p * 0.35).toFixed(2)})`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 4.5 * (1 - p * 0.4), 0, Math.PI * 2);
      ctx.fillStyle = '#fff9df';
      ctx.fill();

      if (p > 0.72) {
        const burstP = (p - 0.72) / 0.28;
        const rad = burstP * 75;
        const rg = ctx.createRadialGradient(ex, ey, 0, ex, ey, rad);
        rg.addColorStop(0, `rgba(255, 240, 180, ${(0.75 * (1 - burstP)).toFixed(2)})`);
        rg.addColorStop(1, 'rgba(255, 220, 120, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(ex, ey, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p >= 1) {
        meteorState = null;
      }
    }

    requestAnimationFrame(drawAmbientStars);
  }

  // Golden pointer stardust trail (runs rAF ONLY while sparkles are active)
  const trailCtx = trailCanvas.getContext('2d');
  const sparkles = [];
  let lastTrailAt = 0;
  let trailRunning = false;

  function spawnSparkles(x, y, count = 2) {
    for (let i = 0; i < count; i++) {
      sparkles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 0.7,
        vy: Math.random() * 0.6 + 0.15,
        r: Math.random() * 1.8 + 0.9,
        life: 1.0,
        decay: 0.026 + Math.random() * 0.018,
      });
    }
    if (sparkles.length > 70) {
      sparkles.splice(0, sparkles.length - 70);
    }
    if (!trailRunning) {
      trailRunning = true;
      requestAnimationFrame(drawTrail);
    }
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      const now = performance.now();
      if (now - lastTrailAt < 26) return;
      lastTrailAt = now;
      spawnSparkles(e.clientX, e.clientY, 2);
    },
    { passive: true }
  );

  function drawTrail() {
    if (trailCanvas.width < 10) resizeGateCanvas();
    trailCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const p = sparkles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) {
        sparkles.splice(i, 1);
        continue;
      }
      const alpha = p.life * 0.75;
      trailCtx.beginPath();
      trailCtx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
      trailCtx.fillStyle = `rgba(255, 228, 146, ${alpha.toFixed(3)})`;
      trailCtx.fill();
    }

    if (sparkles.length > 0) {
      requestAnimationFrame(drawTrail);
    } else {
      trailRunning = false;
    }
  }

  window.addEventListener('resize', resizeGateCanvas);
  initAmbientStars();
  requestAnimationFrame(drawAmbientStars);

  toggleEyeBtn?.addEventListener('click', () => {
    const isPwd = passcodeInput.type === 'password';
    passcodeInput.type = isPwd ? 'text' : 'password';
    passcodeInput.focus();
  });

  function playShootingStar(duration = 520) {
    return new Promise((resolve) => {
      meteorState = { start: performance.now(), duration };
      setTimeout(resolve, duration);
    });
  }

  function startBackgroundMusic() {
    const bgm = document.getElementById('bgm');
    if (!bgm) return;
    try {
      bgm.volume = 0.72;
    } catch {
      // ignore
    }
    const playPromise = bgm.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // 浏览器拦截自动播放时，进入场景后点「遇见」按钮即可
      });
    }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        reject(new Error('脚本加载失败：' + src));
      };
      document.head.appendChild(script);
    });
  }

  function runInlineScript(code) {
    const script = document.createElement('script');
    script.textContent = code;
    document.head.appendChild(script);
    script.remove();
  }

  function ensureApp() {
    if (typeof window.startChristmasApp === 'function') return Promise.resolve();
    if (appLoading) return appLoading;

    appLoading = (async () => {
      // 单文件版：脚本被保存在 text/plain 块中，解锁后才真正执行
      const inlineThree = document.getElementById('three-source');
      const inlineApp = document.getElementById('tree-app-source');
      if (inlineThree && inlineApp) {
        runInlineScript(inlineThree.textContent);
        runInlineScript(inlineApp.textContent);
      } else {
        await loadScript('./vendor/three.global.js');
        await loadScript('./app/tree-app.js');
      }
      if (typeof window.startChristmasApp !== 'function') {
        throw new Error('场景脚本未就绪');
      }
    })().catch((err) => {
      appLoading = null;
      throw err;
    });

    return appLoading;
  }

  async function launchTreeApp() {
    if (appLaunched) return;
    if (typeof window.startChristmasApp !== 'function') {
      throw new Error('场景脚本未就绪');
    }
    appLaunched = true;
    try {
      await window.startChristmasApp({
        onSceneReady: () => {
          gateCanvas.classList.add('fade-out');
          gateOverlay.classList.add('hidden');
          setTimeout(() => {
            ambientRunning = false;
          }, 850);
        },
      });
    } catch (err) {
      appLaunched = false;
      throw err;
    }
  }

  function showGate(clearError = true) {
    gateOverlay.classList.remove('hidden');
    gateOverlay.classList.remove('leaving');
    gateCanvas.classList.remove('fade-out');
    gateSubmitBtn.disabled = false;
    gateSubmitBtn.textContent = '点亮圣诞星';
    if (clearError) gateError.textContent = '';
    busy = false;
    if (!ambientRunning) {
      ambientRunning = true;
      requestAnimationFrame(drawAmbientStars);
    }
    passcodeInput?.focus();
  }

  gateForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;

    const password = (passcodeInput.value || '').trim();
    if (!password) return;

    gateError.textContent = '';

    if (password !== PASSCODE) {
      gateError.textContent = '口令验证未通过，请重试。';
      if (gateCard) {
        gateCard.classList.remove('shake');
        void gateCard.offsetWidth;
        gateCard.classList.add('shake');
        setTimeout(() => gateCard.classList.remove('shake'), 500);
      }
      passcodeInput.select();
      passcodeInput.focus();
      return;
    }

    busy = true;
    gateSubmitBtn.disabled = true;
    gateSubmitBtn.textContent = '点亮星光中...';

    try {
      gateOverlay.classList.add('leaving');
      startBackgroundMusic();
      await Promise.all([playShootingStar(520), ensureApp()]);
      await launchTreeApp();
    } catch (err) {
      console.error('[ChristmasGate]', err);
      gateError.textContent = '星光还没准备好，请刷新页面再试一次。';
      gateOverlay.classList.remove('leaving');
      gateSubmitBtn.disabled = false;
      gateSubmitBtn.textContent = '点亮圣诞星';
      busy = false;
      appLaunched = false;
      appLoading = null;
      const bgm = document.getElementById('bgm');
      if (bgm) {
        bgm.pause();
        bgm.currentTime = 0;
      }
      showGate(false);
    }
  });

  // 每次打开页面都先显示口令页
  showGate();
})();
