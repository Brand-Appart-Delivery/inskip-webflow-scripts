// src/animations/link-reveal.js — liens qui montent d'un masque à l'arrivée au scroll
// (colonnes de liens du footer…).
//
// STRUCTURE (attribut à poser dans Webflow) :
//   [data-link-reveal]   conteneur (ex. nav des colonnes du footer)
//     ul / ol            une colonne de liens
//       li               un lien : son contenu monte depuis le bas de la ligne
// OPTIONS : aucune.
// Pas de fondu : chaque ligne est masquée (overflow) et son texte remonte, en
// cascade dans la colonne. Les colonnes qui arrivent ensemble se suivent de
// gauche à droite. Une seule fois. Rien si prefers-reduced-motion.
// ÉTAT : .is-link-wait (masqué) puis .is-link-in (en place) ; retirés à la fin
// pour rendre la main aux survols.

import { prefersReducedMotion } from "../utils/motion.js";

const ROW = 60; // ms entre deux liens d'une colonne
const COL = 120; // ms entre deux colonnes qui arrivent ensemble
const DURATION = 900; // ms, durée d'un lien (voir _motion.scss)

export function initLinkReveal(root = document) {
  const lists = [...root.querySelectorAll("[data-link-reveal]")].flatMap((box) => [
    ...box.querySelectorAll("ul, ol"),
  ]);
  if (!lists.length || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return;

  const play = (list, offset) => {
    const items = [...list.children];
    items.forEach((li, i) => {
      li.style.setProperty("--link-delay", `${offset + i * ROW}ms`);
      li.classList.add("is-link-in");
    });
    // Fin de l'animation : on nettoie (survols, focus, retours à la ligne).
    const total = offset + items.length * ROW + DURATION + 100;
    setTimeout(() => {
      items.forEach((li) => {
        li.classList.remove("is-link-wait", "is-link-in");
        li.style.removeProperty("--link-delay");
      });
    }, total);
  };

  const io = new IntersectionObserver(
    (entries) => {
      // Colonnes entrées en même temps : de gauche à droite, puis de haut en bas.
      const arrived = entries
        .filter((e) => e.isIntersecting)
        .map((e) => e.target)
        .sort((a, b) => {
          const ra = a.getBoundingClientRect();
          const rb = b.getBoundingClientRect();
          return Math.abs(ra.top - rb.top) > 40 ? ra.top - rb.top : ra.left - rb.left;
        });
      arrived.forEach((list, i) => {
        io.unobserve(list);
        play(list, i * COL);
      });
    },
    { rootMargin: "0px 0px -10% 0px" },
  );

  lists.forEach((list) => {
    // Déjà à l'écran au chargement : rien à animer.
    if (list.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    [...list.children].forEach((li) => li.classList.add("is-link-wait"));
    io.observe(list);
  });
}
