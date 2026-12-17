// src/components/header-menu.js — méga-menus (desktop), menu mobile et bouton recherche du header.
//
// STRUCTURE (attributs à poser dans Webflow, composant Header) :
//   [data-header]                                  le header
//   Méga-menus (≥ 992 px) :
//     [data-mega-trigger="missions"]               bouton de la nav (aria-controls="mega-missions")
//     [data-mega-panel="missions"]#mega-missions   panneau
//       [data-mega-tab="slug"]                     ligne de la colonne de gauche (lien vers la fiche)
//       [data-mega-detail="slug"]                  détail affiché au survol / focus de la ligne
//                                                  (vide → apparié à l'onglet qui mène à la même page)
//       lien à côté de la liste des onglets        « Tous nos secteurs » : placé juste sous la
//                                                  liste par le JS (data-mega-all)
//     [data-mega-logos]                            liste CMS cachée (Études de cas) dans le Header :
//       a[href] > img                              lien de la fiche + logo du client. Le visuel
//                                                  d'un détail qui mène à cette fiche affiche ce
//                                                  logo à la place de son étiquette « Projet phare »
//                                                  (1er bloc du contenu du visuel) : [data-mega-logo]
//                                                  Liste vide ou non reliée : logos lus sur /clients
//     Un panneau posé dans le slot « Méga-menu » du Header remplace celui du composant.
//   Menu mobile (< 992 px) :
//     [data-menu-toggle]                           burger (aria-controls="mobile-menu")
//     [data-mobile-menu]#mobile-menu               panneau plein écran (.is-open sur la racine seulement)
//       [data-accordion] > [data-accordion-item]   rubriques (Secteurs, Missions) : chacune ouvre
//         [data-accordion-trigger]                 une sous-page plein écran ([data-menu-sub], créée
//         [data-accordion-panel]                   par le JS autour de son panel) avec une barre
//                                                  retour [data-menu-back] ; flèche → au lieu du « + »
//       [data-menu-foot]                           (option) pied CTA + langues, collé en bas de l'écran ;
//                                                  à défaut, le bloc qui contient [data-lang-switch]
//   Recherche :
//     [data-mega-trigger="search"] + [data-mega-panel="search"]   méga-menu de recherche
//                                                  (filtrage dans site-search.js)
//     [data-search-open]                           ancien bouton : mène au champ de recherche des ressources
//
// ÉVÉNEMENT : "inskip:mega-open" émis sur le panneau à son ouverture.
//
// ÉTATS : .is-open sur le panneau ouvert (et ses descendants), sur le burger et le
// menu mobile ; .is-active sur le déclencheur ouvert, l'onglet et le détail actifs ;
// .is-mega-open sur le header ; .is-menu-open sur <html> (blocage du scroll).
// Menu mobile : .is-closing pendant son animation de sortie, .is-animated sur le
// burger après le 1er clic (bascule animée burger / croix), --menu-i sur chaque
// ligne (entrée en cascade). Animations dans _header.scss.
// Sous-pages : .is-open sur le calque [data-menu-sub] ouvert ; le menu principal
// (header compris) est alors inert. Échap ou « retour » ramènent au menu.
// Comme le prototype : ouverture et fermeture au clic (pas au survol) ; un clic
// sur le voile ou hors du header, ou Échap, referme le menu.
// Clavier : Entrée / Espace ouvrent, Échap ferme et rend le focus au déclencheur,
// Flèche bas entre dans le panneau.

import { setState, asButton, ensureId } from "../utils/state.js";
import { getLocale, t } from "../utils/i18n.js";
import { getLenis } from "../core/core.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { fetchPage, readCache, writeCache } from "../utils/fetch-page.js";
import { initLogoTrim } from "./logo-trim.js";

const DESKTOP = window.matchMedia("(min-width: 992px)");
const SEARCH_PARAM = "recherche";
// Durée de la sortie du menu mobile (animation menu-out de _header.scss).
const MENU_CLOSE_MS = 320;

const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])";

