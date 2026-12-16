// src/animations/member-reveal.js — cartes membres (portrait) qui apparaissent en cascade.
//
// STRUCTURE (attributs déjà posés dans Webflow) :
//   Liste équipe :   [data-equipe-grid]       → cartes [data-equipe-member]
//   Bureaux :        [data-bureau-team-list]  → cartes [data-bureau-member] (slider)
// L'élément animé est l'item CMS (.w-dyn-item) qui contient la carte.
//
// CAS PRÉVUS :
//   - arrivée au scroll : les cartes qui entrent ensemble dans l'écran apparaissent
//     l'une après l'autre (légère montée, portrait qui se pose ; pas de fondu) ;
//   - cartes déjà visibles au chargement : rien (pas de flash) ;
//   - filtre (événement "inskip:filtered") : les cartes affichées rejouent l'entrée,
//     celles hors écran attendent d'y arriver ;
//   - « Afficher plus » (événement "inskip:more-shown" de more.js) : idem pour les
//     nouvelles cartes, au lieu de l'animation générique de more.js ;
//   - slider des bureaux : seules les cartes visibles dans la piste sont animées.
// Rien si prefers-reduced-motion ou sans IntersectionObserver.
// ÉTAT : .is-card-wait (décalé, en attente) puis .is-card-in (entrée), rang dans --card-i.

import { prefersReducedMotion } from "../utils/motion.js";
import { topLevelItems } from "../utils/state.js";

const GROUPS = [
  { list: "[data-equipe-grid]", card: "[data-equipe-member]" },
  { list: "[data-bureau-team-list]", card: "[data-bureau-member]" },
];
const STEP = 70; // ms entre deux cartes
const MAX_STEPS = 10; // une longue rangée ne doit pas traîner
const DURATION = 1200; // ms, doit couvrir la transition CSS

// Visible = affichée (pas filtrée ni en attente d'« Afficher plus »).
const isShown = (item) => item.offsetParent !== null || item.getClientRects().length > 0;

function inView(item) {
  const r = item.getBoundingClientRect();
  const w = document.documentElement.clientWidth;
  return r.bottom > 0 && r.top < window.innerHeight * 0.92 && r.right > 0 && r.left < w && r.width > 0;
}

// Ordre de lecture : ligne par ligne, puis de gauche à droite.
function readingOrder(items) {
  return items
    .map((item) => ({ item, r: item.getBoundingClientRect() }))
    .sort((a, b) => Math.round(a.r.top - b.r.top) || a.r.left - b.r.left)
    .map(({ item }) => item);
}

function setupGroup(list, cardSelector) {
  const items = topLevelItems(list).filter((item) => item.querySelector(cardSelector));
  if (!items.length) return;
  const timers = new WeakMap();
  // Slider : une seule entrée, les cartes hors piste s'affichent sans animation.
  const isTrack = !!list.querySelector("[data-slider-track]");

  function reset(item) {
    clearTimeout(timers.get(item));
    item.classList.remove("is-card-wait", "is-card-in");
    item.style.removeProperty("--card-i");
  }

  // Lance l'entrée d'un lot de cartes, en cascade.
  function play(batch) {
    const ordered = readingOrder(batch);
    ordered.forEach((item) => item.classList.add("is-card-wait"));
    void list.offsetWidth; // l'état caché est appliqué avant l'entrée
    ordered.forEach((item, i) => {
      const rank = Math.min(i, MAX_STEPS);
      item.style.setProperty("--card-i", rank);
      item.classList.add("is-card-in");
      // Fin : on retire tout, les survols retrouvent leurs transitions.
      timers.set(item, setTimeout(() => reset(item), DURATION + rank * STEP));
    });
  }

  // Cartes qui entrent dans l'écran pendant la même image = un lot.
  let pending = [];
  let frame = 0;
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting || !isShown(entry.target)) return;
        io.unobserve(entry.target);
        pending.push(entry.target);
      });
      if (pending.length && !frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          const batch = pending;
          pending = [];
          play(batch);
          if (isTrack) {
            items.filter((item) => !batch.includes(item)).forEach((item) => {
              io.unobserve(item);
              reset(item);
            });
          }
        });
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );

  // Met une carte en attente : cachée jusqu'à son arrivée dans l'écran.
  function wait(item) {
    reset(item);
    item.classList.add("is-card-wait");
    io.observe(item);
  }

  // Après un filtre ou « Afficher plus » : les cartes visibles rejouent l'entrée,
  // les autres attendent le scroll.
  function replay(targets) {
    const shown = targets.filter(isShown);
    const now = shown.filter(inView);
    shown.filter((item) => !now.includes(item)).forEach(wait);
    now.forEach((item) => {
      io.unobserve(item);
      reset(item);
    });
    if (now.length) play(now);
  }

  // Au chargement : les cartes déjà visibles restent telles quelles.
  items.forEach((item) => {
    if (isShown(item) && inView(item)) return;
    wait(item);
  });

  document.addEventListener("inskip:filtered", (e) => {
    if (e.target.contains(list)) replay(items);
  });
  list.addEventListener("inskip:more-shown", (e) => {
    e.preventDefault(); // more.js n'ajoute pas sa propre animation
    replay(e.detail.items);
  });
}

export function initMemberReveal(root = document) {
  if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") return;
  GROUPS.forEach(({ list, card }) => root.querySelectorAll(list).forEach((el) => setupGroup(el, card)));
}
