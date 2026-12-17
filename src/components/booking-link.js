// src/components/booking-link.js — bouton « Planifier un entretien » (page Contact).
//
// STRUCTURE (posée dans Webflow) :
//   a[data-booking-link]          le bouton, href laissé à « # » tant qu'il n'y a pas d'agenda
//
// OPTIONS :
//   data-booking-url="https://…"  lien de l'agenda en ligne (Calendly, etc.) : ouvert dans
//                                 un nouvel onglet.
//
// Sans agenda (href « # » et pas de data-booking-url), le bouton mène au formulaire de
// contact de la page (défilement animé par core.js), sinon à la page Contact.
// Évite le retour en haut de page d'un lien « # ».

import { getLocale } from "../utils/i18n.js";

const isEmpty = (link) => {
  const href = (link.getAttribute("href") || "").trim();
  return !href || href === "#";
};

export function initBookingLinks(root = document) {
  const links = root.querySelectorAll("[data-booking-link]");
  if (!links.length) return;

  // Formulaire de contact de la page : le premier formulaire qui n'est pas une newsletter.
  const form = [...document.querySelectorAll("form[id]")].find(
    (f) => !/news/i.test(`${f.id} ${f.getAttribute("data-name") || ""}`),
  );

  links.forEach((link) => {
    const url = (link.dataset.bookingUrl || "").trim();
    if (url) {
      link.setAttribute("href", url);
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener");
      return;
    }
    if (!isEmpty(link)) return;
    link.setAttribute("href", form ? `#${form.id}` : `${getLocale().prefix}/contact`);
  });
}
