/* =========================================================
   GooeyNav — menu com pílula "gelatinosa"
   Porte em JavaScript puro do componente <GooeyNav /> do
   React Bits (variante JS + CSS), sem React.

   Uso: marque um <nav> com [data-gooey-nav] contendo um <ul>
   de <li><a href="#secao">Texto</a></li>. Ao trocar de item,
   a pílula se desfaz em gotas que escorrem até o novo item.
   Sem JS (ou no menu do celular), continua um menu comum.

   Integração com a página: escuta o evento "section:change"
   (disparado por main.js) para acompanhar a rolagem.
   ========================================================= */
(function () {
  "use strict";

  const THEMES = {
    dark: {
      "--gn-frame": "rgba(38, 35, 46, 0.66)",
      "--gn-frame-edge": "rgba(255, 255, 255, 0.08)",
      "--gn-frame-highlight": "rgba(255, 255, 255, 0.07)",
      "--gn-frame-shadow": "0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)",
      "--gn-ink": "#f4f4f5",
      "--gn-muted": "rgba(244, 244, 245, 0.62)"
    },
    light: {
      "--gn-frame": "rgba(240, 240, 243, 0.8)",
      "--gn-frame-edge": "rgba(24, 24, 27, 0.07)",
      "--gn-frame-highlight": "rgba(255, 255, 255, 0.95)",
      "--gn-frame-shadow": "0 22px 44px -22px rgba(24, 24, 27, 0.3), 0 6px 16px -10px rgba(24, 24, 27, 0.16)",
      "--gn-ink": "#27272a",
      "--gn-muted": "rgba(39, 39, 42, 0.62)"
    }
  };

  const PILLS = {
    dark: { color: "#f4f4f5", hover: "rgba(255, 255, 255, 0.08)", shadow: 0.4 },
    light: { color: "#27272a", hover: "rgba(24, 24, 27, 0.06)", shadow: 0.2 }
  };

  const SIZES = { sm: "gooey-nav--sm", md: "gooey-nav--md", lg: "gooey-nav--lg" };

  const DEFAULTS = {
    initialActiveIndex: 0,
    onChange: null,
    theme: "dark",
    color: null,
    activeTextColor: null,
    colors: [],
    size: "md",
    frame: true,
    animationTime: 600,
    particleCount: 15,
    timeVariance: 300,
    spread: 56,
    gooeyness: 0.5,
    wobble: 0.5,
    hoverEffect: true,
    vars: null // variáveis CSS extras para adaptar o tema ao site
  };

  const MAX_DROPS = 32;
  const MAX_PILLS = 4;
  const MARGIN = 72;

  const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

  const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform float uRatio;
uniform vec4 uPills[${MAX_PILLS}];
uniform vec4 uHover;
uniform vec4 uDrops[${MAX_DROPS}];
uniform vec2 uTails[${MAX_DROPS}];
uniform vec3 uTints[${MAX_DROPS}];
uniform int uCount;
uniform float uSmooth;
uniform vec3 uPill;
uniform vec4 uHoverColor;
uniform float uShadow;

out vec4 outColor;

float sdPill(vec2 p, vec4 box) {
  vec2 extent = max(box.zw, vec2(0.0));
  float r = min(extent.x, extent.y);
  vec2 q = abs(p - box.xy) - extent + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 blend(vec4 a, vec4 b, float k) {
  float h = clamp(0.5 + 0.5 * (b.w - a.w) / k, 0.0, 1.0);
  return vec4(mix(b.rgb, a.rgb, h), mix(b.w, a.w, h) - k * h * (1.0 - h));
}

vec4 field(vec2 p) {
  vec4 shape = vec4(uPill, 1e5);
  for (int i = 0; i < ${MAX_PILLS}; i++) {
    vec4 pill = uPills[i];
    if (pill.z <= 0.0) continue;
    shape = blend(shape, vec4(uPill, sdPill(p, pill)), uSmooth);
  }
  for (int i = 0; i < ${MAX_DROPS}; i++) {
    if (i >= uCount) break;
    vec4 drop = uDrops[i];
    if (drop.z <= 0.0) continue;
    float d = sdCapsule(p, drop.xy, drop.xy - uTails[i], drop.z);
    if (d > shape.w + uSmooth) continue;
    shape = blend(shape, vec4(uTints[i], d), uSmooth);
  }
  return shape;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uRatio - gl_FragCoord.y) / uRatio;
  vec4 shape = field(p);
  float d = shape.w;
  float aa = max(fwidth(d), 0.35);
  float body = clamp(0.5 - d / aa, 0.0, 1.0);

  vec2 grad = vec2(dFdx(d), -dFdy(d));
  vec2 n = length(grad) > 0.0001 ? normalize(grad) : vec2(0.0, 1.0);
  float rim = (1.0 - smoothstep(0.0, 1.6, -d)) * max(0.0, -n.y) * 0.3;
  vec3 fill = mix(shape.rgb, vec3(1.0), rim) * (1.0 - 0.06 * max(0.0, n.y) * (1.0 - smoothstep(0.0, 6.0, -d)));

  float lifted = field(p - vec2(0.0, 3.0)).w;
  float shadow = (1.0 - smoothstep(-3.0, 9.0, lifted)) * uShadow * (1.0 - body);

  float hover = clamp(0.5 - sdPill(p, uHover) / aa, 0.0, 1.0) * uHoverColor.a;

  vec4 color = vec4(0.0, 0.0, 0.0, shadow);
  color = vec4(uHoverColor.rgb * hover, hover) + color * (1.0 - hover);
  color = vec4(fill * body, body) + color * (1.0 - body);
  outColor = color;
}
`;

  const UNIFORMS = ["uSize", "uRatio", "uPills", "uHover", "uDrops", "uTails", "uTints", "uCount", "uSmooth", "uPill", "uHoverColor", "uShadow"];

  function parse(value) {
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value).trim());
    if (match) {
      const hex = match[1].length === 3 ? match[1].replace(/./g, function (d) { return d + d; }) : match[1];
      return [0, 2, 4].map(function (i) { return parseInt(hex.slice(i, i + 2), 16) / 255; }).concat(1);
    }
    const rgba = /rgba?\(([^)]+)\)/i.exec(String(value));
    if (rgba) {
      const parts = rgba[1].split(",").map(function (part) { return parseFloat(part); });
      return [parts[0] / 255, parts[1] / 255, parts[2] / 255, parts[3] !== undefined ? parts[3] : 1];
    }
    return [1, 1, 1, 1];
  }

  const contrastInk = function (rgb) {
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 0.55 ? "#18161d" : "#ffffff";
  };
  const clamp01 = function (value) { return Math.min(1, Math.max(0, value)); };

  function travelEase(t) {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function bezier(a, b, c, d, t) {
    const u = 1 - t;
    return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  }

  function pillPath(x, y, w, h) {
    if (w <= 0.5 || h <= 0.5) return "";
    const r = Math.min(w, h) / 2;
    return "M" + (x + r) + "," + y + "H" + (x + w - r) +
      "A" + r + "," + r + " 0 0 1 " + (x + w) + "," + (y + r) +
      "V" + (y + h - r) + "A" + r + "," + r + " 0 0 1 " + (x + w - r) + "," + (y + h) +
      "H" + (x + r) + "A" + r + "," + r + " 0 0 1 " + x + "," + (y + h - r) +
      "V" + (y + r) + "A" + r + "," + r + " 0 0 1 " + (x + r) + "," + y + "Z";
  }

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  function build(gl) {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    const uniforms = {};
    UNIFORMS.forEach(function (name) { uniforms[name] = gl.getUniformLocation(program, name); });
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    return { program: program, uniforms: uniforms, buffer: buffer, position: gl.getAttribLocation(program, "aPosition") };
  }

  function el(tag, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  function GooeyNav(nav, options) {
    const o = Object.assign({}, DEFAULTS, options);
    const list = nav.querySelector("ul");
    if (!list) return null;
    const lis = Array.from(list.children);
    const links = lis.map(function (li) { return li.querySelector("a, button"); });
    if (!lis.length || links.some(function (link) { return !link; })) return null;

    /* ---------- Tema e tamanho ---------- */
    const palette = o.theme === "light" ? "light" : "dark";
    const pillColor = o.color || PILLS[palette].color;
    const pillRgb = parse(pillColor);
    const textColor = o.activeTextColor || contrastInk(pillRgb);
    const s = {
      animationTime: o.animationTime,
      particleCount: o.particleCount,
      timeVariance: o.timeVariance,
      spread: o.spread,
      gooeyness: o.gooeyness,
      wobble: o.wobble,
      hoverEffect: o.hoverEffect,
      pillRgb: pillRgb,
      tints: (o.colors || []).map(parse),
      hoverRgb: parse(PILLS[palette].hover),
      shadow: PILLS[palette].shadow
    };

    nav.classList.add("gooey-nav", SIZES[o.size] || SIZES.md);
    if (o.frame) nav.classList.add("gooey-nav--framed");
    const vars = Object.assign({}, THEMES[palette], { "--gn-pill": pillColor, "--gn-active-ink": textColor }, o.vars);
    Object.keys(vars).forEach(function (name) { nav.style.setProperty(name, vars[name]); });

    /* ---------- Estrutura ---------- */
    if (o.frame) {
      const rim = el("span", "gooey-nav__rim");
      rim.setAttribute("aria-hidden", "true");
      nav.prepend(rim);
    }
    const stage = el("div", "gooey-nav__stage");
    list.parentNode.insertBefore(stage, list);
    const canvas = el("canvas", "gooey-nav__canvas");
    canvas.setAttribute("aria-hidden", "true");
    const fallback = el("span", "gooey-nav__fallback");
    fallback.setAttribute("aria-hidden", "true");
    stage.append(canvas, fallback, list);

    list.classList.add("gooey-nav__list");
    const overlay = el("ul", "gooey-nav__list gooey-nav__list--active");
    overlay.setAttribute("aria-hidden", "true");

    lis.forEach(function (li, index) {
      const link = links[index];
      const svg = link.querySelector("svg"); // ícone opcional do item
      const text = link.textContent.trim();
      li.classList.add("gooey-nav__item");
      li.setAttribute("data-gooey-index", String(index));
      link.classList.add("gooey-nav__link");
      link.textContent = "";

      function fill(target, iconNode) {
        if (iconNode) {
          const icon = el("span", "gooey-nav__icon");
          icon.setAttribute("aria-hidden", "true");
          icon.appendChild(iconNode);
          target.appendChild(icon);
        }
        const label = el("span", "gooey-nav__label");
        label.textContent = text;
        target.appendChild(label);
      }
      fill(link, svg);

      // cópia visual (texto/ícone sobre a pílula), recortada pelo formato da gota
      const copy = el("li", "gooey-nav__item");
      const copyLink = el("span", "gooey-nav__link");
      fill(copyLink, svg ? svg.cloneNode(true) : null);
      copy.appendChild(copyLink);
      overlay.appendChild(copy);
    });
    stage.appendChild(overlay);

    /* ---------- Motor ---------- */
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    const pipeline = gl ? build(gl) : null;
    fallback.style.display = pipeline ? "none" : "block";
    canvas.style.display = pipeline ? "block" : "none";

    let current = Math.min(Math.max(0, o.initialActiveIndex), lis.length - 1);
    const view = { width: 0, height: 0 };
    let rects = [];
    let target = -1;
    const pills = new Map();
    const drops = [];
    const hover = { x: 0, y: 0, w: 0, h: 0, alpha: 0, index: -1 };
    const pillData = new Float32Array(MAX_PILLS * 4);
    const dropData = new Float32Array(MAX_DROPS * 4);
    const tailData = new Float32Array(MAX_DROPS * 2);
    const tintData = new Float32Array(MAX_DROPS * 3);
    let raf = 0;
    let last = 0;

    function measure() {
      const box = stage.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      view.width = box.width;
      view.height = box.height;
      const outerWidth = box.width + MARGIN * 2;
      const outerHeight = box.height + MARGIN * 2;
      canvas.style.left = -MARGIN + "px";
      canvas.style.top = -MARGIN + "px";
      canvas.style.width = outerWidth + "px";
      canvas.style.height = outerHeight + "px";
      const width = Math.max(1, Math.round(outerWidth * ratio));
      const height = Math.max(1, Math.round(outerHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      rects = lis.map(function (item) {
        const rect = item.getBoundingClientRect();
        return { x: rect.left - box.left, y: rect.top - box.top, w: rect.width, h: rect.height };
      });
    }

    // contorno da forma (pílulas + gotas) em linhas de 1px, para recortar o texto claro
    function trace(boxes, blobs, smooth) {
      function field(x, y) {
        let d = 1e5;
        function merge(value) {
          const h = clamp01(0.5 + (0.5 * (value - d)) / smooth);
          d = value + (d - value) * h - smooth * h * (1 - h);
        }
        for (const box of boxes) {
          const r = Math.min(box.hw, box.hh);
          const qx = Math.abs(x - box.cx) - box.hw + r;
          const qy = Math.abs(y - box.cy) - box.hh + r;
          merge(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r);
        }
        for (const blob of blobs) {
          const px = x - blob.x;
          const py = y - blob.y;
          const bx = -blob.tx;
          const by = -blob.ty;
          const span = bx * bx + by * by;
          const h = span > 0.0001 ? clamp01((px * bx + py * by) / span) : 0;
          const value = Math.hypot(px - bx * h, py - by * h) - blob.r;
          if (value > d + smooth) continue;
          merge(value);
        }
        return d;
      }
      const step = 2;
      const parts = [];
      for (let y = 0; y < view.height; y += 1) {
        const cy = y + 0.5;
        let previous = field(0, cy);
        let start = previous < 0 ? 0 : null;
        for (let x = step; x <= view.width + step; x += step) {
          const value = field(Math.min(x, view.width), cy);
          if ((previous < 0) !== (value < 0)) {
            const cross = x - step + (step * previous) / (previous - value);
            if (value < 0) start = cross;
            else if (start !== null) {
              parts.push("M" + start.toFixed(1) + "," + y + "H" + cross.toFixed(1) + "V" + (y + 1) + "H" + start.toFixed(1) + "Z");
              start = null;
            }
          }
          previous = value;
        }
        if (start !== null) parts.push("M" + start.toFixed(1) + "," + y + "H" + view.width + "V" + (y + 1) + "H" + start.toFixed(1) + "Z");
      }
      return parts.join("");
    }

    function pill(index) {
      if (!pills.has(index)) pills.set(index, { mass: 0, scale: 0, velocity: 0, outgoing: 0 });
      return pills.get(index);
    }

    function shape(index, amount) {
      const rect = rects[index];
      if (!rect || amount <= 0.002) return null;
      const h = rect.h * Math.min(1.08, 0.42 + 0.58 * Math.sqrt(Math.max(0, amount)));
      const w = Math.max(h, rect.w * Math.pow(Math.max(0, amount), 0.75));
      return { x: rect.x + rect.w / 2 - w / 2, y: rect.y + rect.h / 2 - h / 2, w: w, h: h };
    }

    function plan(drop, index, now, fresh) {
      const rect = rects[index];
      if (!rect) return;
      const reach = Math.max(0, s.spread);
      const ex = rect.x + rect.w / 2 + (Math.random() - 0.5) * rect.w * 0.45;
      const ey = rect.y + rect.h / 2 + (Math.random() - 0.5) * rect.h * 0.2;
      const base = Math.max(0.15, s.animationTime / 1000);
      const variance = (Math.random() - 0.5) * (Math.max(0, s.timeVariance) / 1000);
      const duration = Math.max(0.15, base * (0.62 + Math.random() * 0.32) + variance * 0.6);
      const out = Math.random() * Math.PI * 2;
      const into = Math.random() * Math.PI * 2;
      const burst = reach * (0.7 + Math.random() * 0.6);
      const swing = reach * (0.55 + Math.random() * 0.55);
      const carry = Math.min(duration / 3, 0.12);
      drop.index = index;
      drop.start = now;
      drop.duration = duration;
      drop.path = [
        drop.x,
        drop.y,
        fresh ? drop.x + Math.cos(out) * burst * 1.6 : drop.x + drop.vx * carry,
        fresh ? drop.y + Math.sin(out) * burst * 1.6 : drop.y + drop.vy * carry,
        ex + Math.cos(into) * swing * 1.5,
        ey + Math.sin(into) * swing * 1.5,
        ex,
        ey
      ];
    }

    function emit(from, to, now) {
      const source = pills.get(from);
      const rect = rects[from];
      if (!source || !rect || !rects[to]) return;
      const available = source.mass - source.outgoing;
      if (available <= 0.002) return;
      const room = MAX_DROPS - drops.length;
      const count = Math.min(room, Math.max(1, Math.round(Math.max(1, s.particleCount) * available)));
      if (count <= 0) return;
      const spawnWindow = Math.max(0.15, s.animationTime / 1000) * 0.16;
      for (let i = 0; i < count; i++) {
        const mass = available / count;
        source.outgoing += mass;
        drops.push({
          x: rect.x + rect.w / 2 + (Math.random() - 0.5) * rect.w * 0.6,
          y: rect.y + rect.h / 2 + (Math.random() - 0.5) * rect.h * 0.3,
          vx: 0,
          vy: 0,
          mass: mass,
          size: 0.8 + Math.random() * 0.4,
          given: 0,
          source: from,
          index: to,
          leave: now + Math.random() * spawnWindow * 1000,
          emerged: 0,
          absorbed: 0,
          state: "waiting",
          tint: s.tints.length ? s.tints[Math.floor(Math.random() * s.tints.length)] : null
        });
      }
    }

    function render() {
      const height = (rects[target] && rects[target].h) || (rects[0] && rects[0].h) || 36;
      const smooth = height * (0.18 + 0.5 * clamp01(s.gooeyness));
      const boxes = [];
      const blobs = [];
      pills.forEach(function (state, index) {
        const box = shape(index, state.scale);
        if (box) boxes.push({ cx: box.x + box.w / 2, cy: box.y + box.h / 2, hw: box.w / 2, hh: box.h / 2 });
      });
      for (const drop of drops) {
        if (drop.state === "waiting") continue;
        const radius = 0.26 * height * drop.size * Math.min(drop.emerged, 1 - drop.absorbed);
        if (radius <= 0.05) continue;
        const speed = Math.hypot(drop.vx, drop.vy);
        const length = Math.min(radius * 1.1, speed * 0.018);
        blobs.push({
          x: drop.x,
          y: drop.y,
          r: radius,
          tx: speed > 0.01 ? (drop.vx / speed) * length : 0,
          ty: speed > 0.01 ? (drop.vy / speed) * length : 0,
          tint: drop.tint
        });
      }

      if (boxes.length === 1 && !blobs.length) {
        const box = boxes[0];
        overlay.style.clipPath = "path('" + pillPath(box.cx - box.hw, box.cy - box.hh, box.hw * 2, box.hh * 2) + "')";
      } else {
        overlay.style.clipPath = "path('" + (trace(boxes, blobs, smooth) || "M0,0Z") + "')";
      }
      overlay.style.visibility = "visible";

      if (!pipeline || !gl) {
        const box = shape(target, 1);
        if (box) {
          fallback.style.transform = "translate(" + box.x.toFixed(2) + "px, " + box.y.toFixed(2) + "px)";
          fallback.style.width = box.w + "px";
          fallback.style.height = box.h + "px";
        }
        fallback.style.opacity = box ? "1" : "0";
        return;
      }

      let slot = 0;
      for (const box of boxes) {
        if (slot >= MAX_PILLS) break;
        pillData[slot * 4] = box.cx + MARGIN;
        pillData[slot * 4 + 1] = box.cy + MARGIN;
        pillData[slot * 4 + 2] = box.hw;
        pillData[slot * 4 + 3] = box.hh;
        slot += 1;
      }
      pillData.fill(0, slot * 4);
      let count = 0;
      for (const blob of blobs) {
        if (count >= MAX_DROPS) break;
        dropData[count * 4] = blob.x + MARGIN;
        dropData[count * 4 + 1] = blob.y + MARGIN;
        dropData[count * 4 + 2] = blob.r;
        dropData[count * 4 + 3] = 0;
        tailData[count * 2] = blob.tx;
        tailData[count * 2 + 1] = blob.ty;
        const tint = blob.tint || s.pillRgb;
        tintData[count * 3] = tint[0];
        tintData[count * 3 + 1] = tint[1];
        tintData[count * 3 + 2] = tint[2];
        count += 1;
      }

      const u = pipeline.uniforms;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(pipeline.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, pipeline.buffer);
      gl.enableVertexAttribArray(pipeline.position);
      gl.vertexAttribPointer(pipeline.position, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(u.uSize, view.width + MARGIN * 2, view.height + MARGIN * 2);
      gl.uniform1f(u.uRatio, canvas.width / Math.max(1, view.width + MARGIN * 2));
      gl.uniform4fv(u.uPills, pillData);
      gl.uniform4f(u.uHover, hover.x + MARGIN, hover.y + MARGIN, hover.w / 2, hover.h / 2);
      gl.uniform4fv(u.uDrops, dropData);
      gl.uniform2fv(u.uTails, tailData);
      gl.uniform3fv(u.uTints, tintData);
      gl.uniform1i(u.uCount, count);
      gl.uniform1f(u.uSmooth, smooth);
      gl.uniform3f(u.uPill, s.pillRgb[0], s.pillRgb[1], s.pillRgb[2]);
      gl.uniform4f(u.uHoverColor, s.hoverRgb[0], s.hoverRgb[1], s.hoverRgb[2], s.hoverRgb[3] * hover.alpha);
      gl.uniform1f(u.uShadow, s.shadow);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function frame(now) {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      const emergeTime = 0.09;
      const absorbTime = 0.12;

      for (let i = drops.length - 1; i >= 0; i--) {
        const drop = drops[i];
        if (drop.state === "waiting") {
          if (now < drop.leave) continue;
          drop.state = "flying";
          plan(drop, drop.index, now, true);
        }
        if (drop.state === "flying") {
          drop.emerged = Math.min(1, drop.emerged + dt / emergeTime);
          const source = pills.get(drop.source);
          if (source && drop.given < drop.mass) {
            const step = Math.min(drop.mass * (dt / emergeTime), drop.mass - drop.given);
            source.mass = Math.max(0, source.mass - step);
            source.outgoing = Math.max(0, source.outgoing - step);
            drop.given += step;
          }
          const t = clamp01((now - drop.start) / 1000 / drop.duration);
          const eased = travelEase(t);
          const p = drop.path;
          const x = bezier(p[0], p[2], p[4], p[6], eased);
          const y = bezier(p[1], p[3], p[5], p[7], eased);
          if (dt > 0) {
            drop.vx = (x - drop.x) / dt;
            drop.vy = (y - drop.y) / dt;
          }
          drop.x = x;
          drop.y = y;
          if (t >= 1) drop.state = "absorbing";
        }
        if (drop.state === "absorbing") {
          const step = Math.min(1 - drop.absorbed, dt / absorbTime);
          drop.absorbed += step;
          drop.vx *= 0.8;
          drop.vy *= 0.8;
          const host = pill(drop.index);
          host.mass = Math.min(1, host.mass + drop.mass * step);
          if (drop.absorbed >= 1) drops.splice(i, 1);
        }
      }

      const zeta = reduced ? 1 : 1 - 0.72 * clamp01(s.wobble);
      const omega = 26;
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      pills.forEach(function (state, index) {
        for (let n = 0; n < steps; n++) {
          state.velocity += (omega * omega * (state.mass - state.scale) - 2 * zeta * omega * state.velocity) * h;
          state.scale += state.velocity * h;
        }
        if (index !== target && state.mass <= 0.002 && state.outgoing <= 0.002 && Math.abs(state.scale) < 0.004) {
          pills.delete(index);
        }
      });

      if (hover.index >= 0 && rects[hover.index]) {
        const rect = rects[hover.index];
        const k = 1 - Math.exp(-dt / 0.06);
        hover.x += (rect.x + rect.w / 2 - hover.x) * k;
        hover.y += (rect.y + rect.h / 2 - hover.y) * k;
        hover.w += (rect.w - hover.w) * k;
        hover.h += (rect.h - hover.h) * k;
      }
      const hoverGoal = s.hoverEffect && hover.index >= 0 && hover.index !== target ? 1 : 0;
      hover.alpha += (hoverGoal - hover.alpha) * (1 - Math.exp(-dt / 0.08));

      render();

      const host = pills.get(target);
      const resting =
        drops.length === 0 &&
        pills.size === 1 &&
        host &&
        Math.abs(host.mass - host.scale) < 0.0008 &&
        Math.abs(host.velocity) < 0.004;
      const hoverRect = rects[hover.index];
      const hovering =
        Math.abs(hoverGoal - hover.alpha) > 0.003 ||
        (hoverRect && Math.abs(hoverRect.x + hoverRect.w / 2 - hover.x) + Math.abs(hoverRect.w - hover.w) > 0.1);
      if (!resting || hovering) raf = requestAnimationFrame(frame);
      else {
        host.mass = 1;
        host.scale = 1;
        host.velocity = 0;
        hover.alpha = hoverGoal;
        render();
      }
    }

    function wake() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function settle(index) {
      pills.clear();
      drops.length = 0;
      target = index;
      const state = pill(index);
      state.mass = 1;
      state.scale = 1;
      state.velocity = 0;
      render();
    }

    function go(index, animate) {
      if (index === target) return;
      // menu escondido (painel do celular fechado): só troca, sem animar
      if (!rects[index] || !animate || reduced || target < 0 || !view.width || !view.height) {
        settle(index);
        return;
      }
      const now = performance.now();
      target = index;
      pill(index);
      for (const drop of drops) {
        drop.index = index;
        if (drop.state === "flying") plan(drop, index, now, false);
        if (drop.state === "absorbing") {
          drop.state = "flying";
          drop.mass *= 1 - drop.absorbed;
          drop.absorbed = 0;
          plan(drop, index, now, false);
        }
      }
      Array.from(pills.keys()).forEach(function (from) {
        if (from !== index) emit(from, index, now);
      });
      wake();
    }

    /* ---------- Estado ativo ---------- */
    function markActive(index) {
      lis.forEach(function (li, i) {
        if (i === index) {
          li.setAttribute("data-active", "");
          links[i].setAttribute("aria-current", "true");
        } else {
          li.removeAttribute("data-active");
          links[i].removeAttribute("aria-current");
        }
      });
    }

    function select(index, animate) {
      index = Math.min(Math.max(0, index), lis.length - 1);
      if (index === current) return;
      current = index;
      markActive(index);
      go(index, animate !== false);
      if (o.onChange) o.onChange(index, links[index]);
    }

    /* ---------- Eventos ---------- */
    list.addEventListener("pointerover", function (event) {
      const item = event.target.closest("[data-gooey-index]");
      if (!item || !list.contains(item)) return;
      const index = Number(item.getAttribute("data-gooey-index"));
      const rect = rects[index];
      if (!rect) return;
      if (hover.alpha < 0.01) {
        hover.x = rect.x + rect.w / 2;
        hover.y = rect.y + rect.h / 2;
        hover.w = rect.w;
        hover.h = rect.h;
      }
      hover.index = index;
      wake();
    });

    list.addEventListener("pointerleave", function () {
      hover.index = -1;
      wake();
    });

    links.forEach(function (link, index) {
      link.addEventListener("click", function (event) {
        const href = link.getAttribute("href");
        if (!href || href === "#") event.preventDefault();
        select(index);
      });
    });

    new ResizeObserver(function () {
      measure();
      if (!drops.length) settle(target < 0 ? current : target);
      else render();
    }).observe(stage);

    measure();
    markActive(current);
    settle(current);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        measure();
        if (!drops.length) settle(target);
      });
    }

    return {
      select: select,
      indexOf: function (href) {
        return links.findIndex(function (link) { return link.getAttribute("href") === href; });
      },
      get current() { return current; }
    };
  }

  window.GooeyNav = GooeyNav;

  /* =========================================================
     Aplicação no menu do cabeçalho
     ========================================================= */
  if (!("ResizeObserver" in window)) return;
  const navEl = document.querySelector("[data-gooey-nav]");
  if (!navEl) return;

  const links = Array.from(navEl.querySelectorAll("a[href^='#']"));
  const startHash = links.findIndex(function (link) { return link.getAttribute("href") === location.hash; });

  const gooey = GooeyNav(navEl, {
    initialActiveIndex: startHash >= 0 ? startHash : 0,
    theme: "dark",
    size: "md",
    frame: true,
    color: "#2f6df6",
    activeTextColor: "#ffffff",
    colors: ["#2f6df6", "#5aa2ff", "#1d4ed8"],
    particleCount: 15,
    spread: 56,
    animationTime: 600,
    timeVariance: 300,
    gooeyness: 0.5,
    wobble: 0.5,
    hoverEffect: true,
    vars: {
      "--gn-frame": "rgba(15, 23, 41, 0.72)",
      "--gn-frame-edge": "rgba(61, 139, 255, 0.16)",
      "--gn-frame-highlight": "rgba(255, 255, 255, 0.06)",
      "--gn-ink": "#e8eef8",
      "--gn-muted": "rgba(232, 238, 248, 0.66)"
    }
  });
  if (!gooey) return;

  /* Acompanha a rolagem (evento de main.js). Depois de um clique, a
     rolagem suave passa por outras seções: ignora essas mudanças até
     a rolagem terminar, para a pílula não "pular" no caminho. */
  let lockedUntil = 0;
  let pendingId = "";
  let unlockTimer = 0;

  function applyPending() {
    if (!pendingId) return;
    const index = gooey.indexOf("#" + pendingId);
    if (index >= 0) gooey.select(index);
  }

  function unlock() {
    lockedUntil = 0;
    clearTimeout(unlockTimer);
    applyPending();
  }

  navEl.addEventListener("click", function (event) {
    if (!event.target.closest("a[href^='#']")) return;
    lockedUntil = performance.now() + 1500;
    clearTimeout(unlockTimer);
    unlockTimer = setTimeout(unlock, 1500);
  });

  if ("onscrollend" in window) {
    window.addEventListener("scrollend", function () {
      if (lockedUntil) unlock();
    });
  }

  document.addEventListener("section:change", function (event) {
    pendingId = event.detail.id;
    if (performance.now() < lockedUntil) return;
    applyPending();
  });
})();
