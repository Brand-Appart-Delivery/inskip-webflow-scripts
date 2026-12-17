// src/utils/fetch-page.js — lit une autre page du site (une seule requête par adresse).
//
// fetchPage("/clients") → Promise<Document | null>, partagée par tous les modules qui
// demandent la même page pendant la visite (logos du méga-menu, pastille de l'accueil…).
// Les modules gardent eux-mêmes en sessionStorage ce qu'ils en tirent.

const pages = new Map();

export function fetchPage(url) {
  if (!pages.has(url)) {
    pages.set(
      url,
      fetch(url, { credentials: "same-origin" })
        .then((res) => (res.ok ? res.text() : null))
        .then((html) => (html ? new DOMParser().parseFromString(html, "text/html") : null))
        .catch(() => null),
    );
  }
  return pages.get(url);
}

// Lecture / écriture JSON en sessionStorage, sans erreur si le stockage est bloqué.
export function readCache(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch (e) {
    return null;
  }
}

export function writeCache(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    // stockage plein ou bloqué : tant pis
  }
}
