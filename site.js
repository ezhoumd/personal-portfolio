/* ================================================================
   site.js — behaviour shared by the homepage and every project page:
   dark mode, hover previews, the turntable, page transitions.
================================================================ */
(() => {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover)').matches;

  // --- Dark mode: the nav button, remembered between visits ---
  // (the saved choice is applied by a one-liner in <head>, before first paint)
  const btn = document.getElementById('theme-toggle');
  const isDark = () => root.dataset.theme === 'dark';
  btn?.setAttribute('aria-pressed', isDark());
  btn?.addEventListener('click', () => {
    const flip = () => {
      const on = !isDark();
      if (on) root.dataset.theme = 'dark'; else delete root.dataset.theme;
      btn.setAttribute('aria-pressed', on);
      try { localStorage.setItem('theme', on ? 'dark' : ''); } catch {}
    };
    if (!document.startViewTransition || calm) return flip();
    document.startViewTransition(flip).ready.catch(() => {});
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
