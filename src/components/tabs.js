// src/components/tabs.js — onglets (sélecteurs missions / secteurs, onglets secteurs des bureaux).
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-tabs]                          conteneur
//     [data-tab="slug"]                  onglet (lien ou bouton). La valeur est facultative.
//     [data-tab-panel="slug"]            panneau (ou [data-mission-panel="slug"])
// Appariement onglet / panneau : par valeur (data-tab, sinon data-mission) quand
// elle existe des deux côtés, sinon par ordre d'apparition. Les onglets et les
// panneaux peuvent venir de deux listes CMS différentes.
//
// ÉTAT : .is-active sur l'onglet, le panneau et leurs enfants (combos Webflow
// .xxx-tab.is-active, .xxx-panel.is-active, .xxx-tab-dot.is-active…).
// Le premier onglet est ouvert au chargement (ou celui qui a déjà .is-active).
//
// OPTIONS :
//   data-tabs-mobile="accordion"   sous 992 px, un clic sur l'onglet ouvert le referme.
//   data-tabs-mobile="slider"      sous 992 px, plus d'onglets : tous les panneaux deviennent
//                                  des cartes qui défilent au doigt (scroll-snap), comme les
//                                  sliders du site (glisser à la souris compris), avec compteur « 01 / 09 » et barre de
//                                  progression (classes slider-count / slider-bar du design
//                                  system). Le bloc va jusqu'aux bords de l'écran et la rangée
//                                  jusqu'aux bords du bloc (coupée net à son bord). Chaque
//                                  panneau doit être dans le même item de liste que son
//                                  onglet. Texte riche du panneau limité à 4 lignes (« … »),
//                                  bande de logos ([data-marquee]) masquée. La carte entière
//                                  est cliquable : le 1er lien du panneau (ex. « Découvrir le
//                                  secteur ») la recouvre, son bouton n'est plus affiché.
//                                  Styles : _tabs.scss.
//   data-tabs-mobile="select"      la barre d'onglets devient un menu déroulant (bouton qui
//                                  affiche l'onglet actif + chevron, liste qui se déplie,
//                                  comme le sommaire des pages légales en mobile) : sous
//                                  768 px, et au-delà dès que les onglets ne tiennent plus
//                                  sur une ligne. Comportement par défaut des barres avec
//                                  data-tabs-indicator (sans autre data-tabs-mobile).
//                                  Libellé lu : aria-label de la liste d'onglets + onglet actif.
//                                  ÉTAT : .tabs-select (créé par le JS) autour de la barre,
//                                  .is-select quand le mode est actif, .is-open déplié.
//                                  Styles : _tabs.scss.
//   data-tabs-indicator            le fond de l'onglet actif devient une pastille qui glisse
//                                  jusqu'au nouvel onglet (sélecteur en pastilles des bureaux).
//                                  Couleur et arrondi repris de l'onglet actif Webflow.
//                                  Styles : _tabs.scss.
//   data-tabs-indicator="line"     variante soulignée : la bordure basse de l'onglet actif
//                                  devient une ligne qui glisse (onglets du template Secteur).
//   data-tabs-swap                 changement de panneau animé comme le méga-menu (panneaux
//                                  superposés, ex. sélecteur de /secteurs) : dans le cadre
//                                  [data-tab-media] du panneau, l'ancienne image sort d'un côté
//                                  pendant que la nouvelle entre de l'autre ; le reste du
//                                  panneau monte en fondu. Onglet plus haut : sens inverse.
//                                  Pas en mode accordéon mobile ni si mouvement réduit.
//                                  Styles : _tabs.scss.

import { setState, ensureId } from "../utils/state.js";
import { BREAKPOINTS, maxWidthQuery } from "../utils/env.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { setupMouseDrag } from "./slider.js";
import { t } from "../utils/i18n.js";

const PANEL_SELECTOR = "[data-tab-panel], [data-mission-panel]";
const SWAP_MS = 520; // durée du glissement de l'image (0.5s dans _tabs.scss)

// Item de liste CMS qui enveloppe le panneau (l'attribut est souvent posé sur son
// enfant) : il reçoit aussi l'état, pour les combos .xxx-panel.is-active.
function cmsItemOf(panel) {
  const item = panel && panel.parentElement;
  return item && item.classList.contains("w-dyn-item") && item.children.length === 1 ? item : null;
}

// Valeur d'appariement d'un onglet ou d'un panneau ("" si aucune).
function keyOf(el) {
  return (
    el.getAttribute("data-tab") ||
    el.getAttribute("data-tab-panel") ||
    el.getAttribute("data-mission-panel") ||
    el.getAttribute("data-mission") ||
    ""
  );
}

