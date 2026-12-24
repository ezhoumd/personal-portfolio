/* ================================================================
   build.js — generates a standalone page per project.

   Run after editing projects.js:

       node build.js

   Writes /<id>/index.html for every project, so each one is reachable
   at its own clean URL (e.g. /blastoise) on any static host — no
   redirects or server config needed. Pages are fully rendered HTML, so
   they work without JavaScript and produce real link previews.
================================================================ */

const fs = require('fs');
const path = require('path');
const PROJECTS = require('./projects.js');

const SITE = 'Ethan Zhou';
const CSS_VERSION = 108;

const esc = s => String(s).replace(/[&<>"]/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E" +
  "%3Crect width='64' height='64' rx='14' fill='%23B0522F'/%3E" +
  "%3Ctext x='32' y='44' font-family='Georgia,serif' font-size='34' font-weight='bold' " +
  "fill='%23F6EEDC' text-anchor='middle'%3EEZ%3C/text%3E%3C/svg%3E";

const LOG_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.8"/><path d="m21 15-4.5-4.5L6 21"/></svg>';

// A side drawer behind a tab on the right edge: the build log on project pages
// and "Beyond the nuts and bolts" on the homepage. The entries sit in a <template>, so
// nothing downloads until it is opened. No items, no drawer.
// [22.2934, 114.1751] -> 22.2934° N, 114.1751° E, linked to a map
const coords = ([lat, lon]) => `<a class="log-coords" href="https://www.google.com/maps?q=${lat},${lon}" target="_blank" rel="noopener">${Math.abs(lat).toFixed(4)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(4)}° ${lon < 0 ? 'W' : 'E'}</a>`;

function drawer({ icon, tab, title, sub, kind, root, items = [], body = '', extra = '' }) {
  if (!items.length && !body) return '';
  const pic = g => {
    if (!g.src) return g.placeholder ? '<div class="log-empty">Photo to come</div>' : '';
    const clip = /\.mp4$/.test(g.src);
    return `<button type="button" class="log-open" data-src="${root}${esc(g.src)}" aria-label="View larger: ${esc(g.alt || g.title || g.caption)}"><img src="${root}${esc(g.thumb || (clip ? g.poster : g.src))}" alt="" loading="lazy"${g.pos ? ` style="object-position:${esc(g.pos)}"` : ""}>${clip ? '<span class="log-play" aria-hidden="true"></span>' : ''}</button>`;
  };
  return `
  <button type="button" class="log-tab log-tab--${kind}" aria-haspopup="dialog" data-log-open><span class="log-icon" aria-hidden="true">${icon}</span><span class="log-label">${tab}</span>${extra}</button>
  <dialog class="log-drawer log-drawer--${kind}" aria-labelledby="log-title">
    <div class="log-head">
      <div><h2 id="log-title">${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>
      <button type="button" class="log-x" data-close aria-label="Close">&times;</button>
    </div>
    ${body ? '<div class="log-list"></div>' : '<ul class="log-list"></ul>'}
    <template>${body || items.map(g => `
      <li class="log-item">
        ${g.title ? `<h3 class="log-date">${esc(g.title)}</h3>` : ''}
        ${pic(g)}
        ${g.caption ? `<p class="log-caption">${esc(g.caption)}</p>` : ''}
      </li>`).join('')}
    </template>
  </dialog>
  <dialog class="log-view" aria-label="Photo">
    <button type="button" class="log-x" data-close aria-label="Close photo">&times;</button>
    <button type="button" class="log-step" data-step="-1" aria-label="Previous">&#8249;</button>
    <figure><div class="log-stage"></div><figcaption></figcaption></figure>
    <button type="button" class="log-step" data-step="1" aria-label="Next">&#8250;</button>
  </dialog>
`;
}

// ---- "Beyond the nuts and bolts" on the homepage (moved by beyond.js) ----
const small = src => src.replace(/\.jpg$/, '-s.jpg');
const photo = g => `<button type="button" class="log-open" data-src="${esc(g.src)}" aria-label="View larger: ${esc(g.alt || g.title)}"><img src="${esc(small(g.src))}" alt="" loading="lazy"${g.pos ? ` style="object-position:${esc(g.pos)}"` : ''}></button>`;

// A blocky camera to match the tank: every part sits on a 4-unit grid
const CAMERA = `
          <svg class="cam" viewBox="0 0 148 100" shape-rendering="crispEdges" aria-hidden="true">
            <g class="cam-rewind"><path fill="#8E979C" d="M20 12h20v8H20z"/><path fill="#C9D0D3" d="M20 12h20v4H20z"/></g>
            <path fill="#5B6469" d="M56 8h36v16H56z"/><path fill="#AEB7BB" d="M60 4h28v4H60zM56 8h36v4H56z"/>
            <path fill="#AEB7BB" d="M12 20h124v16H12z"/><path fill="#DCE1E3" d="M12 20h124v4H12z"/><path fill="#7D878C" d="M12 32h124v4H12z"/>
            <path fill="#A84C2B" d="M8 36h132v48H8z"/><path fill="#8A3C20" d="M8 76h132v8H8z"/><path fill="#C4643F" d="M8 36h132v4H8z"/>
            <path fill="#7D878C" d="M12 84h124v8H12z"/>
            <path fill="#22303A" d="M16 24h20v12H16z"/><path fill="#FFF6D8" d="M20 24h12v8H20z"/>
            <path fill="#22303A" d="M64 12h20v8H64z"/><path fill="#7FB9D6" d="M68 12h12v4H68z"/>
            <path fill="#C9D0D3" d="M60 36h28v4h8v8h4v24h-4v8h-8v4H60v-4h-8v-8h-4V48h4v-8h8z"/>
            <path fill="#22303A" d="M62 42h24v4h6v6h4v16h-4v6h-6v4H62v-4h-6v-6h-4V52h4v-6h6z"/>
            <path fill="#35566B" d="M64 50h20v4h4v12h-4v4H64v-4h-4V54h4z"/><path fill="#7FB9D6" d="M64 54h8v4h-4v4h-4z"/>
            <g class="cam-button"><path fill="#A84C2B" d="M100 12h8v8h-8z"/></g>
            <g class="cam-lever"><path fill="#5B6469" d="M116 12h28v4h-28z"/><path fill="#DCE1E3" d="M136 8h8v8h-8z"/></g>
            <path fill="#8E979C" d="M112 12h12v8h-12z"/>
            <g class="cam-burst"><path fill="#FFFFFF" d="M24 4h4v48h-4zM2 26h48v4H2zM14 16h24v24H14z"/></g>
          </svg>`;

// Rough paper edges for the photo cards, three so neighbours don't match
const WORN = `<svg class="worn" width="0" height="0" aria-hidden="true">${[3, 11, 27].map((seed, i) => `<filter id="worn-${i + 1}" x="-6%" y="-6%" width="112%" height="112%"><feTurbulence type="fractalNoise" baseFrequency="0.055" numOctaves="4" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="3" xChannelSelector="R" yChannelSelector="G"/></filter>`).join('')}</svg>`;
const pin = g => `
          <li class="log-item">${photo(g)}${g.title ? `<h3 class="log-date">${esc(g.title)}</h3>` : ''}${g.at || g.caption ? `<p class="log-caption">${g.at ? coords(g.at) : esc(g.caption)}</p>` : ''}</li>`;
const beyond = ({ tank, film }) => `
      <section class="tank" aria-label="${esc(tank.title)}">
        <div class="tank-glass"><canvas aria-hidden="true"></canvas></div>
        <ul class="pins">${tank.photos.map(pin).join('')}
        </ul>
      </section>
      <section class="shots" aria-label="${esc(film.title)}">
        <div class="film-cam" aria-hidden="true">${CAMERA}
          <div class="film-path"><div class="film">${film.photos.map(g => `<img src="${esc(small(g.src))}" alt="" loading="lazy">`).join('')}</div><span class="film-roll"></span></div>
        </div>
        <ul class="pins pins--wide">${film.photos.map(pin).join('')}
        </ul>
        <p class="gear">${esc(film.gear)}</p>
      </section>
    `;

// The homepage is hand-written; only the part between its drawer markers is generated
const home = (html, it) => html.replace(/(<!-- drawer:start[^>]*-->)[\s\S]*?(\s*<!-- drawer:end -->)/, (m, a, b) => a + drawer({
  icon: `<span data-cycle="${it.emoji.join(' ')}">${it.emoji[0]}</span>`,
  tab: 'beyond the nuts and bolts', title: 'beyond the nuts and bolts', kind: 'plain', root: '', body: beyond(it),
  extra: `<span class="montage" aria-hidden="true" data-shots="${[...it.tank.photos, ...it.film.photos].map(g => `${small(g.src)}|${g.pop || ''}`).join(' ')}"></span>${WORN}`,
}).trimEnd() + b);

function page(p) {
  const tags = p.tags.map(([label, cls]) =>
    `<span class="tag tag--${cls}">${esc(label)}</span>`).join('\n          ');

  const stats = (p.stats || []).length ? `
          <div class="side-stats">
            ${p.stats.map(([v, l]) => `<div class="mstat">
              <span class="mstat-value">${esc(v)}</span>
              <span class="mstat-label">${esc(l)}</span>
            </div>`).join('\n            ')}
          </div>` : '';

  const points = (p.points || []).length ? `
        <ul class="modal-points">
          ${p.points.map(pt => `<li>${esc(pt)}</li>`).join('\n          ')}
        </ul>` : '';

  const sections = (p.sections || []).map(sec => `
        <section class="modal-section">
          <h2 class="modal-section-heading">${esc(sec.heading)}</h2>
          <ul class="modal-points">
            ${sec.points.map(pt => `<li>${esc(pt)}</li>`).join('\n            ')}
          </ul>
        </section>`).join('\n');

  const quote = p.quote ? `
        <blockquote class="modal-quote">${esc(p.quote.text)}<cite>&mdash; ${esc(p.quote.cite)}</cite></blockquote>` : '';

  // Images render at their true aspect ratio unless the entry sets `crop`
  // (e.g. crop: '4/3'), which trims dead space to that ratio instead.
  const gallery = (p.gallery || []).length ? `
        <section class="project-gallery">
          <h2 class="modal-section-heading">Gallery</h2>
          <div class="gallery-grid">
            ${p.gallery.map(g => `<figure class="gallery-item">
              ${/\.mp4$/.test(g.src) ? `<video src="../${esc(g.src)}" poster="../${esc(g.poster)}" aria-label="${esc(g.caption)}" controls muted loop playsinline preload="none"></video>` : `<img src="../${esc(g.src)}" alt="${esc(g.caption || p.title)}" loading="lazy"${
                g.crop ? ` class="is-cropped" style="aspect-ratio:${esc(g.crop)}"` : ''}>`}
              ${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ''}
            </figure>`).join('\n            ')}
          </div>
        </section>` : '';

  const links = (p.links || []).filter(l => l.url && l.url.trim());
  const linkRow = links.length ? `
          <div class="modal-links">
          ${links.map(l => `<a class="btn btn-primary" href="${esc(l.url.trim())}" target="_blank" rel="noopener">${esc(l.label)} &#8599;</a>`).join('\n          ')}
        </div>` : '';

  const media = p.img && p.hero !== false ? `
      <div class="project-hero-media">
        <img src="../${esc(p.img)}" alt="${esc(p.title)}">
      </div>` : '';

  // `wide` figures run full width under the intro; others sit beside it
  const beside = p.figure && !p.figure.wide;
  const figure = p.figure ? `
        <figure class="project-figure${p.figure.wide ? ' project-figure--wide' : ''}">
          <img src="../${esc(p.figure.src)}" width="${p.figure.w}" height="${p.figure.h}" alt="${esc(p.figure.alt)}">
          <figcaption>${esc(p.figure.caption)}</figcaption>
        </figure>` : '';

  const video = p.video ? `
        <section class="project-video">
          <h2 class="modal-section-heading">Watch it run</h2>
          <iframe src="https://www.youtube-nocookie.com/embed/${esc(p.video.id)}?start=${p.video.start || 0}&amp;rel=0" title="${esc(p.video.title)}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
          <p>${esc(p.video.title)}</p>
        </section>` : '';

  const more = p.more ? `
        <p class="project-more">Want more detail? <a href="../${esc(p.more.url)}" target="_blank" rel="noopener">${esc(p.more.label)}</a></p>` : '';

  const log = p.log || [];
  const buildLog = drawer({
    icon: LOG_ICON, tab: `Build log <span class="log-count">${log.length}</span>`, title: 'Build log', sub: `${p.title}, start to finish`, kind: 'timeline', root: '../',
    items: log.map(g => ({ ...g, title: g.date })),
  });

  // Interactive CAD model — see viewer.js
  const cad = p.cad ? `
        <section class="project-cad">
          <h2 class="modal-section-heading">Interactive CAD &middot; ${esc(p.cad.label)}</h2>
          <${p.cad.robot || 'cad'}-viewer src="../${esc(p.cad.src)}" poster="../${esc(p.cad.poster)}" label="${esc(p.cad.label)}"${p.cad.rotate ? ` rotate="${esc(p.cad.rotate)}"` : ''}></${p.cad.robot || 'cad'}-viewer>
        </section>` : '';

  // Sidebar only exists when there is something to put in it
  const hasSide = (p.stats || []).length || (p.links || []).some(l => l.url && l.url.trim());

  const desc = (p.blurb || p.summary || '').slice(0, 200);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(p.title)} &middot; ${SITE}</title>
  <meta name="description" content="${esc(desc)}" />

  <meta property="og:type" content="article" />
  <meta property="og:title" content="${esc(p.title)} &middot; ${SITE}" />
  <meta property="og:description" content="${esc(desc)}" />
  ${p.img ? `<meta property="og:image" content="../${esc(p.img)}" />` : ''}
  <meta name="twitter:card" content="summary_large_image" />

  <script>try{if(localStorage.getItem('theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}</script>
  <link rel="icon" href="${FAVICON}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../style.css?v=${CSS_VERSION}" />
</head>
<body>

  <header class="site-header">
    <a class="header-name" href="../">${SITE}</a>
    <nav class="header-nav" aria-label="Page sections">
      <a href="../#projects">Projects</a>
      <a href="../#background">Background</a>
      <a href="../#contact">Contact</a>
      <button type="button" class="theme-toggle" id="theme-toggle" aria-pressed="false" title="Dark mode" aria-label="Dark mode"><svg viewBox="0 0 16 16" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M6.2 1.6a6.6 6.6 0 1 0 8.2 8.2A5.4 5.4 0 0 1 6.2 1.6z"/></svg><span>Dark</span></button>
    </nav>
  </header>

  <main class="project-page">
    <a class="project-back" href="../#projects">&larr; All projects</a>

    <article class="project-article">${media}

      <div class="project-body">${p.wip ? `
        <div class="wip-notice" role="status">
          <span class="wip-badge">In Progress</span>
          <span>${typeof p.wip === 'string' ? esc(p.wip) : 'This write-up is still being built out &mdash; more detail, photos, and files coming soon.'}</span>
        </div>` : ''}
${p.hero === false ? '' : cad}
        <div class="project-layout${beside ? ' project-layout--figure' : p.figure ? ' project-layout--wide' : hasSide ? '' : ' project-layout--single'}">

          <div class="project-main">
            <div class="modal-tags">
              ${tags}
            </div>

            <h1 class="project-title">${esc(p.title)}</h1>
            ${(p.year || p.meta) ? `<p class="modal-meta">${[p.year, p.meta].filter(Boolean).map(esc).join(' &middot; ')}</p>` : ''}
            <p class="modal-summary">${esc(p.summary)}</p>
${points}${log.length ? `
            <button type="button" class="log-inline" aria-haspopup="dialog" data-log-open>${LOG_ICON} See how it was built</button>` : ''}${beside ? stats + linkRow : ''}${sections}${quote}
          </div>
${beside ? figure : hasSide ? `
          <aside class="project-side">${stats}${linkRow}
          </aside>` : ''}
        </div>
${p.figure && !beside ? figure : ''}${p.hero === false ? cad : ''}${video}${gallery}${more}
      </div>
    </article>
  </main>
${buildLog}
  <footer class="site-footer" id="contact">
    <div class="footer-inner">
      <h2 class="footer-heading">Get in touch</h2>
      <p class="footer-note">Always happy to talk robotics, research, or a new project.</p>
      <div class="footer-links">
        <a href="mailto:ezhoumd@gmail.com" class="btn btn-primary">ezhoumd@gmail.com</a>
        <a href="https://www.linkedin.com/in/ezhoumd/" target="_blank" rel="noopener" class="btn btn-outline">LinkedIn</a>
        <a href="https://github.com/ezhoumd" target="_blank" rel="noopener" class="btn btn-outline">GitHub</a>
      </div>
      <p class="footer-copy">&copy; <span id="year"></span> ${SITE}</p>
    </div>
  </footer>

  <script>document.getElementById('year').textContent = new Date().getFullYear();</script>
  <script src="../site.js?v=${CSS_VERSION}"></script>${p.cad ? `
  <script type="module" src="../${p.cad.robot || 'viewer'}.js?v=${CSS_VERSION}"></script>` : ''}
</body>
</html>
`;
}

module.exports = { page, home };

let written = 0;
if (require.main === module) for (const p of PROJECTS) {
  const dir = path.join(__dirname, p.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page(p));
  written++;
  console.log(`  /${p.id}/`);
}
if (require.main === module) {
  const file = path.join(__dirname, 'index.html');
  fs.writeFileSync(file, home(fs.readFileSync(file, 'utf8'), require('./interests.js')));
}
if (written) console.log(`\nGenerated ${written} project pages.`);