// Sous-pages du menu mobile : tracés des flèches (même style que les link-arrow)
// et glissement « push » (aller) / « pull » (retour), façon app native.
const ARROW_RIGHT = "M1 8H15M10 13L15 8L10 3";
const ARROW_LEFT = "M15 8H1M6 3L1 8L6 13";
const PUSH_MS = 480;
const PULL_MS = 400;
// Durée du repli d'un méga-menu (= animation mega-out de _header.scss).
const MEGA_CLOSE_MS = 380;
// Fondu entre deux détails d'un méga-menu (= animations mega-swap / mega-fade).
const SWAP_MS = 520; // durée du glissement du visuel (0.5s dans _header.scss)
const PUSH_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

// ---------- Méga-menus ----------

function setupMegaMenus(header) {
  const triggers = [...header.querySelectorAll("[data-mega-trigger]")];
  const entries = triggers
    .map((trigger) => {
      const key = trigger.getAttribute("data-mega-trigger");
      // Panneau en double (ancien dans le composant + nouveau dans le slot « Méga-menu ») :
      // le dernier gagne, les autres sont retirés (pas d'id en double).
      const all = [...header.querySelectorAll(`[data-mega-panel="${CSS.escape(key)}"]`)];
      const panel = all.pop();
      all.forEach((old) => old.remove());
      // Lien accessible bouton → panneau (le composant Webflow ne le porte pas).
      if (panel?.id && !trigger.hasAttribute("aria-controls")) {
        trigger.setAttribute("aria-controls", panel.id);
      }
      return panel ? { key, trigger, panel } : null;
    })
    .filter(Boolean);
  if (!entries.length) return null;

  let current = null;

  // Voile sous le header (comme le prototype) : un clic dessus ferme le menu.
  const scrim = document.createElement("div");
  scrim.className = "mega-scrim";
  scrim.setAttribute("aria-hidden", "true");
  document.body.appendChild(scrim);

  // Page figée pendant que le méga-menu est ouvert.
  const setPageLocked = (locked) => {
    document.documentElement.style.setProperty("--header-h", `${header.getBoundingClientRect().bottom}px`);
    scrim.classList.toggle("is-open", locked);
    const lenis = getLenis();
    if (lenis) locked ? lenis.stop() : lenis.start();
  };

  // Fermeture animée : le panneau reste affiché (.is-closing) le temps de se replier.
  const closingTimers = new Map();
  const stopClosing = (panel) => {
    clearTimeout(closingTimers.get(panel));
    closingTimers.delete(panel);
    panel.classList.remove("is-closing");
  };

  const close = ({ focusTrigger = false, instant = false } = {}) => {
    if (!current) return;
    const { trigger, panel } = current;
    setState(panel, "is-open", false);
    if (!instant && !prefersReducedMotion()) {
      panel.classList.add("is-closing");
      clearTimeout(closingTimers.get(panel));
      closingTimers.set(panel, setTimeout(() => stopClosing(panel), MEGA_CLOSE_MS));
    }
    setState(trigger, "is-active", false);
    trigger.setAttribute("aria-expanded", "false");
    header.classList.remove("is-mega-open");
    setPageLocked(false);
    if (focusTrigger) trigger.focus();
    current = null;
  };

  const open = (entry) => {
    if (current === entry) return;
    const switching = !!current;
    // Passage d'un menu à l'autre : l'ancien disparaît tout de suite.
    close({ instant: true });
    entries.forEach((e) => stopClosing(e.panel));
    setState(entry.panel, "is-open", true);
    setState(entry.trigger, "is-active", true);
    entry.trigger.setAttribute("aria-expanded", "true");
    header.classList.add("is-mega-open");
    setPageLocked(true);
    // Passage d'un menu à l'autre : pas de nouvelle animation d'ouverture.
    if (switching || prefersReducedMotion()) entry.panel.classList.add("is-instant");
    else entry.panel.classList.remove("is-instant");
    current = entry;
    entry.panel.dispatchEvent(new CustomEvent("inskip:mega-open"));
  };

  // Images des panneaux chargées dès que la page est prête (sinon « lazy » ne les
  // charge qu'à l'ouverture : visuel vide puis qui apparaît en passant d'un menu à l'autre),
  // et décodées : une image cachée n'est sinon décodée qu'à son premier affichage, une
  // image trop tard (on voyait le voile dégradé de la carte seul, plus sombre).
  const preload = () =>
    entries.forEach(({ panel }) =>
      panel.querySelectorAll("img").forEach((img) => {
        if (img.loading === "lazy") img.loading = "eager";
        img.decode?.().catch(() => {});
      }),
    );
  const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 1500));
  if (document.readyState === "complete") idle(preload);
  else window.addEventListener("load", () => idle(preload), { once: true });

  placeClientLogos(header);

  entries.forEach((entry) => {
    const { trigger, panel } = entry;
    trigger.setAttribute("aria-expanded", "false");
    asButton(trigger, () => (current === entry ? close() : open(entry)));
    markAllLink(panel);
    setupTabs(panel);

    trigger.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown") return;
      e.preventDefault();
      open(entry);
      panel.querySelector(FOCUSABLE)?.focus();
    });
  });

  // Échap, clic extérieur (dont le voile), focus qui sort du header
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && current) close({ focusTrigger: true });
  });
  document.addEventListener("click", (e) => {
    if (!current) return;
    // Hors du header, ou dans la marge du panneau autour de sa carte blanche
    // (le panneau lui-même fait partie du header).
    if (!header.contains(e.target) || e.target === current.panel) close();
  });
  header.addEventListener("focusout", (e) => {
    if (current && e.relatedTarget && !header.contains(e.relatedTarget)) close();
  });
  // Un clic sur un lien du panneau ferme le menu (navigation dans la page).
  entries.forEach(({ panel }) =>
    panel.addEventListener("click", (e) => {
      if (e.target.closest("a[href]")) close();
    }),
  );
  DESKTOP.addEventListener("change", () => close());
  // Arrivée sur le footer (header-away.js) : la nav se cache, le méga-menu part avec.
  header.addEventListener("inskip:header-away", () => close());
  return { close };
}

