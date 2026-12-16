// src/components/header-intro.js — entrée de la nav à l'arrivée sur le site.
//
// Au premier chargement de la session seulement (pas en passant d'une page à
// l'autre) : les filets se dessinent (bas du header de gauche à droite, trait du
// logo de haut en bas), et logo, liens puis boutons descendent en fondu, l'un
// après l'autre. Le fond de la barre est déjà là.
//
// STRUCTURE (Webflow) :
//   [data-header]                 le header ; logo = son 1er enfant
//   nav > a                       liens de la nav
//   [data-mega-trigger="search"]  loupe : elle et ses voisins (CTA, burger) entrent en dernier
// ÉTAT : .is-intro sur le header pendant l'entrée ; --intro-i sur chaque élément ;
// couleurs des filets lues dans Webflow : --intro-line (header), --intro-line-logo.
// Le head code masque le contenu du header jusqu'au script (classe inskip-nav-intro,
// même drapeau de session). Script arrivé après 1,2 s (header déjà affiché) ou
// visiteur qui réduit les animations : pas d'entrée.

import { prefersReducedMotion } from "../utils/motion.js";

const SEEN_KEY = "inskip-nav-seen";
const STEP = 60; // ms entre deux éléments
const DURATION = 900; // ms : élément le plus long (filet du bas, voir _header.scss)

// Drapeau de session : vrai si la nav a déjà été vue dans cet onglet.
function seen() {
  try {
    if (sessionStorage.getItem(SEEN_KEY)) return true;
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch (e) {
    return true; // stockage bloqué : pas d'entrée plutôt qu'une entrée à chaque page
  }
  return false;
}

export function initHeaderIntro(root = document) {
  const header = root.querySelector("[data-header]");
  if (!header) return;
  const html = document.documentElement;
  const first = !seen();
  const intro = html.classList.contains("inskip-intro");
  html.classList.remove("inskip-nav-intro");
  if (!first || !intro || prefersReducedMotion()) return;

  // Filets : couleurs réelles (thème de la page), le CSS les redessine en ::after.
  const logo = header.firstElementChild;
  header.style.setProperty("--intro-line", getComputedStyle(header).borderBottomColor);
  if (logo) logo.style.setProperty("--intro-line-logo", getComputedStyle(logo).borderRightColor);

  // Logo : c'est son contenu qui entre, le lien porte le trait vertical.
  const search = header.querySelector('[data-mega-trigger="search"]');
  const items = [
    ...(logo ? logo.children : []),
    ...header.querySelectorAll("nav > a"),
    ...(search ? search.parentElement.children : []),
  ].filter((el) => el && el.getClientRects().length);

  items.forEach((el, i) => el.style.setProperty("--intro-i", i));
  header.classList.add("is-intro");
  setTimeout(() => {
    // Bordures rendues sans transition : sinon elles repartent du transparent
    // (fondu du thème) alors que les filets dessinés disparaissent déjà.
    [header, logo].forEach((el) => el && (el.style.transition = "none"));
    header.classList.remove("is-intro");
    header.offsetWidth; // applique l'état final avant de rendre les transitions
    [header, logo].forEach((el) => el && el.style.removeProperty("transition"));
    header.style.removeProperty("--intro-line");
    logo?.style.removeProperty("--intro-line-logo");
    items.forEach((el) => el.style.removeProperty("--intro-i"));
  }, 150 + items.length * STEP + DURATION);
}
