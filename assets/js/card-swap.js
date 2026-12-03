/* =========================================================
   CardSwap — pilha de cartões que se revezam
   Porte em JavaScript puro do componente <CardSwap /> do
   React Bits (variante JS + CSS), sem React nem dependências.

   Uso: marque um contêiner com [data-card-swap]; cada filho
   direto vira um cartão da pilha. Sem JS, o contêiner continua
   sendo uma grade comum.

   Interações: troca automática, arrastar/arremessar o cartão
   da frente, clicar em um cartão ao fundo, setas do teclado,
   botões anterior/próximo e foco por Tab (traz o cartão à frente).
   ========================================================= */
(function () {
  "use strict";

  const PERSPECTIVE = 900;
  const TAU = Math.PI * 2;
  const STEP = 1 / 240;
  const PAD = 32;
  const AXES = ["x", "y", "z", "r", "p"];
  const DOWN = { x: 0, y: 1 };

  const DEFAULTS = {
    width: 460,
    height: 340,
    cardDistance: 60,
    verticalDistance: 70,
    depth: 90,
    skewAmount: 6,
    visibleCards: 4,
    delay: 4000,
    autoplay: true,
    pauseOnHover: true,
    draggable: true,
    speed: 1,
    bounce: 0.35,
    parallax: 0.5,
    hoverSpread: 0.12,
    dim: 0.5,
    cardRadius: 18,
    intro: true,
    onCardClick: null,
    onChange: null
  };

  const clamp = function (value, min, max) {
    return Math.min(max, Math.max(min, value));
  };

  function stackBounds(o) {
    const slope = Math.tan((o.skewAmount * Math.PI) / 180);
    const spread = 1 + Math.max(0, o.hoverSpread);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < o.visible; i++) {
      const scale = PERSPECTIVE / (PERSPECTIVE + i * o.depth);
      for (const u of [-o.width / 2, o.width / 2]) {
        for (const v of [-o.height / 2, o.height / 2]) {
          const x = (i * o.cardDistance * spread + u) * scale;
          const y = (-i * o.verticalDistance * spread + v + u * slope) * scale;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }
    return {
      width: Math.ceil(maxX - minX + PAD * 2),
      height: Math.ceil(maxY - minY + PAD * 2),
      originX: PAD - minX,
      originY: PAD - minY
    };
  }

  function CardSwap(root, options) {
    const items = Array.from(root.children);
    const count = items.length;
    if (!count) return null;

    /* ---------- Monta a estrutura ---------- */
    root.classList.remove("card-grid", "card-grid-3", "card-grid-4");
    root.classList.add("card-swap");
    root.tabIndex = 0;
    root.setAttribute("role", "region");
    root.setAttribute("aria-roledescription", "carrossel");

    const sizer = document.createElement("div");
    sizer.className = "card-swap-sizer";
    sizer.setAttribute("aria-hidden", "true");
    sizer.appendChild(document.createElement("span"));

    const stage = document.createElement("div");
    stage.className = "card-swap-stage";

    const slots = [];
    const shades = [];
    items.forEach(function (item, index) {
      const slot = document.createElement("div");
      slot.className = "card-swap-slot";
      slot.setAttribute("data-swap-index", String(index));
      item.classList.add("card-swap-card");
      // links e imagens não devem iniciar o "arrastar" nativo do navegador
      item.querySelectorAll("a, img").forEach(function (el) { el.setAttribute("draggable", "false"); });
      slot.appendChild(item);

      const shade = document.createElement("span");
      shade.className = "card-swap-shade";
      shade.setAttribute("aria-hidden", "true");
      slot.appendChild(shade);

      stage.appendChild(slot);
      slots.push(slot);
      shades.push(shade);
    });
    root.append(sizer, stage);

    /* ---------- Configurações ---------- */
    let s = null;

    function configure(next) {
      const o = Object.assign({}, DEFAULTS, s ? s.raw : null, options, next);
      options = Object.assign({}, options, next);
      const width = Math.max(40, Number(o.width) || 460);
      const height = Math.max(40, Number(o.height) || 340);
      const visible = clamp(Math.round(o.visibleCards), 1, Math.max(1, count));
      const bounds = stackBounds({
        width: width,
        height: height,
        cardDistance: o.cardDistance,
        verticalDistance: o.verticalDistance,
        depth: Math.max(0, o.depth),
        skewAmount: o.skewAmount,
        visible: visible,
        hoverSpread: o.hoverSpread
      });
      s = {
        raw: o,
        width: width,
        height: height,
        dx: o.cardDistance,
        dy: o.verticalDistance,
        dz: Math.max(0, o.depth),
        skew: o.skewAmount,
        visible: visible,
        delay: o.delay,
        autoplay: o.autoplay,
        pauseOnHover: o.pauseOnHover,
        draggable: o.draggable,
        speed: clamp(o.speed, 0.1, 4),
        bounce: clamp(o.bounce, 0, 1),
        parallax: clamp(o.parallax, 0, 1),
        hoverSpread: Math.max(0, o.hoverSpread),
        dim: clamp(o.dim, 0, 1),
        bounds: bounds,
        onCardClick: o.onCardClick,
        onChange: o.onChange
      };
      const st = root.style;
      st.setProperty("--swap-w", width + "px");
      st.setProperty("--swap-h", height + "px");
      st.setProperty("--swap-ox", bounds.originX + "px");
      st.setProperty("--swap-oy", bounds.originY + "px");
      st.setProperty("--swap-stage-w", bounds.width + "px");
      st.setProperty("--swap-stage-h", bounds.height + "px");
      st.setProperty("--swap-ratio", bounds.width + " / " + bounds.height);
      st.setProperty("--swap-radius", Math.max(0, o.cardRadius) + "px");
    }

    configure();

    /* ---------- Estado ---------- */
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = performance.now();

    const deck = items.map(function (_, index) {
      return {
        el: slots[index],
        shade: shades[index],
        index: index,
        pos: index,
        from: index,
        hold: 0,
        nudge: 0,
        phase: "rest",
        dir: { x: 0, y: 1 },
        tilt: 0,
        top: 0,
        under: false,
        x: 0, y: 0, z: 0, r: 0, p: 0,
        v: { x: 0, y: 0, z: 0, r: 0, p: 0 }
      };
    });

    const state = {
      order: deck.map(function (card) { return card.index; }),
      raf: 0,
      last: 0,
      timer: 0,
      queue: [],
      layers: 0,
      scale: 1,
      hovered: false,
      overCard: false,
      focused: false,
      inView: true,
      drag: null,
      spread: 0, spreadV: 0,
      px: 0, py: 0, pvx: 0, pvy: 0,
      tx: 0, ty: 0,
      dragged: false
    };

    /* ---------- Posições ---------- */
    function slot(position) {
      const q = Math.min(position, s.visible);
      const spread = 1 + state.spread;
      return { x: q * s.dx * spread, y: -q * s.dy * spread, z: -q * s.dz, r: 0, p: q };
    }

    function clearance(dir) {
      return Math.abs(dir.x) * s.width + Math.abs(dir.y) * s.height + 12;
    }

    function targetOf(card, time) {
      if (card.phase === "exit") {
        const base = slot(0);
        const reach = clearance(card.dir) * 1.3;
        return { x: base.x + card.dir.x * reach, y: base.y + card.dir.y * reach, z: base.z, r: card.tilt, p: 0 };
      }
      if (card.phase === "enter") {
        const base = slot(0);
        return { x: base.x, y: base.y + clearance(DOWN) * 1.3, z: base.z, r: 0, p: card.p };
      }
      const position = (time < card.hold ? card.from : card.pos) + card.nudge;
      return slot(Math.max(0, position));
    }

    function layerOf(card) {
      if (card.top) return 1000 + card.top;
      if (card.under) return 1;
      return 10 + (count - card.pos) * 2;
    }

    function write(card) {
      const el = card.el;
      el.style.transform =
        "translate3d(" + card.x.toFixed(2) + "px, " + card.y.toFixed(2) + "px, " + card.z.toFixed(2) + "px) " +
        "rotate(" + card.r.toFixed(3) + "deg) skewY(" + s.skew + "deg)";
      el.style.zIndex = String(layerOf(card));
      const fade = clamp(s.visible - card.p, 0, 1);
      el.style.opacity = fade < 1 ? fade.toFixed(3) : "";
      el.style.visibility = fade <= 0.001 ? "hidden" : "";
      const depthT = clamp(card.p / Math.max(1, s.visible - 1), 0, 1);
      card.shade.style.opacity = (s.dim * 0.62 * depthT).toFixed(3);
      el.style.cursor = card.phase === "drag" ? "grabbing" : card.pos > 0 ? "pointer" : s.draggable ? "grab" : "";
      if (card.pos === 0) el.setAttribute("data-front", "");
      else el.removeAttribute("data-front");
    }

    function writeStage() {
      const ox = s.bounds.originX + state.px;
      const oy = s.bounds.originY + state.py;
      stage.style.perspectiveOrigin = ox.toFixed(2) + "px " + oy.toFixed(2) + "px";
    }

    /* ---------- Física (molas) ---------- */
    function integrate(card, target, omega, zeta, dt) {
      const k = omega * omega;
      const d = 2 * zeta * omega;
      const steps = Math.max(1, Math.ceil(dt / STEP));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        for (const axis of AXES) {
          const velocity = card.v[axis] + (k * (target[axis] - card[axis]) - d * card.v[axis]) * h;
          card.v[axis] = velocity;
          card[axis] += velocity * h;
        }
      }
    }

    function scalar(value, velocity, target, omega, zeta, dt) {
      const k = omega * omega;
      const d = 2 * zeta * omega;
      const steps = Math.max(1, Math.ceil(dt / STEP));
      const h = dt / steps;
      let x = value;
      let v = velocity;
      for (let i = 0; i < steps; i++) {
        v += (k * (target - x) - d * v) * h;
        x += v * h;
      }
      return [x, v];
    }

    function frame(time) {
      state.raf = 0;
      const dt = state.last ? Math.min(0.05, (time - state.last) / 1000) : 1 / 60;
      state.last = time;
      const restOmega = TAU * 1.7 * s.speed;
      const restZeta = reduce ? 1 : 1 - 0.72 * s.bounce;
      const exitOmega = TAU * 1.9 * s.speed;
      let busy = false;

      const spreadTarget = state.hovered && !reduce ? s.hoverSpread : 0;
      let r = scalar(state.spread, state.spreadV, spreadTarget, TAU * 1.4, 0.9, dt);
      state.spread = r[0]; state.spreadV = r[1];
      r = scalar(state.px, state.pvx, reduce ? 0 : state.tx, TAU * 1.1, 1, dt);
      state.px = r[0]; state.pvx = r[1];
      r = scalar(state.py, state.pvy, reduce ? 0 : state.ty, TAU * 1.1, 1, dt);
      state.py = r[0]; state.pvy = r[1];
      if (
        Math.abs(state.spread - spreadTarget) > 0.0005 ||
        Math.abs(state.spreadV) > 0.0005 ||
        Math.abs(state.px - state.tx) > 0.05 ||
        Math.abs(state.py - state.ty) > 0.05 ||
        Math.abs(state.pvx) + Math.abs(state.pvy) > 0.05
      ) {
        busy = true;
      }
      writeStage();

      for (const card of deck) {
        if (card.phase === "drag") {
          busy = true;
          write(card);
          continue;
        }
        const target = targetOf(card, time);
        const moving = card.phase === "exit" || card.phase === "enter";
        integrate(card, target, moving ? exitOmega : restOmega, moving ? 1 : restZeta, dt);
        if (card.phase === "exit") {
          const base = slot(0);
          const travelled = (card.x - base.x) * card.dir.x + (card.y - base.y) * card.dir.y;
          if (travelled >= clearance(card.dir)) {
            card.phase = "rest";
            card.top = 0;
            card.hold = 0;
          }
        } else if (card.phase === "enter") {
          const base = slot(0);
          if (card.y - base.y >= clearance(DOWN)) {
            card.phase = "rest";
            card.under = false;
            card.hold = 0;
          }
        }
        if (card.hold > time || card.phase !== "rest") busy = true;
        for (const axis of AXES) {
          const limit = axis === "p" ? 0.001 : 0.02;
          if (Math.abs(target[axis] - card[axis]) > limit || Math.abs(card.v[axis]) > limit) busy = true;
        }
        write(card);
      }

      if (busy) {
        state.raf = requestAnimationFrame(frame);
      } else {
        state.last = 0;
        for (const card of deck) {
          if (card.top && card.phase === "rest") card.top = 0;
        }
      }
    }

    function wake() {
      if (!state.raf) state.raf = requestAnimationFrame(frame);
    }

    /* ---------- Troca automática ---------- */
    function paused() {
      return (
        !s.autoplay ||
        reduce ||
        count < 2 ||
        (s.pauseOnHover && state.overCard) ||
        state.focused ||
        state.drag ||
        !state.inView ||
        document.visibilityState === "hidden"
      );
    }

    function schedule() {
      clearTimeout(state.timer);
      state.timer = 0;
      if (paused()) return;
      state.timer = window.setTimeout(function () {
        state.timer = 0;
        shift(1);
      }, Math.max(400, s.delay));
    }

    function settleOrder(time, stagger) {
      state.order.forEach(function (index, position) {
        const card = deck[index];
        if (card.pos === position) return;
        card.from = card.pos;
        card.pos = position;
        card.hold = time + Math.max(0, position) * stagger;
      });
    }

    function shift(direction, opts) {
      opts = opts || {};
      if (count < 2) return;
      const time = performance.now();
      const stagger = 0.05 / s.speed;
      if (direction > 0) {
        const front = deck[state.order[0]];
        state.order = state.order.slice(1).concat(front.index);
        settleOrder(time, stagger * 1000);
        front.phase = "exit";
        front.dir = opts.dir || DOWN;
        front.tilt = opts.tilt || 0;
        front.top = ++state.layers;
        front.under = false;
        front.nudge = 0;
        front.hold = 0;
        if (opts.velocity) {
          front.v.x = opts.velocity.x;
          front.v.y = opts.velocity.y;
        }
      } else {
        const back = deck[state.order[count - 1]];
        state.order = [back.index].concat(state.order.slice(0, count - 1));
        settleOrder(time, stagger * 1000);
        back.phase = "enter";
        back.top = 0;
        back.under = true;
        back.nudge = 0;
        back.hold = 0;
      }
      deck.forEach(function (card) {
        if (card.phase === "rest") card.nudge = 0;
      });
      if (s.onChange) s.onChange(state.order[0]);
      wake();
      schedule();
    }

    function goTo(position) {
      state.queue.forEach(clearTimeout);
      state.queue = [];
      const gap = 110 / s.speed;
      for (let i = 0; i < position; i++) {
        state.queue.push(window.setTimeout(function () { shift(1); }, i * gap));
      }
    }

    function fit() {
      const w = root.clientWidth;
      const h = root.clientHeight;
      const scale = Math.min(1, w / s.bounds.width, h > 0 ? h / s.bounds.height : 1);
      state.scale = scale > 0 ? scale : 1;
      stage.style.transform = "translate(-50%, -50%) scale(" + state.scale.toFixed(4) + ")";
    }

    /* ---------- Ponteiro: paralaxe, arrastar, arremessar ---------- */
    function local(event) {
      const box = root.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top, w: box.width, h: box.height };
    }

    function onMove(event) {
      if (event.pointerType !== "touch") {
        const point = local(event);
        const nx = clamp((point.x / Math.max(1, point.w)) * 2 - 1, -1, 1);
        const ny = clamp((point.y / Math.max(1, point.h)) * 2 - 1, -1, 1);
        state.tx = nx * s.parallax * 0.35 * s.bounds.width;
        state.ty = ny * s.parallax * 0.35 * s.bounds.height;
        state.hovered = true;
        const overCard = Boolean(event.target.closest && event.target.closest("[data-swap-index]"));
        if (overCard !== state.overCard) {
          state.overCard = overCard;
          schedule();
        }
        wake();
      }
      const drag = state.drag;
      if (!drag || drag.id !== event.pointerId) return;
      const dx = (event.clientX - drag.startX) / state.scale;
      const dy = (event.clientY - drag.startY) / state.scale;
      if (!drag.active) {
        if (Math.hypot(dx, dy) < 5) return;
        drag.active = true;
        state.dragged = true;
        const c = deck[drag.index];
        c.phase = "drag";
        c.v = { x: 0, y: 0, z: 0, r: 0, p: 0 };
        if (root.setPointerCapture) root.setPointerCapture(event.pointerId);
        root.style.cursor = "grabbing";
      }
      const card = deck[drag.index];
      const base = slot(0);
      card.x = base.x + dx;
      card.y = base.y + dy;
      card.z = base.z;
      card.r = clamp(dx * 0.035, -9, 9);
      card.p = 0;
      const time = performance.now();
      drag.samples.push({ x: card.x, y: card.y, t: time });
      while (drag.samples.length > 2 && time - drag.samples[0].t > 90) drag.samples.shift();
      const progress = clamp(Math.hypot(dx, dy) / (Math.min(s.width, s.height) * 0.3), 0, 1);
      const next = deck[state.order[1]];
      if (next && next.phase === "rest") next.nudge = -0.22 * progress;
      wake();
    }

    function onLeave(event) {
      if (event.pointerType === "touch") return;
      if (state.drag && state.drag.active) return;
      state.hovered = false;
      state.overCard = false;
      state.tx = 0;
      state.ty = 0;
      schedule();
      wake();
    }

    function onDown(event) {
      state.dragged = false;
      if (!s.draggable || event.button > 0 || count < 2) return;
      const target = event.target.closest && event.target.closest("[data-swap-index]");
      if (!target || !root.contains(target)) return;
      const index = Number(target.getAttribute("data-swap-index"));
      if (index !== state.order[0] || deck[index].phase !== "rest") return;
      state.drag = {
        id: event.pointerId,
        index: index,
        startX: event.clientX,
        startY: event.clientY,
        active: false,
        samples: []
      };
      schedule();
    }

    function onUp(event) {
      const drag = state.drag;
      if (!drag || drag.id !== event.pointerId) return;
      state.drag = null;
      root.style.cursor = "";
      if (!drag.active) {
        schedule();
        return;
      }
      if (root.releasePointerCapture) root.releasePointerCapture(event.pointerId);
      const card = deck[drag.index];
      const base = slot(0);
      const first = drag.samples[0];
      const lastSample = drag.samples[drag.samples.length - 1];
      const span = first && lastSample ? Math.max(0.016, (lastSample.t - first.t) / 1000) : 1;
      const velocity =
        first && lastSample && lastSample !== first
          ? { x: (lastSample.x - first.x) / span, y: (lastSample.y - first.y) / span }
          : { x: 0, y: 0 };
      const offset = { x: card.x - base.x, y: card.y - base.y };
      const distance = Math.hypot(offset.x, offset.y);
      const fling = Math.hypot(velocity.x, velocity.y);
      const next = deck[state.order[1]];
      if (next) next.nudge = 0;
      if (event.type !== "pointercancel" && (distance > Math.min(s.width, s.height) * 0.3 || fling > 700)) {
        const aim = { x: offset.x + velocity.x * 0.12, y: offset.y + velocity.y * 0.12 };
        const length = Math.hypot(aim.x, aim.y) || 1;
        card.phase = "rest";
        shift(1, { dir: { x: aim.x / length, y: aim.y / length }, tilt: card.r, velocity: velocity });
      } else {
        card.phase = "rest";
        card.v.x = velocity.x;
        card.v.y = velocity.y;
        wake();
        schedule();
      }
    }

    function onClick(event) {
      if (state.dragged) {
        // terminou um arrasto: não abre links nem troca cartões
        state.dragged = false;
        event.preventDefault();
        return;
      }
      const target = event.target.closest && event.target.closest("[data-swap-index]");
      if (!target || !root.contains(target)) return;
      const index = Number(target.getAttribute("data-swap-index"));
      if (s.onCardClick) s.onCardClick(index);
      const position = state.order.indexOf(index);
      if (position > 0) {
        // cartão ao fundo: primeiro vem para a frente, sem seguir links
        event.preventDefault();
        goTo(position);
      }
    }

    /* ---------- Teclado e foco ---------- */
    function onKeyDown(event) {
      if (event.target !== root) return; // não interfere nos links internos
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        shift(1);
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        shift(-1);
      }
    }

    function onFocusIn(event) {
      state.focused = true;
      schedule();
      // um link de um cartão ao fundo recebeu foco (Tab): traz o cartão à frente
      const target = event.target.closest && event.target.closest("[data-swap-index]");
      if (!target) return;
      const position = state.order.indexOf(Number(target.getAttribute("data-swap-index")));
      if (position > 0) goTo(position);
    }

    function onFocusOut(event) {
      if (root.contains(event.relatedTarget)) return;
      state.focused = false;
      schedule();
    }

    function onVisibility() { schedule(); }
    function onDragStart(event) { event.preventDefault(); }

    /* ---------- Início ---------- */
    if (s.raw.intro && !reduce) {
      deck.forEach(function (card) {
        card.from = 0;
        card.hold = now + (card.pos * 70) / s.speed;
      });
      if (stage.animate) stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
    } else {
      deck.forEach(function (card) { Object.assign(card, slot(card.pos)); });
    }
    fit();
    writeStage();
    deck.forEach(write);
    wake();

    new ResizeObserver(fit).observe(root);
    new IntersectionObserver(function (entries) {
      const last = entries[entries.length - 1];
      state.inView = last ? last.isIntersecting : true;
      schedule();
    }).observe(root);

    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("click", onClick);
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    root.addEventListener("dragstart", onDragStart);
    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    return {
      next: function () { shift(1); },
      prev: function () { shift(-1); },
      count: count,
      front: function () { return state.order[0]; },
      // muda tamanhos/espaçamentos sem recriar a pilha (ex.: troca de breakpoint)
      configure: function (next) {
        configure(next);
        fit();
        wake();
        schedule();
      }
    };
  }

  window.CardSwap = CardSwap;

  /* =========================================================
     Aplicação na seção de projetos
     ========================================================= */
  const root = document.querySelector("[data-card-swap]");
  if (!root || !("ResizeObserver" in window) || !("IntersectionObserver" in window)) return;

  // tamanhos dos cartões conforme a largura da tela
  const small = window.matchMedia("(max-width: 600px)");
  function sizes() {
    return small.matches
      ? { width: 300, height: 440, cardDistance: 22, verticalDistance: 26, depth: 70, visibleCards: 3, skewAmount: 4 }
      : { width: 400, height: 430, cardDistance: 48, verticalDistance: 54, depth: 90, visibleCards: 3, skewAmount: 5 };
  }

  const section = root.closest("section");
  const controls = section.querySelector(".swap-controls");
  const hint = section.querySelector(".projects-hint");
  const current = section.querySelector("[data-swap-current]");
  const total = section.querySelector("[data-swap-total]");
  const pad = function (n) { return String(n).padStart(2, "0"); };

  const swap = CardSwap(root, Object.assign(sizes(), {
    delay: 5000,
    cardRadius: 14,
    dim: 0.55,
    onChange: function (index) {
      if (current) current.textContent = pad(index + 1);
    }
  }));
  if (!swap) return;

  small.addEventListener("change", function () { swap.configure(sizes()); });

  if (controls) {
    controls.hidden = false;
    total.textContent = pad(swap.count);
    controls.querySelector("[data-swap-prev]").addEventListener("click", swap.prev);
    controls.querySelector("[data-swap-next]").addEventListener("click", swap.next);
  }
  if (hint) hint.hidden = false;
})();
