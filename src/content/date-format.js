// src/content/date-format.js — dates CMS dans l'ordre français.
//
// Webflow sort les dates au format « MMMM D, YYYY » : en français, ça donne
// « novembre 3, 2026 ». Sur les pages FR, le JS remet « 3 novembre 2026 »
// (« 1er » pour le premier du mois). Les pages EN gardent « November 3, 2026 ».
// Aucun attribut à poser : seuls les textes courts qui ont exactement cette forme
// sont modifiés (cartes ressources, en-tête d'article…).

import { getLang } from "../utils/i18n.js";

const MONTHS = "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre";
const PATTERN = new RegExp(`^(${MONTHS}) (\\d{1,2}), (\\d{4})$`, "i");

export function initDateFormat(root = document) {
  if (getLang() !== "fr") return;
  const walker = document.createTreeWalker(root.body || root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.textContent.length < 30 && PATTERN.test(node.textContent.trim())) nodes.push(node);
  }
  nodes.forEach((node) => {
    node.textContent = node.textContent.trim().replace(PATTERN, (_, month, day, year) => {
      const d = parseInt(day, 10);
      return `${d === 1 ? "1er" : d} ${month.toLowerCase()} ${year}`;
    });
  });
}
