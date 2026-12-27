// وظيفة الملف: تشغيل أنيميشن المطرقة والسندان بثلاث ضربات وشرار حدادي واهتزاز خفيف مع دعم إعادة التشغيل والتخطي.

(function () {
  const STORAGE_KEY = "steel_workshop_intro_played";
  const STRIKE_TIMES = [0.6, 1.38, 2.15];
  const TOTAL_DURATION = 3.05;
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;
  let startTime = 0;
  let prevTimestamp = 0;
  let isFinished = false;
  let particles = [];
  let strikeFlash = 0;
  let lastStrikeIndex = -1;
  let bound = false;

  const easeInCubic = (t) => t * t * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutBack = (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  function getRefs() {
    const overlay = document.getElementById("intro-overlay");
    const canvas = document.getElementById("intro-canvas");
    if (!overlay || !canvas) return null;
    return {
      overlay,
      canvas,
      ctx: canvas.getContext("2d"),
      skipBtn: document.getElementById("skip-intro-btn"),
      brandEl: document.getElementById("intro-brand"),
    };
  }

  function resize() {
    const refs = getRefs();
    if (!refs || !refs.ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    refs.canvas.width = width * dpr;
    refs.canvas.height = height * dpr;
    refs.canvas.style.width = width + "px";
    refs.canvas.style.height = height + "px";
    refs.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnSparks(x, y, count) {
    const colors = [
      "#fff1f2",
      "#fecdd3",
      "#fb7185",
      "#dc2626",
      "#b91c1c",
      "#f59e0b",
    ];
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * (0.1 + Math.random() * 0.8);
      const speed = 180 + Math.random() * 460;
      particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - Math.random() * 110,
        life: 1,
        decay: 0.95 + Math.random() * 1.1,
        size: 1.4 + Math.random() * 2.5,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += 860 * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function drawParticles(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.shadowBlur = 12;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025);
      ctx.lineWidth = p.size;
      ctx.lineCap = "round";
      ctx.strokeStyle = p.color;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBackground(ctx) {
    const grad = ctx.createRadialGradient(
      width / 2,
      height * 0.55,
      20,
      width / 2,
      height * 0.55,
      Math.max(width, height) * 0.72,
    );
    grad.addColorStop(
      0,
      strikeFlash > 0
        ? `rgba(127, 29, 29, ${0.22 + strikeFlash * 0.35})`
        : "#18181b",
    );
    grad.addColorStop(0.5, "#0c0a09");
    grad.addColorStop(1, "#050506");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  function drawAnvil(ctx, cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    const bodyGrad = ctx.createLinearGradient(0, -10, 0, 85);
    bodyGrad.addColorStop(0, "#52525b");
    bodyGrad.addColorStop(0.35, "#27272a");
    bodyGrad.addColorStop(1, "#121214");

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-125, 12);
    ctx.quadraticCurveTo(-90, 0, -65, 0);
    ctx.lineTo(65, 0);
    ctx.lineTo(65, 22);
    ctx.quadraticCurveTo(35, 32, 32, 55);
    ctx.lineTo(65, 85);
    ctx.lineTo(-65, 85);
    ctx.lineTo(-32, 55);
    ctx.quadraticCurveTo(-35, 30, -65, 24);
    ctx.quadraticCurveTo(-95, 22, -125, 12);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle =
      strikeFlash > 0
        ? `rgba(220, 38, 38, ${0.4 + strikeFlash * 0.6})`
        : "#71717a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-65, 1.5);
    ctx.lineTo(64, 1.5);
    ctx.stroke();

    ctx.fillStyle = strikeFlash > 0 ? "#fecdd3" : "#b91c1c";
    ctx.shadowBlur = 14 + strikeFlash * 24;
    ctx.shadowColor = "#dc2626";
    ctx.fillRect(-35, -6, 70, 6);
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function drawHammer(ctx, pivotX, pivotY, angle, scale) {
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    const handleGrad = ctx.createLinearGradient(0, -8, 0, 8);
    handleGrad.addColorStop(0, "#52525b");
    handleGrad.addColorStop(0.5, "#27272a");
    handleGrad.addColorStop(1, "#18181b");
    ctx.fillStyle = handleGrad;
    ctx.beginPath();
    ctx.roundRect(-20, -9, 175, 18, 5);
    ctx.fill();

    const headGrad = ctx.createLinearGradient(135, -45, 135, 45);
    headGrad.addColorStop(0, "#71717a");
    headGrad.addColorStop(0.45, "#3f3f46");
    headGrad.addColorStop(1, "#18181b");
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.roundRect(128, -42, 42, 84, 5);
    ctx.fill();

    ctx.fillStyle = "#a1a1aa";
    ctx.fillRect(130, 36, 38, 6);

    ctx.restore();
  }

  function getHammerAngle(elapsed) {
    if (elapsed < STRIKE_TIMES[0]) {
      const p = elapsed / STRIKE_TIMES[0];
      return p < 0.6
        ? -0.55 - easeOutCubic(p / 0.6) * 0.6
        : -1.15 + easeInCubic((p - 0.6) / 0.4) * 1.15;
    }
    for (let i = 0; i < STRIKE_TIMES.length; i++) {
      const tHit = STRIKE_TIMES[i];
      const tNext =
        i < STRIKE_TIMES.length - 1 ? STRIKE_TIMES[i + 1] : TOTAL_DURATION;
      if (elapsed >= tHit && elapsed < tNext) {
        const localT = elapsed - tHit;
        const seg = tNext - tHit;
        if (i === STRIKE_TIMES.length - 1) {
          return -easeOutCubic(Math.min(localT / 0.45, 1)) * 0.72;
        }
        if (localT < seg * 0.45) {
          return -easeOutBack(localT / (seg * 0.45)) * 1.05;
        }
        return -1.05 + easeInCubic((localT - seg * 0.45) / (seg * 0.55)) * 1.05;
      }
    }
    return -0.72;
  }

  function finishIntro() {
    const refs = getRefs();
    if (isFinished || !refs) return;
    isFinished = true;
    if (rafId) cancelAnimationFrame(rafId);
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch (e) {}
    refs.overlay.classList.add("fade-out");
    setTimeout(() => {
      refs.overlay.style.display = "none";
    }, 650);
  }

  function loop(timestamp) {
    const refs = getRefs();
    if (isFinished || !refs || !refs.ctx) return;
    if (!startTime) {
      startTime = timestamp;
      prevTimestamp = timestamp;
    }
    const elapsed = (timestamp - startTime) / 1000;
    const dt = Math.min((timestamp - prevTimestamp) / 1000, 0.05);
    prevTimestamp = timestamp;

    if (
      elapsed >= 0.5 &&
      refs.skipBtn &&
      !refs.skipBtn.classList.contains("visible")
    ) {
      refs.skipBtn.classList.add("visible");
    }
    if (elapsed >= 1.2 && refs.brandEl) {
      refs.brandEl.style.opacity = "1";
    }

    const scale = Math.max(0.65, Math.min(Math.min(width, height) / 650, 1.25));
    const cx = width / 2;
    const cy = height * 0.54;

    STRIKE_TIMES.forEach((t, idx) => {
      if (elapsed >= t && lastStrikeIndex < idx) {
        lastStrikeIndex = idx;
        spawnSparks(cx, cy - 6 * scale, 42);
        strikeFlash = 1.0;
      }
    });

    strikeFlash = Math.max(0, strikeFlash - dt * 4);
    updateParticles(dt);

    drawBackground(refs.ctx);
    const shake =
      strikeFlash > 0.2 ? (Math.random() - 0.5) * strikeFlash * 8 : 0;
    refs.ctx.save();
    refs.ctx.translate(shake, shake * 0.7);
    drawAnvil(refs.ctx, cx, cy, scale);
    drawHammer(
      refs.ctx,
      cx - 148 * scale,
      cy - 42 * scale,
      getHammerAngle(elapsed),
      scale,
    );
    drawParticles(refs.ctx);
    refs.ctx.restore();

    if (
      (elapsed >= TOTAL_DURATION && particles.length === 0) ||
      elapsed >= TOTAL_DURATION + 0.45
    ) {
      finishIntro();
      return;
    }
    rafId = requestAnimationFrame(loop);
  }

  function startIntro(force = false) {
    const refs = getRefs();
    if (!refs) return;
    if (
      !force &&
      (prefersReducedMotion || sessionStorage.getItem(STORAGE_KEY))
    ) {
      refs.overlay.style.display = "none";
      return;
    }

    if (!bound) {
      bound = true;
      window.addEventListener("resize", resize);
      document.addEventListener("click", (e) => {
        if (e.target.closest("#skip-intro-btn")) finishIntro();
        if (e.target.closest("#replay-intro-btn, #replay-intro-mobile"))
          startIntro(true);
      });
    }

    isFinished = false;
    startTime = 0;
    lastStrikeIndex = -1;
    particles = [];
    strikeFlash = 0;
    refs.skipBtn?.classList.remove("visible");
    if (refs.brandEl) refs.brandEl.style.opacity = "0";
    refs.overlay.style.display = "flex";
    refs.overlay.classList.remove("fade-out");
    resize();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  window.addEventListener("partials:loaded", () => startIntro(false), {
    once: true,
  });
  document.addEventListener("DOMContentLoaded", () =>
    setTimeout(() => startIntro(false), 250),
  );
})();
