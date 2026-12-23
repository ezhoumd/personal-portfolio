/* ================================================================
   site.js — behaviour shared by the homepage and every project page:
   dark mode, hover previews, build log, page transitions.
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

  // --- Build log: a drawer of progress photos, each of which opens full size ---
  const drawer = document.querySelector('.log-drawer'), view = document.querySelector('.log-view');
  if (drawer) {
    const list = drawer.querySelector('.log-list'), stage = view.querySelector('.log-stage'), note = view.querySelector('figcaption');
    let shots = [], at = 0;
    const show = i => {
      at = (i + shots.length) % shots.length;
      const b = shots[at], item = b.closest('.log-item'), clip = /\.mp4$/.test(b.dataset.src);
      const text = item.querySelector('.log-caption')?.textContent || '', date = item.querySelector('.log-date')?.textContent;
      const el = document.createElement(clip ? 'video' : 'img');
      Object.assign(el, clip ? { controls: true, muted: true, loop: true, playsInline: true, autoplay: !calm } : { alt: b.getAttribute('aria-label').replace('View larger: ', '') }, { src: b.dataset.src });
      stage.replaceChildren(el);
      note.textContent = [date, text].filter(Boolean).join(': ') + ` (${at + 1} of ${shots.length})`.slice(text || date ? 0 : 1);
      view.querySelectorAll('.log-step').forEach(s => { s.hidden = shots.length < 2; });
    };
    document.querySelectorAll('[data-log-open]').forEach(b => b.addEventListener('click', () => {
      if (!list.children.length) {
        list.append(drawer.querySelector('template').content.cloneNode(true));
        shots = [...list.querySelectorAll('.log-open')];
      }
      drawer.showModal();
    }));
    // The homepage tab flips through the emoji of everything inside it
    const face = document.querySelector('[data-cycle]'), faces = face?.dataset.cycle.split(' ').filter(Boolean) || [];
    let turn = 0;
    if (faces.length > 1 && !calm) setInterval(() => {
      if (document.hidden || drawer.open) return;
      face.textContent = faces[++turn % faces.length];
      face.animate([{ transform: 'scale(0.3) rotate(-40deg)' }, { transform: 'scale(1.25) rotate(8deg)', offset: 0.6 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    }, 1800);
    list.addEventListener('click', e => {
      const b = e.target.closest('.log-open');
      if (b) { show(shots.indexOf(b)); view.showModal(); }
    });
    view.addEventListener('click', e => { const s = e.target.closest('.log-step'); if (s) show(at + +s.dataset.step); });
    view.addEventListener('keydown', e => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (d && shots.length > 1 && e.target.tagName !== 'VIDEO') { e.preventDefault(); show(at + d); }
    });
    view.addEventListener('close', () => { stage.replaceChildren(); shots[at]?.focus(); });
    // The x closes, and so does a click outside the panel (it lands on the dialog itself)
    [drawer, view].forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));
  }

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
