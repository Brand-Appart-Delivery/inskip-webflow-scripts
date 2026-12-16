// src/content/res-author.js — articles sans auteur renseigné dans le CMS.
//
// STRUCTURE (attributs à poser dans Webflow, template Ressources) :
//   [data-res-meta]            ligne « auteur · date · temps de lecture » sous le titre ;
//                              ses enfants directs : blocs et points séparateurs
//                              (span aria-hidden vide)
//   [data-res-author]          carte auteur en bas d'article
//     [data-res-author-linkedin]  lien LinkedIn de l'auteur
// Champ CMS vide = élément sans texte (et image sans src) : le bloc auteur est
// retiré avec son point, la carte auteur est retirée (il n'y restait que
// « LinkedIn » vers nulle part).

// Bloc vide : ni texte ni image renseignée.
const isEmpty = (el) =>
  !el.textContent.trim() &&
  ![el, ...el.querySelectorAll("img")].some((img) => img.tagName === "IMG" && img.getAttribute("src"));

// Point séparateur : élément décoratif sans contenu.
const isSep = (el) => el.getAttribute("aria-hidden") === "true" && !el.textContent.trim() && !el.querySelector("img, svg");

function cleanMeta(meta) {
  [...meta.children].forEach((el) => {
    if (!isSep(el) && isEmpty(el)) el.remove();
  });
  // Plus de point en tête, en fin, ni deux points de suite.
  let prevSep = true;
  [...meta.children].forEach((el) => {
    const sep = isSep(el);
    if (sep && prevSep) el.remove();
    else prevSep = sep;
  });
  const last = meta.lastElementChild;
  if (last && isSep(last)) last.remove();
}

export function initResAuthor(root = document) {
  root.querySelectorAll("[data-res-meta]").forEach(cleanMeta);

  root.querySelectorAll("[data-res-author]").forEach((card) => {
    const name = card.querySelector(":is(a, h3, h4, h5, h6):not([data-res-author-linkedin])");
    if (!name || !name.textContent.trim()) {
      card.remove();
      return;
    }
    // Auteur sans profil LinkedIn : pas de lien vers « # ».
    const linkedin = card.querySelector("[data-res-author-linkedin]");
    const href = linkedin?.getAttribute("href") || "";
    if (linkedin && (!href || href === "#")) linkedin.remove();
  });
}
