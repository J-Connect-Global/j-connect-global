/* Original J-Connect Rhineland Carnival celebration. Silent, 10 seconds, no external assets. */
(() => {
  'use strict';
  if (!/^\/germany\/(ja|en)\/events\/nrw-carnival-2027\/(?:index\.html)?$/.test(location.pathname)) return;
  const actions = document.querySelector('[data-article-actions]');
  if (!actions || actions.querySelector('.carnival-celebration-button')) return;
  const ja = document.documentElement.lang.startsWith('ja');
  const labels = ja ? { play: 'カーニバルを楽しむ', stop: '演出を停止' } : { play: 'Celebrate Carnival', stop: 'Stop celebration' };
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'carnival-celebration-button';
  button.id = 'jccb';
  button.textContent = labels.play;
  button.hidden = motion.matches;
  actions.append(button);

  const duration = 10;
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  // Each foil has a saturated face, a reflected highlight and a darker reverse.
  const foil = [
    ['#cc153b', '#ff8b93', '#851135'],
    ['#c88a24', '#ffe8a6', '#825011'],
    ['#7c39bd', '#e3b2ff', '#4b1f84'],
    ['#007f83', '#80f2db', '#005158'],
    ['#215fbb', '#a8d9ff', '#153b83'],
    ['#d34885', '#ffc0dc', '#872253'],
    ['#b2b8cc', '#fff8ed', '#70758e']
  ];
  // Precompute satin shading; specular highlights travel along the helix.
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
  const satin = foil.map(([base, light, dark]) => Array.from({ length: 49 }, (_, i) => {
    const face = i / 24 - 1;
    return face < 0 ? mix(rgb(dark), rgb(base), 1 + face) : mix(rgb(base), rgb(light), face ** 3);
  }));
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
    layer.className = 'carnival-celebration-layer';
    layer.id = 'jccl';
    const veil = document.createElement('div');
    veil.className = 'carnival-celebration-veil';
    veil.id = 'jccv';
    veil.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    canvas.className = 'carnival-celebration-canvas';
    canvas.id = 'jccc';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const greeting = document.createElement('div');
    greeting.className = 'carnival-celebration-greeting';
    greeting.id = 'jccg';
    greeting.setAttribute('aria-hidden', 'true');
    greeting.hidden = true;
    const title = document.createElement('div');
    title.className = 'carnival-celebration-title';
    title.id = 'jcct';
    for (const word of ['ALAAF!', 'HELAU!']) {
      const span = document.createElement('span');
      span.textContent = word;
      title.append(span);
    }
    const year = document.createElement('div');
    year.className = 'carnival-celebration-year';
    year.id = 'jccy';
    year.textContent = 'KARNEVAL 2027';
    greeting.append(title, year);
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'carnival-celebration-dismiss';
    dismiss.id = 'jccd';
    dismiss.textContent = labels.stop;
    dismiss.addEventListener('click', () => { stop(); button.focus({ preventScroll: true }); });
    layer.append(veil, canvas, greeting, dismiss);
    document.body.append(layer);
    active = { layer, frame: 0 };
    pendingAuto = false;
    button.textContent = labels.stop;

    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const compact = width < 600;
    const scale = clamp(Math.min(width, height) / 800, .66, 1.35);
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4200000 / (width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);
    ctx.lineJoin = 'round';
    // Seeded choreography: consistent timing and colour balance on repeat visits.
    let seed = 20270208;
    const random = (a, b) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return a + (b - a) * seed / 4294967296; };
    const pieces = [];
    const ribbons = [];
    const addPiece = (birth, x, y, vx, vy, colour, late = false) => {
      const size = random(5, 15) * scale;
      pieces.push({
        birth, x, y, vx, vy, colour,
        w: size, h: size * random(.48, 1.65), spin: random(-4.3, 4.3),
        flip: random(3, 8), phase: random(0, TAU), angle: random(0, TAU),
        drift: random(12, 55) * scale, fall: random(44, 100) * scale,
        life: random(2.7, 5.2), kind: random(0, 1) < .13 ? 'diamond' : 'foil', late
      });
    };
    // Two opening swings from the wings, a second pair around the greeting,
    // a final edge-only cascade while the reader returns to the article.
    const cues = [
      [.02, -1, .63, 1.08], [.25, 1, .64, 1.05],
      [1.32, -1, .35, .9], [1.68, 1, .36, .9],
      [2.95, -1, .77, .92], [3.23, 1, .78, .92],
      [5.10, -1, .23, .62], [5.48, 1, .25, .65],
      [6.9, -1, .64, .62], [7.28, 1, .61, .65]
    ];
    for (const [t, side, y, force] of cues) {
      const late = t >= 5;
      const x = side < 0 ? width * .015 : width * .985;
      const count = compact ? (late ? 23 : 32) : (late ? 34 : 51);
      for (let i = 0; i < count; i++) {
        const angle = random(-1.30, -.15);
        const speed = random(175, 480) * scale * force;
        addPiece(t + random(0, .28), x + random(-15, 15), y * height,
          -side * Math.cos(angle) * speed, Math.sin(angle) * speed, i % foil.length, late);
      }
      for (let i = 0; i < (compact ? 2 : 3); i++) {
        const len = random(155, 285) * scale;
        ribbons.push({
          birth: t + random(0, .24), x, y: y * height + random(-32, 32),
          vx: -side * random(165, 310) * force * scale, vy: -random(125, 265) * scale,
          len, width: random(8, 15) * scale, curl: random(13, 30) * scale,
          phase: random(0, TAU), spin: random(1.7, 3.4), colour: (i * 2 + Math.floor(t * 3)) % foil.length,
          side, life: late ? 3.3 : 4.3, late
        });
      }
    }
    // Top-down foil shower. After five seconds the middle is intentionally clear.
    for (let i = 0; i < (compact ? 108 : 175); i++) {
      const birth = random(.05, 8.05);
      const late = birth >= 4.3;
      const lane = late ? (i % 2 ? random(.02, .22) : random(.78, .98)) : random(.04, .96);
      addPiece(birth, width * lane, random(-.15, -.02) * height, random(-35, 35) * scale,
        random(35, 95) * scale, i % foil.length, late);
    }

    const slide = (v, age, drag) => v * -Math.expm1(-age * drag) / drag;
    const edgeAlpha = (x, time) => {
      const edge = Math.abs(x / width - .5) * 2;
      // Smoothly clear the central reading column, never dim the underlying article.
      return 1 - smooth((time - 4.2) / .8) * (1 - smooth((edge - .42) / .36)) * .96;
    };
    const endAlpha = time => 1 - smooth((time - 9.05) / .95);
    function piece(p, time) {
      const age = time - p.birth;
      if (age < 0 || age > p.life) return;
      const x = p.x + slide(p.vx, age, 1.35) + Math.sin(age * 2.4 + p.phase) * p.drift * Math.min(age, 1);
      const y = p.y + slide(p.vy, age, 1.05) + p.fall * age * age * .28 + 26 * age;
      if (x < -40 || x > width + 40 || y < -40 || y > height + 40) return;
      const face = Math.sin(age * p.flip + p.phase);
      const turn = p.angle + age * p.spin + .30 * Math.sin(age * 3 + p.phase);
      const w = p.w * (.12 + .88 * Math.abs(face));
      const h = p.h * (.70 + .30 * Math.abs(Math.cos(age * 3 + p.phase)));
      const a = smooth(age / .10) * (1 - smooth((age - p.life + .65) / .65)) * edgeAlpha(x, time) * endAlpha(time);
      if (a < .015) return;
      const [base, light, dark] = foil[p.colour];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.globalAlpha = a * .95;
      ctx.fillStyle = face > 0 ? base : dark;
      ctx.beginPath();
      if (p.kind === 'diamond') {
        ctx.moveTo(0, -h * .65); ctx.lineTo(w * .65, 0); ctx.lineTo(0, h * .65); ctx.lineTo(-w * .65, 0);
      } else {
        const twist = Math.sin(age * 2.6 + p.phase) * w * .18;
        ctx.moveTo(-w / 2 + twist, -h / 2); ctx.lineTo(w / 2 + twist, -h / 2);
        ctx.lineTo(w / 2 - twist, h / 2); ctx.lineTo(-w / 2 - twist, h / 2);
      }
      ctx.closePath();
      ctx.fill();
      // A smaller reflective face makes the foil look folded, not like flat squares.
      ctx.globalAlpha = a * (.32 + .55 * Math.pow(Math.abs(face), 4));
      ctx.fillStyle = light;
      ctx.beginPath(); ctx.moveTo(-w * .42, -h * .43); ctx.lineTo(w * .38, -h * .43); ctx.lineTo(-w * .38, h * .26); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    function ribbon(r, time) {
      const age = time - r.birth;
      if (age < 0 || age >= r.life) return;
      const x = r.x + slide(r.vx, age, .78);
      const y = r.y + slide(r.vy, age, .72) + 40 * scale * age * age;
      const extension = smooth(age / .63);
      const opacity = smooth(age / .12) * (1 - smooth((age - r.life + .75) / .75)) * endAlpha(time);
      if (opacity < .015) return;
      const light = foil[r.colour][1];
      const n = 40;
      // A spatial helix with changing normal and reflected face: satin streamer.
      const point = q => {
        const phase = q * TAU * 2.4 + r.phase + age * r.spin;
        return {
          x: x + r.side * q * r.len * extension * .78 + Math.sin(phase) * r.curl * extension,
          y: y + q * r.len * extension * .48 + Math.cos(phase) * r.curl * extension * .67,
          phase
        };
      };
      const section = q => {
        const p = point(q);
        const next = point(q + .014);
        const angle = Math.atan2(next.y - p.y, next.x - p.x) + Math.PI / 2;
        const face = Math.cos(p.phase);
        const half = r.width * (.14 + .86 * Math.abs(face)) * .5 * (1 - .27 * q);
        return { x: p.x, y: p.y, dx: Math.cos(angle) * half, dy: Math.sin(angle) * half, face };
      };
      let a = section(0);
      for (let i = 1; i <= n; i++) {
        const b = section(i / n);
        const alpha = opacity * edgeAlpha((a.x + b.x) * .5, time);
        if (alpha > .012) {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = satin[r.colour][Math.round((b.face + 1) * 24)];
          ctx.beginPath(); ctx.moveTo(a.x + a.dx, a.y + a.dy); ctx.lineTo(b.x + b.dx, b.y + b.dy);
          ctx.lineTo(b.x - b.dx, b.y - b.dy); ctx.lineTo(a.x - a.dx, a.y - a.dy); ctx.closePath(); ctx.fill();
          ctx.globalAlpha = alpha * .5;
          ctx.strokeStyle = light; ctx.lineWidth = .55 * scale;
          ctx.beginPath(); ctx.moveTo(a.x + a.dx, a.y + a.dy); ctx.lineTo(b.x + b.dx, b.y + b.dy); ctx.stroke();
        }
        a = b;
      }
    }

    const started = performance.now();
    function frame(now) {
      if (!active) return;
      const time = Math.max(0, (now - started) / 1000);
      if (time >= duration) { stop(); return; }
      // Monotone after a short entrance; exact zero from the five-second mark.
      veil.style.opacity = String(time >= 5 ? 0 : .82 * smooth(time / .24) * (1 - smooth((time - .24) / 4.76)));
      const textAlpha = time < 2 || time >= 5 ? 0 : smooth((time - 2) / .45) * (1 - smooth((time - 4.15) / .85));
      greeting.hidden = textAlpha === 0;
      greeting.style.opacity = String(textAlpha);
      greeting.style.transform = 'translateY(-5vh) scale(' + (.92 + .08 * smooth((time - 2) / .7)) + ')';
      ctx.clearRect(0, 0, width, height);
      for (const r of ribbons) ribbon(r, time);
      for (const p of pieces) piece(p, time);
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
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && active) stop(); });
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', e => { if (e.persisted) { pendingAuto = true; start(); } });
  if (!motion.matches) start(); else pendingAuto = false;
})();
