/* =========================================================
   Portfólio — interações
   ========================================================= */
(function () {
  "use strict";

  document.documentElement.classList.add("js");

  const header = document.querySelector(".site-header");
  // O menu fica sempre visível: barra no topo (computador) ou
  // barra de ícones na parte inferior (celular). Não há painel para abrir.
  const navLinks = document.querySelectorAll(".nav-list a");

  /* ---------- Borda do cabeçalho ao rolar ---------- */
  function onScroll() {
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Link ativo conforme a seção visível ----------
     Além de marcar o link, avisa outros scripts (o menu gooey)
     pelo evento "section:change". */
  const sections = document.querySelectorAll("main section[id]");
  let currentSection = "";
  let observedSection = "";

  function setActiveSection(id) {
    if (!id || id === currentSection) return;
    currentSection = id;
    navLinks.forEach(function (link) {
      const active = link.getAttribute("href") === "#" + id;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    document.dispatchEvent(new CustomEvent("section:change", { detail: { id: id } }));
  }

  // no fim da página a última seção (Contato) pode nunca chegar ao meio da tela
  function atBottom() {
    return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  }

  if ("IntersectionObserver" in window) {
    const sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) observedSection = entry.target.id;
      });
      if (!atBottom()) setActiveSection(observedSection);
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (s) { sectionObserver.observe(s); });

    window.addEventListener("scroll", function () {
      if (atBottom() && sections.length) setActiveSection(sections[sections.length - 1].id);
      else setActiveSection(observedSection);
    }, { passive: true });
  }

  /* ---------- Entrada suave dos blocos ---------- */
  const reveals = document.querySelectorAll(".reveal");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!reduceMotion && "IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    reveals.forEach(function (el) { revealObserver.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Carrossel do celular (Conhecimentos) ----------
     O deslizar é feito pelo CSS (scroll-snap). Aqui só criamos os
     pontos que mostram em qual cartão o usuário está. */
  document.querySelectorAll("[data-carousel]").forEach(function (carousel) {
    const track = carousel.querySelector("[data-carousel-track]");
    const dotsBox = carousel.querySelector("[data-carousel-dots]");
    if (!track || !dotsBox) return;
    const cards = Array.from(track.children);

    const dots = cards.map(function (card, index) {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.tabIndex = -1; // a navegação por teclado usa as setas no próprio carrossel
      dot.addEventListener("click", function () {
        track.scrollTo({ left: card.offsetLeft - track.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft), behavior: reduceMotion ? "auto" : "smooth" });
      });
      if (index === 0) dot.setAttribute("aria-current", "true");
      dotsBox.appendChild(dot);
      return dot;
    });

    let ticking = false;
    track.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        const center = track.scrollLeft + track.clientWidth / 2;
        let closest = 0;
        let best = Infinity;
        cards.forEach(function (card, index) {
          const middle = card.offsetLeft - track.offsetLeft + card.offsetWidth / 2;
          const distance = Math.abs(middle - center);
          if (distance < best) { best = distance; closest = index; }
        });
        // no fim da rolagem, o último cartão é o atual
        if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) closest = cards.length - 1;
        dots.forEach(function (dot, index) {
          if (index === closest) dot.setAttribute("aria-current", "true");
          else dot.removeAttribute("aria-current");
        });
      });
    }, { passive: true });
  });

  /* ---------- Links ainda não preenchidos ----------
     Enquanto um link tiver um marcador como [LINK DO GITHUB],
     ele fica desativado em vez de levar a uma página inexistente. */
  document.querySelectorAll("a[href]").forEach(function (link) {
    const href = decodeURIComponent(link.getAttribute("href"));
    if (/\[[^\]]+\]/.test(href)) {
      link.setAttribute("aria-disabled", "true");
      link.setAttribute("title", "Link ainda não definido");
      link.addEventListener("click", function (e) { e.preventDefault(); });
    }
  });

  /* ---------- Ano no rodapé ---------- */
  const year = document.getElementById("ano");
  if (year) year.textContent = new Date().getFullYear();
})();
