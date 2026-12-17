// src/animations/office-map.js — carte des bureaux des bentos (Missions, Secteurs) :
// apparition au scroll, survol et clic des bureaux.
//
// STRUCTURE (attributs à poser dans Webflow, HTML ou SVG) :
//   [data-office-map]            carte (zone de survol)
//     [data-office-map-motif]    fond de carte en croix (img .svg, ou <image> du SVG)
//     [data-office-map-links]    liaisons entre bureaux (img .svg, ou <g> SANS transform)
//     [data-office-map-pin]      un bureau (Paris, Berlin…) ; valeur facultative = nom
//                                de la ville, sinon le texte de son nom
//       [data-office-map-badge]  pastille Inskip (div, ou <g> SANS transform)
//       [data-office-map-label]  nom du bureau (texte ; en SVG : le rect ET le text)
// En SVG, ne jamais poser badge / liaisons sur un <g transform="…"> : la
// transformation CSS remplacerait sa position.
//
// Apparition : le JS recopie le motif et les liaisons dans la page (fichiers .svg du
// CDN) pour animer chaque croix et chaque tiret. Les croix surgissent depuis Paris
// (le bureau d'où partent les liaisons), les liaisons se tracent tiret par tiret
// vers chaque bureau, qui surgit quand sa liaison l'atteint (styles : _office-map.scss).
// Si les fichiers ne se chargent pas : fond et liaisons apparaissent d'un bloc.
// Clic (ou Entrée) sur un bureau : page du bureau (/bureaux/<ville sans accents>).
// ÉTAT : .is-map-ready (prêt à animer), .is-dots (motif découpé), puis .is-in (visible).
// Mouvement réduit : rien n'est masqué ni découpé, pas d'apparition.
//
// MODE GÉO : data-office-map="geo" -> la carte entière (terres, liaisons, bureaux) est
// dessinée depuis une liste CMS des bureaux (latitude, longitude) : voir office-map-geo.js.

import { prefersReducedMotion } from "../utils/motion.js";
import { pinToPage } from "../components/office-list.js";
import { buildGeoMap } from "./office-map-geo.js";
import { setupPins3d } from "./office-pins-3d.js";
import { isVariant2 } from "../utils/variant.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const DOTS_SPREAD = 0.9; // durée de propagation des croix (s)
const DOTS_JITTER = 0.12; // petit désordre pour éviter un front trop régulier (s)
const LINKS_START = 0.35; // départ des liaisons (s)
const LINKS_SPEED = 380; // vitesse de tracé des liaisons (px/s)

// Fichier SVG du CDN -> élément <svg> utilisable dans la page.
async function loadSvg(url) {
  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) throw new Error(`SVG ${res.status}`);
  const svg = new DOMParser().parseFromString(await res.text(), "image/svg+xml").documentElement;
  if (svg.nodeName !== "svg") throw new Error("SVG invalide");
  return document.importNode(svg, true);
}

// Découpe chaque <path> en un élément par morceau (sous-chemin « M… »).
// pairs : morceaux pris 2 par 2 (croix du motif = barre horizontale + verticale).
// Renvoie un tableau de morceaux par tracé d'origine.
function splitPaths(root, attr, pairs) {
  const groups = [];
  root.querySelectorAll("path").forEach((path) => {
    const d = path.getAttribute("d") || "";
    if (/[a-df-z]/.test(d)) return; // commandes relatives : on laisse tel quel
    const subs = d.match(/M[^M]+/g) || [];
    if (subs.length < 2) return;
    const g = document.createElementNS(SVG_NS, "g");
    [...path.attributes].forEach((a) => {
      if (a.name !== "d" && a.name !== "id") g.setAttribute(a.name, a.value);
    });
    const step = pairs ? 2 : 1;
    const pieces = [];
    for (let i = 0; i < subs.length; i += step) {
      const piece = document.createElementNS(SVG_NS, "path");
      piece.setAttribute("d", subs.slice(i, i + step).join(""));
      piece.setAttribute(attr, "");
      g.appendChild(piece);
      pieces.push(piece);
    }
    path.replaceWith(g);
    groups.push(pieces);
  });
  return groups;
}

