// src/components/slider.js — sliders horizontaux (secteurs, ressources, équipe, cas liés).
//
// Défilement natif (scroll horizontal + scroll-snap) : fonctionne au doigt, au
// trackpad et au clavier ; les boutons font défiler d'une carte.
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-slider]                    conteneur
//     [data-slider-viewport]         zone qui défile (facultatif). Elle déborde toujours
//                                    jusqu'aux bords de l'écran (mesuré en JS) : l'ancien
//                                    attribut data-slider-bleed n'est plus nécessaire.
//     [data-slider-track]            rangée de cartes (facultatif : sinon la liste CMS)
//     [data-slider-prev] / [data-slider-next]   boutons
//     [data-slider-count]            compteur « 01 / 06 » (facultatif)
//     [data-slider-bar]              barre de progression ; son 1er enfant est le remplissage
//                                    (sans enfant : l'élément lui-même est le remplissage)
// La zone qui défile reçoit .is-slider (styles dans _slider.scss). Si tout tient
// à l'écran, le conteneur reçoit .is-static : boutons, compteur, barre et
// éléments [data-slider-static-hide] (ex. pied « Toute l'équipe ») sont masqués.
// Sur mobile (≤ 767 px), les boutons sont toujours masqués : on glisse au doigt.
//
// OPTION :
//   data-slider-wave   (sur [data-slider]) slider des secteurs du prototype : pas de
//                      défilement, la rangée glisse pour placer la carte courante à
//                      35 % de la largeur (20 px sur mobile), cartes en vague
//                      haut / bas / mi-hauteur, carte courante en bleu nuit.
//                      Clic (ou focus) sur une carte : elle devient courante ; balayage
//                      au doigt ; numéros « 1 » affichés « 01 ».
//                      ÉTAT : .is-track sur [data-slider] ; .is-current sur la carte
//                      courante et ses enfants.
//   data-slider-avoid  (sur un texte du slider ou de sa section, ex. l'intro) avec
//                      data-slider-wave : les cartes qui arrivent au niveau de ce
//                      texte descendent juste en dessous.

import { t } from "../utils/i18n.js";
import { setState } from "../utils/state.js";
import { prefersReducedMotion } from "../utils/motion.js";

const pad = (n) => String(n).padStart(2, "0");

// Mode piste (secteurs) : décalages verticaux de la vague (px), carte courante en
// haut puis bas, mi-hauteur ; écart entre cartes ; réglages repris du prototype.
const WAVE = [0, 72, 24];
const AVOID_GAP = 48; // px entre le texte à éviter et la carte placée dessous
const MOBILE = window.matchMedia("(max-width: 767px)");

function findScroller(slider) {
  return (
    slider.querySelector("[data-slider-viewport]") ||
    slider.querySelector("[data-slider-track]") ||
    slider.querySelector(".w-dyn-items")
  );
}

