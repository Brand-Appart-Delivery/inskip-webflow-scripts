// src/components/more.js — bouton « Afficher plus » d'une grille CMS.
//
// STRUCTURE (attributs à poser dans Webflow) :
//   Équipe :   grille [data-equipe-grid] + bouton [data-equipe-more]
//   Clients :  liste [data-clients-cases-list] + bouton [data-clients-more]
//   Blog :     liste CMS [data-blog-list] (SANS pagination Webflow) + bouton [data-blog-more]
//   Générique : bouton [data-more="#id-de-la-grille"]
// OPTIONS (sur la grille) :
//   data-equipe-step / data-more-step="9"             éléments par palier
//   data-equipe-step-mobile / data-more-step-mobile   palier sous 768 px
// ÉTAT : .is-more-hidden sur les éléments en attente, .is-hidden sur le bouton
// quand tout est affiché. Se recalcule après un filtre (événement "inskip:filtered").
// Au clic, les nouveaux éléments apparaissent en cascade (.is-more-in, rang dans
// --more-i ; styles dans _states.scss). Rien si prefers-reduced-motion.
// Émet "inskip:more-shown" (detail.items) sur la grille ; annulé, pas d'animation ici.

import { topLevelItems } from "../utils/state.js";
import { BREAKPOINTS, maxWidthQuery } from "../utils/env.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { requestScrollRefresh } from "../utils/scroll-refresh.js";

const SETUPS = [
  { button: "[data-equipe-more]", grid: "[data-equipe-grid]", step: 25, stepMobile: 8 },
  { button: "[data-clients-more]", grid: "[data-clients-cases-list]", step: 9, stepMobile: 6 },
  { button: "[data-blog-more]", grid: "[data-blog-list]", step: 9, stepMobile: 6 },
];

function setupMore(button, grid, defaults) {
  const mobile = maxWidthQuery(BREAKPOINTS.mobile);
  const num = (name, fallback) => parseInt(grid.getAttribute(name), 10) || fallback;
  const step = () =>
    mobile.matches
      ? num("data-equipe-step-mobile", num("data-more-step-mobile", defaults.stepMobile))
      : num("data-equipe-step", num("data-more-step", defaults.step));

  let shown = step();

  function render() {
    const units = topLevelItems(grid).filter((u) => !u.classList.contains("is-filtered-out"));
    topLevelItems(grid).forEach((u) => u.classList.remove("is-more-hidden"));
    units.forEach((u, i) => u.classList.toggle("is-more-hidden", i >= shown));
    button.classList.toggle("is-hidden", units.length <= shown);
  }

  // Apparition en cascade des éléments qui viennent d'être affichés.
  function animateIn(items) {
    if (prefersReducedMotion()) return;
    items.forEach((item, i) => {
      item.style.setProperty("--more-i", Math.min(i, 11));
      item.classList.remove("is-more-in");
      void item.offsetWidth; // relance l'animation si l'élément l'avait déjà jouée
      item.classList.add("is-more-in");
      const done = (e) => {
        if (e.target !== item) return; // animation d'un enfant : on ignore
        item.classList.remove("is-more-in");
        item.removeEventListener("animationend", done);
      };
      item.addEventListener("animationend", done);
    });
  }

  button.addEventListener("click", (e) => {
    e.preventDefault();
    const before = topLevelItems(grid).filter((u) => u.classList.contains("is-more-hidden"));
    shown += step();
    render();
    const added = before.filter((u) => !u.classList.contains("is-more-hidden"));
    // Un module dédié peut prendre la main (ex. animations/member-reveal.js) en annulant l'événement.
    const event = new CustomEvent("inskip:more-shown", { cancelable: true, detail: { items: added } });
    if (grid.dispatchEvent(event)) animateIn(added);
    requestScrollRefresh();
  });
  document.addEventListener("inskip:filtered", (e) => {
    if (!e.target.contains(grid)) return;
    shown = step();
    render();
    requestScrollRefresh();
  });
  render();
}

export function initMore(root = document) {
  SETUPS.forEach((cfg) => {
    root.querySelectorAll(cfg.button).forEach((button) => {
      const scope = button.closest("section") || root;
      const grid = scope.querySelector(cfg.grid);
      if (grid) setupMore(button, grid, cfg);
    });
  });
  root.querySelectorAll("[data-more]").forEach((button) => {
    const grid = document.querySelector(button.getAttribute("data-more"));
    if (grid) setupMore(button, grid, { step: 9, stepMobile: 6 });
  });
}
