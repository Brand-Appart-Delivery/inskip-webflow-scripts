// src/content/date-format.js — dates CMS dans l'ordre français.
//
// Les dates CMS sont réglées dans Webflow au format « D MMMM YYYY » (3 novembre 2026).
// Sur les pages FR, le JS ajoute seulement le « 1er » du premier du mois, que Webflow
// ne sait pas faire. Il remet aussi dans l'ordre une date restée à l'ancien format
// « MMMM D, YYYY » (« novembre 3, 2026 ») et retire le point d'un format
// « D. MMMM YYYY » (« 6. février 2024 »). Les pages EN ne sont pas touchées.
// Aucun attribut à poser : seuls les textes courts qui ont exactement l'une de ces
// formes sont modifiés (cartes ressources, en-tête d'article…).

import { getLang } from "../utils/i18n.js";

const MONTHS = "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre";
// Ancien format : « novembre 3, 2026 »
const MONTH_FIRST = new RegExp(`^(${MONTHS}) (\\d{1,2}), (\\d{4})$`, "i");
// Format natif : « 1 novembre 2026 » (le 1 devient « 1er »), ou « 6. février 2024 »
// (format « D. MMMM YYYY » : le point est retiré)
const DAY_FIRST = new RegExp(`^0?(1|\\d{1,2}\\.) (${MONTHS}) (\\d{4})$`, "i");

const format = (day, month, year) => {
  const d = parseInt(day, 10);
  return `${d === 1 ? "1er" : d} ${month.toLowerCase()} ${year}`;
};

export function initDateFormat(root = document) {
  if (getLang() !== "fr") return;
  const walker = document.createTreeWalker(root.body || root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.textContent.trim();
    if (text.length < 30 && (MONTH_FIRST.test(text) || DAY_FIRST.test(text))) nodes.push(node);
  }
  nodes.forEach((node) => {
    const text = node.textContent.trim();
    node.textContent = MONTH_FIRST.test(text)
      ? text.replace(MONTH_FIRST, (_, month, day, year) => format(day, month, year))
      : text.replace(DAY_FIRST, (_, day, month, year) => format(day.replace(".", ""), month, year));
  });
}
