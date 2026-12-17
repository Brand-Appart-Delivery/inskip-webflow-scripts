// src/components/member-link.js — ouvre la fiche latérale d'un membre (celle de la page
// Équipe) depuis les autres pages : équipe et contacts d'un bureau, auteur d'un article.
//
// STRUCTURE (déjà en place dans Webflow) :
//   [data-bureau-team-list] [data-bureau-member]   carte du slider équipe d'un bureau (lien)
//   [data-bureau-contacts]                         liste des contacts d'un bureau : chaque
//                                                  ligne (1er enfant de l'élément de liste)
//                                                  avec portrait, nom, rôle, lien « Écrire »
//   [data-res-meta] > 1er enfant                   bloc auteur sous le titre d'un article
//   [data-res-author]                              carte auteur en bas d'article
// Le nom est lu dans le texte alternatif du portrait, sinon dans le premier texte du bloc.
// La fiche complète (bio, LinkedIn, expertises) n'existe que sur la page Équipe : elle
// est chargée une fois en arrière-plan, puis, pour chaque bloc retrouvé par le nom, on
// recopie le slug (data-equipe-slug), le rôle et le bloc masqué [data-equipe-data].
// member-panel.js ouvre ensuite le panneau au clic (les liens du bloc, « Écrire » ou
// « LinkedIn », gardent leur propre action). Si la page Équipe ne répond pas, ou si le
// nom n'y figure pas, le bloc reste tel quel.

import { getLocale } from "../utils/i18n.js";
import { initMemberPanel } from "./member-panel.js";

const normalize = (str) =>
  (str || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// Premier texte non vide du bloc (hors liens) : le nom.
function firstText(card) {
  const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent.trim() && !node.parentElement.closest("a[href]:not([data-bureau-member])")) {
      return node.parentElement;
    }
  }
  return null;
}

const nameOf = (card) => normalize(card.querySelector("img")?.alt || firstText(card)?.textContent);

// Blocs à relier, page par page. overlay : recopier le calque « Voir le profil ».
function targets(root) {
  return [
    ...[...root.querySelectorAll("[data-bureau-team-list] [data-bureau-member]")].map((card) => ({ card, overlay: true })),
    ...[...root.querySelectorAll('[data-bureau-contacts] [role="listitem"] > :first-child')].map((card) => ({ card })),
    ...[...root.querySelectorAll("[data-res-meta] > :first-child, [data-res-author]")].map((card) => ({ card })),
  ].filter(({ card }) => !card.hasAttribute("data-equipe-slug"));
}

async function loadTeamPage() {
  const res = await fetch(`${getLocale().prefix}/equipe`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`équipe : ${res.status}`);
  return new DOMParser().parseFromString(await res.text(), "text/html");
}

export function initMemberLinks(root = document) {
  const items = targets(root);
  if (!items.length) return;

  loadTeamPage()
    .then((doc) => {
      // Fiches de la page Équipe, par nom.
      const sources = new Map();
      doc.querySelectorAll("[data-equipe-member][data-equipe-slug]").forEach((src) => {
        const name = normalize(src.querySelector("[data-equipe-name], h3, h2, h4")?.textContent);
        if (name) sources.set(name, src);
      });

      let linked = 0;
      items.forEach(({ card, overlay }) => {
        const src = sources.get(nameOf(card));
        const slug = src?.getAttribute("data-equipe-slug");
        const data = src?.parentElement?.querySelector("[data-equipe-data]");
        if (!slug || !data) return;

        card.setAttribute("data-equipe-member", "");
        card.setAttribute("data-equipe-slug", slug);
        // Bloc qui n'est pas un lien : focusable au clavier (role="button" posé par
        // member-panel.js).
        if (card.tagName !== "A") card.tabIndex = 0;

        // Nom et rôle pour l'en-tête du panneau : le rôle vient de la page Équipe
        // (le bloc auteur sous le titre n'en affiche pas).
        const name = card.querySelector("[data-equipe-name]") || firstText(card);
        if (name && !name.contains(card.querySelector("img"))) name.setAttribute("data-equipe-name", "");
        const srcName = src.querySelector("[data-equipe-name], h3, h2, h4");
        const srcRole = src.querySelector("[data-equipe-role]") || srcName?.nextElementSibling;
        if (srcRole) card.setAttribute("data-equipe-role-text", srcRole.textContent.replace(/\s+/g, " ").trim());

        // Calque « Voir le profil » posé sur le portrait (styles Webflow + _equipe.scss).
        const layer = overlay && src.querySelector('[aria-hidden="true"]');
        const photo = card.querySelector("img")?.parentElement;
        if (layer && photo && photo !== card) photo.append(document.importNode(layer, true));

        // Fiche masquée, sœur du bloc : c'est là que member-panel.js la lit.
        card.after(document.importNode(data, true));
        linked++;
      });

      // Un seul panneau pour toute la page (équipe + contacts d'un bureau).
      if (linked) initMemberPanel(document.querySelector("main") || document);
    })
    .catch(() => {});
}
