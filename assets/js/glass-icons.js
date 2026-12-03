/* =========================================================
   GlassIcons — ícones de vidro com cartão colorido atrás
   Porte em JavaScript puro do componente <GlassIcons /> do
   React Bits (variante JS + CSS), sem React.

   Uso: marque um contêiner com [data-glass-icons]; cada link
   (ou botão) filho vira um ícone. O link precisa de aria-label,
   de um <svg> (o ícone) e, opcionalmente, de data-color.
   Sem JS, os links continuam visíveis como ícones simples.

   Renderiza o vidro com WebGL2 quando disponível; senão usa
   backdrop-filter e mapas de brilho/sombra em CSS.
   ========================================================= */
(function () {
  "use strict";

  const GRADIENTS = {
    blue: "linear-gradient(135deg, hsl(214, 95%, 66%), hsl(226, 80%, 50%))",
    purple: "linear-gradient(135deg, hsl(276, 84%, 70%), hsl(262, 66%, 52%))",
    red: "linear-gradient(135deg, hsl(354, 95%, 68%), hsl(342, 80%, 52%))",
    indigo: "linear-gradient(135deg, hsl(236, 90%, 72%), hsl(246, 64%, 54%))",
    orange: "linear-gradient(135deg, hsl(38, 100%, 62%), hsl(20, 94%, 54%))",
    green: "linear-gradient(135deg, hsl(146, 66%, 54%), hsl(162, 82%, 34%))",
    teal: "linear-gradient(135deg, hsl(184, 80%, 56%), hsl(196, 84%, 40%))",
    pink: "linear-gradient(135deg, hsl(326, 92%, 74%), hsl(314, 70%, 54%))",
    graphite: "linear-gradient(135deg, hsl(250, 6%, 46%), hsl(250, 8%, 22%))",
    silver: "linear-gradient(135deg, hsl(240, 6%, 92%), hsl(240, 5%, 70%))"
  };

  const THEMES = {
    dark: {
      "--glass-icons-label": "rgba(244, 244, 245, 0.86)",
      "--glass-icons-edge": "rgba(255, 255, 255, 0.16)",
      "--glass-icons-fallback": "rgba(255, 255, 255, 0.1)",
      "--glass-icons-drop": "rgba(0, 0, 0, 0.45)",
      "--glass-icons-shade": "0.35"
    },
    light: {
      "--glass-icons-label": "rgba(24, 24, 27, 0.78)",
      "--glass-icons-edge": "rgba(24, 24, 27, 0.08)",
      "--glass-icons-fallback": "rgba(255, 255, 255, 0.32)",
      "--glass-icons-drop": "rgba(24, 24, 27, 0.28)",
      "--glass-icons-shade": "0.22"
    }
  };

  const PLATES = ["tilt", "offset", "circle", "none"];
  const HOVERS = ["lift", "float", "press", "none"];
  const LABELS = ["hover", "always", "none"];
  const PLATE_CODES = { none: 0, tilt: 1, offset: 2, circle: 3 };
  const SIDES = { top: 0, right: 90, bottom: 180, left: 270 };
  const STAGGER = 0.07;
  const MAPS = new Map();
  const SVG_NS = "http://www.w3.org/2000/svg";
  let uid = 0;

  const DEFAULTS = {
    size: 82,
    gap: 66,
    columns: 3,
    roundness: 0.6,
    refraction: 0.8,
    bevel: 0.6,
    dispersion: 0,
    frost: 0.2,
    shine: 0.85,
    tint: "#dfdfdf",
    tintOpacity: 0.2,
    iconColor: undefined,
    plate: "tilt",
    tilt: 30,
    spread: 0.5,
    hover: "press",
    parallax: 1,
    labels: "hover",
    intro: true,
    theme: "dark"
  };

  const VERTEX = `#version 300 es
in vec2 aCorner;
uniform vec2 uCanvas;
uniform vec2 uCenter;
uniform float uExtent;
out vec2 vLocal;
void main() {
  vLocal = aCorner * uExtent;
  vec2 position = (uCenter + vLocal) / uCanvas * 2.0 - 1.0;
  gl_Position = vec4(position.x, -position.y, 0.0, 1.0);
}`;

  const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vLocal;
out vec4 outColor;
uniform float uSize;
uniform float uRadius;
uniform float uBevel;
uniform float uStrength;
uniform float uSplit;
uniform float uSoft;
uniform float uShine;
uniform float uShade;
uniform vec4 uTint;
uniform vec2 uLight;
uniform int uPlate;
uniform vec2 uOrigin;
uniform mat2 uTurn;
uniform vec2 uShift;
uniform vec2 uOffset;
uniform float uScale;
uniform float uDisc;
uniform float uRow;
uniform vec2 uDirection;
uniform float uSpan;
uniform sampler2D uGradients;
uniform vec2 uLift;
uniform float uGlassScale;
uniform float uGlassAlpha;
uniform float uPlateAlpha;
uniform float uPixel;

float roundBox(vec2 p, float reach, float radius) {
  vec2 q = abs(p) - vec2(reach - radius);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

vec2 roundNormal(vec2 p, float reach, float radius) {
  vec2 q = abs(p) - vec2(reach - radius);
  vec2 s = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  if (q.x > 0.0 && q.y > 0.0) return normalize(q) * s;
  return q.x > q.y ? vec2(s.x, 0.0) : vec2(0.0, s.y);
}

vec4 plate(vec2 p, float soft) {
  if (uPlate == 0) return vec4(0.0);
  vec2 q = uTurn * ((p - uOrigin - uShift) / uScale) + uOrigin - uOffset;
  float d = uPlate == 3 ? length(q) - uDisc : roundBox(q, uSize * 0.5, uRadius);
  float a = clamp(0.5 - d / soft, 0.0, 1.0);
  if (a <= 0.0) return vec4(0.0);
  float t = clamp(dot(q, uDirection) / uSpan + 0.5, 0.0, 1.0);
  return vec4(texture(uGradients, vec2(t, uRow)).rgb * a, a);
}

void main() {
  vec2 p = vLocal;
  float reach = uSize * 0.5;
  vec2 g = (p - uLift) / uGlassScale;
  float dg = roundBox(g, reach, uRadius);
  float glass = clamp(0.5 - dg * uGlassScale / uPixel, 0.0, 1.0) * uGlassAlpha;

  vec4 color = plate(p, uPixel) * uPlateAlpha;
  if (color.a > 0.0) {
    float drop = roundBox(g - vec2(0.0, uSize * 0.1), reach, uRadius);
    color.rgb *= 1.0 - (1.0 - smoothstep(-uSize * 0.12, uSize * 0.14, drop)) * 0.28 * uGlassAlpha;
  }

  if (glass > 0.0) {
    float inside = max(0.0, -dg);
    float t = 1.0 - clamp(inside / uBevel, 0.0, 1.0);
    vec2 n = roundNormal(g, reach, uRadius);
    vec2 bend = n * pow(t, 2.2);
    vec4 seen = vec4(0.0);
    if (uPlate != 0) {
      vec4 red = plate(p - bend * (uStrength + uSplit), uSoft);
      vec4 green = plate(p - bend * uStrength, uSoft);
      vec4 blue = plate(p - bend * (uStrength - uSplit), uSoft);
      seen = vec4(red.r, green.g, blue.b, green.a) * uPlateAlpha;
      float luma = dot(seen.rgb, vec3(0.2126, 0.7152, 0.0722));
      seen.rgb = clamp(mix(vec3(luma), seen.rgb, 1.25) * 1.04, 0.0, 1.0);
      seen.rgb = min(mix(seen.rgb, uTint.rgb * seen.a, uTint.a), vec3(seen.a));
    }
    float facing = dot(n, uLight);
    float rim = clamp(inside / 1.2, 0.0, 1.0);
    float shade = (max(-facing, 0.0) * 0.75 + 0.25) * t * t * rim * uShade;
    float light = clamp((max(facing, 0.0) * 0.95 + max(-facing, 0.0) * 0.35) * t * t * t * rim * uShine, 0.0, 1.0);
    seen = seen * (1.0 - shade) + vec4(0.0, 0.0, 0.0, shade);
    seen = seen * (1.0 - light) + vec4(light);
    color = mix(color, seen, glass);
  }
  outColor = color;
}`;

  const UNIFORMS = [
    "uCanvas", "uCenter", "uExtent", "uSize", "uRadius", "uBevel", "uStrength", "uSplit",
    "uSoft", "uShine", "uShade", "uTint", "uLight", "uPlate", "uOrigin", "uTurn", "uShift",
    "uOffset", "uScale", "uDisc", "uRow", "uDirection", "uSpan", "uGradients", "uLift",
    "uGlassScale", "uGlassAlpha", "uPlateAlpha", "uPixel"
  ];

  const clamp = function (value, min, max) { return Math.min(max, Math.max(min, value)); };
  const ease = function (t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); };
  const fade = function (from, to, t) {
    const x = clamp((t - from) / (to - from), 0, 1);
    return x * x * (3 - 2 * x);
  };

  function drive(value, velocity, target, stiffness, damping, dt) {
    const next = velocity + (stiffness * (target - value) - damping * velocity) * dt;
    return [value + next * dt, next];
  }

  function isDark(color) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color).trim());
    if (!m) return false;
    const hex = m[1];
    const full = hex.length === 3 ? hex.split("").map(function (c) { return c + c; }).join("") : hex;
    const rgb = [0, 2, 4].map(function (i) { return parseInt(full.slice(i, i + 2), 16) / 255; });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] < 0.5;
  }

  function splitTopLevel(text) {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === "(") depth++;
      else if (text[i] === ")") depth--;
      else if (text[i] === "," && depth === 0) {
        parts.push(text.slice(start, i).trim());
        start = i + 1;
      }
    }
    parts.push(text.slice(start).trim());
    return parts;
  }

  function parseGradient(value) {
    const text = String(value).trim();
    const match = /^linear-gradient\((.*)\)$/is.exec(text);
    if (!match) return { angle: 180, stops: [[0, text], [1, text]] };
    const parts = splitTopLevel(match[1]);
    const head = parts[0].toLowerCase();
    let angle = 180;
    if (/^-?[\d.]+(deg|turn|rad|grad)$/.test(head)) {
      const number = parseFloat(head);
      if (head.endsWith("turn")) angle = number * 360;
      else if (head.endsWith("grad")) angle = number * 0.9;
      else if (head.endsWith("rad")) angle = (number * 180) / Math.PI;
      else angle = number;
      parts.shift();
    } else if (head.startsWith("to ")) {
      const sides = head.slice(3).split(/\s+/);
      const vertical = sides.includes("top") ? -1 : sides.includes("bottom") ? 1 : 0;
      const horizontal = sides.includes("left") ? -1 : sides.includes("right") ? 1 : 0;
      angle = sides.length === 1
        ? (SIDES[sides[0]] !== undefined ? SIDES[sides[0]] : 180)
        : (Math.atan2(horizontal, -vertical) * 180) / Math.PI;
      parts.shift();
    }
    const stops = parts.map(function (part) {
      const stop = /^(.*?)\s+(-?[\d.]+)%$/.exec(part);
      return stop ? [Number(stop[2]) / 100, stop[1].trim()] : [null, part];
    });
    if (!stops.length) stops.push([0, "#ffffff"]);
    if (stops[0][0] === null) stops[0][0] = 0;
    if (stops[stops.length - 1][0] === null) stops[stops.length - 1][0] = 1;
    for (let i = 1; i < stops.length - 1; i++) {
      if (stops[i][0] !== null) continue;
      let next = i + 1;
      while (stops[next][0] === null) next++;
      const from = stops[i - 1][0];
      stops[i][0] = from + (stops[next][0] - from) / (next - i + 1);
    }
    return { angle: angle, stops: stops };
  }

  function buildMaps(size, radius, bevel) {
    const key = size + ":" + radius + ":" + bevel;
    if (MAPS.has(key)) return MAPS.get(key);
    const res = 2;
    const w = Math.max(8, Math.round(size * res));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = w;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const refraction = ctx.createImageData(w, w);
    const shine = ctx.createImageData(w, w);
    const shade = ctx.createImageData(w, w);
    const r = Math.min(radius * res, w / 2);
    const band = Math.max(1, bevel * res);
    const half = w / 2;
    const lx = -0.55;
    const ly = -0.83;
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - half;
        const py = y + 0.5 - half;
        const qx = Math.abs(px) - (half - r);
        const qy = Math.abs(py) - (half - r);
        const ox = Math.max(qx, 0);
        const oy = Math.max(qy, 0);
        const distance = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
        let nx = 0;
        let ny = 0;
        if (qx > 0 && qy > 0) {
          const length = Math.hypot(ox, oy) || 1;
          nx = (ox / length) * Math.sign(px);
          ny = (oy / length) * Math.sign(py);
        } else if (qx > qy) {
          nx = Math.sign(px);
        } else {
          ny = Math.sign(py);
        }
        const inside = -distance;
        const t = inside >= band ? 0 : inside <= 0 ? 1 : 1 - inside / band;
        const slope = Math.pow(t, 2.2);
        const i = (y * w + x) * 4;
        refraction.data[i] = Math.round(128 + 127 * nx * slope);
        refraction.data[i + 1] = Math.round(128 + 127 * ny * slope);
        refraction.data[i + 2] = 128;
        refraction.data[i + 3] = 255;
        const facing = nx * lx + ny * ly;
        const edge = inside <= 0 ? 0 : Math.min(1, inside / (1.2 * res));
        const glow = (Math.max(0, facing) * 0.95 + Math.max(0, -facing) * 0.35) * t * t * t * edge;
        shine.data[i] = 255;
        shine.data[i + 1] = 255;
        shine.data[i + 2] = 255;
        shine.data[i + 3] = Math.round(255 * Math.min(1, glow));
        const dim = (Math.max(0, -facing) * 0.75 + 0.25) * t * t * edge;
        shade.data[i + 3] = Math.round(255 * Math.min(1, dim));
      }
    }
    ctx.putImageData(refraction, 0, 0);
    const refractionUrl = canvas.toDataURL();
    ctx.putImageData(shine, 0, 0);
    const shineUrl = canvas.toDataURL();
    ctx.putImageData(shade, 0, 0);
    const shadeUrl = canvas.toDataURL();
    const maps = { refractionUrl: refractionUrl, shineUrl: shineUrl, shadeUrl: shadeUrl };
    MAPS.set(key, maps);
    return maps;
  }

  function supportsLiquid() {
    const agent = navigator.userAgent;
    const safari = /Safari/.test(agent) && !/Chrome|Chromium|Edg/.test(agent);
    if (safari || /Firefox/.test(agent)) return false;
    return Boolean(window.CSS && CSS.supports && CSS.supports("backdrop-filter", "url(#a)"));
  }

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  }

  function poseOf(state, s) {
    const size = s.tile;
    const enter = clamp(state.e, 0, 1);
    const swing = ease((enter - 0.18) / 0.82);
    const hover = state.h;
    const lift = s.hover === "lift" ? hover : 0;
    const clear = s.plate === "none";
    let liftY = 0;
    let glassScale = 1;
    if (!clear && s.hover === "lift") liftY = -0.08 * size * hover;
    if (!clear && s.hover === "float") liftY = -0.14 * size * hover;
    if (s.hover === "press") {
      liftY = clear ? 0 : -0.03 * size * hover;
      glassScale = 1 - 0.08 * state.p;
    }
    const settle = clear ? 1 : 0.92 + 0.08 * ease(enter);
    const glyphRise = (1 - ease((enter - 0.25) / 0.75)) * 0.1 * size;
    const shift = [-state.x * s.parallax * 0.07 * size, -state.y * s.parallax * 0.07 * size];
    let angle = 0;
    let offset = [0, 0];
    let grow = 1;
    if (s.plate === "tilt") {
      angle = (s.tilt + 10 * lift) * swing;
      offset = [-0.08 * size * lift, -0.08 * size * lift];
    } else if (s.plate === "offset") {
      const reach = s.spread * (0.26 + 0.08 * lift) * size * swing;
      offset = [reach, -reach];
    } else if (s.plate === "circle") {
      const reach = (s.spread * (0.24 + 0.06 * lift) + 0.06 * lift) * size * swing;
      offset = [reach, -reach];
      grow = 1 + 0.08 * lift;
    }
    const light = [-0.55 + state.x * 0.35, -0.83 + state.y * 0.35];
    const length = Math.hypot(light[0], light[1]) || 1;
    return {
      liftY: liftY,
      glassScale: clear ? 1 : glassScale * settle,
      domScale: clear ? 1 : glassScale * settle,
      glassAlpha: fade(0, 0.55, enter),
      plateAlpha: fade(0, 0.35, enter),
      faceY: (clear ? -0.05 * size * hover : liftY) + glyphRise,
      faceScale: glassScale,
      faceAlpha: fade(0.3, 0.85, enter),
      plateScale: (s.hover === "press" ? 1 - 0.08 * state.p : 1) * grow,
      shift: shift,
      angle: angle,
      offset: offset,
      bend: 1 + 1.2 * (1 - ease(enter)),
      glow: 1 + (clear ? 0.6 : 0.25) * hover,
      light: [light[0] / length, light[1] / length]
    };
  }

  function el(tag, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  function GlassIcons(root, options) {
    const o = Object.assign({}, DEFAULTS, options);
    const links = Array.from(root.children).filter(function (child) {
      return child.matches("a, button");
    });
    if (!links.length) return null;

    /* ---------- Configurações derivadas ---------- */
    const tile = Math.max(24, Math.round(o.size));
    const radius = Math.round((tile / 2) * clamp(o.roundness, 0, 1));
    const edge = Math.max(2, Math.round(tile * 0.26 * clamp(o.bevel, 0, 1)));
    const plateMode = PLATES.includes(o.plate) ? o.plate : "tilt";
    const hoverMode = HOVERS.includes(o.hover) ? o.hover : "lift";
    const labelMode = LABELS.includes(o.labels) ? o.labels : "hover";
    const ink = o.iconColor !== undefined
      ? o.iconColor
      : (o.theme === "light" && plateMode === "none" ? "#27272a" : "#ffffff");

    const items = links.map(function (link) {
      const color = link.getAttribute("data-color");
      return {
        node: link,
        label: link.getAttribute("aria-label") || "",
        icon: link.querySelector("svg"),
        color: GRADIENTS[color] || color || GRADIENTS.blue
      };
    });
    const colors = items.map(function (item) { return item.color; });

    const s = {
      count: items.length,
      tile: tile,
      radius: radius,
      edge: edge,
      strength: tile * 0.3 * clamp(o.refraction, 0, 1.5),
      split: tile * 0.07 * clamp(o.dispersion, 0, 1) * clamp(o.refraction, 0, 1.5),
      soft: 1 + clamp(o.frost, 0, 1) * tile * 0.15,
      shine: clamp(o.shine, 0, 1),
      shade: o.theme === "light" ? 0.22 : 0.35,
      tint: o.tint,
      tintOpacity: clamp(o.tintOpacity, 0, 1),
      plate: plateMode,
      hover: hoverMode,
      labels: labelMode,
      tilt: o.tilt,
      spread: clamp(o.spread, 0, 1),
      parallax: clamp(o.parallax, 0, 1),
      intro: o.intro,
      colors: colors
    };

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const liquid = supportsLiquid();
    const maps = buildMaps(tile, radius, edge);
    const clearGlass = plateMode === "none";

    /* ---------- Contêiner ---------- */
    root.classList.add("glass-icons", "glass-icons--labels-" + labelMode);
    if (o.intro) root.classList.add("is-intro");
    const vars = Object.assign({}, THEMES[o.theme] || THEMES.dark, {
      "--glass-icons-size": tile + "px",
      "--glass-icons-radius": radius + "px",
      "--glass-icons-gap": Math.max(0, o.gap) + "px",
      "--glass-icons-row-gap": (Math.max(0, o.gap) + (labelMode === "always" ? 26 : 0)) + "px",
      "--glass-icons-columns": String(o.columns > 0 ? Math.round(o.columns) : Math.max(1, items.length)),
      "--glass-icons-tint": "color-mix(in srgb, " + o.tint + " " + Math.round(s.tintOpacity * 100) + "%, transparent)",
      "--glass-icons-ink": ink,
      "--glass-icons-glyph-shadow": isDark(ink) ? "rgba(255, 255, 255, 0.35)" : "rgba(0, 0, 0, 0.28)",
      "--glass-icons-tilt": o.tilt + "deg",
      "--glass-icons-spread": String(s.spread),
      "--glass-icons-shine": String(s.shine)
    });
    Object.keys(vars).forEach(function (name) { root.style.setProperty(name, vars[name]); });

    /* ---------- Filtro SVG (só vidro transparente, navegadores Chromium) ---------- */
    const filterId = "glass-icons-" + (++uid);
    if (clearGlass && liquid && maps) {
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "glass-icons-defs");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      const blurAmount = clamp(o.frost, 0, 1) * tile * 0.06;
      const shifts = [
        ["shiftRed", "red", -s.strength * 2 - s.split * 2, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"],
        ["shiftGreen", "green", -s.strength * 2, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],
        ["shiftBlue", "blue", -s.strength * 2 + s.split * 2, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"]
      ];
      let markup =
        '<filter id="' + filterId + '" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">' +
        '<feImage href="' + maps.refractionUrl + '" x="0" y="0" width="' + tile + '" height="' + tile + '" preserveAspectRatio="none" result="map"/>';
      shifts.forEach(function (sh) {
        markup +=
          '<feDisplacementMap in="SourceGraphic" in2="map" scale="' + sh[2] + '" xChannelSelector="R" yChannelSelector="G" result="' + sh[0] + '"/>' +
          '<feColorMatrix in="' + sh[0] + '" type="matrix" values="' + sh[3] + '" result="' + sh[1] + '"/>';
      });
      markup +=
        '<feBlend in="red" in2="green" mode="screen" result="redGreen"/>' +
        '<feBlend in="redGreen" in2="blue" mode="screen" result="glass"/>' +
        (blurAmount > 0 ? '<feGaussianBlur in="glass" stdDeviation="' + blurAmount.toFixed(2) + '"/>' : "") +
        "</filter>";
      svg.innerHTML = markup;
      root.prepend(svg);
    }

    /* ---------- WebGL ---------- */
    const canvas = el("canvas", "glass-icons-canvas");
    canvas.setAttribute("aria-hidden", "true");
    root.insertBefore(canvas, links[0]);

    let gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    let program = null;
    let texture = null;
    const uniforms = {};

    if (gl) {
      const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
      const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
      program = gl.createProgram();
      if (vertex && fragment && program) {
        gl.attachShader(program, vertex);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);
      }
      if (!program || !vertex || !fragment || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl = null;
      } else {
        gl.useProgram(program);
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const corner = gl.getAttribLocation(program, "aCorner");
        gl.enableVertexAttribArray(corner);
        gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
        UNIFORMS.forEach(function (name) { uniforms[name] = gl.getUniformLocation(program, name); });
        texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform1i(uniforms.uGradients, 0);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
    }
    const gpu = Boolean(gl);

    /* ---------- Monta cada ícone ---------- */
    const glassFilter = clearGlass && liquid && maps
      ? "url(#" + filterId + ") saturate(1.35) brightness(1.04)"
      : "blur(" + (2 + clamp(o.frost, 0, 1) * 10).toFixed(1) + "px) saturate(1.4)";

    const parts = items.map(function (item) {
      const node = item.node;
      node.classList.add("glass-icon");
      node.setAttribute("data-glass-icon", "");
      if (node.tagName === "BUTTON" && !node.getAttribute("type")) node.type = "button";
      node.textContent = "";

      let plate = null;
      if (!gpu && plateMode !== "none") {
        plate = el("span", "glass-icon-plate glass-icon-plate--" + plateMode);
        plate.style.background = item.color;
        node.appendChild(plate);
      }

      const glass = el("span", "glass-icon-glass");
      glass.style.backdropFilter = glassFilter;
      glass.style.webkitBackdropFilter = glassFilter;
      if (!gpu && maps) {
        const shade = el("span", "glass-icon-shade");
        shade.style.backgroundImage = "url(" + maps.shadeUrl + ")";
        const shine = el("span", "glass-icon-shine");
        shine.style.backgroundImage = "url(" + maps.shineUrl + ")";
        glass.append(shade, shine);
      }
      node.appendChild(glass);

      const face = el("span", "glass-icon-face");
      const glyph = el("span", "glass-icon-glyph");
      glyph.setAttribute("aria-hidden", "true");
      if (item.icon) glyph.appendChild(item.icon);
      face.appendChild(glyph);
      node.appendChild(face);

      let label = null;
      if (labelMode !== "none" && item.label) {
        label = el("span", "glass-icon-label");
        label.textContent = item.label;
        node.appendChild(label);
      }
      return { node: node, plate: plate, glass: glass, face: face, label: label };
    });

    /* ---------- Animação ---------- */
    const states = [];
    const layout = { width: 1, height: 1, margin: 0, dpr: 1, centers: [] };
    const paint = document.createElement("canvas");
    const paintContext = paint.getContext("2d");
    let gradients = [];
    let gradientsReady = false;
    let tintColor = [1, 1, 1];
    let raf = 0;
    let last = 0;
    let entered = false;

    function stateOf(index) {
      while (states.length <= index) {
        const start = s.intro && !reduce ? 0 : 1;
        states.push({ h: 0, hv: 0, ht: 0, p: 0, pv: 0, pt: 0, x: 0, xv: 0, xt: 0, y: 0, yv: 0, yt: 0, e: start, ev: 0, et: start, at: 0 });
      }
      return states[index];
    }

    function prepareTextures() {
      if (!paintContext) return;
      paint.width = 1;
      paint.height = 1;
      paintContext.fillStyle = "#ffffff";
      paintContext.fillStyle = String(s.tint);
      paintContext.fillRect(0, 0, 1, 1);
      const px = paintContext.getImageData(0, 0, 1, 1).data;
      tintColor = [px[0] / 255, px[1] / 255, px[2] / 255];
      if (!gl) return;
      gradients = s.colors.map(parseGradient);
      paint.width = 256;
      paint.height = Math.max(1, gradients.length);
      gradients.forEach(function (gradient, row) {
        const fill = paintContext.createLinearGradient(0, 0, 256, 0);
        gradient.stops.forEach(function (stop) {
          try {
            fill.addColorStop(clamp(stop[0], 0, 1), stop[1]);
          } catch (e) {
            fill.addColorStop(clamp(stop[0], 0, 1), "#ffffff");
          }
        });
        paintContext.fillStyle = fill;
        paintContext.fillRect(0, row, 256, 1);
      });
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paint);
      gradientsReady = true;
    }

    function measure() {
      const margin = Math.ceil(s.tile * 0.7);
      layout.margin = margin;
      layout.width = Math.max(1, root.clientWidth + margin * 2);
      layout.height = Math.max(1, root.clientHeight + margin * 2);
      layout.dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.left = -margin + "px";
      canvas.style.top = -margin + "px";
      canvas.style.width = layout.width + "px";
      canvas.style.height = layout.height + "px";
      const width = Math.round(layout.width * layout.dpr);
      const height = Math.round(layout.height * layout.dpr);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      layout.centers = parts.map(function (part) {
        return [
          part.node.offsetLeft + part.node.offsetWidth / 2 + margin,
          part.node.offsetTop + part.node.offsetHeight / 2 + margin
        ];
      });
    }

    function applyDom() {
      for (let i = 0; i < s.count; i++) {
        const pose = poseOf(stateOf(i), s);
        const part = parts[i];
        part.glass.style.transform = "translate3d(0, " + pose.liftY.toFixed(2) + "px, 0) scale(" + pose.domScale.toFixed(4) + ")";
        part.glass.style.opacity = pose.glassAlpha.toFixed(3);
        part.face.style.transform = "translate3d(0, " + pose.faceY.toFixed(2) + "px, 0) scale(" + pose.faceScale.toFixed(4) + ")";
        part.face.style.opacity = pose.faceAlpha.toFixed(3);
        if (part.label && s.labels === "always") part.label.style.opacity = pose.faceAlpha.toFixed(3);
        if (part.plate) {
          part.plate.style.transform =
            "translate(" + pose.shift[0].toFixed(2) + "px, " + pose.shift[1].toFixed(2) + "px) " +
            "scale(" + pose.plateScale.toFixed(4) + ") rotate(" + pose.angle.toFixed(3) + "deg) " +
            "translate(" + pose.offset[0].toFixed(2) + "px, " + pose.offset[1].toFixed(2) + "px)";
          part.plate.style.opacity = pose.plateAlpha.toFixed(3);
        }
      }
    }

    function draw() {
      if (!gl) return;
      if (!gradientsReady) prepareTextures();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!s.count) return;
      const size = s.tile;
      gl.uniform2f(uniforms.uCanvas, layout.width, layout.height);
      gl.uniform1f(uniforms.uExtent, size * 1.08);
      gl.uniform1f(uniforms.uSize, size);
      gl.uniform1f(uniforms.uRadius, Math.min(s.radius, size / 2));
      gl.uniform1f(uniforms.uBevel, s.edge);
      gl.uniform1f(uniforms.uSoft, s.soft);
      gl.uniform1f(uniforms.uShade, s.shade);
      gl.uniform4f(uniforms.uTint, tintColor[0], tintColor[1], tintColor[2], s.tintOpacity);
      gl.uniform1i(uniforms.uPlate, PLATE_CODES[s.plate]);
      gl.uniform1f(uniforms.uDisc, size * 0.41);
      gl.uniform1f(uniforms.uPixel, 1 / layout.dpr);
      const origin = s.plate === "tilt" ? size / 2 : 0;
      gl.uniform2f(uniforms.uOrigin, origin, origin);
      for (let i = 0; i < s.count; i++) {
        const center = layout.centers[i];
        if (!center) continue;
        const pose = poseOf(stateOf(i), s);
        const gradient = gradients[i] || { angle: 180 };
        const turn = (-pose.angle * Math.PI) / 180;
        const box = s.plate === "circle" ? size * 0.82 : size;
        const direction = (gradient.angle * Math.PI) / 180;
        const dx = Math.sin(direction);
        const dy = -Math.cos(direction);
        gl.uniform2f(uniforms.uCenter, center[0], center[1]);
        gl.uniform1f(uniforms.uStrength, s.strength * pose.bend);
        gl.uniform1f(uniforms.uSplit, s.split * pose.bend);
        gl.uniform1f(uniforms.uShine, s.shine * pose.glow);
        gl.uniform2f(uniforms.uLight, pose.light[0], pose.light[1]);
        gl.uniformMatrix2fv(uniforms.uTurn, false, [Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn)]);
        gl.uniform2f(uniforms.uShift, pose.shift[0], pose.shift[1]);
        gl.uniform2f(uniforms.uOffset, pose.offset[0], pose.offset[1]);
        gl.uniform1f(uniforms.uScale, pose.plateScale);
        gl.uniform1f(uniforms.uRow, (i + 0.5) / Math.max(1, gradients.length));
        gl.uniform2f(uniforms.uDirection, dx, dy);
        gl.uniform1f(uniforms.uSpan, Math.max(1, Math.abs(box * dx) + Math.abs(box * dy)));
        gl.uniform2f(uniforms.uLift, 0, pose.liftY);
        gl.uniform1f(uniforms.uGlassScale, pose.glassScale);
        gl.uniform1f(uniforms.uGlassAlpha, pose.glassAlpha);
        gl.uniform1f(uniforms.uPlateAlpha, pose.plateAlpha);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }

    const PAIRS = [["h", "hv", "ht"], ["p", "pv", "pt"], ["x", "xv", "xt"], ["y", "yv", "yt"], ["e", "ev", "et"]];

    function tick(now) {
      raf = 0;
      const time = now / 1000;
      const dt = last ? Math.min(1 / 30, time - last) : 1 / 60;
      last = time;
      const steps = Math.max(1, Math.ceil(dt * 240));
      const h = dt / steps;
      let moving = false;
      for (let i = 0; i < s.count; i++) {
        const st = stateOf(i);
        if (st.et === 0) {
          if (entered && time >= st.at) st.et = 1;
          else moving = moving || entered;
        }
        if (reduce) {
          st.h = st.ht; st.p = st.pt; st.x = st.xt; st.y = st.yt; st.e = st.et;
          continue;
        }
        let r;
        for (let k = 0; k < steps; k++) {
          r = drive(st.h, st.hv, st.ht, 170, 24, h); st.h = r[0]; st.hv = r[1];
          r = drive(st.p, st.pv, st.pt, 420, 40, h); st.p = r[0]; st.pv = r[1];
          r = drive(st.x, st.xv, st.xt, 90, 19, h); st.x = r[0]; st.xv = r[1];
          r = drive(st.y, st.yv, st.yt, 90, 19, h); st.y = r[0]; st.yv = r[1];
          r = drive(st.e, st.ev, st.et, 60, 15.5, h); st.e = r[0]; st.ev = r[1];
        }
        for (const pair of PAIRS) {
          if (Math.abs(st[pair[2]] - st[pair[0]]) < 0.0005 && Math.abs(st[pair[1]]) < 0.001) {
            st[pair[0]] = st[pair[2]];
            st[pair[1]] = 0;
          } else {
            moving = true;
          }
        }
      }
      applyDom();
      draw();
      if (moving) raf = requestAnimationFrame(tick);
      else last = 0;
    }

    function wake() {
      if (!raf) raf = requestAnimationFrame(tick);
    }

    /* ---------- Eventos ---------- */
    function hoverOn(index, on) {
      const st = stateOf(index);
      st.ht = on ? 1 : 0;
      if (!on) { st.xt = 0; st.yt = 0; st.pt = 0; }
      wake();
    }

    function press(index, on) {
      stateOf(index).pt = on ? 1 : 0;
      wake();
    }

    function focusVisible(node) {
      try { return node.matches(":focus-visible"); } catch (e) { return false; }
    }

    parts.forEach(function (part, index) {
      const node = part.node;
      node.addEventListener("pointerenter", function (event) {
        if (event.pointerType !== "touch") hoverOn(index, true);
      });
      node.addEventListener("pointermove", function (event) {
        if (event.pointerType === "touch") return;
        const rect = node.getBoundingClientRect();
        const st = stateOf(index);
        st.xt = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        st.yt = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
        wake();
      });
      node.addEventListener("pointerleave", function () { hoverOn(index, false); });
      node.addEventListener("pointerdown", function () { press(index, true); });
      node.addEventListener("pointerup", function () { press(index, false); });
      node.addEventListener("pointercancel", function () { press(index, false); });
      node.addEventListener("focus", function () { if (focusVisible(node)) hoverOn(index, true); });
      node.addEventListener("blur", function () { hoverOn(index, false); });
    });

    new IntersectionObserver(function (entries) {
      if (entered || !entries.some(function (entry) { return entry.isIntersecting; })) return;
      entered = true;
      const time = performance.now() / 1000;
      for (let i = 0; i < s.count; i++) stateOf(i).at = time + i * STAGGER;
      wake();
    }, { threshold: 0.15 }).observe(root);

    new ResizeObserver(function () {
      measure();
      applyDom();
      draw();
    }).observe(root);

    canvas.addEventListener("webglcontextlost", function (event) {
      // sem GPU: troca para a versão em CSS recriando os cartões coloridos
      event.preventDefault();
      gl = null;
      parts.forEach(function (part, i) {
        if (part.plate || plateMode === "none") return;
        part.plate = el("span", "glass-icon-plate glass-icon-plate--" + plateMode);
        part.plate.style.background = items[i].color;
        part.node.prepend(part.plate);
      });
      applyDom();
    });

    measure();
    applyDom();
    draw();
    wake();

    return { sync: function () { measure(); applyDom(); draw(); wake(); } };
  }

  window.GlassIcons = GlassIcons;

  /* =========================================================
     Aplicação na seção de contato
     ========================================================= */
  if (!("ResizeObserver" in window) || !("IntersectionObserver" in window)) return;

  document.querySelectorAll("[data-glass-icons]").forEach(function (root) {
    GlassIcons(root, {
      size: 66,
      gap: 30,
      columns: 4,
      roundness: 0.6,
      refraction: 0.8,
      bevel: 0.6,
      frost: 0.25,
      shine: 0.85,
      tint: "#dbe7ff",
      tintOpacity: 0.18,
      iconColor: "#ffffff",
      plate: "tilt",
      tilt: 18,
      hover: "lift",
      parallax: 1,
      labels: "always",
      intro: true,
      theme: "dark"
    });
  });
})();
