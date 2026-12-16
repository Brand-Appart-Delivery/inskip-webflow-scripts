// src/animations/line-draw.js — les filets d'un bloc se dessinent à son arrivée à l'écran.
//
// Comme l'entrée de la nav : chaque bordure visible du bloc (et de ses enfants)
// se trace, les horizontales de gauche à droite, les verticales de haut en bas,
// l'une après l'autre (de haut en bas de la page). Une seule fois par page, et
// seulement en arrivant sur le bloc (déjà à l'écran au chargement : rien).
// Le JS masque les vraies bordures, pose des traits à leur place (calque absolu
// dans le bloc), les anime puis rend les bordures et retire les traits.
//
// STRUCTURE (Webflow) :
//   footer                 le footer du site, hors <main> (aucun réglage)
//   [data-line-draw]       tout autre bloc dont les filets doivent se dessiner
// Rien si prefers-reduced-motion.

import { prefersReducedMotion } from "../utils/motion.js";

const SIDES = ["Top", "Right", "Bottom", "Left"];
const DURATION = 1000; // ms par filet
const STEP = 120; // ms entre deux filets
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

// Bordures visibles du bloc et de ses enfants : [{ el, side, color, width }].
function linesOf(block) {
  const lines = [];
  [block, ...block.querySelectorAll("*")].forEach((el) => {
    if (!el.getClientRects().length) return;
    // Liens qui montent avec link-reveal (ex. « Tous les secteurs → ») : leur trait
    // arrive avec eux ; mesuré ici, il serait tracé à leur place de départ, trop bas.
    if (el.closest("[data-link-reveal] li")) return;
    const s = getComputedStyle(el);
    SIDES.forEach((side) => {
      const width = parseFloat(s[`border${side}Width`]);
      const color = s[`border${side}Color`];
      if (!width || s[`border${side}Style`] === "none" || /rgba\(.*,\s*0\)$/.test(color)) return;
      lines.push({ el, side, color, width });
    });
  });
  return lines;
}

// Masque (ou rend) les bordures relevées.
function hide(lines, hidden) {
  lines.forEach(({ el, side }) => {
    const prop = `border-${side.toLowerCase()}-color`;
    if (hidden) el.style.setProperty(prop, "transparent");
    else el.style.removeProperty(prop);
  });
}

function draw(block, lines) {
  if (getComputedStyle(block).position === "static") block.style.position = "relative";
  const box = block.getBoundingClientRect();
  const ox = box.left + block.clientLeft;
  const oy = box.top + block.clientTop;

  // Place de chaque trait, dans l'ordre de lecture (haut → bas, gauche → droite).
  const traits = lines
    .map((line) => {
      const r = line.el.getBoundingClientRect();
      const w = line.width;
      const pos = {
        Top: [r.left, r.top, r.width, w],
        Bottom: [r.left, r.bottom - w, r.width, w],
        Left: [r.left, r.top, w, r.height],
        Right: [r.right - w, r.top, w, r.height],
      }[line.side];
      return { ...line, x: pos[0] - ox, y: pos[1] - oy, w: pos[2], h: pos[3] };
    })
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const animations = traits.map((t, i) => {
    const div = document.createElement("div");
    const across = t.side === "Top" || t.side === "Bottom";
    div.setAttribute("aria-hidden", "true");
    Object.assign(div.style, {
      position: "absolute",
      left: `${t.x}px`,
      top: `${t.y}px`,
      width: `${t.w}px`,
      height: `${t.h}px`,
      background: t.color,
      transformOrigin: across ? "left" : "top",
      pointerEvents: "none",
      zIndex: 1,
    });
    block.appendChild(div);
    const from = across ? "scaleX(0)" : "scaleY(0)";
    const anim = div.animate([{ transform: from }, { transform: "none" }], {
      duration: DURATION,
      delay: i * STEP,
      easing: EASE,
      fill: "both",
    });
    return anim.finished.then(() => div);
  });

  Promise.all(animations).then((divs) => {
    hide(lines, false);
    divs.forEach((div) => div.remove());
  });
}

export function initLineDraw(root = document) {
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) return;
  const blocks = [...root.querySelectorAll("footer:not(main footer), [data-line-draw]")];
  if (!blocks.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        draw(entry.target, entry.target.__lines);
      });
    },
    { rootMargin: "0px 0px -15% 0px" },
  );

  blocks.forEach((block) => {
    // Bloc déjà à l'écran au chargement (page courte, rechargement en bas de page) :
    // ses filets sont déjà affichés, on n'y touche pas (sinon ils clignoteraient).
    if (block.getBoundingClientRect().top < window.innerHeight) return;
    const lines = linesOf(block);
    if (!lines.length) return;
    block.__lines = lines;
    hide(lines, true);
    observer.observe(block);
  });
}
