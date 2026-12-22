/* ================================================================
   site.js — behaviour shared by the homepage and every project page:
   blueprint mode, hover previews, the turntable, page transitions.
================================================================ */
(() => {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover)').matches;

  // --- Blueprint mode: nav button or the B key, remembered between visits ---
  // (the saved choice is applied by a one-liner in <head>, before first paint)
  const btn = document.getElementById('blueprint-toggle');
  const isOn = () => root.dataset.theme === 'blueprint';
  function setBlueprint(on) {
    if (on) root.dataset.theme = 'blueprint'; else delete root.dataset.theme;
    btn?.setAttribute('aria-pressed', on);
    try { localStorage.setItem('theme', on ? 'blueprint' : ''); } catch {}
    if (!on) dims.hidden = true;
  }
  function toggle() {
    const flip = () => setBlueprint(!isOn());
    if (!document.startViewTransition || calm) return flip();
    document.startViewTransition(flip).ready.catch(() => {});
  }
  btn?.setAttribute('aria-pressed', isOn());
  btn?.addEventListener('click', toggle);
  document.addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'b' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    toggle();
  });

  // --- In blueprint mode, cards get dimensioned like a drawing on hover ---
  const dims = document.createElement('div');
  dims.className = 'dims';
  dims.hidden = true;
  dims.setAttribute('aria-hidden', 'true');
  dims.innerHTML = '<span class="dim dim-w"><b></b></span><span class="dim dim-h"><b></b></span>';
  document.body.append(dims);
  if (canHover) document.addEventListener('mouseover', e => {
    const card = isOn() && e.target.closest('.project-card, .featured-card, .profile-card, .project-article');
    dims.hidden = !card;
    if (!card) return;
    // offset sizes ignore the hover transform, so the numbers don't wobble
    const r = card.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight;
    dims.style.cssText = `left:${r.left + r.width / 2 - w / 2 + scrollX}px;top:${r.top + r.height / 2 - h / 2 + scrollY}px;width:${w}px;height:${h}px`;
    dims.querySelector('.dim-w b').textContent = w;
    dims.querySelector('.dim-h b').textContent = h;
  });

  // --- Cards with a clip play it on hover; it only downloads when needed ---
  if (canHover && !calm) document.querySelectorAll('[data-clip]').forEach(card => {
    const wrap = card.querySelector('.pcard-img-wrap, .fcard-img-wrap');
    let v;
    card.addEventListener('mouseenter', () => {
      if (!v) {
        v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, src: card.dataset.clip });
        v.className = 'card-clip';
        v.addEventListener('playing', () => v.classList.add('is-on'));
        wrap.append(v);
      }
      v.play().catch(() => {});
    });
    card.addEventListener('mouseleave', () => { v.pause(); v.classList.remove('is-on'); });
  });

  // --- Turntable: a strip of rendered frames. Turns by itself, follows the mouse ---
  document.querySelectorAll('.turntable').forEach(el => {
    const n = +el.dataset.frames;
    let frame = 0, held = false, seen = false;
    const show = f => {
      frame = ((f % n) + n) % n;
      const i = Math.floor(frame);              // 6 x 6 sheet
      el.style.backgroundPosition = `${i % 6 * 20}% ${Math.floor(i / 6) * 20}%`;
    };
    const card = el.closest('a');
    card.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      held = true;
      const r = card.getBoundingClientRect();
      show((e.clientX - r.left) / r.width * n);
    });
    card.addEventListener('pointerleave', () => { held = false; });
    new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; }).observe(el);
    if (!calm) setInterval(() => { if (seen && !held && !document.hidden) show(frame + 1); }, 110);
  });

  // --- Clicking a card morphs its picture into the project page's hero ---
  document.addEventListener('click', e => {
    const pic = e.target.closest('.project-card, .featured-card')?.querySelector('.pcard-img-wrap, .fcard-img-wrap');
    if (!pic || e.metaKey || e.ctrlKey || e.shiftKey) return;
    pic.style.viewTransitionName = 'project-hero';
  });
  addEventListener('pageshow', () => {
    document.querySelectorAll('.pcard-img-wrap, .fcard-img-wrap').forEach(p => { p.style.viewTransitionName = ''; });
  });
})();
