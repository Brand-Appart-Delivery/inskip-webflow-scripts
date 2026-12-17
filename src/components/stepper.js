// src/components/stepper.js — étapes numérotées (template offre « 1 2 3 4 »).
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-stepper]                 conteneur (la rangée qui défile en largeur, jusqu'aux
//                                  bords de l'écran : _stepper.scss)
//     [data-stepper-step]          une étape
//       [data-stepper-track]       ligne au-dessus de l'étape (facultatif : sinon, l'enfant
//                                  direct de l'étape qui ne contient ni numéro ni contenu)
//       [data-stepper-trigger]     numéro / titre cliquable
//       [data-stepper-panel]       contenu de l'étape
// OPTIONS :
//   data-stepper-autoplay="7000"   durée d'une étape en ms (7000 par défaut) ;
//                                  "0" : pas d'avance automatique.
//
// Lecture : la ligne de l'étape ouverte se remplit avec le temps, puis l'étape suivante
// s'ouvre (retour à la 1re après la dernière). La rangée glisse pour garder l'étape
// ouverte visible. Pause au focus clavier et hors de l'écran (pas au survol). Un clic ouvre
// l'étape et relance son temps. Geste horizontal (swipe trackpad, glisser au doigt ou à
// la souris) : étape suivante ou précédente, la rangée ne défile pas librement.
// Mouvement réduit : pas d'avance automatique.
//
// ÉTAT : .is-active sur l'étape ouverte et ses enfants (combos .offre-t-step.is-active,
// -track, -num, -content). .is-autoplay sur le conteneur quand l'avance tourne,
// .is-paused en pause. La ligne reçoit .has-stepper-progress et un span
// .stepper-progress (le remplissage). Styles : _stepper.scss.

import { setState, ensureId, asButton } from "../utils/state.js";
import { prefersReducedMotion } from "../utils/motion.js";

const DURATION = 7000;

// Ligne d'une étape : attribut explicite, sinon l'enfant sans numéro ni contenu.
function trackOf(step) {
  return (
    step.querySelector("[data-stepper-track]") ||
    [...step.children].find(
      (el) => !el.matches("[data-stepper-trigger], [data-stepper-panel]") && !el.querySelector("[data-stepper-trigger], [data-stepper-panel]"),
    ) ||
    null
  );
}

// Fait glisser la rangée pour que l'étape soit entièrement dans la zone de la grille
// (rangée moins ses marges intérieures : elle déborde jusqu'aux bords de l'écran).
function reveal(stepper, step) {
  if (stepper.scrollWidth <= stepper.clientWidth) return;
  const rect = stepper.getBoundingClientRect();
  const cs = getComputedStyle(stepper);
  const box = {
    left: rect.left + parseFloat(cs.paddingLeft),
    right: rect.right - parseFloat(cs.paddingRight),
  };
  const r = step.getBoundingClientRect();
  let left = stepper.scrollLeft;
  // Étape plus large que la zone, ou qui dépasse à gauche : on l'aligne à gauche.
  if (r.width >= box.right - box.left || r.left < box.left) left += r.left - box.left;
  else if (r.right > box.right) left += r.right - box.right;
  if (Math.abs(left - stepper.scrollLeft) < 1) return;
  stepper.scrollTo({ left, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

// Geste horizontal sur la rangée → étape voisine (dir +1 : suivante, -1 : précédente).
// La rangée ne défile pas librement (overflow masqué, _stepper.scss) : c'est l'étape
// qui change. Un seul changement par geste, inertie du trackpad comprise.
// Le défilement vertical de la page n'est jamais bloqué.
function swipeToStep(stepper, go) {
  // Trackpad / molette horizontale.
  let acc = 0;
  let locked = false;
  let idle = 0;
  stepper.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      // Le geste (et son inertie) est fini après 250 ms sans événement.
      clearTimeout(idle);
      idle = setTimeout(() => {
        acc = 0;
        locked = false;
      }, 250);
      if (locked) return;
      acc += e.deltaX;
      if (Math.abs(acc) < 40) return;
      locked = true;
      go(acc > 0 ? 1 : -1);
    },
    { passive: false },
  );

  // Glisser au doigt ou à la souris.
  let start = null;
  let dragged = false;
  stepper.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    start = { x: e.clientX, y: e.clientY };
    dragged = false;
  });
  stepper.addEventListener("pointermove", (e) => {
    if (!start) return;
    if (Math.abs(e.clientX - start.x) > 10 && Math.abs(e.clientX - start.x) > Math.abs(e.clientY - start.y)) dragged = true;
  });
  const end = (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    start = null;
    if (dragged && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  };
  stepper.addEventListener("pointerup", end);
  stepper.addEventListener("pointercancel", () => (start = null));
  // Pas de « glisser le lien » natif du navigateur sur les numéros.
  stepper.addEventListener("dragstart", (e) => e.preventDefault());
  // Pas de clic sur un numéro à la fin d'un glisser.
  stepper.addEventListener(
    "click",
    (e) => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
}

function setupStepper(stepper) {
  const steps = [...stepper.querySelectorAll("[data-stepper-step]")];
  if (!steps.length) return;

  const raw = stepper.getAttribute("data-stepper-autoplay");
  const duration = raw === null || raw === "" ? DURATION : parseFloat(raw);
  const autoplay = steps.length > 1 && duration > 0 && !prefersReducedMotion();

  // Remplissage de chaque ligne (créé même sans avance : la ligne active reste pleine).
  const fills = steps.map((step) => {
    const track = trackOf(step);
    if (!track) return null;
    track.classList.add("has-stepper-progress");
    const fill = document.createElement("span");
    fill.className = "stepper-progress";
    fill.setAttribute("aria-hidden", "true");
    track.appendChild(fill);
    return fill;
  });

  let current = -1;

  function activate(index, { scroll = true } = {}) {
    current = index;
    steps.forEach((step, i) => {
      const on = i === index;
      setState(step, "is-active", on);
      const trigger = step.querySelector("[data-stepper-trigger]");
      if (trigger) trigger.setAttribute("aria-expanded", String(on));
    });
    // Relance le remplissage de l'étape ouverte depuis zéro (même si elle l'était déjà).
    const fill = fills[index];
    if (fill) {
      fill.style.animation = "none";
      void fill.offsetWidth;
      fill.style.animation = "";
    }
    if (scroll) reveal(stepper, steps[index]);
  }

  steps.forEach((step, i) => {
    const trigger = step.querySelector("[data-stepper-trigger]");
    const panel = step.querySelector("[data-stepper-panel]");
    if (!trigger) return;
    if (panel) trigger.setAttribute("aria-controls", ensureId(panel, "step"));
    asButton(trigger, () => activate(i));
  });

  const preset = steps.findIndex((s) => s.classList.contains("is-active"));
  activate(preset >= 0 ? preset : 0, { scroll: false });
  swipeToStep(stepper, (dir) => {
    const next = Math.min(steps.length - 1, Math.max(0, current + dir));
    if (next !== current) activate(next);
  });

  if (!autoplay) return;

  stepper.style.setProperty("--stepper-duration", `${duration}ms`);
  stepper.classList.add("is-autoplay");

  // Ligne pleine → étape suivante.
  fills.forEach((fill, i) => {
    fill?.addEventListener("animationend", () => {
      if (i === current) activate((current + 1) % steps.length);
    });
  });

  // Pause : focus clavier dans la rangée, rangée hors de l'écran (pas au survol).
  const reasons = new Set();
  const pause = (why, on) => {
    if (on) reasons.add(why);
    else reasons.delete(why);
    stepper.classList.toggle("is-paused", reasons.size > 0);
  };
  // Focus au clavier seulement (un clic donne aussi le focus, sans contour visible).
  stepper.addEventListener("focusin", (e) => e.target.matches(":focus-visible") && pause("focus", true));
  stepper.addEventListener("focusout", (e) => {
    if (!stepper.contains(e.relatedTarget)) pause("focus", false);
  });

  // Hors de l'écran : en pause, et l'étape en cours repart de zéro au retour.
  pause("offscreen", true);
  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && reasons.has("offscreen")) activate(current, { scroll: false });
        pause("offscreen", !entry.isIntersecting);
      },
      { threshold: 0.4 },
    ).observe(stepper);
  } else {
    pause("offscreen", false);
  }
}

export function initSteppers(root = document) {
  root.querySelectorAll("[data-stepper]").forEach(setupStepper);
}
