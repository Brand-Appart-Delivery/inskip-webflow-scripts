// src/components/member-panel.js — fiche d'un membre dans un panneau latéral (page Équipe).
//
// STRUCTURE (attributs à poser dans Webflow, dans chaque élément de la liste CMS Membres) :
//   [data-equipe-member]            carte d'un membre (lien)
//     data-equipe-slug="<slug>"     slug de la fiche (lié au champ Slug)
//     img                           portrait (repli si pas de visuel)
//     h3 / [data-equipe-name]       nom ; [data-equipe-role] ou p suivant = rôle
//   [data-equipe-data]              bloc masqué, frère de la carte, avec la fiche :
//     img[data-equipe-visuel]       visuel large du haut de la fiche (champ « Visuel fiche »)
//     [data-equipe-bio]             texte riche : « Expertise », « Expérience passée »…
//                                   (paragraphe en gras seul = titre de rubrique)
//     a[data-equipe-linkedin]       lien LinkedIn
//     [data-equipe-tag]             pastilles d'expertise (liste imbriquée « Expertises »)
// Les pages membres ne sont pas publiées : tout est lu sur la page Équipe.
// Ailleurs (bureaux, articles), member-link.js prépare les blocs puis appelle ce module.
// Le panneau est créé par le script (styles : _member-panel.scss).
// ÉTAT : .is-open sur [data-member-panel] ; html.is-member-open pendant l'ouverture ;
// .has-visual sur le panneau quand le visuel large est affiché.
// L'adresse prend ?membre=<slug> : une fiche s'ouvre directement depuis un lien.
// Défilement fluide (Lenis) dans le panneau si le site utilise Lenis.

import { t } from "../utils/i18n.js";
import { getLenis } from "../core/core.js";
import { prefersReducedMotion } from "../utils/motion.js";

const PARAM = "membre";
const FOCUSABLE = "a[href], button:not([disabled]), [tabindex]:not([tabindex='-1'])";

// Logo LinkedIn plein (Bootstrap Icons, MIT), tracé sur 16 × 16.
const LINKEDIN_D =
  "M0 1.146C0 .513.526 0 1.175 0h13.65C15.474 0 16 .513 16 1.146v13.708c0 .633-.526 1.146-1.175 1.146H1.175C.526 16 0 15.487 0 14.854zm4.943 12.248V6.169H2.542v7.225zm-1.2-8.212c.837 0 1.358-.554 1.358-1.248-.015-.709-.52-1.248-1.342-1.248S2.4 3.226 2.4 3.934c0 .694.521 1.248 1.327 1.248zm4.908 8.212V9.359c0-.216.016-.432.08-.586.173-.431.568-.878 1.232-.878.869 0 1.216.662 1.216 1.634v3.865h2.401V9.25c0-2.22-1.184-3.252-2.764-3.252-1.274 0-1.845.7-2.165 1.193v.025h-.016l.016-.025V6.169h-2.4c.03.678 0 7.225 0 7.225z";

const ICONS = {
  close: '<path d="M3 3L13 13M13 3L3 13"/>',
  prev: '<path d="M15 8H1M6 13L1 8L6 3"/>',
  next: '<path d="M1 8H15M10 13L15 8L10 3"/>',
  // Logo plein (pas de trait), même tracé que l'icône LinkedIn du footer.
  linkedin: `<path fill="currentColor" stroke="none" fill-rule="evenodd" transform="translate(1.5 1.5) scale(0.8125)" d="${LINKEDIN_D}"/>`,
};
const icon = (name) =>
  `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="0.75" stroke-linecap="round" aria-hidden="true">${ICONS[name]}</svg>`;

// « Camille Huyghues Despointes » -> « Camille H. » (boutons précédent / suivant).
const shortName = (name) => {
  const [first, ...rest] = name.split(" ");
  return rest.length ? `${first} ${rest[0].charAt(0).toUpperCase()}.` : first;
};

const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");

// ---------- Données ----------

function cardData(card) {
  const name = card.querySelector("[data-equipe-name], h3, h2, h4");
  const role = card.querySelector("[data-equipe-role]") || name?.nextElementSibling;
  const img = card.querySelector("img");
  return {
    slug: card.getAttribute("data-equipe-slug") || "",
    name: text(name),
    // Rôle recopié de la page Équipe (member-link.js), sinon celui de la carte.
    role: card.getAttribute("data-equipe-role-text") || text(role),
    photo: img?.currentSrc || img?.src || "",
  };
}

