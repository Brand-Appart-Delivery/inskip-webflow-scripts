// src/animations/parallax.js — léger décalage vertical au scroll (chevrons de fond).
//
// STRUCTURE (attribut à poser dans Webflow) :
//   [data-parallax="0.14"]   élément décoratif ; la valeur est la vitesse
//                            (positif : monte plus vite que la page, négatif : l'inverse)
// OPTION :
//   data-parallax-top        élément visible au chargement (hero) : décalage nul en
//                            haut de page ; sinon nul quand sa section est centrée.
// Comme le prototype. Rien si prefers-reduced-motion.
// Sous 992 px, seuls les éléments décoratifs (sans texte, ex. chevrons) bougent : un bloc
// de texte est plus haut que l'écran sur mobile, son décalage le sortirait de sa section.
// Écran tactile (pas de souris) : pas de parallaxe. Sur iPhone le défilement se fait hors
// du JS : le décalage arrive toujours une image en retard et les chevrons saccadent.
// Sans parallaxe, ils défilent avec la page, parfaitement fluides.

import { prefersReducedMotion } from "../utils/motion.js";
import { onScrollFrame } from "../utils/scroll-loop.js";
import { BREAKPOINTS, maxWidthQuery, hasFinePointer } from "../utils/env.js";

const hasText = (el) => el.textContent.trim().length > 0;

export function initParallax(root = document) {
  const items = [...root.querySelectorAll("[data-parallax]")];
  if (!items.length || prefersReducedMotion() || !hasFinePointer()) return;

  const small = maxWidthQuery(BREAKPOINTS.tablet - 1);
  const texts = new Set(items.filter(hasText));

  onScrollFrame(() => {
    const vh = window.innerHeight;
    items.forEach((el) => {
      if (small.matches && texts.has(el)) {
        if (el.style.translate) el.style.translate = "";
        return;
      }
      const host = (el.parentElement || el).getBoundingClientRect();
      if (host.bottom < -200 || host.top > vh + 200) return;
      const speed = parseFloat(el.getAttribute("data-parallax")) || 0;
      const d = el.hasAttribute("data-parallax-top") ? -window.scrollY : host.top + host.height / 2 - vh / 2;
      // « translate » s'ajoute au transform posé dans Webflow (centrage…) sans l'écraser.
      el.style.translate = `0 ${(-d * speed).toFixed(1)}px`;
    });
  });
}