// Plus proche parent commun des onglets (la liste qui les aligne).
function commonParent(tabs) {
  let parent = tabs[0].parentElement;
  while (parent && !tabs.every((tab) => parent.contains(tab))) parent = parent.parentElement;
  return parent;
}

// Copie figée des styles utiles (getComputedStyle est « vivant »).
function pick(cs) {
  return {
    backgroundColor: cs.backgroundColor,
    borderRadius: cs.borderRadius,
    borderBottomWidth: cs.borderBottomWidth,
    borderBottomColor: cs.borderBottomColor,
  };
}

// Pastille glissante sous l'onglet actif. Renvoie la fonction qui la place.
function createIndicator(wrap, tabs, startIndex) {
  const track = commonParent(tabs);
  const model = tabs[startIndex] || tabs[0];
  if (!track || !model) return null;

  // Couleur et arrondi de l'onglet actif, lus avant de neutraliser son fond.
  // Transition coupée le temps de la lecture : sinon on lit la couleur de départ
  // (transparente) de la transition Webflow qui vient de démarrer.
  const savedTransition = model.style.transition;
  model.style.transition = "none";
  const style = pick(getComputedStyle(model));
  model.style.transition = savedTransition;
  const line = wrap.getAttribute("data-tabs-indicator") === "line";
  const indicator = document.createElement("span");
  indicator.className = line ? "tabs-indicator is-line" : "tabs-indicator";
  indicator.setAttribute("aria-hidden", "true");
  // Ligne : épaisseur et couleur de la bordure basse active ; la bordure des onglets
  // garde la couleur « au repos » d'un onglet inactif (variable lue par _tabs.scss).
  const lineWidth = line ? parseFloat(style.borderBottomWidth) || 1 : 0;
  if (line) {
    indicator.style.backgroundColor = style.borderBottomColor;
    const rest = tabs.find((tab) => tab !== model);
    if (rest) track.style.setProperty("--tabs-line-rest", getComputedStyle(rest).borderBottomColor);
  } else {
    indicator.style.backgroundColor = style.backgroundColor;
    indicator.style.borderRadius = style.borderRadius;
  }
  track.classList.add("has-tabs-indicator");
  track.prepend(indicator);
  wrap.classList.add("has-tabs-indicator");

  let index = startIndex;
  function place(i = index) {
    index = i;
    const tab = tabs[i];
    indicator.classList.toggle("is-hidden", !tab);
    if (!tab) return;
    const box = track.getBoundingClientRect();
    const r = tab.getBoundingClientRect();
    const x = r.left - box.left - track.clientLeft + track.scrollLeft;
    const y = r.top - box.top - track.clientTop + track.scrollTop;
    const h = line ? lineWidth : r.height;
    indicator.style.width = `${r.width}px`;
    indicator.style.height = `${h}px`;
    indicator.style.transform = `translate(${x}px, ${y + r.height - h}px)`;
  }

  // Première position sans glissement, puis transition activée.
  place();
  requestAnimationFrame(() => {
    if (!prefersReducedMotion()) indicator.classList.add("is-ready");
  });
  // Largeurs qui changent (police chargée, redimensionnement) : on se recale.
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(() => place());
    ro.observe(track);
    tabs.forEach((tab) => ro.observe(tab));
  }
  return place;
}

const pad = (n) => String(n).padStart(2, "0");

