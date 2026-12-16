// src/content/title-accent.js — mot clé du titre en couleur d'accent (maquettes V2).
//
// Ex. « Cabinet de conseil en innovation » : « innovation » en bleu. Le titre vient
// du CMS (texte simple) : le JS cherche dans le titre le nom de la fiche (dernier
// élément du fil d'Ariane), mot par mot (« Énergie & Utilities » → « énergie »,
// puis « utilities »), et entoure la 1re correspondance, article élidé compris
// (« l'énergie »). Rien trouvé → titre inchangé.
//
// STRUCTURE (Webflow) :
//   [data-title-accent]             le titre (h1)
//   [aria-current="page"]           fil d'Ariane : élément courant, dans la même section
// OPTION :
//   data-title-accent="mots"        mots à mettre en accent (sinon le fil d'Ariane)
// ÉTAT : <span class="title-accent"> autour des mots trouvés.

// Échappe un texte pour l'utiliser dans une expression régulière.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Lettres (accents compris) : sert de limite de mot.
const L = "A-Za-zÀ-ÖØ-öø-ÿ";

// Termes à chercher, dans l'ordre : « Énergie & Utilities » → [« Énergie », « Utilities »].
function termsOf(source) {
  return source
    .split(/\s*(?:&|,|\/|\bet\b|\band\b)\s*/i)
    .map((t) => t.trim())
    .filter((t) => t.length > 1);
}

// Entoure la 1re occurrence d'un des termes dans les nœuds texte du titre.
function wrapFirst(title, terms) {
  for (const term of terms) {
    const re = new RegExp(`(?<![${L}])((?:[lLdD]['’])?${escape(term)})(?![${L}])`, "i");
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const m = node.textContent.match(re);
      if (!m) continue;
      const after = node.splitText(m.index);
      after.splitText(m[1].length);
      const span = document.createElement("span");
      span.className = "title-accent";
      after.replaceWith(span);
      span.appendChild(after);
      return true;
    }
  }
  return false;
}

export function initTitleAccent(root = document) {
  root.querySelectorAll("[data-title-accent]").forEach((title) => {
    if (title.querySelector(".title-accent")) return;
    let source = title.getAttribute("data-title-accent").trim();
    if (!source) {
      const scope = title.closest("section") || root;
      source = scope.querySelector('[aria-current="page"]')?.textContent.trim() || "";
    }
    if (source) wrapFirst(title, termsOf(source));
  });
}
