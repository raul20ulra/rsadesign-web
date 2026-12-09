/* RSA Design 3.0 · ilustraciones técnicas en 3D (versión A: misma marca + 3D).
   - Un solo WebGLRenderer pinta todas las escenas y copia cada una a su <canvas data-viz> (2D),
     así hay un único contexto WebGL aunque haya cinco ilustraciones.
   - three.js no entra en la carga inicial: se pide cuando la página queda libre o con la primera
     interacción. Mientras tanto se ven los dibujos de siempre (SVG y maquetas CSS), que además
     quedan para lectores de pantalla.
   - Isometría técnica: cámara ortográfica, caras limpias y aristas finas en acero; cian solo sobre negro.
   - Con «reducir movimiento»: cada escena se pinta una vez, en su estado final. */
(function () {
'use strict';
// script clásico (con defer): import() resuelve contra la página, así que la ruta sale de este archivo
const SRC = (document.currentScript && document.currentScript.src) || location.href;
const THREE_URL = new URL('../vendor/three.module.min.js', SRC).href;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hosts = Array.from(document.querySelectorAll('canvas[data-viz]'));

function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

if (hosts.length && webgl()) {
  let started = false;
  const evs = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const go = () => {
    if (started) return; started = true;
    evs.forEach((t) => window.removeEventListener(t, go));
    boot().catch((e) => console.warn('[rsa3d]', e));
  };
  evs.forEach((t) => window.addEventListener(t, go, { passive: true }));
  const idle = () => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 2500));
  if (document.readyState === 'complete') setTimeout(idle, 1200); else window.addEventListener('load', () => setTimeout(idle, 1200));
}

