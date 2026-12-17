// src/utils/variant.js — variante d'affichage du site (comparaison de deux styles).
//
// Variante 1 : le site tel quel (par défaut). Variante 2 : chevrons en SVG d'origine
// au lieu de la 3D, pas de pastille photo dans les titres.
// Choix : ?variante=2 (ou 1) dans l'URL, sinon le dernier choix mémorisé (localStorage),
// sinon la variante 1. La classe .is-variant-2 sur <html> sert aux styles.

const KEY = "inskip-variant";

function store(value) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // navigation privée stricte : choix non mémorisé
  }
}

export function getVariant() {
  const asked = new URLSearchParams(location.search).get("variante");
  if (asked === "1" || asked === "2") {
    store(asked);
    return asked;
  }
  try {
    return localStorage.getItem(KEY) === "2" ? "2" : "1";
  } catch {
    return "1";
  }
}

export const isVariant2 = () => getVariant() === "2";

// Mémorise le choix et recharge la page (chevrons et titres sont construits au chargement).
export function setVariant(value) {
  store(value);
  const url = new URL(location.href);
  url.searchParams.delete("variante");
  location.replace(url.toString());
}

// Classe sur <html>, posée avant tout le reste.
export function applyVariantClass() {
  document.documentElement.classList.toggle("is-variant-2", isVariant2());
}
