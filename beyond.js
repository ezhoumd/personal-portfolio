/* ================================================================
   beyond.js — the "beyond the nuts and bolts" drawer on the homepage:
   the photo montage on the tab, the pixel fish tank, and the camera
   that flashes and feeds out a roll of film as you scroll down.
   (site.js opens and closes the drawer and shows photos full size.)
================================================================ */
(() => {
  const tab = document.querySelector('.log-tab--plain'), drawer = document.querySelector('.log-drawer--plain');
  if (!tab || !drawer) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- Hovering the tab flicks through the photos ---
  // 260 ms a photo is quick but stays under the flashing-content limit
  const box = tab.querySelector('.montage');
  if (box && !calm) {
    // A pile of the last three photos, with emoji and paper shapes stuck to the top one
    const SHAPES = ['M12 1l3 7 8 .6-6 5 2 7.9-7-4.3-7 4.3 2-7.9-6-5 8-.6z', 'M1 12c3-8 5-8 7 0s4 8 7 0 4-8 8-2', 'M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4', 'M12 21C2 14 2 5 8 5c3 0 4 3 4 3s1-3 4-3c6 0 6 9-4 16z'];
    const TINTS = ['#E2653A', '#2F8F6B', '#3B87B5', '#E5A81F'];
    let ready, timer, n = 0;
    const load = () => {
      ready = [];
      box.dataset.shots.split(' ').forEach(s => {
        const [src, pop] = s.split('|'), im = new Image();
        im.alt = '';
        im.src = src;
        im.decode().then(() => { ready.push([im, pop]); }, () => {});
      });
    };
    const sticker = (at, html, turn) => {
      const el = document.createElement('span');
      el.className = `montage-sticker montage-sticker--${at}`;
      el.innerHTML = html;
      el.animate([{ transform: `rotate(${turn - 50}deg) scale(0.2)` }, { transform: `rotate(${turn + 10}deg) scale(1.25)`, offset: 0.6 }, { transform: `rotate(${turn}deg)` }], { duration: 230, easing: 'ease-out', fill: 'both' });
      return el;
    };
    const next = () => {
      if (!ready.length) return;
      const [im, pop] = ready[n++ % ready.length], turn = (n * 37 % 15) - 7;
      const shape = k => `<svg viewBox="0 0 24 24" fill="${k % 4 === 0 || k % 4 === 3 ? TINTS[k % 4] : 'none'}" stroke="${TINTS[(n + k) % 4]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${SHAPES[k % 4]}"/></svg>`;
      im.style.rotate = `${turn}deg`;
      box.querySelectorAll('.montage-sticker').forEach(e => e.remove());
      box.append(im);                                                                  // appending again moves it to the top
      while (box.children.length > 3) box.firstElementChild.remove();
      im.animate([{ transform: `translate(${n % 2 ? 40 : -40}px, 26px) scale(0.86)` }, { transform: 'none' }], { duration: 170, easing: 'cubic-bezier(0.2, 1.4, 0.5, 1)' });
      const [a, b] = [...new Intl.Segmenter().segment(pop)].map(x => x.segment);
      box.append(sticker('tl', a || '⭐', -14), sticker('br', b || a || '⭐', 12), sticker('tr', shape(n), 10), sticker('bl', shape(n + 2), -10));
      box.classList.add('is-on');
    };
    const start = () => { if (!ready) load(); clearInterval(timer); next(); timer = setInterval(next, 260); };
    const stop = () => { clearInterval(timer); box.classList.remove('is-on'); };
    tab.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') start(); });
    tab.addEventListener('pointerleave', stop);
    tab.addEventListener('focus', () => { if (tab.matches(':focus-visible') && !drawer.open) start(); });
    tab.addEventListener('blur', stop);
    tab.addEventListener('click', stop);
  }

  // --- The fish tank: drawn on a tiny canvas, each dot shown 4 px wide ---
  const DOT = 4;
  const INK = { o: '#F08A24', d: '#B9521A', l: '#FFC259', t: '#F6A63C', k: '#1A1A1A', w: '#FFFFFF', b: '#27B4E8', r: '#E23B3B', s: '#8FA3A0' };
  const GOURAMI = ['......ddddd......', '....dooooooo.....', 't..doooooooooo...', 'tt.ooooolooookwo.', '.ttooooollooooooo', 'tt.ooooolloooooo.', 't..dooooloooooo..', '....dooooooo.....', '......dddd.......'];
  const TETRA = ['..ssss..', 'r.bbbbkb', '.rrrsss.'];

  function aquarium(cv) {
    const g = cv.getContext('2d'), back = document.createElement('canvas');
    let W = 0, H = 0, floor = 0, far = [], near = [], bubbles = [];
    const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
    const dot = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

    const plant = () => {
      const r = seeded(77), pick = a => a[Math.floor(r() * a.length)];
      far = []; near = [];
      for (let x = 3; x < W; x += 5 + r() * 6) {
        const mid = Math.abs(x / W - 0.5) < 0.13;       // leave a clearing with the big sword plant
        far.push({ kind: 'stem', x, h: H * (mid ? 0.2 : 0.42 + r() * 0.36), c: pick(['#8FB81E', '#A9CC2B', '#7DA51B']), hi: pick(['#CFE650', '#DDF06A']), p: r() * 6 });
      }
      for (let i = 0; i < 6; i++) far.push({ kind: 'leaf', x: W * 0.5 + (i - 2.5) * 3, h: H * (0.45 + r() * 0.2), c: i % 2 ? '#4E8A1C' : '#66A324', lean: (i - 2.5) * 3.2, p: r() * 6 });
      [[0.4, 0.4, -9], [0.42, 0.27, -3], [0.72, 0.58, 11]].forEach(([x, h, lean]) => far.push({ kind: 'lily', x: W * x, h: H * h, lean, p: r() * 6 }));
      for (let x = 0; x < W; x += 1.6 + r() * 1.6) near.push({ kind: 'blade', x, h: 5 + r() * H * 0.17, c: pick(['#3F7A1A', '#5C9A1F', '#82B828', '#2F5E16']), p: x * 0.09 + r() });
    };

    const scenery = () => {
      back.width = W; back.height = H;
      const b = back.getContext('2d'), r = seeded(5), put = (x, y, c, w = 1, h = 1) => { b.fillStyle = c; b.fillRect(Math.round(x), Math.round(y), w, h); };
      const water = ['#F4FBDD', '#E7F4CB', '#D6EABA', '#C2DDA9', '#A9CB98', '#8FB688'];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const v = y / floor * (water.length - 1) + ((x + y) % 2 ? 0.25 : -0.25);    // checkered blend between bands
        put(x, y, water[Math.max(0, Math.min(water.length - 1, Math.round(v)))]);
      }
      for (let i = 0; i < W * 0.3; i++) {                                              // driftwood
        const x = W * 0.6 + i, y = floor - 2 - Math.pow(i / (W * 0.3), 0.7) * H * 0.42 + Math.sin(i * 0.5);
        put(x, y, '#4A3322', 1, 3); put(x, y, '#6E4E33');
      }
      for (let x = 0; x < W; x++) {
        const y = floor + Math.round(Math.sin(x * 0.08) + Math.sin(x * 0.21) * 0.7);
        put(x, y, '#2B221B', 1, H - y);
        if (r() < 0.6) put(x, y + r() * (H - y), r() < 0.5 ? '#45372B' : '#5A4838');
      }
      put(0, 0, '#14181A', W, 3); put(0, 3, '#FFFFFF', W);                             // rim and light
    };

    const draw = {
      blade(q, t) {
        for (let y = 0; y < q.h; y++) dot(q.x + Math.sin(t * 1.5 + q.p + y * 0.1) * 3.2 * Math.pow(y / q.h, 1.5), floor + 2 - y, q.c);
      },
      stem(q, t) {
        for (let y = 0; y < q.h; y++) {
          const x = q.x + Math.sin(t * 1.1 + q.p + y * 0.07) * 3.5 * Math.pow(y / q.h, 1.4);
          dot(x, floor - y, q.c);
          if (y > 6 && y % 4 === 0) { const w = y > q.h - 6 ? 1 : 2 + (y >> 2) % 2; dot(x - w, floor - y, q.hi, w); dot(x + 1, floor - y, q.hi, w); dot(x - w - 1, floor - y - 1, q.c); dot(x + w + 1, floor - y - 1, q.c); }
        }
      },
      leaf(q, t) {
        for (let y = 0; y < q.h; y++) {
          const k = y / q.h, w = Math.max(1, Math.round(Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.08)) * 4));
          dot(q.x + q.lean * k * k + Math.sin(t * 0.9 + q.p + k) * 2 * k - w / 2, floor - y, q.c, w);
        }
      },
      lily(q, t) {                                                                     // a curving stem under a notched red pad
        let x;
        for (let y = 0; y < q.h; y++) { const k = y / q.h; x = q.x + q.lean * k * k + Math.sin(t * 0.8 + q.p + y * 0.05) * 3 * k; dot(x, floor - y, y % 3 ? '#8A4A34' : '#A5603F'); }
        const y = floor - q.h;
        dot(x - 5, y, '#B5432F', 4); dot(x, y, '#B5432F', 6); dot(x - 4, y - 1, '#D9694A', 3); dot(x + 1, y - 1, '#D9694A', 4); dot(x - 3, y + 1, '#8C2F25', 7); dot(x - 1, y + 2, '#8C2F25', 3);
      },
    };

    const fish = (art, x, y, left, flick) => art.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.' || (flick && i === 0)) return;                                    // a shorter tail every other beat
      dot(x + (left ? row.length - 1 - i : i), y + j, INK[c]);
    }));

    // Position along a lap: across the tank one way, a short pause out of sight, then back
    const lap = (t, speed, len, wait) => {
      const run = W + len * 2, one = run / speed + wait, i = Math.floor(t / one), left = i % 2 === 1;
      const d = Math.min((t % one) * speed, run) - len;
      return [left ? W - d - len : d, left];
    };

    // Fish follow their place in the lap, but dart away from the cursor and drift back after
    const SCHOOL = [[0, 0], [9, 5], [11, -5], [19, 1], [21, 8], [28, -3], [30, 5], [38, 1], [4, -8]];
    const swimmer = (w, h, fear, dash, pull) => ({ w, h, fear, dash, pull, x: 0, y: 0, vx: 0, vy: 0 });
    const school = SCHOOL.map((_, i) => swimmer(8, 3, 24, 1000, 4 + (i * 5 % 9) * 0.35)), big = swimmer(17, 9, 20, 520, 3.5);
    let scare = null;
    const swim = (f, x, y, left, dt) => {
      for (let i = 0; i < 3; i++) {
        const h = dt / 3;
        if (scare) {
          const dx = x + f.x + f.w / 2 - scare.x, dy = y + f.y + f.h / 2 - scare.y, d = Math.hypot(dx, dy) || 1;
          if (d < f.fear) { const a = f.dash * (1 - d / f.fear) + f.dash * 0.15; f.vx += dx / d * a * h; f.vy += dy / d * a * h * 0.8; }
        }
        f.vx += (-f.pull * f.x - 2.8 * f.vx) * h;
        f.vy += (-f.pull * f.y - 2.8 * f.vy) * h;
        f.x += f.vx * h; f.y += f.vy * h;
        const py = Math.max(6, Math.min(floor - f.h - 3, y + f.y));                    // stay in the water
        if (py !== y + f.y) { f.y = py - y; f.vy = 0; }
      }
      const pace = f.vx + (left ? -20 : 20), fast = Math.hypot(f.vx, f.vy) > 14;       // turn to face the way it is really going
      return [x + f.x, y + f.y, Math.abs(pace) > 5 ? pace < 0 : left, fast];
    };

    const frame = (t, dt = 0) => {
      g.drawImage(back, 0, 0);
      far.forEach(q => draw[q.kind](q, t));
      const [tx, tl] = lap(t + 4, 21, 48, 2);
      SCHOOL.forEach(([dx, dy], i) => {
        const [x, y, left, fast] = swim(school[i], tx + (tl ? dx : 38 - dx), H * 0.27 + dy + Math.sin(t * 1.7 + i) * 1.4, tl, dt);
        fish(TETRA, x, y, left, Math.floor(t * (fast ? 14 : 7) + i) % 2);
      });
      const [gx, gl] = lap(t, 17, 17, 1), [x, y, left, fast] = swim(big, gx, H * 0.5 + Math.sin(t * 0.9) * H * 0.07, gl, dt);
      fish(GOURAMI, x, y, left, Math.floor(t * (fast ? 10 : 4)) % 2);
      bubbles.forEach(b => {
        const y = floor - ((t * b.v + b.o) % (floor - 4));
        dot(b.x + Math.sin(t * 2 + b.o), y, '#FFFFFF', b.s, b.s);
      });
      near.forEach(q => draw.blade(q, t));
    };

    const size = () => {
      const w = Math.ceil(cv.parentElement.clientWidth / DOT), h = Math.ceil(cv.parentElement.clientHeight / DOT);
      if (!w || !h || (w === W && h === H)) return;
      W = cv.width = w; H = cv.height = h;
      cv.style.width = w * DOT + 'px'; cv.style.height = h * DOT + 'px';
      floor = H - 8;
      const r = seeded(31);
      bubbles = Array.from({ length: 9 }, (_, i) => ({ x: W * (i < 5 ? 0.12 : 0.88) + r() * 5, v: 9 + r() * 7, o: r() * 200, s: r() < 0.3 ? 2 : 1 }));
      plant(); scenery(); frame(clock);
    };

    let clock = calm ? 5 : 0.6, last = 0, seen = true, calmDown;
    const spook = e => { const b = cv.getBoundingClientRect(); scare = { x: (e.clientX - b.left) / DOT, y: (e.clientY - b.top) / DOT }; clearTimeout(calmDown); };
    cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') spook(e); });
    cv.addEventListener('pointerdown', e => { spook(e); if (e.pointerType !== 'mouse') calmDown = setTimeout(() => { scare = null; }, 700); });   // a tap on phones
    cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') scare = null; });
    new ResizeObserver(size).observe(cv.parentElement);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { root: drawer }).observe(cv);
    const tick = now => {
      if (!drawer.open) { last = 0; return; }
      if (seen && now - last > 66) {                                                   // about 15 frames a second suits pixels
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
        clock += dt;
        last = now;
        if (W) frame(clock, dt);
      }
      requestAnimationFrame(tick);
    };
    return () => { size(); if (!calm) requestAnimationFrame(tick); };
  }

  // --- The camera: flashes as it scrolls in, then film feeds out of it ---
  // The film follows the furthest point scrolled to, so scrolling back up leaves it alone
  function camera() {
    const cam = drawer.querySelector('.film-cam'), path = cam.querySelector('.film-path'), pics = path.querySelector('.film');
    const reel = path.querySelector('.film-roll'), shots = cam.closest('.shots');
    const play = (sel, frames, o) => cam.querySelector(sel).animate(frames, o);
    let goal = 0, out = 0, wound = 0, fired = 0, busy = false, last = 0;

    const place = () => {
      const x = out * (path.clientWidth - 18);
      pics.style.transform = `translateX(${x - pics.offsetWidth}px)`;
      reel.style.transform = `translateX(${x}px) scaleX(${1 - out * 0.5})`;
      reel.style.opacity = out > 0.002 ? 1 : 0;
      const step = Math.floor(x / 78);                                                 // wind on once per frame
      if (step > wound) {
        wound = step;
        play('.cam-lever', [{ transform: 'scaleX(1)' }, { transform: 'scaleX(-0.9)', offset: 0.5 }, { transform: 'scaleX(1)' }], { duration: 480, easing: 'ease-in-out' });
      }
    };
    const ease = now => {
      const dt = Math.min(50, now - last); last = now;
      if (now - fired > 380) out += (goal - out) * (1 - Math.exp(-dt / 140));         // the flash comes first
      if (goal - out < 0.001) out = goal;
      place();
      if (out < goal && drawer.open) requestAnimationFrame(ease); else busy = false;
    };
    const fire = () => {
      fired = performance.now();
      play('.cam-burst', [{ opacity: 0.9, transform: 'scale(0.3)' }, { opacity: 0.8, transform: 'scale(0.8)', offset: 0.35 }, { opacity: 0, transform: 'scale(0.9)' }], { duration: 480, easing: 'ease-out' });
      play('.cam-button', [{ transform: 'translateY(4px)' }, { transform: 'none' }], { duration: 260, easing: 'steps(2)' });
    };
    const scroll = () => {
      const from = shots.offsetTop - drawer.clientHeight + cam.offsetHeight, to = drawer.scrollHeight - drawer.clientHeight;
      const p = Math.min(1, (drawer.scrollTop - from) / (to - from - 4));
      if (p <= 0 || calm) return;
      if (!fired) fire();
      // the first bit comes out quickly, so there is something to see right after the flash
      goal = Math.max(goal, Math.min(1, 0.14 * Math.min(1, p / 0.04) + 0.86 * p));
      if (!busy && goal > out) { busy = true; last = performance.now(); requestAnimationFrame(ease); }
    };
    drawer.addEventListener('scroll', scroll, { passive: true });
    new ResizeObserver(place).observe(path);

    // Cards drop onto the board as they come into view
    const cards = [...drawer.querySelectorAll('.pins--wide .log-item')];
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && drawer.open) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { root: drawer, threshold: 0.1 });
    return {
      load: () => { cards.forEach(c => io.observe(c)); if (calm) out = goal = 1; place(); },
      // Rewound while closed, so it plays again next time
      rewind: () => { io.disconnect(); cards.forEach(c => c.classList.remove('is-in')); goal = out = wound = fired = 0; },
    };
  }

  let swim, film;
  new MutationObserver(() => {
    if (drawer.open) {
      if (!film) { swim = aquarium(drawer.querySelector('.tank canvas')); film = camera(); }
      swim(); film.load();
    } else { film?.rewind(); drawer.scrollTop = 0; }
  }).observe(drawer, { attributes: true, attributeFilter: ['open'] });
})();