async function boot() {
  const THREE = await import(THREE_URL);
  const small = window.matchMedia('(max-width: 820px)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);

  // ---- Paleta de marca ----
  const C = { negro: 0x0b0f14, blanco: 0xffffff, azul: 0xb0deee, acero: 0x356782, cian: 0x19b6d2, bruma: 0xeef7fb, gris: 0x223042, gris4: 0xb9c8d6 };

  // ---- Renderizador único ----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); // trabajamos en píxeles físicos a mano
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  let bufW = 0, bufH = 0;
  function ensureBuffer(w, h) {
    if (w <= bufW && h <= bufH) return;
    bufW = Math.max(bufW, w); bufH = Math.max(bufH, h);
    renderer.setSize(bufW, bufH, false);
  }

  // ---- Piezas ----
  const matCache = new Map();
  const mat = (color, opts = {}) => {
    const k = color + JSON.stringify(opts);
    if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.82, metalness: 0 }, opts)));
    return matCache.get(k);
  };
  const edgeMat = (color = C.acero, opacity = 0.9) => new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
  function withEdges(mesh, color, opacity, angle = 25) {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, angle), edgeMat(color, opacity));
    mesh.add(e); return mesh;
  }
  function B(w, h, d, color, x = 0, y = 0, z = 0, edge = C.acero, eo = 0.9) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true;
    if (edge !== null) withEdges(m, edge, eo);
    return m;
  }
  function Cyl(r, h, color, x = 0, y = 0, z = 0, edge = C.acero, seg = 40) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat(color));
    m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true;
    if (edge !== null) withEdges(m, edge, 0.9, 40);
    return m;
  }
  function ground(size, dark) {
    const g = new THREE.Group();
    const grid = new THREE.GridHelper(size, Math.round(size), dark ? C.acero : C.acero, dark ? C.gris : C.acero);
    grid.material.transparent = true; grid.material.opacity = dark ? 0.35 : 0.13; grid.position.y = 0.001;
    g.add(grid);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity: dark ? 0.35 : 0.1 }));
    sh.rotation.x = -Math.PI / 2; sh.receiveShadow = true; g.add(sh);
    g.userData.noFit = true;
    return g;
  }
  function tube(points, color = C.azul, r = 0.06, opacity = 0.95) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, r, 10, false), mat(color, { transparent: opacity < 1, opacity }));
    return { mesh: m, curve };
  }
  function dashed(a, b, color = C.acero) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color, dashSize: 0.08, gapSize: 0.08, transparent: true, opacity: 0.7 }));
    l.computeLineDistances(); return l;
  }
  function lights(scene, dark) {
    scene.add(new THREE.HemisphereLight(0xffffff, dark ? 0x0b0f14 : 0xb9c8d6, dark ? 1.4 : 1.9));
    const d = new THREE.DirectionalLight(0xffffff, dark ? 2.2 : 2.4);
    d.position.set(6, 12, 4); d.castShadow = true;
    d.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    const s = d.shadow.camera; s.left = -10; s.right = 10; s.top = 10; s.bottom = -10; s.near = 1; s.far = 40;
    d.shadow.radius = 4; d.shadow.bias = -0.0006;
    scene.add(d);
  }
  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  const easeBack = (t) => { t = Math.min(1, Math.max(0, t)); const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  // Aparición escalonada: cada pieza sube y crece desde su sitio.
  function riser() {
    const items = [];
    return {
      add(obj, delay = 0, drop = 1.2) { obj.userData.base = obj.position.clone(); items.push({ obj, delay, drop }); return obj; },
      set(t) { // t en segundos desde que empezó la aparición
        for (const it of items) {
          const k = reduced ? 1 : easeBack((t - it.delay) / 0.7);
          it.obj.visible = k > 0.001;
          it.obj.position.y = it.obj.userData.base.y - (1 - k) * it.drop;
          it.obj.scale.setScalar(Math.max(0.001, 0.6 + 0.4 * k));
        }
      },
      get done() { return items.length ? items.reduce((m, it) => Math.max(m, it.delay), 0) + 0.8 : 0; },
    };
  }

  // Etiquetas técnicas en HTML ancladas a puntos 3D
  function labeler(canvas) {
    const box = document.createElement('div');
    box.className = 'viz-labels'; box.setAttribute('aria-hidden', 'true');
    canvas.parentElement.appendChild(box);
    const list = [];
    return {
      add(text, sub, pos) {
        const el = document.createElement('span'); el.className = 'viz-label';
        el.innerHTML = '<b></b><i></i>'; el.firstChild.textContent = text; el.lastChild.textContent = sub || '';
        box.appendChild(el); list.push({ el, pos: new THREE.Vector3(...pos) }); return el;
      },
      place(camera, root, w, h) {
        const v = new THREE.Vector3();
        for (const l of list) {
          v.copy(l.pos); root.localToWorld(v); v.project(camera);
          const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
          l.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
        }
      },
      show(on) { box.classList.toggle('is-on', on); },
    };
  }

  // ---- Vistas ----
  const views = [];
  function makeView(canvas, build) {
    const scene = new THREE.Scene();
    const dark = canvas.hasAttribute('data-dark');
    lights(scene, dark);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    camera.position.set(10, 9, 10); camera.lookAt(0, 0, 0);
    const root = new THREE.Group(); scene.add(root);
    const v = { canvas, ctx: canvas.getContext('2d'), scene, camera, root, dark, frame: 7, visible: false, dirty: true, startedAt: -1, animate: false, update: null, labels: null, w: 0, h: 0 };
    build(v);
    if (!v.noFit) fit(v);
    views.push(v);
    return v;
  }
  // Encuadre automático: centra la cámara en las piezas (estado final) y guarda su tamaño en pantalla.
  function fit(v) {
    if (v.update) v.update(100, 0, 0);
    v.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    v.root.children.forEach((c) => { if (!c.userData.noFit) box.expandByObject(c); });
    if (box.isEmpty()) return;
    const ctr = box.getCenter(new THREE.Vector3());
    v.target = ctr;
    v.camera.position.set(ctr.x + 10, ctr.y + 9, ctr.z + 10); v.camera.lookAt(ctr); v.camera.updateMatrixWorld(true);
    // proyecta las esquinas de cada pieza (no de la caja global): encuadre ajustado en isometría
    const inv = v.camera.matrixWorldInverse, p = new THREE.Vector3();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    v.root.children.forEach((c) => {
      if (c.userData.noFit) return;
      c.traverse((o) => {
        if (!o.isMesh) return;
        const pos = o.geometry.attributes.position; // vértices reales (las cajas envolventes engordan en diagonal)
        const step = Math.max(1, Math.floor(pos.count / 400));
        for (let i = 0; i < pos.count; i += step) {
          p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
          x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
        }
      });
    });
    // centra en pantalla (no en la caja 3D)
    v.camera.position.add(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, 0).applyMatrix4(v.camera.matrixWorld).sub(v.camera.position).projectOnPlane(new THREE.Vector3(10, 9, 10).normalize()));
    v.camera.updateMatrixWorld(true);
    v.fitW = x1 - x0; v.fitH = y1 - y0;
  }
  function sizeView(v) {
    const r = v.canvas.getBoundingClientRect();
    const w = Math.max(2, Math.round(r.width * DPR)), h = Math.max(2, Math.round(r.height * DPR));
    if (w !== v.w || h !== v.h) {
      v.w = w; v.h = h; v.canvas.width = w; v.canvas.height = h;
      const a = w / h, m = v.margin || 1.16;
      const f = v.fitW ? Math.max(v.fitH, v.fitW / a) * m : v.frame / (a < 1 ? a : 1);
      v.camera.left = -f * a / 2; v.camera.right = f * a / 2; v.camera.top = f / 2; v.camera.bottom = -f / 2;
      v.camera.updateProjectionMatrix(); v.dirty = true;
    }
  }
  function draw(v, t, dt) {
    sizeView(v);
    if (v.startedAt < 0) v.startedAt = t;
    if (v.update) v.update(t - v.startedAt, dt, t);
    ensureBuffer(v.w, v.h);
    renderer.setViewport(0, bufH - v.h, v.w, v.h);
    renderer.setScissor(0, bufH - v.h, v.w, v.h);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(v.scene, v.camera);
    v.ctx.clearRect(0, 0, v.w, v.h);
    v.ctx.drawImage(renderer.domElement, 0, 0, v.w, v.h, 0, 0, v.w, v.h);
    if (v.labels) v.labels.place(v.camera, v.root, v.w / DPR, v.h / DPR);
    v.dirty = false;
    if (!v.live) { v.live = true; v.canvas.closest('[data-viz-host]')?.classList.add('is-live'); if (v.labels) v.labels.show(true); }
  }
  let last = performance.now(), raf = 0;
  function loop(now) {
    raf = 0;
    const t = now / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    let again = false;
    for (const v of views) {
      if (!v.visible) continue;
      const intro = v.startedAt < 0 || t - v.startedAt < (v.introLen || 0);
      if (v.dirty || (!reduced && (v.animate || intro))) { draw(v, t, dt); }
      if (!reduced && (v.animate || intro)) again = true;
    }
    if (again && !document.hidden) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }
  document.addEventListener('visibilitychange', kick);
  window.addEventListener('resize', () => { views.forEach((v) => { v.dirty = true; }); kick(); }, { passive: true });

  // =================== ESCENAS ===================

  // 1 · HERO: web → automatización → microapp, conectadas y con datos circulando
  function buildHero(v) {
    v.frame = 7.4; v.animate = true; v.margin = 1.1;
    const r = riser(); const { root } = v;
    root.add(ground(14, false));
    // estación WEB (arriba izquierda): despiece de una página
    const web = new THREE.Group(); web.position.set(-3.2, 0, -2.6); root.add(web);
    web.add(r.add(B(3, 0.18, 2.2, C.bruma, 0, 0, 0), 0.0));
    const layers = [B(2.6, 0.07, 1.8, C.blanco, 0, 0.55, 0), B(2.4, 0.07, 0.28, C.acero, 0, 0.95, -0.62, null), B(1.5, 0.07, 0.7, C.azul, -0.35, 1.3, 0.05), B(0.7, 0.07, 0.22, C.negro, -0.7, 1.65, 0.6, C.negro)];
    layers.forEach((l, i) => web.add(r.add(l, 0.15 + i * 0.12, 1.6)));
    [[-1.3, -0.9], [1.3, -0.9], [-1.3, 0.9], [1.3, 0.9]].forEach(([x, z]) => web.add(dashed([x, 0.2, z], [x, 1.7, z])));
    // estación AUTOMATIZACIÓN (derecha): núcleo con anillo dentado que gira
    const auto = new THREE.Group(); auto.position.set(3.4, 0, -0.2); root.add(auto);
    auto.add(r.add(B(2.4, 0.18, 2.4, C.bruma, 0, 0, 0), 0.35));
    const core = r.add(Cyl(0.75, 0.7, C.blanco, 0, 0.18, 0), 0.5); auto.add(core);
    const ring = new THREE.Group(); ring.position.y = 1.15; auto.add(r.add(ring, 0.65));
    const torus = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.06, 10, 64), mat(C.acero)); torus.rotation.x = Math.PI / 2; torus.castShadow = true; ring.add(torus);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const tooth = B(0.16, 0.16, 0.16, C.azul, Math.cos(a) * 1.0, -0.08, Math.sin(a) * 1.0, C.acero, 0.6); ring.add(tooth); }
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshBasicMaterial({ color: C.acero })); led.position.set(0, 1.05, 0); auto.add(r.add(led, 0.8, 0.6));
    // estación MICROAPP (abajo): tableta oscura con barras
    const app = new THREE.Group(); app.position.set(-1.6, 0, 2.9); root.add(app);
    app.add(r.add(B(3.2, 0.18, 2.2, C.bruma, 0, 0, 0), 0.6));
    app.add(r.add(B(2.7, 0.14, 1.8, C.negro, 0, 0.18, 0, C.gris), 0.75));
    const bars = [];
    [[-0.8, 0.9, C.cian], [-0.3, 0.5, C.azul], [0.2, 1.2, C.cian], [0.7, 0.7, C.azul]].forEach(([x, h, c], i) => {
      const b = B(0.32, h, 0.32, c, x, 0.32, 0.25, C.negro, 0.5); bars.push(b); app.add(r.add(b, 0.9 + i * 0.08, 0.8));
    });
    [-0.45, -0.15].forEach((z, i) => app.add(r.add(B(2.0, 0.03, 0.08, C.gris4, 0, 0.32, z, null), 1.0 + i * 0.05, 0.4)));
    // conexiones y paquetes de datos
    const t1 = tube([[-1.8, 0.35, -2.2], [0, 1.4, -2.4], [2.2, 0.6, -0.9]]);
    const t2 = tube([[2.6, 0.4, 0.8], [1.2, 1.2, 2.4], [-0.1, 0.45, 2.6]]);
    [t1, t2].forEach((t, i) => root.add(r.add(t.mesh, 1.1 + i * 0.15, 0.3)));
    const packets = [];
    const pm = new THREE.MeshBasicMaterial({ color: C.negro });
    for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), pm); p.visible = false; root.add(p); packets.push({ p, curve: i < 3 ? t1.curve : t2.curve, off: (i % 3) / 3 }); }
    // etiquetas (los mismos textos del esquema original)
    v.labels = labeler(v.canvas);
    v.labels.add('01 · Web', 'Solicitud', [-3.2, 2.0, -2.6]);
    v.labels.add('02 · Automatización', 'Registro + aviso', [3.4, 1.6, -0.2]);
    v.labels.add('03 · Microapp', 'Seguimiento', [-1.6, 1.9, 2.9]);
    v.introLen = r.done;
    let scrollYaw = 0;
    v.setScroll = (p) => { scrollYaw = p; v.dirty = true; kick(); };
    v.update = (t, dt, abs) => {
      r.set(t);
      ring.rotation.y = reduced ? 0.3 : abs * 0.6;
      root.rotation.y = -0.12 + scrollYaw * 0.35;
      layers.forEach((l, i) => { if (!reduced && t > r.done) l.position.y = l.userData.base.y + Math.sin(abs * 1.3 + i) * 0.04; });
      bars.forEach((b, i) => { if (!reduced && t > r.done) b.scale.y = 1 + Math.sin(abs * 1.6 + i * 1.3) * 0.12; });
      const on = t > r.done - 0.3 || reduced;
      packets.forEach(({ p, curve, off }) => { p.visible = on; if (on) curve.getPointAt(reduced ? off : (abs * 0.22 + off) % 1, p.position); });
      led.material.color.setHex(Math.sin(abs * 4) > 0 || reduced ? C.acero : C.azul);
    };
  }

  // 2a · SOLUCIÓN WEB Y REDES: página en despiece + móvil con el mismo contenido + tarjetas de redes
  function buildSolWeb(v) {
    v.frame = 7.6; v.animate = true;
    const r = riser(); const { root } = v;
    root.add(ground(10, false));
    const page = new THREE.Group(); page.position.set(-1.1, 0, 0); root.add(page);
    const pl = [
      B(3.4, 0.08, 2.6, C.blanco, 0, 0.1, 0),
      B(3.2, 0.06, 0.3, C.acero, 0, 0.7, -1.0, null),
      B(1.8, 0.06, 0.9, C.azul, -0.6, 1.2, -0.2),
      B(0.8, 0.06, 0.25, C.negro, -1.1, 1.6, 0.55, C.negro),
      B(0.9, 0.06, 0.7, C.bruma, 0.9, 2.0, 0.6),
    ];
    pl.forEach((l, i) => page.add(r.add(l, i * 0.12, 1.4)));
    [[-1.7, -1.3], [1.7, -1.3], [-1.7, 1.3], [1.7, 1.3]].forEach(([x, z]) => page.add(dashed([x, 0.18, z], [x, 2.1, z])));
    const phone = new THREE.Group(); phone.position.set(2.4, 0, 0.6); root.add(phone);
    phone.add(r.add(B(1.0, 0.12, 1.9, C.negro, 0, 0, 0, C.gris), 0.5));
    [[0, 0.2, -0.65, 0.8, 0.12, C.acero], [0, 0.2, -0.25, 0.8, 0.45, C.azul], [0, 0.2, 0.25, 0.4, 0.14, C.blanco]].forEach(([x, y, z, w, d, c], i) => phone.add(r.add(B(w, 0.04, d, c, x, y, z, null), 0.65 + i * 0.08, 0.6)));
    const social = [];
    [[2.0, 1.6, -1.6], [3.0, 1.2, -1.2], [2.6, 2.2, -0.6]].forEach(([x, y, z], i) => { const s = B(0.5, 0.5, 0.06, i === 1 ? C.acero : C.blanco, x, y, z); social.push(s); root.add(r.add(s, 0.9 + i * 0.1, 0.8)); });
    v.labels = labeler(v.canvas);
    v.labels.add('Escritorio', 'misma web', [-1.1, 2.3, -1.3]);
    v.labels.add('Móvil', 'se adapta', [2.4, 0.5, 1.6]);
    v.labels.add('Redes', 'misma línea', [3.0, 2.0, -1.2]);
    v.introLen = r.done;
    v.update = (t, dt, abs) => {
      r.set(t);
      if (!reduced && t > r.done) {
        const k = 0.5 + 0.5 * Math.sin(abs * 0.9);
        pl.forEach((l, i) => { l.position.y = l.userData.base.y * (0.85 + 0.15 * k); });
        social.forEach((s, i) => { s.rotation.y = Math.sin(abs * 0.8 + i) * 0.4; s.position.y = s.userData.base.y + Math.sin(abs * 1.2 + i) * 0.08; });
      }
      root.rotation.y = -0.1;
    };
  }

  // 2b · AUTOMATIZACIONES: la cadena de 5 pasos, de la solicitud a la casa en modo «salida»
  function buildSolAuto(v) {
    v.frame = 8.2; v.animate = true;
    const r = riser(); const { root } = v;
    root.add(ground(12, false));
    // recorrido que en isometría baja por la pantalla, en zigzag para que las etiquetas respiren
    const pts = [0, 1, 2, 3, 4].map((i) => { const a = (i - 2) * 3.0, b = (i % 2 ? 1 : -1) * 0.55; return [a * 0.7071 + b * 0.7071, 0, a * 0.7071 - b * 0.7071]; });
    const st = [];
    pts.forEach(([x, , z], i) => { const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g); g.add(r.add(Cyl(0.75, 0.16, C.bruma, 0, 0, 0), i * 0.12)); st.push(g); });
    // 1 sobre
    st[0].add(r.add(B(1.0, 0.1, 0.7, C.blanco, 0, 0.2, 0), 0.2));
    const flap = B(0.9, 0.05, 0.4, C.azul, 0, 0.32, -0.05); st[0].add(r.add(flap, 0.3, 0.6));
    // 2 registro (base de datos)
    [0, 1, 2].forEach((k) => st[1].add(r.add(Cyl(0.45, 0.22, k === 1 ? C.azul : C.blanco, 0, 0.2 + k * 0.26, 0), 0.35 + k * 0.06, 0.6)));
    // 3 aviso (campana)
    const bell = new THREE.Group(); bell.position.y = 0.2; st[2].add(r.add(bell, 0.5));
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.6, 32, 1, true), mat(C.acero, { side: THREE.DoubleSide })); cone.position.y = 0.55; cone.castShadow = true; withEdges(cone, C.negro, 0.5, 40); bell.add(cone);
    const clap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), mat(C.negro)); clap.position.y = 0.2; bell.add(clap);
    // 4 recordatorio (reloj)
    const clock = Cyl(0.5, 0.14, C.blanco, 0, 0.2, 0); st[3].add(r.add(clock, 0.65));
    const hand = B(0.06, 0.04, 0.38, C.negro, 0, 0.36, -0.15, null); st[3].add(r.add(hand, 0.75, 0.4));
    // 5 casa (domótica)
    const house = new THREE.Group(); house.position.y = 0.16; st[4].add(r.add(house, 0.8));
    house.add(B(1.0, 0.7, 0.8, C.blanco, 0, 0, 0));
    const tri = new THREE.Shape(); tri.moveTo(-0.6, 0); tri.lineTo(0.6, 0); tri.lineTo(0, 0.42); tri.closePath();
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 0.9, bevelEnabled: false }); rg.translate(0, 0, -0.45);
    const roof = new THREE.Mesh(rg, mat(C.acero)); roof.position.y = 0.7; roof.castShadow = true; withEdges(roof, C.negro, 0.5); house.add(roof);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.02), new THREE.MeshBasicMaterial({ color: C.azul })); win.position.set(0.2, 0.38, 0.41); house.add(win);
    const path = tube(pts.map(([x, , z]) => [x, 0.25, z]), C.azul, 0.05);
    root.add(r.add(path.mesh, 0.2, 0.2));
    const pk = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), new THREE.MeshBasicMaterial({ color: C.negro })); root.add(pk);
    v.labels = labeler(v.canvas);
    ['Solicitud', 'Registro', 'Aviso', 'Recordatorio', 'Luces y clima'].forEach((s, i) => v.labels.add(String(i + 1), s, [pts[i][0], 1.45, pts[i][2]]));
    v.introLen = r.done;
    v.update = (t, dt, abs) => {
      r.set(t);
      const u = reduced ? 0.98 : (abs * 0.12) % 1;
      path.curve.getPointAt(u, pk.position); pk.position.y += 0.15; pk.visible = t > r.done - 0.3 || reduced;
      const near = Math.round(u * 4);
      bell.rotation.z = !reduced && near === 2 ? Math.sin(abs * 18) * 0.25 : 0;
      hand.rotation.y = reduced ? 0.8 : -abs * 1.2;
      flap.rotation.x = !reduced && near === 0 ? -0.5 : 0;
      win.material.color.setHex(near === 4 || reduced ? 0xf4c46a : C.azul);
      root.rotation.y = -0.05;
    };
  }

  // 2c · MICROAPPS: tableta con la tabla de stock y barras que la explican (mismos datos de la maqueta)
  function buildSolApp(v) {
    v.frame = 7.2; v.animate = true;
    const r = riser(); const { root } = v;
    root.add(ground(10, false));
    // todo sobre una tableta girada 45°: su eje largo queda vertical en pantalla
    const k = Math.SQRT1_2, at = (u, y, w) => [u * k + w * k, y, -u * k + w * k]; // (u: ancho, w: largo) → mundo
    const tab = new THREE.Group(); tab.rotation.y = Math.PI / 4; root.add(tab);
    tab.add(r.add(B(3.0, 0.16, 4.4, C.negro, 0, 0, 0, C.gris), 0));
    const data = [['A', 24, C.cian], ['B', 3, 0xf4c46a], ['C', 11, C.cian]];
    const bars = [];
    data.forEach(([, n, c], i) => {
      const w = (i - 1) * 1.35;
      tab.add(r.add(B(1.1, 0.03, 0.22, C.gris, -0.7, 0.16, w, null), 0.25 + i * 0.08, 0.4));
      const b = B(0.5, 0.08 + n * 0.07, 0.5, c, 0.65, 0.16, w, C.negro, 0.5);
      bars.push(b); tab.add(r.add(b, 0.45 + i * 0.12, 1.0));
    });
    v.labels = labeler(v.canvas);
    data.forEach(([key, n], i) => v.labels.add('Referencia ' + key, 'Stock ' + n + (n < 5 ? ' · bajo' : ''), at(1.75, 0.45, (i - 1) * 1.35)));
    v.introLen = r.done;
    v.update = (t, dt, abs) => {
      r.set(t);
      if (!reduced && t > r.done) bars[1].material.emissive?.setHex(Math.sin(abs * 3) > 0 ? 0x3a2a00 : 0x000000);
      root.rotation.y = -0.15;
    };
  }

  // 3 · PROCESO: cinco plataformas en un plano; el marcador avanza con el scroll
  function buildProceso(v) {
    v.frame = 6.2; v.animate = false; v.margin = 1.08;
    const { root } = v;
    root.add(ground(18, false));
    // en isometría, (1, 0, −1) es la horizontal de la pantalla: las fases van de izquierda a derecha
    const P = [-2, -1, 0, 1, 2].map((k, i) => { const a = k * 3.3, b = (i % 2 ? 0.35 : -0.35); return [a * Math.SQRT1_2 + b * Math.SQRT1_2, -a * Math.SQRT1_2 + b * Math.SQRT1_2]; });
    const plats = [];
    P.forEach(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g);
      const base = B(2.0, 0.22, 2.0, C.bruma, 0, 0, 0); g.add(base); g.userData.base = base;
      plats.push(g);
    });
    // 1 consulta: dos bocadillos
    plats[0].add(B(0.9, 0.5, 0.12, C.blanco, -0.25, 0.4, -0.2)); plats[0].add(B(0.7, 0.4, 0.12, C.azul, 0.35, 0.75, 0.2));
    // 2 diagnóstico: lupa sobre rejilla
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) plats[1].add(B(0.3, 0.06, 0.3, (i + j) % 2 ? C.blanco : C.azul, -0.4 + i * 0.4, 0.22, -0.4 + j * 0.4, C.acero, 0.5));
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.06, 10, 40), mat(C.acero)); lens.position.set(0.1, 0.95, 0.1); lens.rotation.x = -0.6; lens.castShadow = true; plats[1].add(lens);
    plats[1].add(B(0.08, 0.55, 0.08, C.negro, 0.45, 0.3, 0.45, null));
    // 3 propuesta: documentos
    [0, 1, 2].forEach((k) => plats[2].add(B(1.0, 0.04, 1.3, C.blanco, -0.1 + k * 0.08, 0.22 + k * 0.06, -0.05 + k * 0.05)));
    plats[2].add(B(0.6, 0.03, 0.08, C.acero, 0.05, 0.38, -0.2, null)); plats[2].add(B(0.4, 0.03, 0.08, C.acero, -0.05, 0.38, 0.05, null));
    // 4 desarrollo: bloques que se apilan
    const blocks = [];
    [[-0.3, 0, -0.3, C.blanco], [0.3, 0, -0.3, C.azul], [-0.3, 0, 0.3, C.azul], [0.3, 0, 0.3, C.blanco], [0, 1, 0, C.acero]].forEach(([x, k, z, c]) => { const b = B(0.55, 0.45, 0.55, c, x, 0.22 + k * 0.45, z); blocks.push(b); plats[3].add(b); });
    // 5 entrega: caja con cinta
    plats[4].add(B(1.0, 0.7, 1.0, C.blanco, 0, 0.22, 0)); plats[4].add(B(1.04, 0.72, 0.16, C.acero, 0, 0.21, 0, null)); plats[4].add(B(0.16, 0.72, 1.04, C.acero, 0, 0.21, 0, null));
    const path = tube(P.map(([x, z]) => [x + 0.95, 0.3, z + 0.95]), C.azul, 0.05);
    root.add(path.mesh);
    const pin = new THREE.Group(); root.add(pin);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), mat(C.negro)); head.position.y = 0.75; head.castShadow = true; pin.add(head);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 20), mat(C.negro)); tip.rotation.x = Math.PI; tip.position.y = 0.4; pin.add(tip);
    let prog = reduced ? 1 : 0;
    v.setScroll = (p) => { prog = p; v.dirty = true; kick(); };
    v.update = () => {
      const u = Math.min(0.999, Math.max(0, prog));
      path.curve.getPointAt(u, pin.position); pin.position.y = 0.1;
      const active = Math.min(4, Math.floor(u * 5 + 0.0001));
      plats.forEach((g, i) => {
        const on = i <= active;
        g.position.y = i === active ? 0.25 : 0;
        g.userData.base.material = mat(on ? (i === active ? C.azul : C.blanco) : C.bruma);
      });
      blocks.forEach((b, i) => { b.visible = active > 3 || (active === 3 && i <= Math.floor((u * 5 - 3) * 5)); });
    };
  }

  // ---- Montaje ----
  const builders = { hero: buildHero, web: buildSolWeb, auto: buildSolAuto, app: buildSolApp, proceso: buildProceso };
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => { const v = views.find((x) => x.canvas === e.target); if (v) { v.visible = e.isIntersecting; if (v.visible) { v.dirty = true; kick(); } } });
  }, { rootMargin: '10% 0px' });
  // si el lienzo cambia de tamaño (pin, imágenes que cargan, giro del móvil) se vuelve a pintar
  const ro = 'ResizeObserver' in window ? new ResizeObserver((es) => {
    es.forEach((e) => { const v = views.find((x) => x.canvas === e.target); if (v) { v.dirty = true; } }); kick();
  }) : null;
  for (const c of hosts) {
    const b = builders[c.getAttribute('data-viz')]; if (!b) continue;
    makeView(c, b);
    io.observe(c); if (ro) ro.observe(c);
  }
  // en las soluciones fijadas, la ilustración del servicio que entra se vuelve a montar
  document.querySelectorAll('[data-sol]').forEach((art) => {
    const v = views.find((x) => art.contains(x.canvas)); if (!v) return;
    new MutationObserver(() => { if (art.classList.contains('is-active')) { v.startedAt = -1; v.dirty = true; kick(); } }).observe(art, { attributes: true, attributeFilter: ['class'] });
  });
  // scroll: giro del hero y avance del proceso
  const hero = views.find((v) => v.canvas.getAttribute('data-viz') === 'hero');
  const proc = views.find((v) => v.canvas.getAttribute('data-viz') === 'proceso');
  const procWrap = document.querySelector('[data-process]');
  function onScroll() {
    const vh = window.innerHeight;
    if (hero && hero.setScroll) { const r = hero.canvas.getBoundingClientRect(); hero.setScroll(Math.min(1, Math.max(0, -r.top / vh))); }
    if (proc && procWrap && !reduced) {
      // misma ventana que la línea de fases de main.js (de «top 75%» a «top 30%»)
      // en móvil, la de la lista vertical («top 70%» a «bottom 65%»)
      const rr = procWrap.getBoundingClientRect();
      const p = window.innerWidth >= 960 ? (vh * 0.75 - rr.top) / (vh * 0.45) : (vh * 0.7 - rr.top) / (vh * 0.05 + rr.height);
      proc.setScroll(Math.min(1, Math.max(0, p)));
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  kick();
  window.__rsa3d = { views, renderer, kick };
}
})();