// Lien « Tous nos secteurs » / « Toutes nos missions » (posé dans Webflow sous la
// liste des onglets) : placé juste sous la dernière ligne, avec l'allure d'une ligne
// de la liste. ÉTAT : data-mega-all (styles : _header.scss).
function markAllLink(panel) {
  const list = panel.querySelector("[data-mega-tab]")?.closest(".w-dyn-list");
  const all = list && [...list.parentElement.children].find((el) => el.matches("a[href]"));
  if (!all) return;
  all.setAttribute("data-mega-all", "");
  list.after(all);
}

// Logo du client à la place de l'étiquette « Projet phare » des visuels (comme les
// cartes d'études de cas). Le logo vient de la liste cachée [data-mega-logos] : Webflow
// ne lie pas Secteur → Projet phare → Client → Logo depuis le méga-menu.
// Liste vide ou non reliée (liens « # », images vides) : logos lus sur les cartes de
// /clients ([data-clients-case] : lien de la fiche + img[data-logo-trim]), une fois par visite.
// Sans logo pour la fiche : l'étiquette reste.
const LOGOS_PAGE = "/clients";
const LOGOS_CACHE = "inskip-mega-logos";

function logosFromList(header) {
  const logos = new Map();
  header.querySelectorAll("[data-mega-logos] a[href]").forEach((a) => {
    const img = a.querySelector("img");
    const src = img?.getAttribute("src");
    const href = a.getAttribute("href");
    if (src && href && href !== "#" && !src.includes("placeholder")) logos.set(href, { src, alt: img.alt || "" });
  });
  return logos;
}

async function logosFromClientsPage() {
  const cached = readCache(LOGOS_CACHE);
  if (Array.isArray(cached) && cached.length) return new Map(cached);
  const doc = await fetchPage(LOGOS_PAGE);
  const logos = new Map();
  doc?.querySelectorAll("[data-clients-case]").forEach((card) => {
    const href = card.querySelector('a[href]:not([href="#"])')?.getAttribute("href");
    const img = card.querySelector("img[data-logo-trim]");
    const src = img?.getAttribute("src");
    if (href && src) logos.set(href, { src, alt: img.alt || "" });
  });
  if (logos.size) writeCache(LOGOS_CACHE, [...logos]);
  return logos;
}

