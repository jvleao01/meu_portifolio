/* =========================================================
   Chuva de glifos — fundo animado de toda a página
   Colunas de caracteres de código caindo em três camadas
   (distante, média e próxima) para dar profundidade.
   - Usa a cor de destaque do CSS (--accent-rgb).
   - Pausa fora da tela e com a aba em segundo plano.
   - Com "reduzir movimento" ativo, mostra só um quadro estático.
   ========================================================= */
(function () {
  "use strict";

  const canvas = document.querySelector(".bg-rain");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");

  const GLYPHS = "01<>/{}[]()=+-*;:#$&|~_ABCDEFabcdef0123456789";

  // size: px por glifo · speed: linhas por segundo · alpha: opacidade máxima
  // density: fração das colunas ocupadas · trail: tamanho base do rastro
  const LAYERS = [
    { size: 11, speed: 5,  alpha: 0.28, density: 0.45, trail: 10 },
    { size: 14, speed: 8,  alpha: 0.5,  density: 0.28, trail: 14 },
    { size: 18, speed: 12, alpha: 0.9,  density: 0.14, trail: 18, glow: true }
  ];

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let rgb = "61, 139, 255";
  let width = 0;
  let height = 0;
  let columns = [];
  let running = false;
  let onScreen = true;
  let rafId = 0;
  let lastTime = 0;

  function randomGlyph() {
    return GLYPHS[(Math.random() * GLYPHS.length) | 0];
  }

  function readColor() {
    const value = getComputedStyle(document.documentElement)
      .getPropertyValue("--accent-rgb").trim();
    if (value) rgb = value;
  }

  function resetColumn(col, scatter) {
    const layer = col.layer;
    col.length = layer.trail + ((Math.random() * layer.trail * 0.8) | 0);
    col.speed = layer.speed * (0.7 + Math.random() * 0.6);
    col.glyphs = Array.from({ length: col.length }, randomGlyph);
    const rows = height / layer.size;
    // scatter: espalha pela tela no início; senão recomeça acima do topo
    col.head = scatter
      ? Math.random() * (rows + col.length)
      : -Math.random() * rows * 0.6;
  }

  function buildColumns() {
    columns = [];
    LAYERS.forEach(function (layer) {
      const lanes = Math.ceil(width / layer.size);
      for (let i = 0; i < lanes; i++) {
        if (Math.random() > layer.density) continue;
        const col = { layer: layer, x: i * layer.size + layer.size / 2 };
        resetColumn(col, true);
        columns.push(col);
      }
    });
  }

  function update(dt) {
    const seconds = dt / 1000;
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      col.head += col.speed * seconds;
      // troca ocasional de caracteres no rastro
      if (Math.random() < 0.05) {
        col.glyphs[(Math.random() * col.length) | 0] = randomGlyph();
      }
      if ((col.head - col.length) * col.layer.size > height) {
        resetColumn(col, false);
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    LAYERS.forEach(function (layer) {
      ctx.font = layer.size + 'px "JetBrains Mono", ui-monospace, monospace';

      for (let c = 0; c < columns.length; c++) {
        const col = columns[c];
        if (col.layer !== layer) continue;
        const headRow = Math.floor(col.head);

        for (let i = col.length - 1; i >= 0; i--) {
          const y = (headRow - i) * layer.size;
          if (y < -layer.size || y > height) continue;
          const fade = Math.pow(1 - i / col.length, 1.6);

          if (i === 0) {
            // cabeça da coluna: mais clara e, na camada próxima, com brilho
            if (layer.glow) {
              ctx.shadowColor = "rgba(" + rgb + ", 0.9)";
              ctx.shadowBlur = 12;
            }
            ctx.fillStyle = "rgba(225, 238, 255, " + layer.alpha + ")";
            ctx.fillText(col.glyphs[0], col.x, y);
            ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = "rgba(" + rgb + ", " + (layer.alpha * fade).toFixed(3) + ")";
            ctx.fillText(col.glyphs[i], col.x, y);
          }
        }
      }
    });
  }

  function frame(time) {
    const dt = Math.min(time - lastTime, 50); // evita saltos após pausas
    lastTime = time;
    update(dt);
    draw();
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduceMotion.matches || !onScreen || document.hidden) return;
    running = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const newWidth = Math.round(rect.width);
    const newHeight = Math.round(rect.height);
    if (!newWidth || !newHeight) return;

    const widthChanged = newWidth !== width;
    width = newWidth;
    height = newHeight;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // só recria as colunas se a largura mudar (evita "pulos" no celular
    // quando a barra de endereço aparece/some e altera só a altura)
    if (widthChanged || !columns.length) buildColumns();
    draw();
  }

  readColor();
  resize();

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(canvas);
  } else {
    window.addEventListener("resize", resize);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      if (onScreen) start(); else stop();
    }).observe(canvas);
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop(); else start();
  });

  reduceMotion.addEventListener("change", function () {
    if (reduceMotion.matches) { stop(); draw(); } else { start(); }
  });

  // as fontes da web podem chegar depois; redesenha quando carregarem
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(draw);
  }

  start();
})();
