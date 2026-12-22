/* ================================================================
   viewer.js — <cad-viewer>, the interactive CAD model on project pages.

   <cad-viewer src="../models/x.glb" poster="../images/web/x.webp" label="X">
   Optional rotate="x,y,z" in degrees turns the model upright (default -90,0,0).

   Drag to orbit, slide to cut a section, toggle X-ray, go fullscreen.
   The model downloads when the viewer scrolls near the screen; on touch
   devices and data-saver connections it waits for a tap instead.
   Needs http(s): opened straight from disk (file://) only the poster shows.
================================================================ */
import * as T from './vendor/three.bundle.js';

const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

class CadViewer extends HTMLElement {
  connectedCallback() {
    if (this.stage) return;
    const label = this.getAttribute('label') || 'model';
    this.innerHTML = `
      <div class="cad-stage">
        <img class="cad-poster" src="${this.getAttribute('poster')}" alt="CAD render of ${label}">
        <button type="button" class="cad-load btn btn-primary">Load 3D model</button>
        <p class="cad-hint" hidden>Drag to rotate</p>
      </div>
      <div class="cad-bar">
        <label class="cad-section">Section
          <input type="range" min="0" max="100" value="0" disabled aria-label="Section cut depth">
        </label>
        <span class="cad-axes" role="group" aria-label="Section axis">
          ${['x', 'y', 'z'].map(a => `<button type="button" data-axis="${a}" aria-pressed="${a === 'x'}" disabled>${a.toUpperCase()}</button>`).join('')}
        </span>
        <button type="button" data-act="xray" aria-pressed="false" disabled>X-ray</button>
        <button type="button" data-act="reset" disabled>Reset</button>
        <button type="button" data-act="full" disabled>Fullscreen</button>
      </div>`;
    this.stage = this.querySelector('.cad-stage');
    this.slider = this.querySelector('input');
    this.loadBtn = this.querySelector('.cad-load');
    this.hint = this.querySelector('.cad-hint');
    this.axis = 'x';

    this.loadBtn.addEventListener('click', () => this.load());
    const wait = matchMedia('(pointer: coarse)').matches || navigator.connection?.saveData;
    if (!wait) {
      const io = new IntersectionObserver(es => {
        if (es.some(e => e.isIntersecting)) { io.disconnect(); this.load(); }
      }, { rootMargin: '300px' });
      io.observe(this);
    }
  }

  async load() {
    if (this.loading) return;
    this.loading = true;
    this.loadBtn.disabled = true;
    this.loadBtn.textContent = 'Loading…';
    try {
      const loader = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
      const gltf = await loader.loadAsync(this.getAttribute('src'), e => {
        if (e.total) this.loadBtn.textContent = `Loading ${Math.min(99, Math.round(e.loaded / e.total * 100))}%`;
      });
      this.start(gltf.scene);
    } catch (err) {
      console.warn('CAD model failed to load:', err);
      this.loading = false;
      this.loadBtn.disabled = false;
      this.loadBtn.textContent = 'Couldn’t load. Try again';
    }
  }