function applyClientLogos(header, logos) {
  const boxes = [];
  header.querySelectorAll("[data-mega-detail]").forEach((detail) => {
    const visual = detail.children.length > 1 ? detail.lastElementChild : null;
    const logo = visual && logos.get(visual.getAttribute("href"));
    const body = visual?.lastElementChild;
    if (!logo || !body || body.children.length < 2 || body.querySelector("[data-mega-logo]")) return;
    const box = document.createElement("div");
    box.setAttribute("data-mega-logo", "");
    const img = document.createElement("img");
    img.src = logo.src;
    img.alt = logo.alt;
    img.setAttribute("data-logo-trim", ""); // recadré par logo-trim.js
    box.append(img);
    body.firstElementChild.replaceWith(box);
    boxes.push(box);
  });
  return boxes;
}

function placeClientLogos(header) {
  const logos = logosFromList(header);
  // Liste reliée dans Webflow : logos posés tout de suite (logo-trim.js passe ensuite).
  if (logos.size) {
    applyClientLogos(header, logos);
    return;
  }
  // Sinon : lecture de /clients, puis recadrage des logos ajoutés après coup.
  if (!header.querySelector("[data-mega-detail]")) return;
  logosFromClientsPage().then((found) => {
    applyClientLogos(header, found).forEach((box) => initLogoTrim(box));
  });
}

// Colonne de gauche -> détail de droite, au survol et au focus.
function setupTabs(panel) {
  const tabs = [...panel.querySelectorAll("[data-mega-tab]")];
  const details = [...panel.querySelectorAll("[data-mega-detail]")];
  if (!tabs.length || !details.length) return;

  const detailFor = (tab, i) => {
    const key = tab.getAttribute("data-mega-tab");
    return details.find((d) => d.getAttribute("data-mega-detail") === key) || details[i] || null;
  };

  // Changement de détail animé seulement au survol / focus d'une ligne (.is-swap) ;
  // l'ancien détail reste affiché dessous le temps du glissement (.is-leaving, son
  // visuel sort pendant que le nouveau entre). .is-back sur le panneau quand la ligne
  // est plus haut que la précédente : le glissement part dans l'autre sens.
  // Rien à l'ouverture du panneau : pas de flash.
  let shown = null;
  let swapTimer = null;
  let swapToken = 0;

  // Visuel d'un détail (dernier bloc, s'il y a plusieurs blocs) et sa « signature » :
  // deux détails qui montrent la même carte (même image, mêmes textes) ne la refont
  // pas apparaître (.is-same-visual) : elle reste fixe, seul le texte change.
  const visualOf = (d) => (d && d.children.length > 1 ? d.lastElementChild : null);
  const signature = (v) => (v ? `${v.querySelector("img")?.getAttribute("src") || ""}|${v.textContent.trim()}` : "");
  const activate = (tab, animate = true) => {
    const detail = detailFor(tab, tabs.indexOf(tab));
    tabs.forEach((t) => setState(t, "is-active", t === tab));
    if (detail === shown) return;
    const previous = shown;
    details.forEach((d) => {
      setState(d, "is-active", d === detail);
      d.classList.remove("is-swap", "is-leaving", "is-same-visual");
    });
    // Sens du glissement : selon le rang des lignes dans la liste.
    const rank = (d) => tabs.findIndex((t, i) => detailFor(t, i) === d);
    panel.classList.toggle("is-back", !!previous && rank(detail) < rank(previous));
    shown = detail;
    if (!animate || !previous || !detail || prefersReducedMotion()) return;
    void detail.offsetWidth; // relance l'animation si le détail vient d'être quitté
    // Distance du glissement = largeur du cadre du visuel, pour tout son contenu.
    const frame = visualOf(detail) || visualOf(previous);
    if (frame) panel.style.setProperty("--mega-frame", `${frame.offsetWidth}px`);
    const same = signature(visualOf(detail)) !== "" && signature(visualOf(detail)) === signature(visualOf(previous));
    detail.classList.toggle("is-same-visual", same);
    previous.classList.toggle("is-same-visual", same);
    detail.classList.add("is-swap");
    previous.classList.add("is-leaving");
    void previous.offsetWidth; // relance la sortie si ce détail venait d'entrer
    clearTimeout(swapTimer);
    // Fin du changement quand l'animation est finie ET l'image du nouveau visuel prête :
    // jusque-là l'ancien visuel reste affiché dessous (même carte : le nouveau reste caché).
    const img = visualOf(detail)?.querySelector("img");
    const ready = img?.decode ? img.decode().catch(() => {}) : Promise.resolve();
    const token = (swapToken += 1);
    swapTimer = setTimeout(() => {
      ready.then(() => {
        if (token !== swapToken) return; // un autre changement a eu lieu entre-temps
        detail.classList.remove("is-swap", "is-same-visual");
        previous.classList.remove("is-leaving", "is-same-visual");
      });
    }, SWAP_MS);
  };

  tabs.forEach((tab) => {
    tab.addEventListener("mouseenter", () => activate(tab));
    tab.addEventListener("focus", () => activate(tab));
  });
  activate(tabs.find((t) => t.classList.contains("is-active")) || tabs[0], false);
}

