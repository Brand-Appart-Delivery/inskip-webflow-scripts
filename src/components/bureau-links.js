// src/components/bureau-links.js — liens du template Bureaux que Webflow ne sait pas remplir.
//
// STRUCTURE (déjà en place dans Webflow) :
//   [data-bureau-rdv]          bouton « Rencontrer l'équipe », relié au champ CMS « Lien de prise
//                              de RDV ». Champ vide → page Contact avec ce bureau déjà choisi
//                              dans le formulaire (/contact?bureau=<slug>, voir form-prefill.js).
//   [data-bureau-directions]   lien « Itinéraire ». Le lien Google Maps est construit à partir de
//                              data-address (relié au champ « Adresse »), sinon de data-coords.
//                              Ouvre un nouvel onglet.

import { getLocale, t } from "../utils/i18n.js";

// Un lien est vide si Webflow n'a rien mis (pas de href, ou "#").
const isEmpty = (link) => {
  const href = (link.getAttribute("href") || "").trim();
  return !href || href === "#";
};

export function initBureauLinks(root = document) {
  // RDV : tant que le bureau n'a pas d'agenda en ligne, page Contact avec le bureau
  // pré-sélectionné. Le slug du bureau = dernier segment de l'URL (/bureaux/paris).
  const slug = window.location.pathname.split("/").filter(Boolean).pop() || "";
  root.querySelectorAll("[data-bureau-rdv]").forEach((link) => {
    if (!isEmpty(link)) return;
    const query = slug ? `?bureau=${encodeURIComponent(slug)}` : "";
    link.setAttribute("href", `${getLocale().prefix}/contact${query}`);
  });

  // Itinéraire : lien Google Maps vers l'adresse du bureau.
  root.querySelectorAll("[data-bureau-directions]").forEach((link) => {
    const destination = (link.dataset.address || link.dataset.coords || "").trim();
    if (!destination) return;

    const url = new URL("https://www.google.com/maps/dir/");
    url.searchParams.set("api", "1");
    url.searchParams.set("destination", destination);

    link.setAttribute("href", url.toString());
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener");
    link.setAttribute("aria-label", t("bureau.directions", { address: destination }));
  });
}