function setupSlider(slider) {
  const scroller = findScroller(slider);
  if (!scroller) return;
  // Rangée de cartes : [data-slider-track], sinon la liste CMS dans la zone qui
  // défile (si la zone est le wrapper w-dyn-list, ses cartes sont un niveau plus bas).
  const track = slider.querySelector("[data-slider-track]") || scroller.querySelector(".w-dyn-items") || scroller;
  // Cartes un niveau plus bas que la zone qui défile : le scroll-snap se cale
  // sur elles (_slider.scss), pas sur la liste entière.
  if (track !== scroller) track.classList.add("is-slider-track");
  const prev = slider.querySelector("[data-slider-prev]");
  const next = slider.querySelector("[data-slider-next]");
  const count = slider.querySelector("[data-slider-count]");
  const bar = slider.querySelector("[data-slider-bar]");
  const fill = bar && (bar.firstElementChild || bar);
  scroller.classList.add("is-slider");

  const cards = () => [...track.children].filter((el) => el.offsetParent !== null);

  // Pas d'une carte = écart entre deux cartes (largeur + gap).
  function stepSize() {
    const list = cards();
    if (list.length > 1) return list[1].offsetLeft - list[0].offsetLeft;
    return scroller.clientWidth * 0.8;
  }

  // Tout tient à l'écran ? Mesuré sur la mise en page des cartes (offsetLeft /
  // offsetWidth ignorent les transforms : un portrait zoomé pendant son entrée
  // ne doit pas faire croire à un débordement, ce que scrollWidth ferait).
  function fits() {
    const list = cards();
    if (!list.length) return true;
    const cs = getComputedStyle(scroller);
    const room = scroller.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const last = list[list.length - 1];
    return last.offsetLeft + last.offsetWidth - list[0].offsetLeft <= room + 2;
  }

  function update() {
    const max = scroller.scrollWidth - scroller.clientWidth;
    const isStatic = max <= 2 || fits();
    slider.classList.toggle("is-static", isStatic);
    const progress = isStatic ? 1 : Math.min(1, Math.max(0, scroller.scrollLeft / max));
    const total = cards().length;

    scroller.classList.toggle("is-draggable", !isStatic);
    if (prev) prev.setAttribute("aria-disabled", String(isStatic || scroller.scrollLeft <= 2));
    if (next) next.setAttribute("aria-disabled", String(isStatic || scroller.scrollLeft >= max - 2));

    // En bout de course, le compteur finit sur la dernière carte (« 05 / 05 »).
    const atEnd = !isStatic && scroller.scrollLeft >= max - 2;
    const index = atEnd ? total : Math.min(total, Math.round(scroller.scrollLeft / (stepSize() || 1)) + 1);
    if (count && total) {
      count.textContent = `${pad(isStatic ? total : index)} / ${pad(total)}`;
    }
    if (fill) {
      const visible = scroller.scrollWidth ? scroller.clientWidth / scroller.scrollWidth : 1;
      fill.style.width = `${Math.min(100, (visible + progress * (1 - visible)) * 100)}%`;
    }
  }

  function go(direction) {
    scroller.scrollBy({
      left: direction * stepSize(),
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }

  [
    [prev, -1, "slider.prev"],
    [next, 1, "slider.next"],
  ].forEach(([btn, dir, label]) => {
    if (!btn) return;
    if (!btn.getAttribute("aria-label")) btn.setAttribute("aria-label", t(label));
    if (btn.tagName !== "BUTTON") btn.setAttribute("role", "button");
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (btn.getAttribute("aria-disabled") !== "true") go(dir);
    });
  });

  setupMouseDrag(slider, scroller, cards);

  let ticking = false;
  scroller.addEventListener(
    "scroll",
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        update();
      });
    },
    { passive: true },
  );
  // Débordement jusqu'aux bords de l'écran : la zone qui défile s'étend sous les
  // marges de la page (marge négative + padding du même montant, mesurés). Seule la
  // page coupe les cartes, pas le conteneur. La 1re carte reste alignée sur le
  // contenu : les cartes se calent à --slider-inset du bord (scroll-margin dans
  // _slider.scss ; iOS ignore le scroll-padding de la zone pour le calage).
  const bleed = () => {
    const s = scroller.style;
    // Marges et padding latéraux de Webflow neutralisés le temps de mesurer : la
    // zone se place alors exactement sur la colonne du contenu.
    s.marginLeft = s.marginRight = s.paddingLeft = s.paddingRight = "0px";
    const r = scroller.getBoundingClientRect();
    const left = Math.max(0, Math.round(r.left));
    const right = Math.max(0, Math.round(document.documentElement.clientWidth - r.right));
    s.marginLeft = `${-left}px`;
    s.marginRight = `${-right}px`;
    s.paddingLeft = `${left}px`;
    s.paddingRight = `${right}px`;
    s.setProperty("--slider-inset", `${left}px`);
  };
  const onResize = () => {
    bleed();
    update();
  };
  // On observe le parent (sa largeur suit la page) : la zone qui défile change de
  // taille quand on la fait déborder, l'observer elle-même relancerait la mesure.
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(onResize);
    ro.observe(scroller.parentElement || scroller);
    // Cartes ajoutées / filtrées : la rangée change de largeur.
    if (track !== scroller) ro.observe(track);
  }
  onResize();
}