// ---------- Menu mobile ----------

// Rubriques du menu mobile en « sous-pages » plein écran : un clic sur Secteurs
// fait glisser depuis la droite un calque (barre retour + liste des secteurs) qui
// recouvre tout, header compris ; le menu principal, burger inclus, recule vers
// la gauche. Fermer le menu depuis une sous-page passe donc par « retour ».
function setupSubPages(header, menu) {
  const acc = menu.querySelector("[data-accordion]");
  if (!acc) return null;
  // Plus un accordéon : accordion.js (initialisé après ce module) l'ignore.
  acc.removeAttribute("data-accordion");

  // Ce qui recule sous le calque : logo, actions (burger) et menu.
  const mainParts = [...new Set([...header.children, menu])].filter(
    (el) => !el.matches("[data-mega-panel]") && el.tagName !== "SCRIPT",
  );
  let current = null;
  let busy = false;
  let mainAnims = [];

  const setArrow = (icon, d) => icon?.querySelector("path")?.setAttribute("d", d);

  const entries = [...acc.querySelectorAll("[data-accordion-item]")]
    .map((item) => {
      const trigger = item.querySelector("[data-accordion-trigger]");
      const panel = item.querySelector("[data-accordion-panel]");
      if (!trigger || !panel) return null;
      setArrow(trigger.lastElementChild, ARROW_RIGHT);
      trigger.setAttribute("aria-expanded", "false");

      // Calque de la sous-page : barre (hauteur du header) avec le retour, puis la liste.
      const layer = document.createElement("div");
      layer.className = "menu-sub";
      layer.setAttribute("data-menu-sub", "");
      layer.setAttribute("data-lenis-prevent", "");
      trigger.setAttribute("aria-controls", ensureId(layer, "menu-sub"));

      const bar = document.createElement("div");
      bar.className = "menu-sub-bar";
      const back = document.createElement("button");
      back.type = "button";
      back.className = "menu-sub-back";
      back.setAttribute("data-menu-back", "");
      back.setAttribute("aria-label", t("menu.back"));
      const icon = trigger.lastElementChild.cloneNode(true);
      setArrow(icon, ARROW_LEFT);
      const label = document.createElement("span");
      label.textContent = t("menu.backShort");
      back.append(icon, label);
      bar.append(back);

      // Titre de la sous-page : le nom de la rubrique, au niveau du menu principal,
      // au-dessus de sa liste (plus petite) : la hiérarchie se lit d'un coup d'œil.
      const title = document.createElement("p");
      title.className = "menu-sub-title";
      title.textContent = (trigger.firstElementChild?.textContent || trigger.textContent).trim();
      layer.setAttribute("role", "region");
      layer.setAttribute("aria-labelledby", ensureId(title, "menu-sub-title"));

      const body = document.createElement("div");
      body.className = "menu-sub-body";
      body.append(title, panel);
      setState(panel, "is-open", true);
      layer.append(bar, body);
      header.append(layer);

      return { trigger, layer, back };
    })
    .filter(Boolean);
  if (!entries.length) return null;

  const setMainInert = (on) => mainParts.forEach((el) => (el.inert = on));
  const stopMain = () => {
    mainAnims.forEach((a) => a.cancel());
    mainAnims = [];
  };

  // Retour immédiat à l'état de départ (fermeture du menu, passage en desktop).
  const reset = () => {
    stopMain();
    entries.forEach((e) => {
      e.layer.getAnimations().forEach((a) => a.cancel());
      e.layer.classList.remove("is-open");
      e.trigger.setAttribute("aria-expanded", "false");
    });
    setMainInert(false);
    current = null;
    busy = false;
  };

  const open = (entry) => {
    if (busy || current) return;
    current = entry;
    header.style.setProperty("--menu-bar-h", `${header.offsetHeight}px`);
    entry.layer.scrollTop = 0;
    entry.layer.classList.add("is-open");
    entry.trigger.setAttribute("aria-expanded", "true");
    setMainInert(true);
    entry.back.focus({ preventScroll: true });
    if (prefersReducedMotion()) return;
    busy = true;
    const opts = { duration: PUSH_MS, easing: PUSH_EASE };
    mainAnims = mainParts.map((el) =>
      el.animate([{ transform: "none" }, { transform: "translateX(-30%)" }], {
        ...opts,
        fill: "forwards",
      }),
    );
    entry.layer
      .animate([{ transform: "translateX(100%)" }, { transform: "none" }], opts)
      .finished.catch(() => {})
      .then(() => (busy = false));
  };

  const back = () => {
    if (busy || !current) return;
    const entry = current;
    const done = () => {
      reset();
      entry.trigger.focus({ preventScroll: true });
    };
    if (prefersReducedMotion()) return done();
    busy = true;
    const opts = { duration: PULL_MS, easing: PUSH_EASE, fill: "forwards" };
    stopMain();
    mainAnims = mainParts.map((el) =>
      el.animate([{ transform: "translateX(-30%)" }, { transform: "none" }], opts),
    );
    entry.layer
      .animate([{ transform: "none" }, { transform: "translateX(100%)" }], opts)
      .finished.catch(() => {})
      .then(done);
  };

  entries.forEach((entry) => {
    asButton(entry.trigger, () => open(entry));
    entry.back.addEventListener("click", back);
  });

  return {
    layers: entries.map((e) => e.layer),
    isOpen: () => !!current,
    // Éléments focusables de la sous-page ouverte (Tab reste dedans).
    focusables: () => (current ? [...current.layer.querySelectorAll(FOCUSABLE)] : []),
    back,
    // Fermeture du menu depuis une sous-page (lien suivi) : le calque remonte avec le menu.
    closing: () => {
      if (!current || prefersReducedMotion()) return;
      current.layer.animate(
        [
          { clipPath: "inset(0 0 0 0)", opacity: 1 },
          { clipPath: "inset(0 0 100% 0)", opacity: 0.6 },
        ],
        { duration: MENU_CLOSE_MS, easing: "cubic-bezier(0.6, 0, 0.8, 0.2)", fill: "forwards" },
      );
    },
    reset,
  };
}

