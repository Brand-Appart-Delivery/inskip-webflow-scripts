// src/animations/hero-intro.js — entrée du titre du hero, au chargement.
//
// Comme le prototype : les mots du titre montent un par un depuis un masque,
// une pastille photo s'ouvre dans le titre (accueil), puis le texte et les
// boutons apparaissent en fondu.
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-hero-title]           le titre (h1). Sans lui : le h1 du 1er bloc de <main>
//                               (hero de chaque page), qui reçoit l'attribut
//   [data-hero-pastille]        image de la pastille (masquée dans Webflow) ;
//                               insérée après le retour à la ligne du titre
//   [data-hero-fade]            bloc qui apparaît en fondu après le titre
//   [data-hero-media]           grande photo du hero (ex. page bureau) : s'ouvre
//                               depuis une pastille au centre, à la fin du titre
// ÉTAT : .is-in sur le titre et les blocs une fois l'entrée lancée.
// Visiteur qui réduit les animations, ou script arrivé après 1,2 s (titre déjà
// affiché, voir head code) : tout est affiché sans mouvement.

import { isVariant2 } from "../utils/variant.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { preparePastilleCycle } from "../utils/pastille-cycle.js";

const WORD_DELAY = 0.06; // s entre deux mots
const START_DELAY = 150; // ms après le chargement
// Classe posée par le head code Webflow : titre masqué dès le premier affichage,
// retirée au bout de 1,2 s. Absente quand le script arrive : titre déjà visible.
const INTRO_CLASS = "inskip-intro";

// Images dans le titre (ex. 404) : masquées et montées comme un mot. Sauf la photo
// de la pastille, qui a sa propre ouverture : enveloppée comme un mot, elle se
// calait sur la hauteur de la ligne et son bas était coupé.
function wrapImages(title) {
  return [...title.querySelectorAll("img")].filter((img) => !img.closest(".hero-pastille")).map((img) => {
    const mask = document.createElement("span");
    mask.className = "hero-word";
    const inner = document.createElement("span");
    inner.className = "hero-word-inner";
    img.replaceWith(mask);
    inner.appendChild(img);
    mask.appendChild(inner);
    return inner;
  });
}

// Mots en accent (title-accent.js) découpés : chaque mot porte un morceau du même
// dégradé (largeur totale --accent-w, décalage --accent-x), pour qu'il reste
// continu sur toute l'expression. Recalculé dès qu'un mot change de taille
// (chargement de la police, redimensionnement).
function joinAccentGradient(title) {
  const groups = [...title.querySelectorAll(".title-accent")]
    .map((span) => [...span.querySelectorAll(".hero-word-inner")])
    .filter((inners) => inners.length);
  if (!groups.length) return;
  const measure = () =>
    groups.forEach((inners) => {
      const widths = inners.map((el) => el.offsetWidth);
      const total = widths.reduce((a, b) => a + b, 0);
      let x = 0;
      inners.forEach((el, i) => {
        el.style.setProperty("--accent-w", `${total}px`);
        el.style.setProperty("--accent-x", `${-x}px`);
        x += widths[i];
      });
    });
  measure();
  if (!("ResizeObserver" in window)) return;
  let frame = 0;
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  });
  groups.flat().forEach((el) => ro.observe(el));
}

// Découpe les nœuds texte en mots masqués ; renvoie les mots dans l'ordre.
function splitWords(title) {
  const words = [];
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    const frag = document.createDocumentFragment();
    node.textContent.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (!part.trim()) {
        frag.appendChild(document.createTextNode(part));
        return;
      }
      const mask = document.createElement("span");
      mask.className = "hero-word";
      const word = document.createElement("span");
      word.className = "hero-word-inner";
      word.textContent = part;
      mask.appendChild(word);
      frag.appendChild(mask);
      words.push(word);
    });
    node.replaceWith(frag);
  });
  return words;
}