// ---------- Glisser à la souris (sliders à défilement natif) ----------
// Au doigt et au trackpad, le défilement natif suffit. À la souris : la rangée
// suit le curseur, puis se cale sur la carte la plus proche en tenant compte
// de l'élan du geste (au moins une carte si le geste est franc).
// ÉTAT : .is-draggable sur la zone qui défile (curseur main), .is-dragging pendant le geste.

const DRAG_START = 5; // px avant de considérer que c'est un glisser (sinon : clic)
const DRAG_SWIPE = 40; // px : au-delà, on avance d'au moins une carte
const DRAG_MOMENTUM = 180; // ms d'élan projetés après le relâché

// Supprime le clic qui suit un glisser (sinon le lien de la carte s'ouvre).
function blockNextClick(el) {
  const block = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  el.addEventListener("click", block, { capture: true, once: true });
  setTimeout(() => el.removeEventListener("click", block, { capture: true }), 0);
}

// enabled : glisser actif ou non à cet instant (ex. slider seulement en mobile).
export function setupMouseDrag(slider, scroller, cards, enabled = () => true) {
  scroller.querySelectorAll("a, img").forEach((el) => el.setAttribute("draggable", "false"));

  let drag = null;

  // Positions de défilement où chaque carte est calée (même règle que le scroll-snap).
  function snapPoints() {
    const box = scroller.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(scroller).scrollPaddingLeft) || 0;
    const max = scroller.scrollWidth - scroller.clientWidth;
    return cards().map((card) => {
      const left = card.getBoundingClientRect().left - box.left + scroller.scrollLeft - pad;
      return Math.max(0, Math.min(max, left));
    });
  }

  function end() {
    if (!drag) return;
    const { moving, startScroll, velocity, pointerId } = drag;
    drag = null;
    if (!moving) return;
    if (scroller.hasPointerCapture(pointerId)) scroller.releasePointerCapture(pointerId);
    blockNextClick(scroller);

    const points = snapPoints();
    const projected = scroller.scrollLeft - velocity * DRAG_MOMENTUM;
    const nearest = (x) => points.reduce((best, p) => (Math.abs(p - x) < Math.abs(best - x) ? p : best), points[0] ?? 0);
    let target = nearest(projected);
    // Geste franc mais retombé sur la carte de départ : on avance d'une carte.
    const delta = scroller.scrollLeft - startScroll;
    if (target === nearest(startScroll) && Math.abs(delta) > DRAG_SWIPE) {
      const i = points.indexOf(target) + (delta > 0 ? 1 : -1);
      target = points[Math.max(0, Math.min(points.length - 1, i))];
    }

    // Le scroll-snap reste coupé jusqu'à la fin du défilement animé.
    const done = () => {
      scroller.removeEventListener("scrollend", done);
      clearTimeout(timer);
      scroller.classList.remove("is-dragging");
    };
    const timer = setTimeout(done, 700);
    scroller.addEventListener("scrollend", done);
    scroller.scrollTo({ left: target, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  scroller.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (slider.classList.contains("is-static") || !enabled()) return;
    drag = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startScroll: scroller.scrollLeft,
      lastX: e.clientX,
      lastT: e.timeStamp,
      velocity: 0,
      moving: false,
    };
  });

  scroller.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moving) {
      if (Math.abs(dx) < DRAG_START) return;
      drag.moving = true;
      // Capture seulement une fois le glisser lancé : un simple clic garde sa cible.
      scroller.setPointerCapture(e.pointerId);
      scroller.classList.add("is-dragging");
    }
    const dt = e.timeStamp - drag.lastT;
    if (dt > 0) drag.velocity = drag.velocity * 0.6 + ((e.clientX - drag.lastX) / dt) * 0.4;
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    scroller.scrollLeft = drag.startScroll - dx;
  });

  scroller.addEventListener("pointerup", end);
  scroller.addEventListener("pointercancel", end);
  scroller.addEventListener("lostpointercapture", end);
}

