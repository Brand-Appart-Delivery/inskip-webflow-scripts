// src/components/toc.js — sommaires (pages légales, article de ressource, étude de cas).
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-toc] ou [data-res-toc]                 bloc sommaire
//     [data-toc-toggle] / [data-res-toc-toggle]  bouton « Sommaire » (mobile)
//     [data-toc-list] / [data-res-toc-list]      liste des liens
//       [data-toc-link] ou a[href^="#"]          lien vers une section
//     [data-toc-chevron]                         chevron du bouton (facultatif)
// Article : si [data-res-toc-list] n'a pas de liens, ils sont générés depuis les
// titres h2 du corps [data-res-body] (un id est ajouté à chaque h2). Sans h2, le
// bloc sommaire est masqué (.is-hidden).
// Les intitulés générés sont limités à 2 lignes, terminés par « … »
// (OPTION : data-res-toc-lines="3" sur le bloc sommaire pour en garder plus).
// ÉTAT : .is-active sur le lien de la section visible, .is-open sur la liste
// (et le chevron) quand le sommaire mobile est déplié.

import { setState, slugify, asButton } from "../utils/state.js";

const LINK_SELECTOR = "[data-toc-link], a[href^='#']";

// Génère les liens du sommaire d'un article depuis ses h2.
function buildArticleLinks(toc, list) {
  const existing = [...list.querySelectorAll(LINK_SELECTOR)];
  if (existing.some((a) => (a.getAttribute("href") || "").length > 1)) return;
  existing.forEach((a) => a.remove()); // liens d'exemple posés dans Webflow
  const body = document.querySelector("[data-res-body]");
  const headings = body ? [...body.querySelectorAll("h2")] : [];
  if (!headings.length) {
    toc.classList.add("is-hidden");
    return;
  }
  headings.forEach((h, i) => {
    if (!h.id) h.id = slugify(h.textContent) || `section-${i + 1}`;
    const a = document.createElement("a");
    a.href = `#${h.id}`;
    a.className = "res-t-toc-link";
    a.setAttribute("data-toc-link", "");
    // Texte dans un span : la limite de lignes y est posée (sur le lien,
    // la ligne coupée resterait visible dans son padding).
    const label = document.createElement("span");
    label.setAttribute("data-line-clamp", toc.getAttribute("data-res-toc-lines") || "2");
    label.textContent = h.textContent.trim();
    a.title = label.textContent; // titre complet au survol
    a.appendChild(label);
    list.appendChild(a);
  });
}

function setupToc(toc) {
  const list = toc.querySelector("[data-toc-list], [data-res-toc-list]");
  const toggle = toc.querySelector("[data-toc-toggle], [data-res-toc-toggle]");
  const chevron = toc.querySelector("[data-toc-chevron]");
  if (toc.hasAttribute("data-res-toc") && list) buildArticleLinks(toc, list);

  // Dépliage mobile
  if (toggle && list) {
    const setOpen = (open) => {
      setState(list, "is-open", open);
      if (chevron) setState(chevron, "is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
    };
    setOpen(false);
    asButton(toggle, () => setOpen(!list.classList.contains("is-open")));
    list.addEventListener("click", (e) => {
      if (e.target.closest("a")) setOpen(false);
    });
  }

  // Lien actif selon la section lue : la dernière dont le haut a passé le tiers
  // haut de l'écran ; tout en bas de page, la dernière section. Le bouton
  // « Sommaire » (lien #liste) n'est pas une entrée du sommaire.
  const links = [...(list || toc).querySelectorAll(LINK_SELECTOR)].filter(
    (l) => !l.matches("[data-toc-toggle], [data-res-toc-toggle]"),
  );
  const targets = links
    .map((link) => {
      const id = decodeURIComponent((link.getAttribute("href") || "").slice(1));
      return { link, target: id ? document.getElementById(id) : null };
    })
    .filter((e) => e.target);
  if (!targets.length) return;

  const setActive = (entry) =>
    links.forEach((l) => {
      const on = l === entry.link;
      l.classList.toggle("is-active", on);
      if (on) l.setAttribute("aria-current", "true");
      else l.removeAttribute("aria-current");
    });

  const update = () => {
    // Sections masquées (bloc vide d'une étude de cas…) ignorées : leur haut vaut 0,
    // elles passeraient toujours pour « lues » et prendraient l'état actif.
    const shown = targets.filter((t) => t.target.getClientRects().length && !t.link.hidden);
    if (!shown.length) return;
    const line = window.innerHeight * 0.33;
    let current = shown[0];
    shown.forEach((t) => {
      if (t.target.getBoundingClientRect().top <= line) current = t;
    });
    const root = document.documentElement;
    if (window.scrollY + window.innerHeight >= root.scrollHeight - 4) current = shown[shown.length - 1];
    setActive(current);
  };

  // Clic sur un lien : actif tout de suite, sans passer par les sections
  // traversées pendant le défilement ; le suivi reprend à l'arrêt du scroll.
  let locked = false;
  let idle = 0;
  let ticking = false;
  targets.forEach((entry) =>
    entry.link.addEventListener("click", () => {
      setActive(entry);
      locked = true;
      clearTimeout(idle);
      idle = setTimeout(() => (locked = false), 1200);
    }),
  );
  window.addEventListener(
    "scroll",
    () => {
      if (locked) {
        clearTimeout(idle);
        idle = setTimeout(() => (locked = false), 150);
        return;
      }
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        update();
      });
    },
    { passive: true },
  );
  update();
}

export function initTocs(root = document) {
  root.querySelectorAll("[data-toc], [data-res-toc]").forEach(setupToc);
}