// Fiche complète lue dans le bloc masqué [data-equipe-data] de la carte.
function memberData(card) {
  const data = card.parentElement?.querySelector("[data-equipe-data]");
  const visuel = data?.querySelector("img[data-equipe-visuel]");
  const linkedin = data?.querySelector("[data-equipe-linkedin]")?.getAttribute("href") || "";
  return {
    visual: visuel && !visuel.classList.contains("w-dyn-bind-empty") ? visuel.getAttribute("src") || "" : "",
    tags: [...(data?.querySelectorAll("[data-equipe-tag]") || [])].map(text).filter(Boolean),
    sections: bioSections(data?.querySelector("[data-equipe-bio]")),
    linkedin: linkedin && linkedin !== "#" ? linkedin : "",
  };
}

// Texte riche -> rubriques { title, nodes } : un paragraphe entièrement en gras
// ouvre une rubrique, les éléments suivants en sont le contenu.
function bioSections(rich) {
  if (!rich) return [];
  const sections = [];
  let current = null;
  [...rich.children].forEach((el) => {
    const strong = el.tagName === "P" && el.children.length === 1 && el.firstElementChild.tagName === "STRONG";
    if (strong && text(el) === text(el.firstElementChild)) {
      current = { title: text(el), nodes: [] };
      sections.push(current);
      return;
    }
    if (!text(el)) return;
    if (!current) {
      current = { title: "", nodes: [] };
      sections.push(current);
    }
    current.nodes.push(el.cloneNode(true));
  });
  return sections.filter((s) => s.nodes.length);
}

// ---------- Panneau ----------

function buildPanel() {
  const panel = document.createElement("div");
  panel.className = "member-panel";
  panel.setAttribute("data-member-panel", "");
  panel.hidden = true;
  panel.innerHTML = `
    <div class="member-panel-scrim" data-member-close></div>
    <div class="member-panel-dialog" role="dialog" aria-modal="true" aria-labelledby="member-panel-name" tabindex="-1">
      <button type="button" class="member-panel-close" data-member-close aria-label="${t("member.close")}">${icon("close")}</button>
      <div class="member-panel-scroll" data-lenis-prevent>
        <div class="member-panel-head">
          <img class="member-panel-photo" alt="" />
          <div class="member-panel-id">
            <p class="member-panel-role"></p>
            <h2 class="member-panel-name" id="member-panel-name"></h2>
          </div>
        </div>
        <div class="member-panel-body">
          <div class="member-panel-tags"></div>
          <div class="member-panel-sections" aria-live="polite"></div>
        </div>
      </div>
      <div class="member-panel-bar" aria-hidden="true"><span class="member-panel-thumb"></span></div>
      <div class="member-panel-foot">
        <button type="button" class="member-panel-nav" data-member-prev>${icon("prev")}<span></span></button>
        <a class="member-panel-linkedin" target="_blank" rel="noopener">${icon("linkedin")}</a>
        <button type="button" class="member-panel-nav" data-member-next><span></span>${icon("next")}</button>
      </div>
    </div>`;
  document.body.appendChild(panel);
  return panel;
}