  start(model) {
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    r.toneMapping = T.ACESFilmicToneMapping;
    r.localClippingEnabled = true;
    this.plane = new T.Plane(new T.Vector3(-1, 0, 0), 0);

    const scene = this.scene = new T.Scene();
    scene.environment = new T.PMREMGenerator(r).fromScene(new T.RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;   // higher washes out the anodised blues
    const sun = new T.DirectionalLight(0xffffff, 1.5);
    sun.position.set(3, 5, 4);
    scene.add(sun);

    // CAD is usually Z-up and the web is Y-up, hence the default -90 about X.
    // Then centre and scale to a unit radius.
    const root = new T.Group();
    const turn = (this.getAttribute('rotate') || '-90,0,0').split(',').map(d => d * Math.PI / 180);
    model.rotation.set(...turn);
    root.add(model);
    const box = new T.Box3().setFromObject(root);
    const k = 2 / box.getSize(new T.Vector3()).length();
    root.scale.setScalar(k);
    root.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-k);
    scene.add(root);
    this.bounds = new T.Box3().setFromObject(root);

    this.meshes = [];
    const xray = new T.MeshBasicMaterial({ color: 0x2f8fd6, transparent: true, opacity: 0.12, depthWrite: false, side: T.DoubleSide, clippingPlanes: [] });
    root.traverse(o => {
      if (!o.isMesh) return;
      o.material.side = T.DoubleSide;
      o.userData.solid = o.material;
      this.meshes.push(o);
    });
    this.xrayMat = xray;

    this.camera = new T.PerspectiveCamera(32, 1, 0.05, 50);
    const c = this.controls = new T.OrbitControls(this.camera, r.domElement);
    c.enableDamping = !calm;
    c.enablePan = false;
    c.enableZoom = false;             // the page keeps its scroll; zoom is for fullscreen
    c.minDistance = 0.7; c.maxDistance = 6;
    c.autoRotate = !calm; c.autoRotateSpeed = 1.1;
    r.domElement.style.touchAction = 'pan-y';   // swiping up/down still scrolls the page
    c.addEventListener('change', () => { this.dirty = true; });
    c.addEventListener('start', () => { c.autoRotate = false; this.hint.hidden = true; });
    this.home();

    r.domElement.setAttribute('role', 'img');
    r.domElement.setAttribute('aria-label', `Interactive 3D model of ${this.getAttribute('label')}`);
    this.stage.append(r.domElement);
    this.classList.add('is-live');
    this.loadBtn.hidden = true;
    this.hint.hidden = false;
    this.querySelectorAll('.cad-bar [disabled]').forEach(el => { el.disabled = false; });
    this.wire();

    new ResizeObserver(() => this.fit()).observe(this.stage);
    this.fit();
    let visible = true;
    new IntersectionObserver(es => { visible = es.at(-1).isIntersecting; }).observe(this.stage);
    r.setAnimationLoop(() => {
      if (!visible) return;
      c.update();
      if (this.dirty) { this.dirty = false; r.render(scene, this.camera); }
    });
  }

  wire() {
    this.slider.addEventListener('input', () => this.section());
    this.querySelector('.cad-axes').addEventListener('click', e => {
      const b = e.target.closest('[data-axis]');
      if (!b) return;
      this.axis = b.dataset.axis;
      this.querySelectorAll('[data-axis]').forEach(x => x.setAttribute('aria-pressed', x === b));
      if (this.slider.value === '0') this.slider.value = 45;   // show something straight away
      this.section();
    });
    this.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'xray') this.setXray(b.getAttribute('aria-pressed') !== 'true');
      if (b.dataset.act === 'reset') { this.slider.value = 0; this.section(); this.setXray(false); this.home(); }
      if (b.dataset.act === 'full') document.fullscreenElement ? document.exitFullscreen() : this.requestFullscreen?.();
    });
    this.addEventListener('fullscreenchange', () => {
      const on = document.fullscreenElement === this;
      this.controls.enableZoom = on;
      this.controls.domElement.style.touchAction = on ? 'none' : 'pan-y';
      this.querySelector('[data-act="full"]').textContent = on ? 'Exit' : 'Fullscreen';
    });
    if (!this.requestFullscreen) this.querySelector('[data-act="full"]').hidden = true;
  }

  section() {
    const v = this.slider.value / 100, a = this.axis;
    const { min, max } = this.bounds;
    this.plane.normal.set(...AXES[a]).negate();
    this.plane.constant = max[a] - (max[a] - min[a]) * v;
    const planes = v > 0 ? [this.plane] : [];
    for (const m of [...this.meshes.map(o => o.userData.solid), this.xrayMat]) {
      if (m.clippingPlanes?.length !== planes.length) m.needsUpdate = true;
      m.clippingPlanes = planes;
    }
    this.dirty = true;
  }

  setXray(on) {
    this.meshes.forEach(o => { o.material = on ? this.xrayMat : o.userData.solid; });
    this.querySelector('[data-act="xray"]').setAttribute('aria-pressed', on);
    this.dirty = true;
  }

  home() {
    this.camera.position.set(1.5, 1.01, 1.85);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.dirty = true;
  }

  fit() {
    const { clientWidth: w, clientHeight: h } = this.stage;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1 ? 42 : 32;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }
}
customElements.define('cad-viewer', CadViewer);
