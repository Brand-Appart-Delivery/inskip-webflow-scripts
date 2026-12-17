// src/components/section-cta.js — sur mobile, le bouton de l'en-tête d'une section
// (« Toutes nos études de cas », « Voir toutes les offres »…) passe après la liste.
//
// Détection automatique, rien à poser dans Webflow : pour chaque titre h2, le bloc
// d'en-tête est son plus haut parent suivi (dans la même section) d'une liste
// ([role="list"] des listes CMS ou [data-slider]). Les liens de ce bloc sont les
// boutons à déplacer, sauf ceux dans un texte (p, li, titres), un groupe de filtres
// ou d'onglets, et les flèches de slider. Le bouton (ou son bloc s'il est seul dedans)
// est placé à la fin du conteneur, après la liste ; il revient à sa place au-dessus
// de 767 px.
//
// OPTIONS :
//   data-cta-stay    (sur le lien) le bouton reste dans l'en-tête.
//   data-cta-after   (sur un lien hors détection) le bouton est déplacé quand même.
// ÉTAT : .is-cta-after sur l'élément déplacé (marge haute si le conteneur n'a pas
// d'écart entre ses enfants : _section-cta.scss).

import { BREAKPOINTS, maxWidthQuery } from "../utils/env.js";
import { requestScrollRefresh } from "../utils/scroll-refresh.js";

const LIST = '[role="list"], [data-slider]';
const SKIP =
  'p, li, h1, h2, h3, h4, h5, h6, [role="group"], [role="tablist"], [role="tab"], [data-slider-prev], [data-slider-next], [data-cta-stay]';

// Plus haut parent du titre suivi d'une liste (dans la section), sinon null.
function headerBlock(title) {
  const section = title.closest("section") || document.body;
  let el = title;
  while (el && el !== section && el.parentElement) {
    let sib = el.nextElementSibling;
    while (sib) {
      if (sib.matches(LIST) || sib.querySelector(LIST)) return el;
      sib = sib.nextElementSibling;
    }
    el = el.parentElement;
  }
  return null;
}

// Élément à déplacer : le lien, ou son bloc s'il ne contient que lui.
function movable(link, block) {
  let el = link;
  while (el.parentElement && el.parentElement !== block && el.parentElement.children.length === 1) {
    el = el.parentElement;
  }
  return el;
}

export function initSectionCtas(root = document) {
  const items = [];
  const seen = new Set();
  const add = (link, block) => {
    const el = movable(link, block);
    if (seen.has(el)) return;
    seen.add(el);
    items.push({ el, block, mark: document.createComment("cta") });
  };

  root.querySelectorAll("h2").forEach((title) => {
    const block = headerBlock(title);
    if (!block || block === title) return;
    block.querySelectorAll("a[href]").forEach((link) => {
      if (link.closest(SKIP) && !link.hasAttribute("data-cta-after")) return;
      add(link, block);
    });
  });
  // Liens marqués à la main hors détection.
  root.querySelectorAll("a[data-cta-after]").forEach((link) => {
    const title = link.closest("section")?.querySelector("h2");
    const block = title && headerBlock(title);
    if (block && block.contains(link)) add(link, block);
  });
  if (!items.length) return;

  const mq = maxWidthQuery(BREAKPOINTS.mobile);
  const apply = () => {
    items.forEach((item) => {
      const { el, block, mark } = item;
      if (mq.matches && !mark.parentNode) {
        el.before(mark);
        block.parentElement.append(el);
        // Conteneur sans écart entre ses enfants : marge haute (_section-cta.scss).
        const gap = parseFloat(getComputedStyle(block.parentElement).rowGap) || 0;
        el.classList.toggle("is-cta-gap", gap === 0);
        el.classList.add("is-cta-after");
      } else if (!mq.matches && mark.parentNode) {
        mark.replaceWith(el);
        el.classList.remove("is-cta-after", "is-cta-gap");
      }
    });
    requestScrollRefresh();
  };
  mq.addEventListener("change", apply);
  apply();
}
