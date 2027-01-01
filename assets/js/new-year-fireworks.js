/* J-Connect's original, silent ten-second New Year celebration. No external assets. */
(() => {
  'use strict';
  if (!/^\/germany\/(ja|en)\/events\/germany-new-year-2026-27\/(?:index\.html)?$/.test(location.pathname)) return;
  const actions = document.querySelector('[data-article-actions]');
  if (!actions || actions.querySelector('.new-year-fireworks-button')) return;

  const ja = document.documentElement.lang.startsWith('ja');
  const labels = ja
    ? { play: '花火を楽しむ', stop: '花火を停止' }
    : { play: 'Celebrate with fireworks', stop: 'Stop fireworks' };
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'new-year-fireworks-button';
  button.textContent = labels.play;
  button.hidden = motion.matches;
  actions.append(button);

  const duration = 10000;
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const random = (a, b) => a + Math.random() * (b - a);
  const palette = {
    jade: ['#00aaba', '#38e8e4', '#b9fff4'],
    blue: ['#2765ff', '#6bb5ff', '#e3f5ff'],
    rose: ['#eb2475', '#ff73b7', '#ffe4ed'],
    gold: ['#e38a18', '#ffcd55', '#ffffdc'],
    violet: ['#8a46eb', '#ce90ff', '#f4e3ff'],
    coral: ['#f24832', '#ff9d67', '#fff1cb'],
    emerald: ['#00ad69', '#62f7ae', '#e5ffe5']
  };
  let active = null;
  let pendingAuto = true;

  function stop() {
    if (!active) return;
    cancelAnimationFrame(active.frame);
    active.layer.remove();
    active = null;
    button.textContent = labels.play;
  }

  function start() {
    if (active || motion.matches || document.hidden) return;
    const layer = document.createElement('div');
    layer.className = 'new-year-fireworks-layer';
    const veil = document.createElement('div');
    veil.className = 'new-year-fireworks-veil';
    veil.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    canvas.className = 'new-year-fireworks-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'new-year-fireworks-dismiss';
    dismiss.textContent = labels.stop;
    dismiss.addEventListener('click', () => { stop(); button.focus({ preventScroll: true }); });
    layer.append(veil, canvas, dismiss);
    document.body.append(layer);
    active = { layer, frame: 0 };
    pendingAuto = false;
    button.textContent = labels.stop;

    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const compact = width < 600;
    // Keep GPU and fill-rate bounded on high-DPI phones and 4K screens.
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4200000 / (width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const size = Math.min(width * (compact ? .37 : .235), height * .32, 340);
    const gravity = size * .29;
    const shells = [];
    // A deliberately composed skyline: first volleys appear almost immediately,
    // a gold sparkler centerpiece, then an expanding multi-colour finale.
    // Time is explosion time; the rocket ascends just before each explosion.
    const score = [
      [.30, .20, .29, 'jade', 'chrysanthemum', 1.06, .30],
      [.57, .81, .23, 'rose', 'peony', 1.00, .57],
      [.96, .48, .16, 'gold', 'ring', .72, .82],
      [1.32, .09, .61, 'violet', 'chrysanthemum', .88, .77],
      [1.64, .90, .60, 'blue', 'willow', 1.13, .80],
      [2.28, .30, .72, 'gold', 'palm', .78, .82],
      [2.58, .69, .16, 'emerald', 'chrysanthemum', .91, .86],
      [3.04, .13, .25, 'coral', 'ring', .80, .76],
      [3.34, .87, .35, 'jade', 'chrysanthemum', 1.20, .79],
      [3.90, .20, .74, 'rose', 'peony', .92, .78],
      [4.23, .79, .71, 'gold', 'willow', 1.09, .83],
      [4.77, .12, .17, 'blue', 'chrysanthemum', .93, .77],
      [5.06, .90, .19, 'violet', 'ring', .95, .80],
      [5.61, .32, .70, 'jade', 'palm', 1.00, .82],
      [5.87, .68, .68, 'coral', 'chrysanthemum', 1.00, .81],
      [6.37, .22, .30, 'gold', 'willow', 1.24, .86],
      [6.61, .79, .29, 'blue', 'chrysanthemum', 1.18, .79],
      [6.98, .51, .19, 'rose', 'ring', .82, .81],
      [7.28, .12, .63, 'emerald', 'chrysanthemum', 1.10, .82],
      [7.48, .88, .63, 'violet', 'peony', 1.10, .74],
      [7.75, .50, .65, 'gold', 'willow', 1.28, .78]
    ].map(([t, x, y, color, kind, scale, travel], i) => ({
      t, x: x * width, y: y * height,
      origin: clamp(x + (i % 2 ? .09 : -.09), .04, .96) * width,
      color, kind, radius: size * scale, travel, fired: false, seed: random(0, TAU)
    }));

    // Prerender bloom sprites once; no per-particle shadowBlur or filters.
    const glows = {};
    for (const [name, colors] of Object.entries(palette)) {
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = 64;
      const sc = sprite.getContext('2d');
      const gradient = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, colors[2]);
      gradient.addColorStop(.10, colors[1] + 'ee');
      gradient.addColorStop(.32, colors[0] + '55');
      gradient.addColorStop(1, colors[0] + '00');
      sc.fillStyle = gradient;
      sc.fillRect(0, 0, 64, 64);
      glows[name] = sprite;
    }
    function glow(name, x, y, radius, alpha) {
      ctx.globalAlpha = clamp(alpha);
      ctx.drawImage(glows[name], x - radius, y - radius, 2 * radius, 2 * radius);
    }

    // Spherical shells use projected trajectories, different combustion lives,
    // multi-layer cores and a coherent colour family. Ring and palm shells have
    // different geometry, rather than repeating an identical flat starburst.
    function ignite(event) {
      const radius = event.radius;
      const willow = event.kind === 'willow';
      const ring = event.kind === 'ring';
      const palm = event.kind === 'palm';
      const count = compact ? (palm ? 66 : 118) : (palm ? 105 : 205);
      const particles = [];
      const drag = willow ? .50 : ring ? .85 : .68;
      const life = willow ? 2.65 : ring ? 1.90 : 2.15;
      const baseSpeed = radius * drag / (1 - Math.exp(-drag * 1.35));
      for (let i = 0; i < count; i++) {
        // Golden-angle spacing avoids overlaid identical rays.
        const theta = i * 2.39996323 + event.seed + random(-.036, .036);
        const z = 1 - 2 * (i + .5) / count;
        let projection = ring ? random(.88, 1.07) : Math.sqrt(1 - z * z);
        let angle = theta;
        if (palm) {
          const branches = 10;
          angle = (i % branches) * TAU / branches + event.seed + random(-.095, .095);
          projection = random(.57, 1.06);
        }
        // An inner peony of silver/gold sparks adds depth to the larger shell.
        const inner = !ring && !palm && i % 7 === 0;
        const colour = inner ? 'gold' : (i % 17 === 0 ? 'blue' : event.color);
        const speed = baseSpeed * projection * random(.91, 1.10) * (inner ? .49 : 1);
        particles.push({
          vx: speed * Math.cos(angle), vy: speed * Math.sin(angle) * (ring ? .73 : 1),
          life: life * random(.77, 1.15), drag: drag * random(.88, 1.12),
          gravity: gravity * (willow ? 1.40 : palm ? 1.20 : .85) * random(.85, 1.15),
          trail: random(.23, .46) * (willow ? 1.6 : palm ? 1.3 : 1),
          width: random(.75, 1.65) * (compact ? .86 : 1),
          colour, seed: random(0, TAU), glitter: i % 5 === 0,
          bright: i % 4 === 0, inner
        });
      }
      shells.push({ ...event, particles });
    }

    // Analytical drag/gravity keeps the motion correct even at reduced frame rate.
    const travelDistance = (t, drag) => -Math.expm1(-drag * Math.max(0, t)) / drag;
    function pathPoint(shell, p, t) {
      t = Math.max(0, t);
      const d = travelDistance(t, p.drag);
      return [shell.x + p.vx * d, shell.y + p.vy * d + p.gravity * (t - d) / p.drag];
    }
    function rocketPoint(event, a) {
      a = clamp(a);
      const eased = 1 - (1 - a) ** 1.65;
      return [
        event.origin + (event.x - event.origin) * a + Math.sin(a * Math.PI) * size * .035,
        height + 18 + (event.y - height - 18) * eased
      ];
    }
    function renderRocket(event, time) {
      const a = (time - (event.t - event.travel)) / event.travel;
      if (a < 0 || a >= 1) return;
      const head = rocketPoint(event, a);
      const tail = rocketPoint(event, a - .16);
      const colors = palette[event.color];
      const gradient = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1]);
      gradient.addColorStop(0, colors[0] + '00');
      gradient.addColorStop(.65, colors[1]);
      gradient.addColorStop(1, '#fff3d4');
      ctx.globalAlpha = .85;
      ctx.lineWidth = compact ? 1.7 : 2.2;
      ctx.strokeStyle = gradient;
      ctx.beginPath(); ctx.moveTo(...tail); ctx.lineTo(...head); ctx.stroke();
      glow(event.color, head[0], head[1], 13, .8);
      // Tiny falling fragments follow the rising comet.
      ctx.fillStyle = '#ffdb91';
      for (let i = 1; i < 10; i++) {
        const [x, y] = rocketPoint(event, a - i * .016);
        ctx.globalAlpha = .65 * (1 - i / 10);
        ctx.fillRect(x + Math.sin(i * 8 + event.seed) * i * .75, y + i * 1.2, 1, 1);
      }
    }

    function renderShell(shell, time) {
      const age = time - shell.t;
      if (age < .24) glow(shell.color, shell.x, shell.y, size * (.12 + age), .34 * (1 - age / .24));
      for (const p of shell.particles) {
        if (age < 0 || age >= p.life) continue;
        const remaining = 1 - age / p.life;
        const burn = smooth(age / .10) * Math.pow(remaining, .64);
        const flicker = .82 + .18 * Math.sin(p.seed + age * 13);
        const intensity = burn * flicker;
        const colors = palette[p.colour];
        const head = pathPoint(shell, p, age);
        const tailAge = Math.max(0, age - p.trail);
        const tail = pathPoint(shell, p, tailAge);
        const middle = pathPoint(shell, p, tailAge + (age - tailAge) * .55);
        // Long, tapering hot trails: dark coloured tail, saturated midsection,
        // bright incandescent tip. A quadratic curve captures gravity.
        ctx.strokeStyle = colors[0];
        ctx.globalAlpha = intensity * .56;
        ctx.lineWidth = p.width * 2.5;
        ctx.beginPath(); ctx.moveTo(...tail); ctx.quadraticCurveTo(...middle, ...head); ctx.stroke();
        ctx.strokeStyle = colors[1];
        ctx.globalAlpha = intensity * .91;
        ctx.lineWidth = p.width;
        ctx.beginPath(); ctx.moveTo(...middle); ctx.lineTo(...head); ctx.stroke();
        const tip = pathPoint(shell, p, Math.max(tailAge, age - .045));
        ctx.strokeStyle = colors[2];
        ctx.globalAlpha = intensity * .88;
        ctx.lineWidth = Math.max(.65, p.width * .66);
        ctx.beginPath(); ctx.moveTo(...tip); ctx.lineTo(...head); ctx.stroke();
        if (p.bright && remaining > .20) glow(p.colour, head[0], head[1], 4 + p.width * 2.2, intensity * .55);

        if (p.glitter && age > .32) {
          // A constellation of physically trailing embers and secondary crackle.
          for (let k = 1; k <= 3; k++) {
            const lag = k * .13;
            if (age < lag) continue;
            const [x, y] = pathPoint(shell, p, age - lag);
            const phase = p.seed + k * 2.12;
            const spread = lag * size * .045;
            ctx.globalAlpha = intensity * (.42 + .24 * Math.sin(phase + age * 12)) * (1 - k * .14);
            ctx.fillStyle = k === 1 ? colors[2] : '#ffe4a0';
            ctx.fillRect(x + Math.sin(phase) * spread, y + Math.cos(phase) * spread + lag * lag * gravity, 1.25, 1.25);
          }
        }
      }
    }

    // Build an original shimmering numeral mask from a system font, not a
    // reference image or a downloaded font. Dense, randomly distributed
    // luminous grains and a gold core make the year readable on every screen.
    const mask = document.createElement('canvas');
    const font = Math.max(34, Math.min(232, width * (compact ? .295 : .155), height * .26));
    const mc = mask.getContext('2d', { willReadFrequently: true });
    const face = '900 ' + font + 'px Arial, system-ui, sans-serif';
    mc.font = face;
    mask.width = Math.ceil(mc.measureText('2027').width + font * .28);
    mask.height = Math.ceil(font * 1.28);
    mc.font = face;
    mc.textBaseline = 'middle';
    mc.textAlign = 'center';
    mc.fillStyle = '#fff';
    mc.fillText('2027', mask.width / 2, mask.height / 2);
    const pixels = mc.getImageData(0, 0, mask.width, mask.height).data;
    const centerX = width * .5;
    const centerY = height * .40;
    const grains = [];
    const grainLimit = compact ? 760 : 1850;
    for (let attempts = 0; attempts < grainLimit * 7 && grains.length < grainLimit; attempts++) {
      const x = Math.floor(random(0, mask.width)), y = Math.floor(random(0, mask.height));
      if (pixels[(y * mask.width + x) * 4 + 3] < 160) continue;
      grains.push({
        x: centerX + x - mask.width / 2, y: centerY + y - mask.height / 2,
        phase: random(0, TAU), scale: random(.65, 1.7),
        dx: random(-1, 1) * size * .42, dy: random(-1, 1) * size * .35,
        delay: (x / mask.width) * .56 + random(0, .24),
        colour: ['#fff8d0', '#ffe37d', '#ffbb35', '#fff1a7'][grains.length % 4]
      });
    }
    const gold = ctx.createLinearGradient(0, centerY - font * .55, 0, centerY + font * .50);
    gold.addColorStop(0, '#fff9db');
    gold.addColorStop(.28, '#ffd96a');
    gold.addColorStop(.55, '#ffb52e');
    gold.addColorStop(.78, '#ffe894');
    gold.addColorStop(1, '#d87917');

    function renderYear(time) {
      // Numerals are a short accent: begin at 2s and disappear completely by 5s.
      const appear = time - 2;
      if (appear < 0 || time >= 5) return;
      const leave = smooth((time - 4.10) / .90);
      const body = smooth((appear - .10) / .75) * (1 - leave);
      if (body > 0) {
        // Solid luminous gold underneath the sparkling filaments.
        ctx.font = face;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.shadowColor = '#f9a127';
        ctx.shadowBlur = compact ? 13 : 25;
        ctx.globalAlpha = body * .50;
        ctx.fillStyle = '#f5af31';
        ctx.fillText('2027', centerX, centerY);
        ctx.shadowBlur = 0;
        ctx.fillStyle = gold;
        ctx.globalAlpha = body * .84;
        ctx.fillText('2027', centerX, centerY);
        ctx.lineWidth = compact ? .65 : 1.2;
        ctx.strokeStyle = '#fff5c3';
        ctx.globalAlpha = body * .58;
        ctx.strokeText('2027', centerX, centerY);
      }
      for (const g of grains) {
        const a = smooth((appear - g.delay) / .77);
        if (a <= 0) continue;
        const twinkle = .56 + .44 * Math.sin(g.phase + time * 10);
        const x = g.x + g.dx * (1 - a + leave) + Math.cos(g.phase + time * 4) * 1.6;
        const y = g.y + g.dy * (1 - a + leave) + leave * leave * size * .32 + Math.sin(time * 5 + g.phase) * 1.2;
        ctx.globalAlpha = a * (1 - leave) * (.44 + .55 * twinkle);
        ctx.fillStyle = g.colour;
        const r = g.scale * (.65 + twinkle * .85);
        ctx.fillRect(x, y, r, r);
        if (twinkle > .91 && g.scale > 1.35) {
          ctx.globalAlpha *= .7;
          ctx.fillRect(x - r, y + r * .3, r * 3, .7);
          ctx.fillRect(x + r * .3, y - r, .7, r * 3);
        }
      }
      // Fine sparks fall off the numeral strokes like a real sparkler.
      for (let i = 0; i < grains.length; i += compact ? 21 : 18) {
        const g = grains[i];
        const age = ((time * .65 + g.phase / TAU) % 1);
        ctx.globalAlpha = body * (1 - age) * .76;
        ctx.fillStyle = g.colour;
        ctx.fillRect(g.x + g.dx * age * .28, g.y + age * age * size * .42, 1.2, 2);
      }
    }

    const startTime = performance.now();
    function frame(now) {
      if (!active || active.layer !== layer) return;
      const time = (now - startTime) / 1000;
      if (time >= duration / 1000 || document.hidden || motion.matches) { stop(); return; }
      // Briefly dim the page for the opening, then steadily restore reading contrast.
      // At 5s the veil is exactly transparent; the original fireworks continue to 10s.
      // Neither overlay captures article links or scrolling.
      veil.style.opacity = String(smooth(time / .28) * (1 - smooth((time - .28) / 4.72)));
      canvas.style.opacity = String(1 - smooth((time - 9.0) / 1.0));
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      for (const event of score) {
        if (time >= event.t && !event.fired) {
          event.fired = true;
          if (time - event.t < 2.8) ignite(event);
        }
        if (!event.fired) renderRocket(event, time);
      }
      for (let i = shells.length - 1; i >= 0; i--) {
        if (time - shells[i].t > 3.2) shells.splice(i, 1);
        else renderShell(shells[i], time);
      }
      // Gold year remains in the foreground; shells are choreographed around it.
      renderYear(time);
      ctx.globalAlpha = 1;
      active.frame = requestAnimationFrame(frame);
    }
    active.frame = requestAnimationFrame(frame);
  }

  button.addEventListener('click', () => { pendingAuto = false; if (active) stop(); else start(); });
  motion.addEventListener('change', () => {
    button.hidden = motion.matches;
    if (motion.matches) { pendingAuto = false; stop(); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (pendingAuto) start();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && active) stop();
  });
  // An orientation change can invalidate the canvas geometry. A resize scales
  // the existing overlay without restarting the 10-second celebration.
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', event => {
    if (event.persisted) { pendingAuto = true; start(); }
  });
  // No cookies, dates, session/local storage, click, or daily replay limit.
  // If initially hidden, play as soon as the visitor opens the tab.
  if (!motion.matches) start();
  else pendingAuto = false;
})();
