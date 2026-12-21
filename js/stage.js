/* stage.js: the moving background and the 3D touches.
   - A fixed SVG behind the page: tech logos, bits of code and numbers drift in depth.
     Nearby pieces link up and pass small packets along the link.
   - Mouse or finger: pieces near it move aside and link to it; a tap or click sends a ripple.
   - Scrolling pushes the pieces up or down by their depth (parallax), faster scroll = more push.
   - 3D: buttons and photo cards tilt toward the pointer; on touch they tilt while pressed.
   - prefers-reduced-motion: the background is drawn once and stays still; no tilt.
   - Paused while the tab is hidden. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const me = document.currentScript;
  const sprite = new URL('../img/logos.svg', me.src).href;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ar = document.documentElement.lang === 'ar';

  const LOGOS = ['laravel', 'php', 'nodedotjs', 'typescript', 'angular', 'react', 'flutter', 'postgresql',
    'docker', 'odoo', 'python', 'redis', 'rabbitmq', 'grpc', 'linux', 'nginx', 'ionic', 'mysql', 'sqlite',
    'graphql', 'vuedotjs', 'nestjs', 'firebase', 'githubactions'];
  const CODE = ['fn()', '=>', 'async', 'await', '{ }', '</>', 'SELECT *', 'git push', '200 OK', '0x1F', '404',
    '75.000', 'λ', 'if (online)', 'sync()', '[ ]', '&&', 'O(n)', '1011', 'Σ', '3.14', 'JSON', 'null', '++i',
    'return', 'docker up', 'try { }', '=== ', '#!', '%'];
  const CODE_AR = ['دفع()', 'مخزون', '٢٠٢٦', 'طلب ٧٥', 'إذا()', 'فاتورة'];
  const words = ar ? CODE.concat(CODE_AR) : CODE;

  const svg = document.createElementNS(NS, 'svg');
  svg.id = 'stage';
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const links = document.createElementNS(NS, 'path'); links.setAttribute('class', 'ln');
  const hot = document.createElementNS(NS, 'path'); hot.setAttribute('class', 'hot');
  const dots = document.createElementNS(NS, 'path'); dots.setAttribute('class', 'pk');
  const ring = document.createElementNS(NS, 'circle'); ring.setAttribute('class', 'ring'); ring.setAttribute('r', 0);
  svg.append(links, hot, dots, ring);
  document.body.prepend(svg);

  let W = 0, H = 0, small = false;
  const nodes = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];

  function make(i) {
    const logo = i % 2 === 0;
    const z = rnd(.45, 1);                     // depth: 1 is near
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', logo ? 'lg' : 'cd');
    let el;
    if (logo) {
      el = document.createElementNS(NS, 'use');
      el.setAttribute('href', sprite + '#' + pick(LOGOS));
      el.setAttribute('width', 24); el.setAttribute('height', 24);
      el.setAttribute('x', -12); el.setAttribute('y', -12);
    } else {
      el = document.createElementNS(NS, 'text');
      el.textContent = pick(words);
    }
    g.append(el);
    svg.insertBefore(g, ring);
    const a = rnd(0, Math.PI * 2), sp = rnd(.08, .22);
    return { g, el, logo, z, x: rnd(0, W), y: rnd(0, H), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      bx: Math.cos(a) * sp, by: Math.sin(a) * sp, r: rnd(0, 360), vr: rnd(-.08, .08), heat: 0, ph: Math.random() };
  }

  function size() {
    W = innerWidth; H = innerHeight;
    small = W < 700;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const want = small ? 22 : Math.min(44, Math.round(W * H / 30000));
    while (nodes.length < want) nodes.push(make(nodes.length));
    while (nodes.length > want) nodes.pop().g.remove();
  }
  size();

  // pointer, ripple, scroll
  const P = { x: -999, y: -999, on: false, t: 0 };
  const R = { x: 0, y: 0, t: -1 };
  let lastY = scrollY, push = 0;
  const point = (x, y) => { P.x = x; P.y = y; P.on = true; P.t = performance.now(); };
  addEventListener('pointermove', e => point(e.clientX, e.clientY), { passive: true });
  addEventListener('touchmove', e => { const t = e.touches[0]; if (t) point(t.clientX, t.clientY); }, { passive: true });
  addEventListener('pointerdown', e => {
    point(e.clientX, e.clientY);
    R.x = e.clientX; R.y = e.clientY; R.t = performance.now();
    for (const n of nodes) {                    // the ripple pushes pieces outward
      const dx = n.x - R.x, dy = n.y - R.y, d = Math.hypot(dx, dy) || 1;
      if (d < 260) { const f = (1 - d / 260) * 3.2 * n.z; n.vx += dx / d * f; n.vy += dy / d * f; n.vr += f * .6; n.heat = 1; }
    }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { P.on = false; });
  addEventListener('scroll', () => { const y = scrollY; push += y - lastY; lastY = y; }, { passive: true });
  addEventListener('resize', size, { passive: true });

  const f1 = n => n.toFixed(1);
  let prev = performance.now(), run = !still;

  function frame(now) {
    const dt = Math.min(48, now - prev) / 16.7; prev = now;
    const near = small ? 120 : 150, reach = small ? 130 : 190;
    if (P.on && now - P.t > 2500 && small) P.on = false; // a finger that lifted stops attracting
    const sp = push * .9; push = 0;                      // scroll moves pieces by depth
    let dl = '', dh = '', dp = '';

    for (const n of nodes) {
      // pointer: move aside and warm up
      if (P.on) {
        const dx = n.x - P.x, dy = n.y - P.y, d = Math.hypot(dx, dy);
        if (d < reach && d > 0) {
          const f = (1 - d / reach) * .35 * n.z;
          n.vx += dx / d * f * dt; n.vy += dy / d * f * dt;
          n.heat = Math.max(n.heat, 1 - d / reach);
          dh += `M${f1(P.x)} ${f1(P.y)}L${f1(n.x)} ${f1(n.y)}`;
        }
      }
      // ease back to the base drift
      n.vx += (n.bx - n.vx) * .02 * dt; n.vy += (n.by - n.vy) * .02 * dt;
      n.vr += ((n.vr > 0 ? .06 : -.06) - n.vr) * .02 * dt;
      n.x += n.vx * dt; n.y += n.vy * dt - sp * n.z * .35; n.r += n.vr * dt;
      n.heat *= Math.pow(.96, dt);
      const m = 40;
      if (n.x < -m) n.x += W + 2 * m; else if (n.x > W + m) n.x -= W + 2 * m;
      if (n.y < -m) { n.y += H + 2 * m; refresh(n); } else if (n.y > H + m) { n.y -= H + 2 * m; refresh(n); }
      const s = (small ? .8 : 1) * (.7 + n.z * .6) * (1 + n.heat * .45);
      n.g.setAttribute('transform', `translate(${f1(n.x)} ${f1(n.y)}) rotate(${f1(n.logo ? n.r : n.r * .15)}) scale(${s.toFixed(3)})`);
      n.g.style.opacity = (n.logo ? .2 : .22) + n.z * .16 + n.heat * .28;
    }

    // pieces that are close link up and pass a packet along
    let packets = 0;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j], dx = a.x - b.x, dy = a.y - b.y;
        if (Math.abs(dx) > near || Math.abs(dy) > near) continue;
        const d = Math.hypot(dx, dy);
        if (d > near) continue;
        dl += `M${f1(a.x)} ${f1(a.y)}L${f1(b.x)} ${f1(b.y)}`;
        if (packets < 24 && a.logo !== b.logo) {
          const t = (now / 2200 + a.ph + b.ph) % 1, px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t;
          dp += `M${f1(px - 1.6)} ${f1(py)}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0`;
          packets++;
        }
      }
    }
    links.setAttribute('d', dl); hot.setAttribute('d', dh); dots.setAttribute('d', dp);

    // ripple ring
    if (R.t > 0) {
      const k = (now - R.t) / 700;
      if (k < 1) { ring.setAttribute('cx', R.x); ring.setAttribute('cy', R.y); ring.setAttribute('r', f1(20 + k * 240)); ring.style.opacity = (1 - k) * .5; }
      else { ring.style.opacity = 0; R.t = -1; }
    }
    if (run) requestAnimationFrame(frame);
  }

  function refresh(n) {        // a piece that leaves the screen comes back as a new one
    if (n.logo) n.el.setAttribute('href', sprite + '#' + pick(LOGOS));
    else n.el.textContent = pick(words);
    n.x = rnd(0, W);
  }

  if (still) { frame(performance.now()); }
  else {
    requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => {
      run = !document.hidden;
      if (run) { prev = performance.now(); requestAnimationFrame(frame); }
    });
  }

  // 3D tilt on buttons and photo cards
  if (still) return;
  const TILT = '.go a, .main, .price, .top .call, .send, .copy, .save, .say-hi img, .strip a, .two img, .pick span, .acts button';
  const max = 9;
  function tilt(el, x, y) {
    const r = el.getBoundingClientRect();
    const px = (x - r.left) / r.width, py = (y - r.top) / r.height;
    const big = r.width * r.height > 60000 ? .5 : 1;  // big photos tilt less
    el.style.setProperty('--rx', ((.5 - py) * max * big).toFixed(2) + 'deg');
    el.style.setProperty('--ry', ((px - .5) * max * big).toFixed(2) + 'deg');
    el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
    el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
    el.classList.add('tilt');
  }
  const flat = el => { el.classList.remove('tilt'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); };
  document.querySelectorAll(TILT).forEach(el => {
    el.classList.add('d3');
    el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) tilt(el, e.clientX, e.clientY); }, { passive: true });
    el.addEventListener('pointerdown', e => tilt(el, e.clientX, e.clientY), { passive: true });
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, e => {
      if (t === 'pointerup' && e.pointerType === 'mouse') return; flat(el);
    }, { passive: true }));
  });
})();