function setupMobileMenu(header, mega) {
  const toggle = header.querySelector("[data-menu-toggle]");
  const menu = header.querySelector("[data-mobile-menu]") || document.querySelector("[data-mobile-menu]");
  if (!toggle || !menu) return;
  if (!menu.id) menu.id = "mobile-menu";
  toggle.setAttribute("aria-controls", menu.id);
  // Scroll natif dans le menu : Lenis, arrêté pendant qu'il est ouvert,
  // bloquerait sinon la molette et le tactile.
  menu.setAttribute("data-lenis-prevent", "");
  // Rang de chaque ligne du menu (rubrique, lien, bouton, langues) pour
  // l'entrée en cascade : menu > nav > groupe > ligne.
  menu.querySelectorAll(":scope > * > * > *").forEach((el, i) => el.style.setProperty("--menu-i", i));
  // Pied du menu (CTA + langues), collé en bas de l'écran : [data-menu-foot] dans
  // Webflow, sinon le bloc qui contient le sélecteur de langue.
  const nav = menu.firstElementChild;
  if (nav && !nav.querySelector(":scope > [data-menu-foot]")) {
    [...nav.children].find((g) => g.querySelector("[data-lang-switch]"))?.setAttribute("data-menu-foot", "");
  }

  const sub = setupSubPages(header, menu);

  let isOpen = false;
  let closeTimer = null;

  // Fin de la fermeture : le menu disparaît, la page redéfile. Le header garde
  // son thème « menu ouvert » (blanc) jusque-là, sinon il virerait au sombre
  // pendant que le panneau remonte.
  const finishClose = () => {
    closeTimer = null;
    menu.classList.remove("is-closing");
    // Réouverture sur le menu principal.
    sub?.reset();
    document.documentElement.classList.remove("is-menu-open");
    getLenis()?.start();
  };

  const setOpen = (open, { focusToggle = false, instant = false } = {}) => {
    isOpen = open;
    // Fermeture en cours interrompue (réouverture, ou fermeture immédiate).
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
      menu.classList.remove("is-closing");
    }
    // Racine seulement : les accordéons du menu gardent leur propre état.
    menu.classList.toggle("is-open", open);
    // Burger et ses icônes (ouvrir / fermer) : combos .is-open.
    setState(toggle, "is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", t(open ? "menu.close" : "menu.open"));

    if (open) {
      document.documentElement.classList.add("is-menu-open");
      getLenis()?.stop();
      mega?.close();
      menu.querySelector(FOCUSABLE)?.focus();
      return;
    }
    if (focusToggle) toggle.focus();
    if (instant || prefersReducedMotion() || !document.documentElement.classList.contains("is-menu-open")) {
      finishClose();
      return;
    }
    // Le panneau reste affiché le temps de son animation de sortie (_header.scss).
    // Minuteur plutôt qu'animationend : la page ne reste jamais bloquée.
    menu.classList.add("is-closing");
    sub?.closing();
    closeTimer = setTimeout(finishClose, MENU_CLOSE_MS);
  };

  setOpen(false, { instant: true });
  asButton(toggle, () => {
    // Icônes burger / croix animées seulement après un clic (pas au chargement).
    toggle.classList.add("is-animated");
    setOpen(!isOpen);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !isOpen) return;
    // Dans une sous-page, Échap revient d'abord au menu principal.
    if (sub?.isOpen()) sub.back();
    else setOpen(false, { focusToggle: true });
  });
  // Lien suivi (menu ou sous-page) : on ferme (utile pour les ancres de la même page).
  [menu, ...(sub?.layers || [])].forEach((el) =>
    el.addEventListener("click", (e) => {
      if (e.target.closest("a[href]") && !e.target.closest("[data-accordion-trigger]")) setOpen(false);
    }),
  );
  // Passage en desktop : le menu mobile n'a plus lieu d'être.
  DESKTOP.addEventListener("change", (e) => {
    if (e.matches && (isOpen || closeTimer)) setOpen(false, { instant: true });
  });
  // Tab reste dans le menu ouvert (burger + contenu du menu), ou dans la sous-page.
  document.addEventListener("keydown", (e) => {
    if (!isOpen || e.key !== "Tab") return;
    const pool = sub?.isOpen() ? sub.focusables() : [toggle, ...menu.querySelectorAll(FOCUSABLE)];
    const items = pool.filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
}

// ---------- Recherche ----------
// Pas de moteur de recherche global : le bouton mène au champ de recherche des
// ressources ([data-blog-search]), sur la page Ressources (/blog?recherche).

function searchInput() {
  const field = document.querySelector("[data-blog-search], [data-filter-search]");
  if (!field) return null;
  return field.matches("input") ? field : field.querySelector("input");
}

function focusSearch(input) {
  input.scrollIntoView({ block: "center", behavior: "smooth" });
  input.focus({ preventScroll: true });
}

function setupSearch(header) {
  header.querySelectorAll("[data-search-open]").forEach((btn) => {
    asButton(btn, () => {
      const input = searchInput();
      if (input) focusSearch(input);
      else window.location.href = `${getLocale().prefix}/blog?${SEARCH_PARAM}`;
    });
  });
  // Arrivée sur /blog?recherche : focus du champ.
  if (new URLSearchParams(location.search).has(SEARCH_PARAM)) {
    const input = searchInput();
    if (input) setTimeout(() => focusSearch(input), 300);
  }
}

export function initHeaderMenu(root = document) {
  const header = root.querySelector("[data-header]");
  if (!header) return;
  const mega = setupMegaMenus(header);
  setupMobileMenu(header, mega);
  setupSearch(header);
}