export function initHeroIntro(root = document) {
  const title =
    root.querySelector("[data-hero-title]") || root.querySelector("main > :first-child h1");
  if (!title) return;
  title.setAttribute("data-hero-title", "");
  const fades = [...root.querySelectorAll("[data-hero-fade]")];
  const medias = [...root.querySelectorAll("[data-hero-media]")];

  // Pastille : en début de 2e ligne, juste après le retour à la ligne (prototype).
  // (Variante 2 : pas de pastille.)
  const source = isVariant2() ? null : root.querySelector("[data-hero-pastille]");
  let pastille = null;
  if (source) {
    pastille = document.createElement("span");
    pastille.className = "hero-pastille";
    pastille.setAttribute("aria-hidden", "true");
    const img = document.createElement("img");
    img.src = source.currentSrc || source.src;
    img.alt = "";
    pastille.appendChild(img);
    const br = title.querySelector("br");
    if (br) br.after(pastille, " ");
  }
  // Une fois ouverte, la pastille fait défiler les images des études de cas
  // (lues sur /clients ; options data-pastille-* : voir utils/pastille-cycle.js).
  const cycle = preparePastilleCycle(source, pastille, { images: "[data-clients-case] > img", page: "/clients" });

  const html = document.documentElement;
  if (prefersReducedMotion() || !html.classList.contains(INTRO_CLASS)) {
    html.classList.remove(INTRO_CLASS);
    [title, ...fades, ...medias].forEach((el) => el.classList.add("is-in", "is-static"));
    setTimeout(cycle.play, 600);
    return;
  }

  // Lecteurs d'écran : le titre reste lu d'un bloc.
  if (!title.getAttribute("aria-label")) title.setAttribute("aria-label", title.textContent.replace(/\s+/g, " ").trim());
  // Mots et images, dans l'ordre du titre.
  const words = [...splitWords(title), ...wrapImages(title)].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  words.forEach((word, i) => {
    word.parentElement.setAttribute("aria-hidden", "true");
    // La pastille s'ouvre à sa place dans la suite des mots.
    const after = pastille && pastille.compareDocumentPosition(word) & Node.DOCUMENT_POSITION_FOLLOWING;
    word.style.setProperty("--hero-delay", `${(i + (after ? 1 : 0)) * WORD_DELAY}s`);
  });
  if (pastille) {
    const before = words.filter((w) => pastille.compareDocumentPosition(w) & Node.DOCUMENT_POSITION_PRECEDING).length;
    pastille.style.setProperty("--hero-delay", `${before * WORD_DELAY}s`);
  }

  joinAccentGradient(title);
  title.classList.add("is-ready");
  // Plusieurs blocs : ils suivent le titre l'un après l'autre (rang dans --fade-i).
  fades.forEach((el, i) => {
    el.style.setProperty("--fade-i", i);
    el.classList.add("is-ready");
  });
  // Grandes photos : ouverture à la fin du titre, arrondi final = celui du bloc
  // (ou de son image, si c'est elle qui porte l'arrondi).
  medias.forEach((el) => {
    const radius = (node) => parseFloat(node && getComputedStyle(node).borderTopLeftRadius) || 0;
    el.style.setProperty("--media-radius", `${Math.max(radius(el), radius(el.querySelector("img")))}px`);
    el.style.setProperty("--hero-delay", `${Math.max(0, words.length - 2) * WORD_DELAY}s`);
    el.classList.add("is-ready");
  });
  // Les mots sont maintenant cachés dans leur masque : on peut lever le masquage global.
  html.classList.remove(INTRO_CLASS);
  setTimeout(() => {
    requestAnimationFrame(() => [title, ...fades, ...medias].forEach((el) => el.classList.add("is-in")));
  }, START_DELAY);
  // Défilement des images une fois la pastille ouverte (ouverture : 1 s après son délai).
  if (pastille) {
    const delay = parseFloat(pastille.style.getPropertyValue("--hero-delay")) || 0;
    setTimeout(cycle.play, START_DELAY + delay * 1000 + 900);
  }
}