// Remplace l'image (img HTML ou <image> SVG) par le contenu de son fichier.
// Le nouvel élément garde l'attribut data-office-map-* (et la classe d'un img).
async function inline(el, attr) {
  if (el.tagName === "IMG") {
    const svg = await loadSvg(el.currentSrc || el.src);
    svg.setAttribute("class", el.getAttribute("class") || "");
    svg.setAttribute(attr, "");
    svg.setAttribute("aria-hidden", "true");
    svg.removeAttribute("id");
    el.replaceWith(svg);
    return svg;
  }
  if (el.tagName.toLowerCase() === "image") {
    const svg = await loadSvg(el.getAttribute("href") || el.getAttribute("xlink:href"));
    const [, , vw, vh] = (svg.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number);
    const num = (name) => parseFloat(el.getAttribute(name)) || 0;
    // Groupe placé comme l'image, puis groupe animé dedans (une transformation CSS
    // sur le premier remplacerait sa position).
    const place = document.createElementNS(SVG_NS, "g");
    place.setAttribute(
      "transform",
      `translate(${num("x")} ${num("y")}) scale(${vw ? num("width") / vw : 1} ${vh ? num("height") / vh : 1})`,
    );
    const inner = document.createElementNS(SVG_NS, "g");
    inner.setAttribute(attr, "");
    [...svg.attributes].forEach((a) => {
      if (/^(fill|stroke|opacity)/.test(a.name)) inner.setAttribute(a.name, a.value);
    });
    inner.append(...svg.childNodes);
    place.appendChild(inner);
    el.replaceWith(place);
    return inner;
  }
  return el; // déjà dans la page (<g> du SVG)
}

// Prépare la carte : motif en croix séparées, liaisons en tirets séparés.
async function prepare(map) {
  const motif = map.querySelector("[data-office-map-motif]");
  const links = map.querySelector("[data-office-map-links]");
  if (!motif) return null;
  const [m, l] = await Promise.all([
    inline(motif, "data-office-map-motif"),
    links ? inline(links, "data-office-map-links") : null,
  ]);
  const dots = splitPaths(m, "data-office-map-dot", true).flat();
  const lines = l ? splitPaths(l, "data-office-map-dash", false) : [];
  if (!dots.length) return null;
  map.classList.add("is-dots");
  return { dots, lines };
}

