// src/utils/touch-hover.js — pas d'effets de survol sur les écrans tactiles.
//
// Sur mobile et tablette, un :hover se déclenche au toucher et reste « collé »
// (bouton, carte, onglet qui restent dans leur état survolé). Sur ces appareils,
// le module retire tous les sélecteurs :hover des feuilles de style du site :
//   - CSS Webflow (états Hover du Designer) et main.css : feuilles d'un autre
//     domaine, illisibles en JS → texte rechargé (cache), nettoyé, puis réinjecté
//     au même endroit dans un <style>, et la feuille d'origine désactivée ;
//   - <style> de la page : nettoyés sur place.
// Dans « a:hover, a.is-active », seul « a:hover » part : l'état actif reste.
// Les :not(:hover) seuls sont gardés (toujours vrais sans survol).
// Aucun attribut à poser. Rien ne change sur ordinateur (souris ou trackpad).

const TOUCH = "(hover: none), (pointer: coarse)";

// Sépare « a, b:is(c, d) » en sélecteurs, sans couper dans les parenthèses.
function splitSelectors(text) {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) {
      out.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(text.slice(start).trim());
  return out.filter(Boolean);
}

// :hover réel (hors :not(:hover), qui reste vrai sans survol).
const usesHover = (selector) => selector.replace(/:not\([^()]*\)/g, "").includes(":hover");

// Retire les sélecteurs :hover d'une liste de règles (et des @media, @supports…).
// Renvoie le nombre de sélecteurs retirés.
function stripHover(parent) {
  let removed = 0;
  const rules = parent.cssRules;
  for (let i = rules.length - 1; i >= 0; i--) {
    const rule = rules[i];
    if (rule instanceof CSSStyleRule) {
      if (!rule.selectorText.includes(":hover")) continue;
      const all = splitSelectors(rule.selectorText);
      const keep = all.filter((s) => !usesHover(s));
      removed += all.length - keep.length;
      if (!keep.length) parent.deleteRule(i);
      else if (keep.length < all.length) rule.selectorText = keep.join(", ");
    } else if (rule.cssRules) {
      removed += stripHover(rule);
    }
  }
  return removed;
}

// Feuille d'un autre domaine : rechargée, nettoyée, puis remplacée par un <style>.
async function replaceLink(link) {
  const res = await fetch(link.href);
  if (!res.ok) return;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(await res.text());
  if (!stripHover(sheet)) return; // aucun :hover : on ne touche à rien
  const style = document.createElement("style");
  style.dataset.touchHover = "";
  style.textContent = [...sheet.cssRules].map((r) => r.cssText).join("\n");
  // Même place dans la cascade : juste après la feuille d'origine, puis on la coupe.
  link.after(style);
  link.disabled = true;
}

export function initTouchHover() {
  if (!window.matchMedia(TOUCH).matches) return;
  // Feuilles liées (CSS Webflow, main.css) : par la balise, même si la feuille n'est
  // pas encore chargée (main.css est ajouté par le chargeur, juste avant main.js).
  document.querySelectorAll("link[rel='stylesheet'][href]").forEach((link) => {
    replaceLink(link).catch(() => {}); // échec : la feuille d'origine reste
  });
  // <style> de la page : lisibles, nettoyés sur place
  document.querySelectorAll("style:not([data-touch-hover])").forEach((style) => {
    try {
      if (style.sheet) stripHover(style.sheet);
    } catch (e) {}
  });
}
