// src/animations/reveal.js — blocs qui apparaissent en montant à l'entrée dans l'écran.
//
// STRUCTURE (attribut à poser dans Webflow) :
//   [data-reveal]            bloc (titre de section, carte, carte des bureaux…)
//   [data-reveal-stagger]    conteneur : ses enfants directs apparaissent l'un
//                            après l'autre (cartes de valeurs…)
// OPTIONS :
//   data-reveal-delay="0.15" retard en secondes
//   data-reveal-stagger="0.1" écart entre deux enfants, en secondes (0.1 par défaut)
// Comme le prototype : fondu + montée de 40 px quand le bloc dépasse 88 % de
// l'écran, une seule fois. Rien si prefers-reduced-motion ou sans IntersectionObserver.
// ÉTAT : .is-reveal (prêt) puis .is-in (visible).

import { prefersReducedMotion } from "../utils/motion.js";

export function initReveal(root = document) {
  // Enfants d'un conteneur [data-reveal-stagger] : chacun son retard, en cascade.
  const staggered = [...root.querySelectorAll("[data-reveal-stagger]")].flatMap((group) => {
    const step = parseFloat(group.getAttribute("data-reveal-stagger")) || 0.1;
    return [...group.children].map((child, i) => ({ el: child, delay: i * step }));
  });
  const targets = [
    ...[...root.querySelectorAll("[data-reveal]")].map((el) => ({
      el,
      delay: parseFloat(el.getAttribute("data-reveal-delay")) || 0,
    })),
    ...staggered,
  ];
  if (!targets.length || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return;

  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add("is-in");
        io.unobserve(el);
        // Une fois arrivé, le retard ne doit pas freiner les survols.
        const delay = parseFloat(el.style.transitionDelay) || 0;
        if (delay) setTimeout(() => el.style.removeProperty("transition-delay"), (delay + 1) * 1000);
      }),
    { rootMargin: "0px 0px -12% 0px" },
  );

  targets.forEach(({ el, delay }) => {
    // Déjà à l'écran au chargement (haut de page) : pas d'animation.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.88) return;
    if (delay) el.style.transitionDelay = `${delay}s`;
    el.classList.add("is-reveal");
    io.observe(el);
  });
}