export function initMemberPanel(root = document) {
  const cards = () => [...root.querySelectorAll("[data-equipe-member][data-equipe-slug]")].filter((c) => c.getAttribute("data-equipe-slug"));
  if (!cards().length) return;

  // Les cartes ne mènent à aucune page : bouton qui ouvre le panneau.
  cards().forEach((card) => {
    card.setAttribute("role", "button");
    card.setAttribute("aria-haspopup", "dialog");
  });

  const panel = buildPanel();
  const dialog = panel.querySelector('[role="dialog"]');
  const el = {
    photo: panel.querySelector(".member-panel-photo"),
    role: panel.querySelector(".member-panel-role"),
    name: panel.querySelector(".member-panel-name"),
    tags: panel.querySelector(".member-panel-tags"),
    sections: panel.querySelector(".member-panel-sections"),
    // Zone qui défile : en-tête (portrait, nom) + contenu ; fermer et pied restent fixes.
    body: panel.querySelector(".member-panel-scroll"),
    linkedin: panel.querySelector(".member-panel-linkedin"),
    prev: panel.querySelector("[data-member-prev]"),
    next: panel.querySelector("[data-member-next]"),
    bar: panel.querySelector(".member-panel-bar"),
    thumb: panel.querySelector(".member-panel-thumb"),
  };

  let current = null; // carte affichée
  let opener = null; // élément à refocaliser à la fermeture
  let closeTimer = null;

  // Défilement fluide dans le panneau : un second Lenis, propre à la zone qui défile,
  // seulement si le site utilise déjà Lenis (le Lenis de la page est arrêté pendant
  // l'ouverture). Il tourne image par image tant que le panneau est ouvert.
  let panelLenis = null;
  let lenisFrame = 0;

  function startPanelLenis() {
    if (!getLenis() || typeof window.Lenis === "undefined" || prefersReducedMotion()) return;
    if (!panelLenis) {
      panelLenis = new window.Lenis({
        wrapper: el.body,
        content: el.body.querySelector(".member-panel-body"),
        lerp: 0.09,
        smoothWheel: true,
      });
    }
    panelLenis.resize();
    cancelAnimationFrame(lenisFrame);
    const loop = (time) => {
      panelLenis.raf(time);
      lenisFrame = requestAnimationFrame(loop);
    };
    lenisFrame = requestAnimationFrame(loop);
  }

  function stopPanelLenis() {
    cancelAnimationFrame(lenisFrame);
    panelLenis?.reset();
  }

  // ---------- Barre de défilement du site (la barre native est masquée) ----------
  // Fine barre sur le bord droit de la zone qui défile ; le curseur se fait glisser.
  // ÉTAT : .is-scrollable sur la barre quand le contenu dépasse, .is-active pendant le
  // défilement, .is-dragging pendant le glisser.
  function updateBar() {
    const { scrollTop, scrollHeight, clientHeight, offsetTop } = el.body;
    const scrollable = scrollHeight > clientHeight + 1;
    el.bar.classList.toggle("is-scrollable", scrollable);
    el.bar.style.top = `${offsetTop}px`;
    el.bar.style.height = `${clientHeight}px`;
    if (!scrollable) return;
    const size = Math.max(40, (clientHeight / scrollHeight) * clientHeight);
    const top = (scrollTop / (scrollHeight - clientHeight)) * (clientHeight - size);
    el.thumb.style.height = `${size}px`;
    el.thumb.style.transform = `translateY(${top}px)`;
  }

  // La barre n'apparaît que pendant le défilement (puis s'efface 1 s après), au
  // survol de sa zone ou pendant le glisser : jamais affichée au repos.
  let barTimer = 0;
  el.body.addEventListener(
    "scroll",
    () => {
      requestAnimationFrame(updateBar);
      el.bar.classList.add("is-active");
      clearTimeout(barTimer);
      barTimer = setTimeout(() => el.bar.classList.remove("is-active"), 1000);
    },
    { passive: true },
  );
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(updateBar);
    ro.observe(el.body);
    ro.observe(el.body.querySelector(".member-panel-body"));
  }

  // Glisser le curseur (ou cliquer sur la piste) : la zone suit, sans élan.
  el.bar.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const { scrollHeight, clientHeight } = el.body;
    const size = el.thumb.offsetHeight;
    const ratio = (scrollHeight - clientHeight) / Math.max(1, clientHeight - size);
    const barTop = el.bar.getBoundingClientRect().top;
    const scrollTo = (y) => {
      el.body.scrollTop = y;
      panelLenis?.scrollTo(y, { immediate: true, force: true });
    };
    // Clic sur la piste hors du curseur : le curseur vient se centrer sous le pointeur.
    if (e.target !== el.thumb) scrollTo((e.clientY - barTop - size / 2) * ratio);
    const startY = e.clientY;
    const startScroll = el.body.scrollTop;
    el.bar.setPointerCapture(e.pointerId);
    el.bar.classList.add("is-dragging");
    const move = (ev) => scrollTo(startScroll + (ev.clientY - startY) * ratio);
    const up = () => {
      el.bar.classList.remove("is-dragging");
      el.bar.removeEventListener("pointermove", move);
      el.bar.removeEventListener("pointerup", up);
      el.bar.removeEventListener("pointercancel", up);
    };
    el.bar.addEventListener("pointermove", move);
    el.bar.addEventListener("pointerup", up);
    el.bar.addEventListener("pointercancel", up);
  });

  // Cartes visibles (filtre par bureau appliqué), dans l'ordre de la grille.
  // Une seule fois par membre (sur un bureau, la même personne est dans l'équipe et
  // dans les contacts ; dans un article, l'auteur est en haut et en bas).
  const visibleCards = () => {
    const seen = new Set();
    return cards().filter((c) => {
      const slug = c.getAttribute("data-equipe-slug");
      if (c.closest(".is-filtered-out") || seen.has(slug)) return false;
      seen.add(slug);
      return true;
    });
  };

  function setNav(button, card) {
    button.hidden = !card;
    if (!card) return;
    const { name } = cardData(card);
    button.querySelector("span").textContent = shortName(name);
    button.setAttribute("aria-label", t(button === el.prev ? "member.prev" : "member.next", { name }));
    button.onclick = () => show(card);
  }

  function renderSections(data) {
    el.tags.replaceChildren(
      ...data.tags.map((tag) => {
        const span = document.createElement("span");
        span.className = "member-panel-tag";
        span.textContent = tag;
        return span;
      }),
    );
    el.tags.hidden = !data.tags.length;
    el.sections.replaceChildren(
      ...data.sections.map((section) => {
        const block = document.createElement("section");
        block.className = "member-panel-section";
        if (section.title) {
          const title = document.createElement("h3");
          title.className = "member-panel-section-title";
          title.textContent = section.title;
          block.appendChild(title);
        }
        const content = document.createElement("div");
        content.className = "member-panel-section-text";
        content.append(...section.nodes.map((n) => n.cloneNode(true)));
        block.appendChild(content);
        return block;
      }),
    );
  }

  // Fiche suivante ou réouverture : la lecture repart du haut, sans fin d'élan.
  function scrollPanelTop() {
    el.body.scrollTop = 0;
    panelLenis?.scrollTo(0, { immediate: true, force: true });
    panelLenis?.reset();
  }

  function show(card) {
    current = card;
    const base = cardData(card);
    const data = memberData(card);
    el.name.textContent = base.name;
    el.role.textContent = base.role;
    // Visuel large de la fiche, sinon le portrait de la carte.
    el.photo.src = data.visual || base.photo;
    el.photo.alt = "";
    panel.classList.toggle("has-visual", Boolean(data.visual));
    renderSections(data);
    scrollPanelTop();
    requestAnimationFrame(updateBar);
    if (data.linkedin) {
      el.linkedin.href = data.linkedin;
      el.linkedin.setAttribute("aria-label", t("member.linkedin", { name: base.name }));
    }
    el.linkedin.hidden = !data.linkedin;

    const list = visibleCards();
    const i = list.findIndex((c) => c.getAttribute("data-equipe-slug") === base.slug);
    setNav(el.prev, i > 0 ? list[i - 1] : null);
    setNav(el.next, i >= 0 && i < list.length - 1 ? list[i + 1] : null);

    const url = new URL(window.location.href);
    url.searchParams.set(PARAM, base.slug);
    history.replaceState(history.state, "", url);
  }

  function open(card, trigger = card) {
    clearTimeout(closeTimer);
    opener = trigger;
    show(card);
    panel.hidden = false;
    // Panneau masqué pendant show() : le navigateur ignore le retour en haut, on le refait.
    scrollPanelTop();
    // Laisse le navigateur poser l'état fermé avant d'animer l'ouverture.
    requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add("is-open")));
    document.documentElement.classList.add("is-member-open");
    getLenis()?.stop();
    startPanelLenis();
    dialog.focus({ preventScroll: true });
  }

  function close() {
    if (!current) return;
    current = null;
    panel.classList.remove("is-open");
    document.documentElement.classList.remove("is-member-open");
    getLenis()?.start();
    stopPanelLenis();
    const url = new URL(window.location.href);
    url.searchParams.delete(PARAM);
    history.replaceState(history.state, "", url);
    closeTimer = setTimeout(() => (panel.hidden = true), prefersReducedMotion() ? 0 : 400);
    opener?.focus({ preventScroll: true });
  }

  // Lien propre à la carte (« Écrire », « LinkedIn ») : il garde son action.
  const innerLink = (target, card) => {
    const link = target.closest("a[href]");
    return link && link !== card && card.contains(link);
  };

  // Clic sur une carte : toujours le panneau, jamais une autre page ni un onglet.
  root.addEventListener("click", (e) => {
    const card = e.target.closest("[data-equipe-member][data-equipe-slug]");
    if (!card || innerLink(e.target, card)) return;
    e.preventDefault();
    open(card);
  });

  // Clic molette : pas d'ouverture dans un nouvel onglet.
  root.addEventListener("auxclick", (e) => {
    const card = e.target.closest("[data-equipe-member][data-equipe-slug]");
    if (card && !innerLink(e.target, card)) e.preventDefault();
  });

  // Espace sur une carte (role="button") : ouvre aussi le panneau. Entrée aussi quand
  // la carte n'est pas un lien (ligne contact, auteur d'article).
  root.addEventListener("keydown", (e) => {
    const card = e.target.closest("[data-equipe-member][data-equipe-slug]");
    if (!card || e.target !== card) return;
    if (e.key !== " " && !(e.key === "Enter" && card.tagName !== "A")) return;
    e.preventDefault();
    open(card);
  });

  panel.addEventListener("click", (e) => {
    if (e.target.closest("[data-member-close]")) close();
  });

  // Échap, flèches gauche / droite, focus gardé dans le panneau.
  document.addEventListener("keydown", (e) => {
    if (!current) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowLeft" && !el.prev.hidden && !e.target.closest("input, textarea")) {
      el.prev.click();
    } else if (e.key === "ArrowRight" && !el.next.hidden && !e.target.closest("input, textarea")) {
      el.next.click();
    } else if (e.key === "Tab") {
      const items = [...dialog.querySelectorAll(FOCUSABLE)].filter((n) => !n.closest("[hidden]"));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Lien direct : /equipe?membre=<slug>
  const initial = new URL(window.location.href).searchParams.get(PARAM);
  if (initial) {
    const card = cards().find((c) => c.getAttribute("data-equipe-slug") === initial);
    if (card) open(card, null);
  }
}
