(function () {
  "use strict";

  var data = window.__BRAND__ || {};
  var root = document.documentElement;
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(sel, scope) { return (scope || document).querySelector(sel); }
  function $$(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }
  function escHTML(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safe(fn, name) { try { fn(); } catch (e) { if (window.console) console.warn("[" + name + "]", e); } }

  root.classList.add("js");

  /* ---------- Cabecera y navegación móvil ---------- */
  function initHeader() {
    var header = $("[data-header]");
    if (!header) return;
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  function initNav() {
    var toggle = $("[data-nav-toggle]");
    var nav = $("[data-nav]");
    if (!toggle || !nav) return;
    var label = $(".nav-toggle-label", toggle);

    function setOpen(open, returnFocus) {
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
      if (label) label.textContent = open ? "Cerrar" : "Menú";
      if (open) {
        var first = $("a", nav);
        if (first) first.focus();
      } else if (returnFocus) {
        toggle.focus();
      }
    }
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a") && toggle.getAttribute("aria-expanded") === "true") setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") setOpen(false, true);
    });
    document.addEventListener("click", function (e) {
      if (toggle.getAttribute("aria-expanded") === "true" && !nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
    });
    // Mantener el foco dentro del menú abierto en móvil
    nav.addEventListener("keydown", function (e) {
      if (e.key !== "Tab" || toggle.getAttribute("aria-expanded") !== "true") return;
      var items = $$("a, button", nav).concat([toggle]);
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); toggle.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); toggle.focus(); }
    });
    toggle.addEventListener("keydown", function (e) {
      if (e.key === "Tab" && !e.shiftKey && toggle.getAttribute("aria-expanded") === "true") {
        e.preventDefault();
        var first = $("a", nav); if (first) first.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 960 && toggle.getAttribute("aria-expanded") === "true") setOpen(false);
    });
  }

  /* ---------- Sección activa en el menú ---------- */
  function initActiveSection() {
    if (!("IntersectionObserver" in window)) return;
    var links = $$('.site-nav ul a[href^="#"]');
    var map = {};
    links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute("aria-current"); });
        var link = map[en.target.id];
        if (link) link.setAttribute("aria-current", "true");
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* =========================================================
     Movimiento 2.0: GSAP + ScrollTrigger + Lenis (assets/vendor/)
     - Un solo bucle RAF: el ticker de GSAP mueve Lenis.
     - prefers-reduced-motion: sin Lenis, sin pin y solo opacidad.
     - < 768 px: sin pin ni paralaje (contenido en flujo normal).
     - Solo se animan transform y opacity.
     ========================================================= */
  var gsap = window.gsap;
  var ST = window.ScrollTrigger;
  var hasMotionLib = !!(gsap && ST);
  var lenis = null;
  var solPin = null; // { trigger, items } cuando Soluciones está fijada

  function headerH() {
    var h = $("[data-header]");
    return h ? h.offsetHeight : 64;
  }

  function refreshSoon() {
    if (!hasMotionLib) return;
    clearTimeout(refreshSoon.t);
    refreshSoon.t = setTimeout(function () { ST.refresh(); }, 200);
  }

  /* Tween sin pelearse con las transiciones CSS del elemento */
  function tweenIn(targets, from, to) {
    var els = [].concat(targets);
    els.forEach(function (el) { el.style.transition = "none"; });
    to.onComplete = function () {
      els.forEach(function (el) { el.style.transition = ""; });
    };
    to.clearProps = "transform,opacity";
    return gsap.fromTo(els, from, to);
  }

  function initSmoothScroll() {
    if (reduced || !window.Lenis) return;
    lenis = new window.Lenis({ autoRaf: false, lerp: 0.1, anchors: false });
    lenis.on("scroll", ST.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);

    // Enlaces internos con Lenis (el enlace de salto mantiene el comportamiento nativo)
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || a.classList.contains("skip-link")) return;
      var id = a.getAttribute("href").slice(1);
      var el = id && document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      var dest = el;
      if (solPin && solPin.items.indexOf(el) > -1) {
        var t = solPin.trigger, i = solPin.items.indexOf(el), n = solPin.items.length;
        dest = t.start + (t.end - t.start) * ((i + 0.5) / n);
      }
      lenis.scrollTo(dest, { offset: typeof dest === "number" ? 0 : -(headerH() + 16) });
      if (history.replaceState) history.replaceState(null, "", "#" + id);
      if (e.detail === 0) { // activado con teclado: el foco acompaña al destino
        if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
        el.focus({ preventScroll: true });
      }
    });
  }

  /* Inicio: titular palabra a palabra */
  function initHeroWords() {
    var title = $("[data-split-words]");
    if (!title) return;
    if (reduced || !hasMotionLib) { title.classList.add("is-split"); return; }
    var words = [];
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var w = document.createElement("span");
            w.className = "w";
            w.textContent = part;
            words.push(w);
            frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== "BR") {
          split(child);
        }
      });
    })(title);
    gsap.set(words, { opacity: 0.02, yPercent: 45 });
    title.classList.add("is-split");
    gsap.to(words, { opacity: 1, yPercent: 0, duration: 0.9, ease: "power3.out", stagger: 0.07, delay: 0.05, clearProps: "transform" });
  }

  /* Apariciones al entrar en pantalla (solo lo que empieza por debajo del pliegue) */
  function initReveals() {
    var vh = window.innerHeight;
    var below = function (el) { return el.getBoundingClientRect().top > vh; };
    var from = reduced ? { opacity: 0 } : { opacity: 0, y: 28 };
    var to = reduced ? { opacity: 1, duration: 0.4, ease: "none" } : { opacity: 1, y: 0, duration: 0.9, ease: "power3.out" };

    $$(".section-head, .pains-title, .about-mark, .about-copy, .faq details, .contact-copy, .contact-card, .plans-note, .compare-link, .demo-tabs")
      .filter(below)
      .forEach(function (el) {
        var t = {}; for (var k in to) t[k] = to[k];
        t.scrollTrigger = { trigger: el, start: "top 88%", once: true };
        tweenIn(el, from, t);
      });

    // Problemas y Paquetes: entradas escalonadas
    [".pains-list", ".plans"].forEach(function (sel) {
      var group = $(sel);
      if (!group || !below(group)) return;
      var t = {}; for (var k in to) t[k] = to[k];
      var f = reduced ? from : { opacity: 0, y: 48 };
      if (!reduced) t.duration = 1;
      t.stagger = 0.12;
      t.scrollTrigger = { trigger: group, start: "top 85%", once: true };
      tweenIn(Array.prototype.slice.call(group.children), f, t);
    });
  }

  /* Proceso: la línea se dibuja con el scroll y enciende cada fase */
  function initProcess() {
    var wrap = $("[data-process]");
    var fill = $("[data-process-fill]");
    if (!wrap || !fill) return;
    var phases = $$(".phase", wrap);
    if (reduced) { phases.forEach(function (p) { p.classList.add("is-on"); }); return; }
    var mm = gsap.matchMedia();
    mm.add({ wide: "(min-width: 960px)" }, function (ctx) {
      var wide = ctx.conditions.wide;
      var axis = wide ? "scaleX" : "scaleY";
      var from = {}; from[axis] = 0;
      var to = { ease: "none" }; to[axis] = 1;
      to.scrollTrigger = {
        trigger: wrap,
        start: wide ? "top 75%" : "top 70%",
        end: wide ? "top 30%" : "bottom 65%",
        scrub: 0.6,
        onUpdate: function (self) {
          var n = phases.length;
          phases.forEach(function (p, i) { p.classList.toggle("is-on", self.progress >= (i / (n - 1)) * 0.98 + 0.01); });
        }
      };
      gsap.fromTo(fill, from, to);
      return function () { phases.forEach(function (p) { p.classList.remove("is-on"); }); };
    });
  }

  /* Soluciones: sección fijada con cambio de servicio (≥ 768 px, con movimiento y si cabe) */
  function initSolutionsPin() {
    var box = $("[data-sol-pin]");
    if (!box || reduced) return;
    var items = $$("[data-sol]", box);
    var dots = $$("[data-sol-progress] i", box);
    var n = items.length;
    if (n < 2) return;

    function setActive(i) {
      items.forEach(function (el, j) {
        el.classList.toggle("is-active", j === i);
        el.classList.toggle("is-before", j < i);
      });
      dots.forEach(function (d, j) { d.classList.toggle("is-on", j <= i); });
    }
    function teardown() {
      if (solPin) { solPin.trigger.kill(true); solPin = null; }
      box.classList.remove("is-pinned");
      items.forEach(function (el) { el.classList.remove("is-active", "is-before"); });
    }
    function fits() {
      box.classList.add("is-pinned");
      var ok = box.offsetHeight <= window.innerHeight - headerH() - 32;
      if (!ok) box.classList.remove("is-pinned");
      return ok;
    }
    function setup() {
      teardown();
      if (!window.matchMedia("(min-width: 768px)").matches || !fits()) return;
      var current = 0;
      setActive(0);
      var trigger = ST.create({
        trigger: box,
        start: function () { return "top top+=" + (headerH() + 16); },
        end: function () { return "+=" + Math.round(window.innerHeight * 0.75 * (n - 1)); },
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: function (self) {
          var i = Math.min(n - 1, Math.floor(self.progress * n));
          if (i !== current) { current = i; setActive(i); }
        }
      });
      solPin = { trigger: trigger, items: items };
    }

    setup();
    var lastW = window.innerWidth, lastH = window.innerHeight;
    window.addEventListener("resize", function () {
      clearTimeout(setup.t);
      setup.t = setTimeout(function () {
        if (window.innerWidth === lastW && Math.abs(window.innerHeight - lastH) < 120) return; // barra del navegador móvil
        lastW = window.innerWidth; lastH = window.innerHeight;
        setup(); ST.refresh();
      }, 250);
    });
  }

  /* Inicio y demos: paralaje y zoom ligados al scroll (≥ 768 px, con movimiento) */
  function initParallax() {
    if (reduced) return;
    var mm = gsap.matchMedia();
    mm.add("(min-width: 768px)", function () {
      var hero = $(".hero");
      if (hero) {
        $$("[data-hero-blob]").forEach(function (b, i) {
          gsap.to(b, { yPercent: i ? -18 : 22, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
        });
        var visual = $("[data-hero-visual]");
        if (visual) gsap.to(visual, { y: -60, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
      }
      $$("[data-demo-stage]").forEach(function (stage) {
        // 3.0: la demo llega inclinada en 3D y se endereza con el scroll (sigue siendo interactiva)
        gsap.fromTo(stage, { rotationX: 16, rotationY: -6, scale: 0.92, transformPerspective: 1400, transformOrigin: "50% 100%" }, {
          rotationX: 0, rotationY: 0, scale: 1, ease: "none",
          scrollTrigger: { trigger: stage, start: "top bottom", end: "top 35%", scrub: true }
        });
      });
      var device = $("[data-device]");
      if (device) {
        gsap.fromTo(device, { y: 28 }, {
          y: -28, ease: "none",
          scrollTrigger: { trigger: device, start: "top bottom", end: "bottom top", scrub: true }
        });
      }
    });
  }

  /* Recalcular posiciones cuando cambia la altura del contenido (pestañas, demo, etc.) */
  function initAutoRefresh() {
    if (!("ResizeObserver" in window)) return;
    var main = $("main");
    var lastH = main ? main.offsetHeight : 0;
    if (!main) return;
    new ResizeObserver(function () {
      var h = main.offsetHeight;
      if (Math.abs(h - lastH) < 2) return;
      lastH = h;
      refreshSoon();
    }).observe(main);
  }

  function initMotion() {
    if (!hasMotionLib) { safe(initHeroWords, "initHeroWords"); return; }
    gsap.registerPlugin(ST);
    ST.config({ ignoreMobileResize: true });
    safe(initSmoothScroll, "initSmoothScroll");
    safe(initHeroWords, "initHeroWords");
    safe(initSolutionsPin, "initSolutionsPin");
    safe(initParallax, "initParallax");
    safe(initProcess, "initProcess");
    safe(initReveals, "initReveals");
    safe(initAutoRefresh, "initAutoRefresh");
  }

  /* Animación corta al mostrar un bloque (pestañas, cambio de vista) */
  function popIn(el, spring) {
    if (!hasMotionLib || !el) return;
    var from = reduced ? { opacity: 0 } : (spring ? { opacity: 0, scale: 0.96 } : { opacity: 0, y: 14 });
    var to = reduced ? { opacity: 1, duration: 0.25, ease: "none" }
      : (spring ? { opacity: 1, scale: 1, duration: 0.6, ease: "back.out(1.6)" } : { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" });
    tweenIn(el, from, to);
    refreshSoon();
  }

  /* ---------- Pestañas de demostraciones ---------- */
  function initTabs() {
    var list = $("[data-tablist]");
    if (!list) return;
    var tabs = $$('[role="tab"]', list);
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute("aria-controls")); });
    list.hidden = false;

    var current = -1;
    function select(i, focus) {
      tabs.forEach(function (t, j) {
        var on = i === j;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (panels[j]) panels[j].hidden = !on;
      });
      if (focus) tabs[i].focus();
      if (current !== -1 && current !== i) popIn(panels[i]);
      current = i;
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(i); });
      t.addEventListener("keydown", function (e) {
        var n = tabs.length, k = e.key, to = null;
        if (k === "ArrowRight") to = (i + 1) % n;
        else if (k === "ArrowLeft") to = (i - 1 + n) % n;
        else if (k === "Home") to = 0;
        else if (k === "End") to = n - 1;
        if (to !== null) { e.preventDefault(); select(to, true); }
      });
    });
    panels.forEach(function (p) { if (p) p.tabIndex = 0; });
    select(0);
  }

  /* ---------- Demo 1: cambio de vista ---------- */
  function initViewportSwitch() {
    var group = $("[data-viewport-switch]");
    var target = $("[data-vp-target]");
    if (!group || !target) return;
    $$("button", group).forEach(function (b) {
      b.addEventListener("click", function () {
        if (target.getAttribute("data-vp-state") === b.getAttribute("data-vp")) return;
        $$("button", group).forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
        target.setAttribute("data-vp-state", b.getAttribute("data-vp"));
        popIn(target, true);
      });
    });
  }

  /* ---------- Demo 2: simulación de flujo ---------- */
  function initFlow() {
    var runBtn = $("[data-flow-run]");
    var resetBtn = $("[data-flow-reset]");
    var steps = $$("[data-flow] .flow-step");
    var status = $("[data-flow-status]");
    if (!runBtn || !steps.length) return;
    var timers = [];
    var messages = [
      "Paso 1 de 4: llega una solicitud desde la web.",
      "Paso 2 de 4: la solicitud queda registrada.",
      "Paso 3 de 4: se envía un aviso al negocio (simulado).",
      "Paso 4 de 4: se programa un recordatorio de seguimiento (simulado)."
    ];
    function clear() {
      timers.forEach(clearTimeout); timers = [];
      steps.forEach(function (s) { s.classList.remove("is-active", "is-done"); });
    }
    function reset() {
      clear();
      runBtn.disabled = false;
      runBtn.textContent = "Simular una solicitud";
      if (status) status.textContent = "Listo para simular.";
    }
    runBtn.addEventListener("click", function () {
      clear();
      runBtn.disabled = true;
      runBtn.textContent = "Simulando…";
      var gap = reduced ? 700 : 1200;
      steps.forEach(function (step, i) {
        timers.push(setTimeout(function () {
          if (i > 0) { steps[i - 1].classList.remove("is-active"); steps[i - 1].classList.add("is-done"); }
          step.classList.add("is-active");
          if (status) status.textContent = messages[i];
        }, i * gap));
      });
      timers.push(setTimeout(function () {
        var last = steps[steps.length - 1];
        last.classList.remove("is-active"); last.classList.add("is-done");
        if (status) status.textContent = "Simulación completada. No se ha enviado ni guardado nada.";
        runBtn.disabled = false;
        runBtn.textContent = "Repetir simulación";
      }, steps.length * gap));
    });
    if (resetBtn) resetBtn.addEventListener("click", reset);
  }

  /* ---------- Demo 3: microapp de presupuestos ---------- */
  function initQuoteApp() {
    var app = $("[data-quote-app]");
    if (!app) return;
    var cfg = data.demo || {};
    var KEY = cfg.storageKey || "rsa-demo-presupuesto-v1";
    var fmt;
    try { fmt = new Intl.NumberFormat(cfg.locale || "es-ES", { style: "currency", currency: cfg.currency || "EUR" }); }
    catch (_) { fmt = { format: function (n) { return n.toFixed(2) + " €"; } }; }

    var form = $("[data-qa-form]", app);
    var rowsEl = $("[data-qa-rows]", app);
    var errorEl = $("[data-qa-error]", app);
    var taxEl = $("#qa-tax", app);
    var statusEl = $("[data-qa-status]", app);
    var savedEl = $("[data-qa-saved]", app);
    var clearBtn = $("[data-qa-clear]", app);
    var concept = $("#qa-concept", app), qty = $("#qa-qty", app), price = $("#qa-price", app);

    var state = { items: [], tax: 21, status: "borrador" };
    var storageOk = true;

    function load() {
      try {
        var raw = window.localStorage.getItem(KEY);
        if (!raw) return;
        var s = JSON.parse(raw);
        if (s && Array.isArray(s.items)) {
          state.items = s.items.filter(function (it) {
            return it && typeof it.concept === "string" && isFinite(it.qty) && isFinite(it.price);
          }).slice(0, 50);
          if (isFinite(s.tax)) state.tax = Math.min(100, Math.max(0, Number(s.tax)));
          if (["borrador", "enviado", "aceptado", "rechazado"].indexOf(s.status) > -1) state.status = s.status;
        }
      } catch (_) { storageOk = false; }
    }
    function save(msg) {
      try {
        window.localStorage.setItem(KEY, JSON.stringify(state));
        savedEl.textContent = msg || "Guardado en este navegador.";
      } catch (_) {
        storageOk = false;
        savedEl.textContent = "Tu navegador no permite guardar datos: la demo funciona, pero se perderá al recargar.";
      }
    }
    function num(v) { return Number(String(v).replace(",", ".")); }

    function render() {
      if (!state.items.length) {
        rowsEl.innerHTML = '<tr class="qa-empty"><td colspan="5">Aún no hay conceptos. Añade el primero.</td></tr>';
      } else {
        rowsEl.innerHTML = state.items.map(function (it, i) {
          return '<tr><td class="qa-c">' + escHTML(it.concept) + '</td><td class="num" data-label="Cantidad">' + escHTML(String(it.qty).replace(".", ",")) +
            '</td><td class="num" data-label="Precio">' + fmt.format(it.price) + '</td><td class="num" data-label="Importe">' + fmt.format(it.qty * it.price) +
            '</td><td class="num qa-actions"><button type="button" class="qa-del" data-del="' + i + '" aria-label="Quitar ' + escHTML(it.concept) + '">Quitar</button></td></tr>';
        }).join("");
      }
      var base = state.items.reduce(function (a, it) { return a + it.qty * it.price; }, 0);
      var tax = base * (state.tax / 100);
      $("[data-qa-base]", app).textContent = fmt.format(base);
      $("[data-qa-taxv]", app).textContent = fmt.format(tax);
      $("[data-qa-total]", app).textContent = fmt.format(base + tax);
      taxEl.value = state.tax;
      statusEl.value = state.status;
    }

    function fail(msg, field) {
      errorEl.textContent = msg;
      [concept, qty, price].forEach(function (f) { f.removeAttribute("aria-invalid"); });
      if (field) { field.setAttribute("aria-invalid", "true"); field.focus(); }
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var c = concept.value.trim(), q = num(qty.value), p = num(price.value);
      if (!c) return fail("Escribe un concepto.", concept);
      if (!isFinite(q) || q <= 0) return fail("La cantidad debe ser mayor que 0.", qty);
      if (price.value === "" || !isFinite(p) || p < 0) return fail("Indica un precio válido (0 o más).", price);
      if (state.items.length >= 50) return fail("La demo admite hasta 50 conceptos.");
      fail("");
      state.items.push({ concept: c.slice(0, 80), qty: Math.round(q * 100) / 100, price: Math.round(p * 100) / 100 });
      render(); save("Concepto añadido y guardado en este navegador.");
      concept.value = ""; price.value = ""; qty.value = "1";
      concept.focus();
    });
    rowsEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-del]");
      if (!b) return;
      state.items.splice(Number(b.getAttribute("data-del")), 1);
      render(); save("Concepto quitado.");
      concept.focus();
    });
    taxEl.addEventListener("change", function () {
      var t = num(taxEl.value);
      state.tax = isFinite(t) ? Math.min(100, Math.max(0, t)) : 0;
      render(); save();
    });
    statusEl.addEventListener("change", function () {
      state.status = statusEl.value;
      save("Estado cambiado a “" + statusEl.options[statusEl.selectedIndex].text + "”.");
    });
    clearBtn.addEventListener("click", function () {
      state = { items: [], tax: 21, status: "borrador" };
      try { window.localStorage.removeItem(KEY); } catch (_) {}
      fail(""); render();
      savedEl.textContent = "Datos de la demo borrados de este navegador.";
    });

    load(); render();
    if (!storageOk) savedEl.textContent = "Tu navegador no permite guardar datos: la demo funciona, pero se perderá al recargar.";
  }

  /* ---------- Copiar correo ---------- */
  function initCopy() {
    $$("[data-copy]").forEach(function (btn) {
      var status = $("[data-copy-status]");
      btn.hidden = false;
      btn.addEventListener("click", function () {
        var text = btn.getAttribute("data-copy");
        function ok() {
          btn.textContent = "Dirección copiada ✓";
          if (status) status.textContent = "Se ha copiado " + text + " al portapapeles.";
          setTimeout(function () { btn.textContent = "Copiar dirección"; }, 2500);
        }
        function ko() { if (status) status.textContent = "No se pudo copiar automáticamente. La dirección es " + text + "."; }
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(ok, function () { fallback() ? ok() : ko(); });
        } else { fallback() ? ok() : ko(); }
        function fallback() {
          try {
            var ta = document.createElement("textarea");
            ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
            document.body.appendChild(ta); ta.select();
            var r = document.execCommand("copy");
            document.body.removeChild(ta);
            return r;
          } catch (_) { return false; }
        }
      });
    });
  }

  function initYear() {
    var y = $("[data-year]");
    if (y) y.textContent = String(new Date().getFullYear());
  }

  function boot() {
    safe(initHeader, "initHeader");
    safe(initNav, "initNav");
    safe(initActiveSection, "initActiveSection");
    safe(initTabs, "initTabs");
    safe(initViewportSwitch, "initViewportSwitch");
    safe(initFlow, "initFlow");
    safe(initQuoteApp, "initQuoteApp");
    safe(initCopy, "initCopy");
    safe(initYear, "initYear");
    safe(initMotion, "initMotion");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