// ---------- Mode piste (data-slider-wave) ----------

function setupTrack(slider) {
  const scroller = findScroller(slider);
  const track = slider.querySelector("[data-slider-track]") || scroller;
  if (!track || !track.children.length) return;
  const items = [...track.children];
  const prev = slider.querySelector("[data-slider-prev]");
  const next = slider.querySelector("[data-slider-next]");
  const count = slider.querySelector("[data-slider-count]");
  const bar = slider.querySelector("[data-slider-bar]");
  const fill = bar && (bar.firstElementChild || bar);
  let current = 0;
  let shift = 0; // décalage horizontal actuel de la rangée (px)
  let moved = false; // vrai juste après un balayage : le clic qui suit est ignoré

  slider.classList.add("is-track");
  // Pas de glisser-déposer natif des liens / images pendant un balayage.
  track.querySelectorAll("a, img").forEach((el) => el.setAttribute("draggable", "false"));

  // Numéros du CMS « 1 » → « 01 » (texte fait uniquement de chiffres).
  items.forEach((item) => {
    const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (/^\s*\d{1,2}\s*$/.test(node.textContent)) {
        node.textContent = pad(parseInt(node.textContent, 10));
        break;
      }
    }
  });

  // Texte à éviter (ex. l'intro à gauche) : une carte qui arrive au niveau de
  // ce texte descend juste en dessous, au lieu de le recouvrir.
  const avoid = slider.querySelector("[data-slider-avoid]") || slider.closest("section")?.querySelector("[data-slider-avoid]");

  // Décalage vertical (px) pour placer la carte sous le texte à éviter, 0 sinon.
  // Calculé sur la position finale de la carte (pas pendant la transition).
  function belowAvoid(item) {
    if (!avoid) return 0;
    const box = avoid.getBoundingClientRect();
    if (!box.height) return 0;
    const left = slider.getBoundingClientRect().left + base() + item.offsetLeft - items[current].offsetLeft;
    if (left > box.right + AVOID_GAP || left + item.offsetWidth < box.left) return 0;
    const top = track.getBoundingClientRect().top + item.offsetTop - (item.offsetParent === track ? 0 : track.offsetTop);
    return Math.max(0, Math.ceil(box.bottom + AVOID_GAP - top));
  }

  // Position d'une carte à l'écran si la rangée n'était pas décalée. On lit le
  // décalage réellement affiché (en plein glisser ou en pleine transition, il
  // diffère de « shift »), et la position de la carte sans sa vague ni son zoom.
  function naturalLeft(item) {
    const shown = new DOMMatrixReadOnly(getComputedStyle(track).transform).m41;
    const offset = item.offsetParent === track ? item.offsetLeft : item.offsetLeft - track.offsetLeft;
    return track.getBoundingClientRect().left - shown + offset;
  }

  // Position de la carte courante depuis le bord de la section (prototype).
  function base() {
    const vw = window.innerWidth;
    return MOBILE.matches ? 20 : Math.max(vw * 0.35, 505 * Math.min(1, vw / 1440));
  }

  function layout() {
    const mobile = MOBILE.matches;
    shift = slider.getBoundingClientRect().left + base() - naturalLeft(items[current]);
    track.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
    items.forEach((item, k) => {
      const slot = k - current;
      let y = mobile ? 0 : WAVE[((slot % 3) + 3) % 3];
      if (!mobile) y = Math.max(y, belowAvoid(item));
      item.style.transform = y ? `translate3d(0, ${y}px, 0)` : "";
      setState(item, "is-current", slot === 0);
    });
  }

  function go(index) {
    current = Math.max(0, Math.min(items.length - 1, index));
    layout();
    if (count) count.textContent = `${pad(current + 1)} / ${pad(items.length)}`;
    if (fill) fill.style.width = `${((current + 1) / items.length) * 100}%`;
    if (prev) prev.setAttribute("aria-disabled", String(current === 0));
    if (next) next.setAttribute("aria-disabled", String(current === items.length - 1));
  }

  [
    [prev, -1, "slider.prev"],
    [next, 1, "slider.next"],
  ].forEach(([btn, dir, label]) => {
    if (!btn) return;
    if (!btn.getAttribute("aria-label")) btn.setAttribute("aria-label", t(label));
    if (btn.tagName !== "BUTTON") btn.setAttribute("role", "button");
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      go(current + dir);
    });
  });

  // Clic sur une carte qui n'est pas la courante : elle le devient (sans suivre le lien).
  items.forEach((item, k) => {
    item.addEventListener("click", (e) => {
      if (k === current || moved) return;
      e.preventDefault();
      go(k);
    });
    // Focus au clavier seulement : à la souris, le focus arrive dès l'appui (avant
    // même un glisser) et ferait sauter la rangée ; le clic s'en charge.
    item.addEventListener("focusin", (e) => k !== current && e.target.matches(":focus-visible") && go(k));
  });

  // Glisser au doigt ou à la souris, comme les autres sliders : la rangée suit
  // le geste, garde un peu d'élan au relâché puis se cale sur la carte la plus proche.
  // ÉTAT : .is-dragging sur la rangée pendant le geste (transition coupée).
  let drag = null;
  const cardStep = () => (items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : scroller.clientWidth);

  scroller.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, lastX: e.clientX, lastT: e.timeStamp, v: 0, on: false };
  });
  scroller.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(dx) < DRAG_START) return;
      drag.on = true;
      // Capture seulement une fois le glisser lancé : un simple clic garde sa cible.
      scroller.setPointerCapture(e.pointerId);
      track.classList.add("is-dragging");
    }
    // Vitesse lissée (px/ms) pour l'élan au relâché.
    const dt = e.timeStamp - drag.lastT;
    if (dt > 0) drag.v = drag.v * 0.6 + ((e.clientX - drag.lastX) / dt) * 0.4;
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    // Résistance aux deux bouts de la rangée.
    const atEdge = (dx > 0 && current === 0) || (dx < 0 && current === items.length - 1);
    track.style.transform = `translate3d(${(shift + (atEdge ? dx / 3 : dx)).toFixed(1)}px, 0, 0)`;
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { on, x, v, lastT } = drag;
    drag = null;
    if (scroller.hasPointerCapture(e.pointerId)) scroller.releasePointerCapture(e.pointerId);
    track.classList.remove("is-dragging");
    if (!on) return; // simple clic
    // Après un glisser, le clic qui suit ne doit jamais ouvrir le lien.
    moved = true;
    blockNextClick(scroller);
    setTimeout(() => (moved = false), 0);
    if (e.type === "pointercancel") return layout();
    const dx = e.clientX - x;
    // Élan : la vitesse est ignorée si le geste s'est arrêté avant le relâché.
    const speed = e.timeStamp - lastT > 100 ? 0 : v;
    const travel = dx + speed * DRAG_MOMENTUM;
    let steps = Math.round(-travel / (cardStep() || 1));
    // Geste franc mais plus court qu'une demi-carte : on avance quand même d'une carte.
    if (!steps && Math.abs(dx) >= DRAG_SWIPE) steps = dx < 0 ? 1 : -1;
    go(current + steps);
  };
  scroller.addEventListener("pointerup", release);
  scroller.addEventListener("pointercancel", release);

  // Un parent en overflow: hidden défile quand même pour montrer un lien qui prend
  // le focus : toute la rangée serait décalée. On remet ce défilement à zéro.
  for (let el = scroller; el && el !== document.body; el = el.parentElement) {
    if (getComputedStyle(el).overflowX === "visible") continue;
    el.addEventListener("scroll", () => {
      if (el.scrollLeft) {
        el.scrollLeft = 0;
        layout();
      }
    });
  }

  let timer = null;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(layout, 100);
  });
  go(0);
}

export function initSliders(root = document) {
  root.querySelectorAll("[data-slider]").forEach((slider) => {
    if (slider.hasAttribute("data-slider-wave")) setupTrack(slider);
    else setupSlider(slider);
  });
}