const center = (el) => {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const sec = (s) => `${s.toFixed(3)}s`;

// Délais d'apparition, d'après les positions à l'écran : croix depuis le bureau
// d'origine, tirets dans l'ordre du tracé, bureaux à l'arrivée de leur liaison.
function schedule(map, { dots, lines }) {
  const pins = [...map.querySelectorAll("[data-office-map-pin]")].map((pin) => ({
    pin,
    at: center(pin.querySelector("[data-office-map-badge]") || pin),
  }));
  // Bureau d'origine : le plus proche du premier tiret des liaisons (sinon le premier).
  const first = lines[0]?.[0];
  const origin = first
    ? pins.reduce((a, b) => (dist(b.at, center(first)) < dist(a.at, center(first)) ? b : a), pins[0])
    : pins[0];
  if (!origin) return;
  const o = origin.at;

  const far = dots.map((dot) => dist(center(dot), o));
  const max = Math.max(1, ...far);
  dots.forEach((dot, i) => dot.style.setProperty("--d", sec((far[i] / max) * DOTS_SPREAD + Math.random() * DOTS_JITTER)));

  origin.pin.style.setProperty("--pin-delay", sec(0.15));
  lines.forEach((dashes) => {
    const d = dashes.map((dash) => dist(center(dash), o));
    dashes.forEach((dash, i) => dash.style.setProperty("--d", sec(LINKS_START + d[i] / LINKS_SPEED)));
    // Bout de la liaison -> bureau le plus proche, qui surgit à son arrivée.
    const end = center(dashes[d.indexOf(Math.max(...d))]);
    const target = pins
      .filter((p) => p !== origin)
      .reduce((a, b) => (!a || dist(b.at, end) < dist(a.at, end) ? b : a), null);
    target?.pin.style.setProperty("--pin-delay", sec(LINKS_START + Math.max(...d) / LINKS_SPEED + 0.05));
  });
}

// Bureaux cliquables (page du bureau) et ordre d'apparition par défaut (--i).
// scope : où chercher les bureaux (carte géo : le SVG dessiné, pas l'ancien contenu).
function setupPins(map, scope = map) {
  scope.querySelectorAll("[data-office-map-pin]").forEach((pin, i) => {
    pin.style.setProperty("--i", i);
    const label = pin.querySelector("text[data-office-map-label]") || pin.querySelector("[data-office-map-label]");
    // Carte géo : lien construit avec le slug du CMS.
    const href = pin.getAttribute("data-office-map-href");
    let row = null;
    if (href) {
      row = document.createElement("a");
      row.setAttribute("href", href);
    }
    pinToPage(pin, row, pin.getAttribute("data-office-map-pin") || label?.textContent || pin.textContent);
    // Une image (role="img") cache ses liens aux lecteurs d'écran : groupe à la place.
    if (pin.hasAttribute("data-office-pin-link")) pin.closest('[role="img"]')?.setAttribute("role", "group");
  });
}

// Carte géo (data-office-map="geo") : dessinée une fois la police prête (largeur des
// noms), redessinée si son format change. Renvoie une fonction qui donne les croix et
// tirets actuels (pour l'animation).
function setupGeo(map, animate) {
  // Ancien contenu (composant « Carte des bureaux ») : gardé invisible, il donne sa
  // taille à la carte ; le SVG se pose par-dessus (styles : _office-map.scss).
  const data = "[data-office-map-svg], .w-dyn-list, [data-office-map-source]";
  const ghosts = [...map.children].filter((child) => !child.matches(data));
  if (ghosts.length) {
    map.classList.add("is-geo-overlay");
    if (getComputedStyle(map).position === "static") map.style.position = "relative";
  }
  let parts = null;
  let ratio = 0;
  let width = 0;
  let frame = 0;
  const draw = () => {
    const r = map.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const next = r.height / r.width;
    // Redessin si le format change (2 %) ou la largeur (15 % : taille des pastilles).
    if (ratio && Math.abs(next - ratio) / ratio < 0.02 && Math.abs(r.width - width) / width < 0.15) return;
    ratio = next;
    width = r.width;
    // Déjà apparue : la nouvelle version s'affiche sans rejouer l'apparition.
    if (map.classList.contains("is-in")) map.classList.remove("is-map-ready");
    parts = buildGeoMap(map);
    if (!parts) return;
    setupPins(map, map.querySelector(":scope > [data-office-map-svg]"));
    if (animate) map.classList.add("is-dots");
    // Nouveaux repères : la liste des bureaux s'y relie (office-list.js).
    map.dispatchEvent(new CustomEvent("office-map:drawn"));
  };
  const fonts = document.fonts?.ready || Promise.resolve();
  return fonts.then(() => {
    draw();
    // Variante 1 : repères en volume (Three.js) posés sur les pastilles SVG.
    if (parts && !isVariant2()) setupPins3d(map);
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(draw);
      }).observe(map);
    }
    return () => parts;
  });
}

export function initOfficeMaps(root = document) {
  const maps = [...root.querySelectorAll("[data-office-map]")];
  if (!maps.length) return;
  const isGeo = (map) => map.getAttribute("data-office-map") === "geo";

  if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
    maps.forEach((map) => (isGeo(map) ? setupGeo(map, false) : setupPins(map)));
    return;
  }

  const ready = new Map();
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const map = entry.target;
        io.unobserve(map);
        ready.get(map).then((getParts) => {
          const parts = getParts();
          if (parts) schedule(map, parts);
          map.classList.add("is-in");
        });
      }),
    { rootMargin: "0px 0px -20% 0px" },
  );

  maps.forEach((map) => {
    map.classList.add("is-map-ready");
    let parts;
    if (isGeo(map)) parts = setupGeo(map, true);
    else {
      setupPins(map);
      // Fichiers chargés tout de suite, l'animation part à l'entrée dans l'écran.
      parts = prepare(map).then((p) => () => p);
    }
    ready.set(map, parts.catch(() => () => null));
    io.observe(map);
  });
}
