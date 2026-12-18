(() => {
  // Layered snowfall: small distant flakes, crisp middle-distance flakes,
  // and a few soft, close flakes for depth. No decorative garland.
  const style = document.createElement('style');
  style.textContent = `
    #rpl-snow {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 30;
      display: block;
    }
    @media (prefers-reduced-motion: reduce) { #rpl-snow { display: none; } }
  `;
  document.head.appendChild(style);

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.id = 'rpl-snow';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let flakes = [];
  let lastTime = 0;
  let animationId = 0;
  let wind = 0;
  let windTarget = 0;
  let windClock = 0;

  const random = (min, max) => min + Math.random() * (max - min);

  function makeFlake(initial = false) {
    const depth = Math.random();
    const radius = depth < 0.58 ? random(0.45, 1.05)
      : depth < 0.91 ? random(1.05, 2.0)
      : random(2.0, 3.5);
    return {
      x: random(0, width),
      y: initial ? random(-height * 0.15, height) : random(-35, -5),
      radius,
      depth,
      alpha: random(0.35, 0.88),
      fall: 0.42 + radius * 0.52 + random(0, 0.48),
      drift: random(-0.34, 0.34),
      phase: random(0, Math.PI * 2),
      sway: random(0.12, 0.62),
      rotation: random(0, Math.PI * 2),
      spin: random(-0.35, 0.35)
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Scale density with the viewport while keeping animation inexpensive.
    const count = Math.max(75, Math.min(290, Math.round(width * height / 5600)));
    flakes = Array.from({ length: count }, () => makeFlake(true));
  }

  function drawSoftFlake(f) {
    ctx.beginPath();
    ctx.fillStyle = `rgba(255,255,255,${f.alpha * 0.78})`;
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCrystalFlake(f) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rotation);
    ctx.strokeStyle = `rgba(255,255,255,${f.alpha})`;
    ctx.lineWidth = Math.max(0.55, f.radius * 0.28);
    ctx.lineCap = 'round';
    const r = f.radius;

    // Delicate six-armed snow crystal; only used for the nearest flakes.
    for (let arm = 0; arm < 6; arm++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r * 1.65);
      ctx.moveTo(0, -r * 0.88);
      ctx.lineTo(-r * 0.38, -r * 1.2);
      ctx.moveTo(0, -r * 0.88);
      ctx.lineTo(r * 0.38, -r * 1.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function frame(time) {
    animationId = requestAnimationFrame(frame);
    if (!lastTime) lastTime = time;
    const dt = Math.min((time - lastTime) / 16.67, 2.2);
    lastTime = time;

    windClock += dt;
    if (windClock > random(150, 260)) {
      windClock = 0;
      windTarget = random(-0.9, 0.9);
    }
    wind += (windTarget - wind) * 0.0025 * dt;

    ctx.clearRect(0, 0, width, height);

    for (const f of flakes) {
      f.phase += 0.012 * dt;
      f.x += (f.drift + wind * (0.25 + f.depth) + Math.sin(f.phase) * f.sway * 0.12) * dt;
      f.y += f.fall * dt;
      f.rotation += f.spin * 0.012 * dt;

      if (f.y > height + 12 || f.x < -18 || f.x > width + 18) {
        Object.assign(f, makeFlake(false));
        if (f.x < 0 || f.x > width) f.x = Math.random() * width;
      }

      if (f.radius > 2.45) {
        // A restrained soft halo gives foreground flakes a close-to-lens look.
        ctx.save();
        ctx.shadowColor = 'rgba(255,255,255,0.7)';
        ctx.shadowBlur = 4;
        drawCrystalFlake(f);
        ctx.restore();
      } else {
        drawSoftFlake(f);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  animationId = requestAnimationFrame(frame);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(animationId);
      animationId = 0;
      lastTime = 0;
    } else if (!animationId) {
      animationId = requestAnimationFrame(frame);
    }
  });
})();
