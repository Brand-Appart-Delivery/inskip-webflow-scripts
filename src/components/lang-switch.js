// src/components/lang-switch.js — sélecteur de langue FR / EN (composant « Sélecteur de langue »).
//
// STRUCTURE (posée dans Webflow) :
//   [data-lang-switch]                 conteneur
//     a.lang-link                      FR (sans hreflang, ou hreflang="fr")
//     a.lang-link[hreflang="en"]       EN
//
// Les slugs sont les mêmes dans les deux langues : la version EN d'une page
// est son adresse précédée de /en. Le module remplit les href (posés en « # »
// dans Webflow) et marque la langue courante (aria-current + .is-current).
//
// Tant que la version EN n'est pas publiée (Webflow n'ajoute alors aucune balise
// <link rel="alternate" hreflang="en">), le sélecteur est masqué : le lien EN mènerait
// à une 404. Il réapparaît seul dès la publication de la langue.

import { getLang } from "../utils/i18n.js";

const PREFIX = { fr: "", en: "/en" };

// Adresse de la page courante sans préfixe de langue.
function basePath() {
  const path = window.location.pathname;
  const current = PREFIX[getLang()];
  if (current && (path === current || path.startsWith(`${current}/`))) {
    return path.slice(current.length) || "/";
  }
  return path;
}

function linkLang(link) {
  const lang = (link.getAttribute("hreflang") || link.textContent || "").trim().slice(0, 2).toLowerCase();
  return lang in PREFIX ? lang : null;
}

export function initLangSwitch(root = document) {
  const switches = root.querySelectorAll("[data-lang-switch]");
  if (!switches.length) return;

  const lang = getLang();
  const enPublished = document.querySelector('link[rel="alternate"][hreflang^="en"]');
  if (lang === "fr" && !enPublished) {
    switches.forEach((sw) => (sw.hidden = true));
    return;
  }

  const path = basePath();
  const query = window.location.search;

  switches.forEach((sw) => {
    sw.querySelectorAll("a").forEach((link) => {
      const target = linkLang(link);
      if (!target) return;
      const href = `${PREFIX[target]}${path === "/" && PREFIX[target] ? "" : path}${query}`;
      link.setAttribute("href", href || "/");
      link.setAttribute("hreflang", target);
      const isCurrent = target === lang;
      link.classList.toggle("is-current", isCurrent);
      if (isCurrent) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  });
}