// Mode slider mobile (data-tabs-mobile="slider") : les items de la liste d'onglets
// deviennent des cartes qui défilent, chacune montre son panneau.
function setupMobileSlider(wrap, pairs, mq) {
  const scroller = commonParent(pairs.map(({ tab }) => tab));
  const panels = pairs.map(({ panel }) => panel).filter(Boolean);
  if (!scroller || !panels.length) return;
  const slides = [...scroller.children].filter((el) => el.querySelector(PANEL_SELECTOR));
  if (!slides.length) return;

  // Carte entière cliquable : le 1er vrai lien du panneau la recouvre (styles sous
  // .is-tabs-slider) ; son libellé reprend le nom du secteur pour les lecteurs d'écran.
  slides.forEach((slide) => {
    const panel = slide.querySelector(PANEL_SELECTOR);
    const link = [...panel.querySelectorAll("a[href]")].find((a) => !a.getAttribute("href").startsWith("#"));
    if (!link) return;
    slide.classList.add("has-card-link");
    link.classList.add("is-card-link");
    if (link.parentElement !== panel && link.parentElement.children.length === 1) {
      link.parentElement.classList.add("is-card-link-wrap");
    }
    const heading = panel.querySelector("h2, h3, h4, h5");
    const tab = slide.querySelector("[data-tab]");
    const name = labelOf(heading || tab || panel);
    const text = labelOf(link);
    if (name && !link.hasAttribute("aria-label")) link.setAttribute("aria-label", text ? `${text} : ${name}` : name);
  });

  // Compteur et barre (décoratifs : les cartes se lisent directement).
  const controls = document.createElement("div");
  controls.className = "tabs-slider-controls";
  controls.setAttribute("aria-hidden", "true");
  const count = document.createElement("p");
  count.className = "slider-count";
  const bar = document.createElement("div");
  bar.className = "slider-bar";
  const fill = document.createElement("div");
  fill.className = "slider-bar-fill";
  bar.appendChild(fill);
  controls.append(count, bar);
  scroller.after(controls);

  const update = () => {
    const step = slides[1] ? slides[1].offsetLeft - slides[0].offsetLeft : scroller.clientWidth;
    const atEnd = scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2;
    const i = atEnd ? slides.length - 1 : Math.min(slides.length - 1, Math.max(0, Math.round(scroller.scrollLeft / (step || 1))));
    count.textContent = `${pad(i + 1)} / ${pad(slides.length)}`;
    fill.style.width = `${((i + 1) / slides.length) * 100}%`;
  };
  let frame = 0;
  scroller.addEventListener(
    "scroll",
    () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    },
    { passive: true }
  );

  // Affichage des panneaux : celui du panneau ouvert (style Webflow), pour tous.
  let display = "";
  const apply = () => {
    const on = mq.matches;
    if (on && !display) {
      const open = panels.find((p) => p.classList.contains("is-active")) || panels[0];
      display = getComputedStyle(open).display;
      if (display === "none") display = "block";
    }
    wrap.classList.toggle("is-tabs-slider", on);
    scroller.classList.toggle("tabs-slider-track", on);
    panels.forEach((p) => {
      p.style.display = on ? display : "";
    });
    if (on) {
      measure();
      update();
    }
  };
  // La rangée déborde jusqu'aux bords du bloc (qui va lui-même aux bords de l'écran) :
  // retrait mesuré entre le bloc et la rangée, repris en marge négative et en padding.
  const measure = () => {
    if (!wrap.classList.contains("is-tabs-slider")) return;
    const card = wrap.getBoundingClientRect();
    const box = scroller.getBoundingClientRect();
    const margin = parseFloat(getComputedStyle(scroller).marginLeft) || 0;
    const bleed = Math.max(0, Math.round(box.left - margin - card.left));
    wrap.style.setProperty("--tabs-slider-bleed", `${bleed}px`);
  };
  mq.addEventListener("change", apply);
  if ("ResizeObserver" in window) new ResizeObserver(measure).observe(wrap);
  // Glisser à la souris, comme les autres sliders du site (au doigt : défilement natif).
  setupMouseDrag(wrap, scroller, () => slides, () => wrap.classList.contains("is-tabs-slider"));
  apply();
}

// Texte d'un onglet sur une ligne (espaces du HTML resserrés).
const labelOf = (el) => (el.textContent || "").replace(/\s+/g, " ").trim();

const CHEVRON =
  '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Mode sélecteur (barre d'onglets → menu déroulant, comme le sommaire des pages
