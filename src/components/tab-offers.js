// src/components/tab-offers.js — range les offres dans le panneau de leur mission.
//
// Webflow ne sait pas filtrer une liste imbriquée sur « offres de cette mission »
// dans une liste de missions. On charge donc toutes les offres dans une liste
// cachée (source), puis le JS déplace chaque offre dans le bon panneau.
//
// STRUCTURE (deux variantes en place dans Webflow) :
//   Accueil :
//     [data-mission-offers-source]          liste cachée
//       [data-mission="slug-mission"]       une offre (slug de sa mission)
//     [data-mission-panel="slug-mission"]   panneau d'une mission
//       [data-mission-offers]               emplacement des offres
//   Template secteur :
//     [data-secteur-offres-source]
//       [data-secteur-offre][data-mission="slug-mission"]
//     [data-tab-panel][data-mission="slug-mission"]
//       [data-secteur-offres-slot]
//   Méga-menu Missions (header) :
//     [data-mega-offers-source]
//       [data-mission="slug-mission"]
//     [data-mega-detail="slug-mission"]
//       [data-mega-offers]
//   Dans une liste CMS, [data-mega-detail] peut rester vide : il reçoit le slug
//   de l'onglet [data-mega-tab] qui mène à la même page qu'un de ses liens.
// À lancer AVANT initTabs (les panneaux sont mesurés une fois remplis).

const RULES = [
  {
    source: "[data-mega-offers-source]",
    item: "[data-mission]",
    panel: (slug) => `[data-mega-detail="${slug}"]`,
    slot: "[data-mega-offers]",
    scope: "[data-mega-panel]",
  },
  {
    source: "[data-mission-offers-source]",
    item: "[data-mission]",
    panel: (slug) => `[data-mission-panel="${slug}"]`,
    slot: "[data-mission-offers]",
  },
  {
    source: "[data-secteur-offres-source]",
    item: "[data-secteur-offre]",
    panel: (slug) => `[data-tab-panel][data-mission="${slug}"]`,
    slot: "[data-secteur-offres-slot]",
  },
];

// Méga-menu en liste CMS : le détail prend le slug de l'onglet qui pointe vers la
// même page que l'un de ses liens (sinon celui de même rang). Les deux listes
// peuvent donc avoir des tris différents.
function fillMegaKeys(root) {
  root.querySelectorAll("[data-mega-panel]").forEach((panel) => {
    const tabs = [...panel.querySelectorAll("[data-mega-tab]")];
    const byHref = new Map(tabs.map((tab) => [tab.getAttribute("href"), tab.getAttribute("data-mega-tab")]));
    panel.querySelectorAll("[data-mega-detail]").forEach((detail, i) => {
      if (detail.getAttribute("data-mega-detail")) return;
      const link = [...detail.querySelectorAll("a[href]")].find((a) => byHref.get(a.getAttribute("href")));
      const key = link ? byHref.get(link.getAttribute("href")) : tabs[i]?.getAttribute("data-mega-tab");
      if (key) detail.setAttribute("data-mega-detail", key);
    });
  });
}

export function initTabOffers(root = document) {
  fillMegaKeys(root);
  RULES.forEach((rule) => {
    root.querySelectorAll(rule.source).forEach((source) => {
      const scope =
        (rule.scope && source.closest(rule.scope)) || source.closest("[data-tabs]") || source.closest("section") || root;
      source.querySelectorAll(rule.item).forEach((item) => {
        const slug = item.getAttribute("data-mission");
        if (!slug) return;
        const panel = scope.querySelector(rule.panel(CSS.escape(slug)));
        const slot = panel && panel.querySelector(rule.slot);
        if (slot) slot.appendChild(item);
      });
    });
  });
}
