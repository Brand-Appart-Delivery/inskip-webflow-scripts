// src/components/logo-cycle.js — grille de logos qui change de client toute seule.
//
// Quelques cases restent visibles (4 par défaut) ; à intervalle régulier, une case
// change de logo, à tour de rôle dans le sens des aiguilles d'une montre (en haut à
// gauche, en haut à droite, en bas à droite, en bas à gauche, puis on recommence).
// L'ancien logo s'efface d'abord, puis le nouveau (pris au hasard dans la réserve)
// apparaît à sa place, tranquillement.
//
// STRUCTURE (attribut à poser dans Webflow) :
//   [data-logo-cycle]            conteneur des cases (ex. liste CMS .w-dyn-items) ;
//                                chaque enfant est une case avec une image. Les cases
//                                en trop forment la réserve (retirées de la page).
// OPTIONS :
//   data-logo-cycle="4"          nombre de cases visibles (4 par défaut)
//   data-logo-cycle-interval="3.5"  secondes entre deux changements
// Pause hors écran et onglet caché. Rien ne change si prefers-reduced-motion.

import { prefersReducedMotion } from "../utils/motion.js";

const FADE_OUT = 900; // ms : l'ancien logo s'efface
const PAUSE = 200; // ms : case vide, le temps d'un souffle
const FADE_IN = 900; // ms : le nouveau apparaît

// Données d'un logo de la réserve.
const logoOf = (img) => ({
  src: img.currentSrc || img.src,
  srcset: img.getAttribute("srcset"),
  sizes: img.getAttribute("sizes"),
  alt: img.getAttribute("alt") || "",
});

function setupCycle(grid) {
  const visible = parseInt(grid.getAttribute("data-logo-cycle"), 10) || 4;
  const interval = (parseFloat(grid.getAttribute("data-logo-cycle-interval")) || 3.5) * 1000;
  const cells = [...grid.children].filter((cell) => cell.querySelector("img"));
  const slots = cells.slice(0, visible);

  // Cases en trop : retirées de la page, leur logo va dans la réserve.
  const pool = cells.slice(visible).map((cell) => {
    const logo = logoOf(cell.querySelector("img"));
    cell.remove();
    return logo;
  });
  grid.classList.add("is-logo-cycle");
  if (!pool.length || prefersReducedMotion()) return;

  // Ordre de passage : sens des aiguilles d'une montre autour du centre de la grille,
  // en partant d'en haut à gauche (calculé à l'écran, au premier changement).
  let order = null;
  const clockwise = () => {
    const g = grid.getBoundingClientRect();
    const cx = g.left + g.width / 2;
    const cy = g.top + g.height / 2;
    const angle = (el) => {
      const r = el.getBoundingClientRect();
      return Math.atan2(r.top + r.height / 2 - cy, r.left + r.width / 2 - cx);
    };
    return [...slots].sort((a, b) => angle(a) - angle(b));
  };
  let step = 0;
  let busy = false;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function swap() {
    if (busy) return;
    busy = true;
    if (!order) order = clockwise();
    const slot = order[step % order.length];
    step++;
    const old = slot.querySelector("img");
    const pick = Math.floor(Math.random() * pool.length);
    const next = pool[pick];

    // Nouveau logo posé sur l'ancien, au même endroit.
    const img = old.cloneNode(false);
    img.removeAttribute("srcset");
    img.removeAttribute("sizes");
    if (next.srcset) img.setAttribute("srcset", next.srcset);
    if (next.sizes) img.setAttribute("sizes", next.sizes);
    img.src = next.src;
    img.alt = next.alt;
    img.loading = "eager";
    try {
      await img.decode();
    } catch {
      busy = false;
      return;
    }
    // 1. l'ancien s'efface ; 2. courte pause ; 3. le nouveau apparaît par-dessus
    await old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_OUT, easing: "ease-in-out", fill: "forwards" }).finished;
    await wait(PAUSE);
    if (getComputedStyle(slot).position === "static") slot.style.position = "relative";
    img.classList.add("logo-cycle-incoming");
    img.style.opacity = "0";
    old.after(img);
    const fadeIn = img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_IN, easing: "ease-in-out", fill: "forwards" });
    fadeIn.addEventListener("finish", () => {
      img.style.opacity = "";
      // L'ancien logo retourne dans la réserve, le nouveau prend sa place.
      pool[pick] = logoOf(old);
      old.remove();
      img.classList.remove("logo-cycle-incoming");
      fadeIn.cancel();
      busy = false;
    });
  }

  // Défile seulement à l'écran et onglet visible.
  let timer = null;
  let onScreen = false;
  const update = () => {
    const run = onScreen && !document.hidden;
    if (run && !timer) timer = setInterval(swap, interval);
    if (!run && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
  document.addEventListener("visibilitychange", update);
  if (typeof IntersectionObserver === "undefined") {
    onScreen = true;
    update();
    return;
  }
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    update();
  }).observe(grid);
}

export function initLogoCycles(root = document) {
  root.querySelectorAll("[data-logo-cycle]").forEach(setupCycle);
}
