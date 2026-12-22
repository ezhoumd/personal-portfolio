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
const CSS_VERSION = 95;

const esc = s => String(s).replace(/[&<>"]/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E" +
  "%3Crect width='64' height='64' rx='14' fill='%23B0522F'/%3E" +
  "%3Ctext x='32' y='44' font-family='Georgia,serif' font-size='34' font-weight='bold' " +
  "fill='%23F6EEDC' text-anchor='middle'%3EEZ%3C/text%3E%3C/svg%3E";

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
          <span>This write-up is still being built out &mdash; more detail, photos, and files coming soon.</span>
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
${points}${beside ? stats + linkRow : ''}${sections}${quote}
          </div>
${beside ? figure : hasSide ? `
          <aside class="project-side">${stats}${linkRow}
          </aside>` : ''}
        </div>
${p.figure && !beside ? figure : ''}${p.hero === false ? cad : ''}${video}${gallery}${more}
      </div>
    </article>
  </main>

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

let written = 0;
for (const p of PROJECTS) {
  const dir = path.join(__dirname, p.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page(p));
  written++;
  console.log(`  /${p.id}/`);
}
console.log(`\nGenerated ${written} project pages.`);
