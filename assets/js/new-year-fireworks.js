/* A self-contained, silent celebration for the 2026–27 New Year feature. */
(() => {
  'use strict';
  if (!/^\/germany\/(ja|en)\/events\/germany-new-year-2026-27\/(?:index\.html)?$/.test(location.pathname)) return;
  const actions = document.querySelector('[data-article-actions]');
  if (!actions || actions.querySelector('.new-year-fireworks-button')) return;

  const japanese = document.documentElement.lang.startsWith('ja');
  const labels = japanese
    ? { play: '花火を楽しむ', stop: '花火を停止' }
    : { play: 'Celebrate with fireworks', stop: 'Stop fireworks' };
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'new-year-fireworks-button';
  button.textContent = labels.play;
  button.hidden = motion.matches;
  actions.append(button);

  const duration = 5400;
  let active = null;
  let playedToday = false;

  function localDay() {
    // The feature celebrates the German New Year, regardless of visitor timezone.
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const value = type => parts.find(part => part.type === type).value;
    return value('year') + '-' + value('month') + '-' + value('day');
  }

  function recordPlay(day) {
    playedToday = true;
    try { localStorage.setItem('jconnect-new-year-fireworks-2027', day); } catch { /* Optional storage. */ }
  }

  function stop() {
    if (!active) return;
    cancelAnimationFrame(active.frame);
    active.canvas.remove();
    active = null;
    button.textContent = labels.play;
  }

  function start() {
    if (active || motion.matches || document.hidden) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'new-year-fireworks-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (width <= 0 || height <= 0) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);
    document.body.append(canvas);
    active = { canvas, frame: 0 };
    button.textContent = labels.stop;
    recordPlay(localDay());

    const compact = width < 600;
    const dark = document.documentElement.dataset.theme === 'dark';
    const palette = dark
      ? [['#68eadc', '#d2fff5'], ['#ffb3cf', '#ffd6aa'], ['#ffcf53', '#fff0a0'], ['#88acff', '#ddedff']]
      : [['#087e91', '#25b9ba'], ['#c13d7c', '#ed9374'], ['#bf7800', '#e3b227'], ['#455db9', '#7799f6']];
    const particles = [];
    const bursts = [
      { t: 0, x: .23, y: .29, c: 0 },
      { t: 250, x: .78, y: .25, c: 3 },
      { t: 640, x: .12, y: .56, c: 1 },
      { t: 1000, x: .87, y: .55, c: 2 },
      { t: 1850, x: .30, y: .18, c: 2 },
      { t: 2200, x: .70, y: .64, c: 0 },
      { t: 2920, x: .15, y: .35, c: 3 },
      { t: 3200, x: .85, y: .34, c: 1 }
    ].map(b => ({ ...b, x: width * b.x, y: height * b.y, fired: false }));
    const glyphs = [];
    // Sample a locally rendered text mask; no image, font download or external assets.
    const mask = document.createElement('canvas');
    const font = Math.max(50, Math.min(140, width * .23));
    mask.width = Math.ceil(font * 3.2);
    mask.height = Math.ceil(font * 1.4);
    const mc = mask.getContext('2d', { willReadFrequently: true });
    if (mc) {
      mc.font = '800 ' + font + 'px system-ui, sans-serif';
      mc.textAlign = 'center';
      mc.textBaseline = 'middle';
      mc.fillText('2027', mask.width / 2, mask.height / 2);
      const data = mc.getImageData(0, 0, mask.width, mask.height).data;
      const step = compact ? 4 : 5;
      for (let y = 0; y < mask.height; y += step) {
        for (let x = 0; x < mask.width; x += step) {
          if (data[(y * mask.width + x) * 4 + 3] < 128) continue;
          const tx = width / 2 + x - mask.width / 2;
          const ty = height * .35 + y - mask.height / 2;
          glyphs.push({
            tx, ty, x: tx + (Math.random() - .5) * 160,
            y: ty + (Math.random() - .5) * 125,
            vx: (Math.random() - .5) * 40, vy: -Math.random() * 40,
            seed: Math.random() * Math.PI * 2, color: palette[2][Math.random() < .67 ? 0 : 1]
          });
        }
      }
    }

    function burst(b) {
      const count = compact ? 55 : 104;
      const radius = Math.min(width, height) * (compact ? .23 : .20);
      for (let i = 0; i < count; i++) {
        const angle = 2 * Math.PI * i / count + (Math.random() - .5) * .14;
        const speed = radius * (.62 + Math.random() * 1.03);
        particles.push({
          x: b.x, y: b.y,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          life: 0, limit: 1.05 + Math.random() * .95,
          color: palette[b.c][i % 5 === 0 ? 1 : 0],
          seed: Math.random() * 6.28, thickness: .85 + Math.random() * .8
        });
      }
    }

    const startTime = performance.now();
    let previous = startTime;
    function frame(now) {
      if (!active || active.canvas !== canvas) return;
      const elapsed = now - startTime;
      if (elapsed >= duration || document.hidden || motion.matches) { stop(); return; }
      const dt = Math.min(.035, Math.max(0, (now - previous) / 1000));
      previous = now;
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';

      for (const b of bursts) {
        const travel = 620;
        const a = (elapsed - b.t) / travel;
        if (a < 0) continue;
        if (a >= 1 && !b.fired) { b.fired = true; burst(b); }
        if (a >= 1) continue;
        const y = height + (b.y - height) * (1 - (1 - a) ** 2);
        ctx.strokeStyle = palette[b.c][0];
        ctx.globalAlpha = .68 * (1 - a * .25);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(b.x, y);
        ctx.lineTo(b.x + 2, y + 22 + 15 * (1 - a));
        ctx.stroke();
        ctx.fillStyle = palette[b.c][1];
        ctx.fillRect(b.x - 1.5, y - 1.5, 3, 3);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.limit) { particles.splice(i, 1); continue; }
        p.vx *= Math.exp(-1.0 * dt);
        p.vy = p.vy * Math.exp(-1.0 * dt) + 60 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const opacity = (1 - p.life / p.limit) ** 1.25;
        ctx.globalAlpha = opacity * (.78 + .22 * Math.sin(p.seed + p.life * 17));
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.thickness;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * .075, p.y - p.vy * .075);
        ctx.stroke();
      }

      // Gold sparkler numerals form gently, sparkle, then drift and fade out.
      const textTime = elapsed - 1300;
      if (textTime > 0) {
        const assemble = Math.min(1, textTime / 650);
        const ease = 1 - (1 - assemble) ** 3;
        const dissolve = Math.max(0, (textTime - 2550) / 1000);
        const opacity = Math.max(0, Math.min(1, textTime / 400) * (1 - dissolve));
        for (const g of glyphs) {
          const t = textTime / 1000;
          const sparkle = .62 + .38 * Math.sin(g.seed + t * 9);
          ctx.globalAlpha = opacity * sparkle;
          ctx.fillStyle = g.color;
          const x = g.x + (g.tx - g.x) * ease + g.vx * dissolve;
          const y = g.y + (g.ty - g.y) * ease + g.vy * dissolve + 50 * dissolve ** 2;
          const size = 1.4 + sparkle * 1.2;
          ctx.fillRect(x, y, size, size);
        }
      }
      ctx.globalAlpha = 1;
      active.frame = requestAnimationFrame(frame);
    }
    active.frame = requestAnimationFrame(frame);
  }

  button.addEventListener('click', () => active ? stop() : start());
  motion.addEventListener('change', () => {
    button.hidden = motion.matches;
    if (motion.matches) stop();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('resize', stop);
  window.addEventListener('pagehide', stop);
  const day = localDay();
  try { playedToday = localStorage.getItem('jconnect-new-year-fireworks-2027') === day; } catch { /* Optional storage. */ }
  // Automatic celebration through the first week of the new year; manual replay remains available.
  if (!playedToday && day >= '2026-12-31' && day <= '2027-01-07' && !motion.matches) {
    start();
  }
})();
