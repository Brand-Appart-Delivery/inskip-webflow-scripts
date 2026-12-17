// src/animations/reveal.js — blocs qui apparaissent en montant à l'entrée dans l'écran.
//
// STRUCTURE (attribut à poser dans Webflow) :
//   [data-reveal]            bloc (titre de section, carte, carte des bureaux…)
//   [data-reveal-stagger]    conteneur : ses enfants directs apparaissent l'un
//                            après l'autre (cartes de valeurs…)
// OPTIONS :
//   data-reveal-delay="0.15" retard en secondes
//   data-reveal-stagger="0.1" écart entre deux enfants, en secondes (0.1 par défaut)
// Bloc isolé : fondu + montée de 40 px quand il dépasse 88 % de l'écran, une seule fois.
// Enfants d'une cascade (cartes) : pas de fondu (trop voyant sur une liste), la carte
// reste visible, monte de 16 px et son image se pose (léger zoom arrière), comme les
// cartes de l'équipe (.is-reveal-card). Rien si prefers-reduced-motion.
// ÉTAT : .is-reveal (+ .is-reveal-card) (prêt) puis .is-in (visible).

import { prefersReducedMotion } from "../utils/motion.js";

export function initReveal(root = document) {
  // Enfants d'un conteneur [data-reveal-stagger] : chacun son retard, en cascade.
  const staggered = [...root.querySelectorAll("[data-reveal-stagger]")].flatMap((group) => {
    const step = parseFloat(group.getAttribute("data-reveal-stagger")) || 0.1;
    return [...group.children].map((child, i) => ({ el: child, delay: i * step, card: true }));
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
        // Une fois arrivé, le retard ne doit pas freiner les survols ; une carte perd
        // aussi ses classes d'apparition (sinon son image ne zoomerait plus au survol).
        const delay = parseFloat(el.style.transitionDelay) || 0;
        const isCard = el.classList.contains("is-reveal-card");
        if (delay || isCard) {
          setTimeout(() => {
            el.style.removeProperty("transition-delay");
            if (isCard) el.classList.remove("is-reveal", "is-reveal-card", "is-in");
          }, (delay + 1.3) * 1000);
        }
      }),
    { rootMargin: "0px 0px -12% 0px" },
  );

  targets.forEach(({ el, delay, card }) => {
    // Déjà à l'écran au chargement (haut de page) : pas d'animation.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.88) return;
    if (delay) el.style.transitionDelay = `${delay}s`;
    el.classList.add("is-reveal");
    if (card) el.classList.add("is-reveal-card");
    io.observe(el);
  });
}