// légales en mobile). La barre est enveloppée dans .tabs-select (display: contents
// tant que le mode est coupé : rien ne change à la mise en page). Le mode s'active
// en mobile, ou dès que les onglets ne tiennent plus sur une ligne.
// Renvoie { update(index) } pour suivre l'onglet actif.
function setupSelect(wrap, pairs, onBar) {
  const tabs = pairs.map(({ tab }) => tab);
  const list = commonParent(tabs);
  if (!list || list === wrap) return null;

  // Bloc de la barre : on remonte tant que le parent ne contient pas de panneau.
  let box = list;
  while (box.parentElement && box.parentElement !== wrap && !box.parentElement.querySelector(PANEL_SELECTOR)) {
    box = box.parentElement;
  }
  if (box.querySelector(PANEL_SELECTOR)) return null;

  // Éléments entre le bloc et les onglets (listes CMS, items) : remis en colonne.
  const parts = new Set();
  tabs.forEach((tab) => {
    for (let el = tab.parentElement; el && el !== box; el = el.parentElement) parts.add(el);
  });
  parts.add(list);
  parts.forEach((el) => el.classList.add("tabs-select-part"));
  box.classList.add("tabs-select-box");
  ensureId(box, "tabs-select");

  // Nom de la liste (aria-label posé dans Webflow), sinon texte générique.
  let named = list;
  while (named && named !== box && !named.hasAttribute("aria-label")) named = named.parentElement;
  const listName = named?.getAttribute("aria-label") || t("tabs.select");

  const shell = document.createElement("div");
  shell.className = "tabs-select";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "tabs-select-toggle";
  toggle.setAttribute("aria-controls", box.id);
  toggle.setAttribute("aria-expanded", "false");
  const text = document.createElement("span");
  text.className = "tabs-select-label";
  const chevron = document.createElement("span");
  chevron.className = "tabs-select-chevron";
  chevron.innerHTML = CHEVRON;
  toggle.append(text, chevron);
  box.before(shell);
  shell.append(toggle, box);

  let open = false;
  function setOpen(on) {
    open = on && shell.classList.contains("is-select");
    shell.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  }

  function update(index) {
    const tab = tabs[index];
    const label = tab ? labelOf(tab) : "";
    text.textContent = label;
    toggle.setAttribute("aria-label", label ? `${listName} : ${label}` : listName);
  }

  // Ouverture au clavier (Entrée / Espace) : le focus va sur l'onglet actif.
  toggle.addEventListener("click", (e) => {
    setOpen(!open);
    if (open && e.detail === 0) (tabs.find((tab) => tab.classList.contains("is-active")) || tabs[0]).focus();
  });

  // Choix d'un onglet (tabs.js l'active avant) : on referme, le focus revient au bouton.
  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      if (!shell.classList.contains("is-select")) return;
      setOpen(false);
      toggle.focus();
    })
  );

  shell.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !open) return;
    setOpen(false);
    toggle.focus();
  });

  document.addEventListener("pointerdown", (e) => {
    if (open && !shell.contains(e.target)) setOpen(false);
  });

  // Les onglets tiennent-ils sur une ligne ? Mesuré sur la barre normale, onglets
  // sans retour à la ligne ni rétrécissement (.is-measuring dans _tabs.scss).
  const mobile = maxWidthQuery(BREAKPOINTS.mobile);
  function overflows() {
    const was = shell.classList.contains("is-select");
    shell.classList.remove("is-select");
    shell.classList.add("is-measuring");
    const tops = tabs.map((tab) => tab.getBoundingClientRect().top);
    const wraps = tops.some((top) => Math.abs(top - tops[0]) > 2);
    const tooWide = [box, ...parts].some((el) => el.scrollWidth > el.clientWidth + 1);
    shell.classList.remove("is-measuring");
    shell.classList.toggle("is-select", was);
    return wraps || tooWide;
  }

  function apply() {
    const on = mobile.matches || overflows();
    const was = shell.classList.contains("is-select");
    shell.classList.toggle("is-select", on);
    if (!on) setOpen(false);
    if (was && !on) onBar?.(); // retour en barre : on recale l'indicateur
  }

  let lastWidth = 0;
  if ("ResizeObserver" in window) {
    new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      if (width === lastWidth) return; // seule la largeur compte
      lastWidth = width;
      apply();
    }).observe(wrap);
  }
  mobile.addEventListener("change", apply);
  document.fonts?.ready.then(apply); // largeurs justes une fois la police chargée
  apply();
  return { update };
}

// Éléments qui appartiennent à ce conteneur (pas à un [data-tabs] imbriqué).
function own(wrap, selector) {
  return [...wrap.querySelectorAll(selector)].filter((el) => el.closest("[data-tabs]") === wrap);
}

