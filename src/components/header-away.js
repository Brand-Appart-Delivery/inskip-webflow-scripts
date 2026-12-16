// src/components/header-away.js — la nav remonte et se cache quand on arrive sur le footer,
// puis redescend dès que le footer repasse sous la moitié de l'écran.
//
// STRUCTURE (Webflow) :
//   [data-header]               le header (sticky)
//   [data-footer] ou <footer>   le pied de page (balise <footer> du composant Footer)
// ÉTAT : .is-away sur le header (styles dans _header.scss).
// ÉVÉNEMENT : "inskip:header-away" émis sur le header à l'arrivée sur le footer :
// header-menu.js y referme le méga-menu ouvert, qui part avec la nav.
// Jamais pendant que le menu mobile est ouvert (page bloquée), ni quand le focus
// clavier est dans la nav.

import { onScrollFrame } from "../utils/scroll-loop.js";

// Le footer « arrive » quand son haut passe au-dessus de ce point de l'écran.
// À la moitié : déclenché aussi en bas de page quand le footer est plus petit
// que l'écran.
const THRESHOLD = 0.5;

export function initHeaderAway(root = document) {
  const header = root.querySelector("[data-header]");
  const footer = root.querySelector("[data-footer]") || root.querySelector("footer");
  if (!header || !footer) return;

  let reached = false;

  onScrollFrame(() => {
    const menuOpen = document.documentElement.classList.contains("is-menu-open");
    const nowReached = footer.getBoundingClientRect().top < window.innerHeight * THRESHOLD;
    // Seulement au moment où l'on arrive : un méga-menu ouvert ensuite (au clavier,
    // nav visible) n'est pas refermé à chaque image.
    if (nowReached && !reached) header.dispatchEvent(new CustomEvent("inskip:header-away"));
    reached = nowReached;
    header.classList.toggle("is-away", !menuOpen && reached && !header.classList.contains("is-mega-open"));
  });
}
