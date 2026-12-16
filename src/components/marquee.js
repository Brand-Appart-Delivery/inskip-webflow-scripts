// src/components/marquee.js — bandes qui défilent en boucle (logos clients, chiffres clés).
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-marquee]                 conteneur (masque ce qui dépasse)
//     [data-marquee-track]         rangée à faire défiler (souvent la liste CMS)
// Le contenu est dupliqué (copies cachées aux lecteurs d'écran) puis la rangée
// glisse d'une copie, en boucle. Pause hors écran.
//
// OPTIONS :
//   data-marquee-reverse           sens inverse (sur le conteneur ou la rangée)
//   data-marquee-speed="40"        vitesse en px/s
//   data-marquee-rows="2"          répartit les éléments (fiches CMS .w-dyn-item ou enfants
//                                  de la rangée) en N rangées, une sur deux en sens inverse.
//                                  Chaque rangée défile seule (ex. avatars de l'équipe).
//   data-marquee-fade              bords fondus : les logos s'effacent vers les bords
//                                  (masque CSS, prend la couleur du fond quel qu'il soit).
//                                  Valeur facultative : largeur en px (défaut 188, 50 en mobile).
// Pas de pause au survol (le défilement continue toujours).
// Pas d'animation si prefers-reduced-motion (la rangée reste fixe).

import { prefersReducedMotion } from "../utils/motion.js";

function setupMarquee(wrap) {
  const track = wrap.querySelector("[data-marquee-track]");
  if (!track || !track.children.length) return;

  // Bords fondus sur la fenêtre de la bande (parent de la rangée), même sans animation.
  if (wrap.hasAttribute("data-marquee-fade")) {
    const viewport = track.parentElement;
    viewport.classList.add("is-marquee-fade");
    const width = parseFloat(wrap.getAttribute("data-marquee-fade"));
    if (width > 0) viewport.style.setProperty("--marquee-fade", `${width}px`);
  }

  if (prefersReducedMotion()) return;

  const reverse = wrap.hasAttribute("data-marquee-reverse") || track.hasAttribute("data-marquee-reverse");
  const speed = parseFloat(wrap.getAttribute("data-marquee-speed")) || 40;
  const originals = [...track.children];
  let animation = null;
  let clones = [];

  wrap.classList.add("is-marquee");

  function build() {
    if (animation) animation.cancel();
    clones.forEach((c) => c.remove());
    clones = [];

    // Copies jusqu'à couvrir au moins deux fois la largeur visible.
    const addCopy = () =>
      originals.forEach((el) => {
        const copy = el.cloneNode(true);
        copy.setAttribute("aria-hidden", "true");
        copy.querySelectorAll("a, button, [tabindex]").forEach((f) => f.setAttribute("tabindex", "-1"));
        track.appendChild(copy);
        clones.push(copy);
      });
    addCopy();
    const period = clones[0].offsetLeft - originals[0].offsetLeft;
    if (period <= 0) return;
    while (track.scrollWidth < wrap.clientWidth + period * 2 && clones.length < originals.length * 8) addCopy();

    animation = track.animate(
      [{ transform: "translate3d(0, 0, 0)" }, { transform: `translate3d(${-period}px, 0, 0)` }],
      { duration: (period / speed) * 1000, iterations: Infinity, direction: reverse ? "reverse" : "normal" },
    );
  }

  build();

  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver(([entry]) => {
      if (!animation) return;
      if (entry.isIntersecting) animation.play();
      else animation.pause();
    }).observe(wrap);
  }

  // Logos recadrés après coup (logo-trim.js) : la largeur d'une copie change,
  // la boucle est recalculée une fois les logos prêts.
  let trimTimer = null;
  wrap.addEventListener("inskip:logo-trim", () => {
    clearTimeout(trimTimer);
    trimTimer = setTimeout(build, 150);
  });

  let timer = null;
  let lastWidth = wrap.clientWidth;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (wrap.clientWidth === lastWidth) return;
      lastWidth = wrap.clientWidth;
      build();
    }, 200);
  });
}

// data-marquee-rows : une rangée par ligne, chacune devient une bande à part entière
// (.marquee-row, réglages du conteneur recopiés). Renvoie les bandes à animer.
function splitRows(wrap) {
  const count = parseInt(wrap.getAttribute("data-marquee-rows"), 10);
  const track = wrap.querySelector("[data-marquee-track]");
  if (!(count > 1) || !track) return [wrap];

  const cmsItems = [...track.querySelectorAll(".w-dyn-item")];
  const items = cmsItems.length ? cmsItems : [...track.children];
  if (!items.length) return [wrap];

  const rows = [];
  for (let r = 0; r < count; r++) {
    const rowItems = items.filter((_, i) => i % count === r);
    if (!rowItems.length) break;
    const row = document.createElement("div");
    row.className = "marquee-row";
    ["data-marquee-speed", "data-marquee-fade"].forEach((name) => {
      if (wrap.hasAttribute(name)) row.setAttribute(name, wrap.getAttribute(name));
    });
    if (r % 2 === 1) row.setAttribute("data-marquee-reverse", "");
    const rowTrack = document.createElement("div");
    rowTrack.className = "marquee-row-track";
    rowTrack.setAttribute("data-marquee-track", "");
    rowTrack.append(...rowItems);
    row.append(rowTrack);
    rows.push(row);
  }
  track.replaceWith(...rows);
  wrap.classList.add("is-marquee-rows");
  return rows;
}

export function initMarquees(root = document) {
  root.querySelectorAll("[data-marquee]").forEach((wrap) => splitRows(wrap).forEach(setupMarquee));
}
