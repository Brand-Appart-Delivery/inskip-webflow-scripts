// src/components/bureau-team.js — équipe d'une page bureau : même survol et même fiche
// latérale que sur la page Équipe.
//
// STRUCTURE (déjà en place dans Webflow) :
//   [data-bureau-team-list]       liste de l'équipe du bureau (slider)
//     [data-bureau-member]        carte d'un membre (lien) : portrait img (alt = nom)
//                                 ou premier paragraphe = nom
// La fiche complète (bio, LinkedIn, expertises) n'existe que sur la page Équipe :
// elle est chargée une fois en arrière-plan, puis, pour chaque carte retrouvée par
// le nom, on recopie le slug (data-equipe-slug), le calque « Voir le profil » et le
// bloc masqué [data-equipe-data]. member-panel.js ouvre ensuite le panneau au clic.
// Si la page Équipe ne répond pas, les cartes restent telles quelles.

import { getLocale } from "../utils/i18n.js";
import { initMemberPanel } from "./member-panel.js";

const normalize = (str) =>
  (str || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const nameOf = (card) => normalize(card.querySelector("img")?.alt || card.querySelector("p, h3")?.textContent);

async function loadTeamPage() {
  const res = await fetch(`${getLocale().prefix}/equipe`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`équipe : ${res.status}`);
  return new DOMParser().parseFromString(await res.text(), "text/html");
}

export function initBureauTeam(root = document) {
  const list = root.querySelector("[data-bureau-team-list]");
  const cards = list ? [...list.querySelectorAll("[data-bureau-member]")] : [];
  if (!cards.length) return;

  loadTeamPage()
    .then((doc) => {
      // Fiches de la page Équipe, par nom.
      const sources = new Map();
      doc.querySelectorAll("[data-equipe-member][data-equipe-slug]").forEach((src) => {
        const name = normalize(src.querySelector("[data-equipe-name], h3, h2, h4")?.textContent);
        if (name) sources.set(name, src);
      });

      let linked = 0;
      cards.forEach((card) => {
        const src = sources.get(nameOf(card));
        const slug = src?.getAttribute("data-equipe-slug");
        const data = src?.parentElement?.querySelector("[data-equipe-data]");
        if (!slug || !data) return;

        card.setAttribute("data-equipe-member", "");
        card.setAttribute("data-equipe-slug", slug);
        // Nom et rôle : ici des paragraphes (pas de h3 comme sur la page Équipe),
        // on les signale pour l'en-tête du panneau.
        const name = card.querySelector("[data-equipe-name]") || [...card.querySelectorAll("p, h3, h4")].find((el) => normalize(el.textContent) === nameOf(card));
        if (name) {
          name.setAttribute("data-equipe-name", "");
          const role = name.nextElementSibling;
          if (role && !card.querySelector("[data-equipe-role]")) role.setAttribute("data-equipe-role", "");
        }
        // Calque « Voir le profil » posé sur le portrait (styles Webflow + _equipe.scss).
        const overlay = src.querySelector('[aria-hidden="true"]');
        const photo = card.querySelector("img")?.parentElement;
        if (overlay && photo && photo !== card) photo.append(document.importNode(overlay, true));
        // Fiche masquée, sœur de la carte : c'est là que member-panel.js la lit.
        card.after(document.importNode(data, true));
        linked++;
      });

      if (linked) initMemberPanel(list);
    })
    .catch(() => {});
}