function setupTabs(wrap) {
  const tabs = own(wrap, "[data-tab]");
  const panels = own(wrap, PANEL_SELECTOR);
  if (!tabs.length || !panels.length) return;

  const pairs = tabs.map((tab, i) => {
    const key = keyOf(tab);
    const panel = (key && panels.find((p) => keyOf(p) === key)) || panels[i] || null;
    return { tab, panel };
  });

  const accordion = wrap.getAttribute("data-tabs-mobile") === "accordion";
  const mobile = maxWidthQuery(BREAKPOINTS.tablet - 1);
  let current = -1;
  let placeIndicator = null;
  let select = null;
  const swap = wrap.hasAttribute("data-tabs-swap");
  let swapTimer = null;
  let swapToken = 0;

  // Fin d'un changement animé : classes retirées, l'ancien panneau se masque.
  function endSwap() {
    clearTimeout(swapTimer);
    swapToken += 1;
    wrap.classList.remove("is-back");
    pairs.forEach(({ panel }) => {
      if (!panel) return;
      panel.classList.remove("is-tab-swap", "is-tab-leaving", "is-tab-wait");
      if (!wrap.classList.contains("is-tabs-slider")) panel.style.display = "";
    });
  }

  // Changement animé : l'ancien panneau reste affiché dessous le temps du glissement.
  // Si la nouvelle image n'est pas encore chargée, rien ne bouge (nouveau panneau caché,
  // .is-tab-wait) jusqu'à ce qu'elle soit prête (1,2 s au plus) : jamais de cadre vide.
  function animateSwap(prev, next, back, display) {
    prev.style.display = display; // sinon masqué tout de suite par le style Webflow
    wrap.classList.toggle("is-back", back);
    const token = swapToken;
    const start = () => {
      if (token !== swapToken) return; // un autre changement a eu lieu entre-temps
      next.classList.remove("is-tab-wait");
      prev.classList.add("is-tab-leaving");
      next.classList.add("is-tab-swap");
      swapTimer = setTimeout(() => {
        if (token === swapToken) endSwap();
      }, SWAP_MS);
    };
    const img = next.querySelector("[data-tab-media] img");
    if (!img || img.complete) {
      start();
      return;
    }
    next.classList.add("is-tab-wait");
    const ready = img.decode ? img.decode().catch(() => {}) : Promise.resolve();
    Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 1200))]).then(start);
  }

  function activate(index, { focus = false, animate = true } = {}) {
    const prev = current >= 0 ? pairs[current].panel : null;
    const next = index >= 0 ? pairs[index].panel : null;
    const back = index < current;
    const canSwap =
      swap && animate && prev && next && prev !== next && !mobile.matches && !prefersReducedMotion();
    if (swap) endSwap();
    const display = canSwap ? getComputedStyle(prev).display : "";
    current = index;
    pairs.forEach(({ tab, panel }, i) => {
      const on = i === index;
      setState(tab, "is-active", on);
      setState(panel, "is-active", on);
      const item = cmsItemOf(panel);
      if (item) item.classList.toggle("is-active", on);
      if (tab.getAttribute("role") === "tab") {
        tab.setAttribute("aria-selected", String(on));
        tab.setAttribute("tabindex", on || (index === -1 && i === 0) ? "0" : "-1");
      } else {
        tab.setAttribute("aria-expanded", String(on));
      }
    });
    if (focus && index >= 0) pairs[index].tab.focus();
    placeIndicator?.(index);
    select?.update(index);
    if (canSwap) animateSwap(prev, next, back, display);
  }

  pairs.forEach(({ tab }, i) => {
    tab.addEventListener("click", (e) => {
      e.preventDefault();
      if (accordion && mobile.matches && current === i) activate(-1);
      else activate(i);
    });

    tab.addEventListener("keydown", (e) => {
      const last = pairs.length - 1;
      let next = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") next = i === last ? 0 : i + 1;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = i === 0 ? last : i - 1;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = last;
      else if ((e.key === " " || e.key === "Spacebar") && tab.tagName !== "BUTTON") {
        e.preventDefault();
        tab.click();
        return;
      }
      if (next === null || tab.getAttribute("role") !== "tab") return;
      e.preventDefault();
      activate(next, { focus: true });
    });
  });

  // Images des panneaux préchargées à l'approche du bloc : un panneau masqué ne charge
  // pas son image (chargement différé), elle arriverait grise pendant le glissement.
  if (swap) {
    const preload = () =>
      wrap.querySelectorAll("[data-tab-media] img").forEach((img) => {
        img.loading = "eager";
        img.decode?.().catch(() => {});
      });
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          io.disconnect();
          preload();
        },
        { rootMargin: "600px" }
      );
      io.observe(wrap);
    } else preload();
  }

  const preset = pairs.findIndex(({ tab }) => tab.classList.contains("is-active"));
  activate(preset >= 0 ? preset : 0, { animate: false });
  if (wrap.hasAttribute("data-tabs-indicator")) placeIndicator = createIndicator(wrap, tabs, current);
  // Sélecteur : barres à indicateur sans option mobile, ou option explicite.
  const mobileMode = wrap.getAttribute("data-tabs-mobile");
  if (mobileMode === "select" || (!mobileMode && wrap.hasAttribute("data-tabs-indicator"))) {
    select = setupSelect(wrap, pairs, () => placeIndicator?.());
    select?.update(current);
  }
  if (wrap.getAttribute("data-tabs-mobile") === "slider") setupMobileSlider(wrap, pairs, mobile);
}

export function initTabs(root = document) {
  root.querySelectorAll("[data-tabs]").forEach(setupTabs);
}
