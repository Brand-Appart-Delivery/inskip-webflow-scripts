// src/components/marquee.js — bandes qui défilent en boucle (logos clients, chiffres clés).
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-marquee]                 conteneur (masque ce qui dépasse)
//     [data-marquee-track]         rangée à faire défiler (souvent la liste CMS)
// Le contenu est dupliqué (copies cachées aux lecteurs d'écran) puis la rangée
// glisse d'une copie, en boucle. Pause hors écran.
// SENS : de gauche à droite par défaut (choix du 16/12/2026, sur tout le site).
//
// OPTIONS :
//   data-marquee-reverse           sens inverse, de droite à gauche (sur le conteneur
//                                  ou la rangée)
//   data-marquee-speed="40"        vitesse en px/s
//   data-marquee-rows="2"          répartit les éléments (fiches CMS .w-dyn-item ou enfants
//                                  de la rangée) en N rangées, une sur deux en sens inverse.
//                                  Chaque rangée défile seule (ex. avatars de l'équipe).
//   data-marquee-fade              bords fondus : les logos s'effacent vers les bords
//                                  (masque CSS, prend la couleur du fond quel qu'il soit).
//                                  Valeur facultative : largeur en px (défaut 188, 50 en mobile).
//   data-marquee-hide-empty        à poser sur un bloc qui contient la bande (titre compris) :
//                                  il est masqué si la liste CMS de la rangée est vide
//                                  (ex. bandeau « Nos références » d'un bureau sans référence).
// Textes sur plusieurs lignes (légendes des chiffres) : leur boîte est ramenée à la
// largeur de leur plus longue ligne, sinon un vide variable reste après le texte
// (la boîte garde sa largeur max. quand le texte passe à la ligne).
// Bande cachée au chargement (onglet inactif) : la boucle se fait quand elle s'affiche.
// Pas de pause au survol (le défilement continue toujours).
// Pas d'animation si prefers-reduced-motion (la rangée reste fixe).

import { prefersReducedMotion } from "../utils/motion.js";

// Ramène chaque texte multi-ligne de la rangée à la largeur de ses lignes.
function fitTexts(items) {
  const texts = items.flatMap((el) => [...el.querySelectorAll("p")]);
  texts.forEach((p) => (p.style.width = ""));
  const range = document.createRange();
  texts.forEach((p) => {
    range.selectNodeContents(p);
    const lines = [...range.getClientRects()];
    if (lines.length < 2) return;
    const left = Math.min(...lines.map((r) => r.left));
    const right = Math.max(...lines.map((r) => r.right));
    p.style.width = `${Math.ceil(right - left)}px`;
  });
}

function setupMarquee(wrap) {
  const track = wrap.querySelector("[data-marquee-track]");
  if (!track || !track.children.length) return;

  // Légendes ajustées, même sans animation.
  fitTexts([...track.children]);

  // Bords fondus sur la fenêtre de la bande (parent de la rangée), même sans animation.
  if (wrap.hasAttribute("data-marquee-fade")) {
    const viewport = track.parentElement;
    // Marge haute / basse du fondu seulement si la fenêtre n'a pas déjà son propre
    // padding (ex. .logo-strip, 32px) : sinon le fondu l'écrasait et la rangée se
    // resserrait (bandes de l'accueil et des bureaux plus serrées que celles de /clients).
    const style = getComputedStyle(viewport);
    const padded = parseFloat(style.paddingTop) >= 16 && parseFloat(style.paddingBottom) >= 16;
    viewport.classList.add("is-marquee-fade");
    if (!padded) viewport.classList.add("is-marquee-fade-pad");
    const width = parseFloat(wrap.getAttribute("data-marquee-fade"));
    if (width > 0) viewport.style.setProperty("--marquee-fade", `${width}px`);
  }

  if (prefersReducedMotion()) return;

  // Défilement de gauche à droite (animation jouée à l'envers), sauf option inverse.
  const reverse = !(wrap.hasAttribute("data-marquee-reverse") || track.hasAttribute("data-marquee-reverse"));
  const speed = parseFloat(wrap.getAttribute("data-marquee-speed")) || 40;
  const originals = [...track.children];
  let animation = null;
  let clones = [];

  wrap.classList.add("is-marquee");

  function build() {
    if (animation) animation.cancel();
    clones.forEach((c) => c.remove());
    clones = [];
    fitTexts(originals);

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
  // Police chargée après coup : les lignes changent de largeur, on recalcule.
  document.fonts?.ready.then(build);

  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver(([entry]) => {
      if (!animation) return;
      if (entry.isIntersecting) animation.play();
      else animation.pause();
    }).observe(wrap);
  }

  // Logos recadrés après coup (logo-trim.js) : la largeur d'une copie change, et
  // une copie faite pendant l'attente est encore cachée. La boucle est refaite à
  // chaque logo prêt (recadré ou non : l'événement part toujours, 4 s au plus tard).
  let trimTimer = null;
  wrap.addEventListener("inskip:logo-trim", () => {
    clearTimeout(trimTimer);
    trimTimer = setTimeout(build, 150);
  });

  // Largeur de la bande changée (fenêtre redimensionnée, ou bande cachée dans un
  // onglet qui s'affiche : sa largeur passe de 0 à sa vraie valeur) : boucle refaite.
  let timer = null;
  let lastWidth = wrap.clientWidth;
  const onResize = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (wrap.clientWidth === lastWidth) return;
      lastWidth = wrap.clientWidth;
      if (lastWidth) build();
    }, lastWidth ? 200 : 0);
  };
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(onResize).observe(wrap);
  else window.addEventListener("resize", onResize);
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
