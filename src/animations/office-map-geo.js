// src/animations/office-map-geo.js — carte des bureaux dessinée depuis le CMS
// (mode data-office-map="geo" de office-map.js).
//
// STRUCTURE (Webflow) :
//   [data-office-map="geo"]          carte (hauteur fixée dans Webflow, ou donnée par
//                                    son ancien contenu, gardé invisible : composant
//                                    « Carte des bureaux »)
//     liste CMS « Bureaux », masquée par le CSS
//       [data-office-map-office]     un bureau (élément de la liste)
//         [data-office-map-name]     texte lié au Nom
//         [data-office-map-coords]   texte lié à « Coordonnées » : « latitude, longitude »
//         [data-office-map-order]    (facultatif) texte lié à « Ordre » ; le 1er = départ des liaisons
//         [data-office-map-slug]     (facultatif) texte lié au Slug, pour le lien vers sa page
//   Sans liste dans la carte (ex. composant) : liste [data-office-map-source] posée
//   ailleurs dans la page, même contenu, masquée par le CSS.
//   Chaque bureau porte aussi data-office-pin : la liste des bureaux de la section
//   (office-list.js) s'y relie comme aux repères de l'ancienne carte.
//
// Le JS cadre la carte sur les bureaux (projection Mercator, écart minimal pour ne pas
// trop zoomer), pose les croix sur les terres, les liaisons en tirets depuis le premier
// bureau, puis les pastilles et les noms (à droite, ou à gauche si ça déborde / chevauche).
// Même rendu que l'ancienne carte fixe (webflow/office-map-svg-fallback.html).

import { isLand } from "../utils/land-mask.js";
import { getLocale, t } from "../utils/i18n.js";
import { isVariant2 } from "../utils/variant.js";

const NS = "http://www.w3.org/2000/svg";
const VIEW_W = 335; // largeur de référence (unités du dessin d'origine)
const MAX_SCALE = 1.25; // agrandissement maximal : une grande carte montre plus de terres,
// avec des pastilles, des noms et des croix de taille normale
const GRID = 9.25; // écart entre les croix
const PAD_X = 45; // marge entre les bureaux extrêmes et les bords
const PAD_Y = 40;
const MIN_SPAN = 40; // écart minimal en longitude (°) : évite un zoom excessif
const DASH = 4; // longueur d'un tiret des liaisons
const GAP = 4;
export const BADGE = 28;
const LABEL_H = 20;
const LABEL_GAP = 4; // entre la pastille et le nom
const LABEL_PAD = 4; // marge intérieure du nom
export const CHEVRON =
  "M13.0 6.4C13.6 6.3 17.0 6.3 17.5 6.5L17.6 6.6C17.5 7.2 12.7 12.9 12.1 14.0C12.8 15.1 17.6 20.6 17.6 21.3C17.4 21.5 17.5 21.4 17.2 21.5C15.9 21.5 14.4 21.6 13.2 21.5C12.8 21.4 12.3 20.9 12.0 20.5C10.5 18.4 8.3 16.2 7 14.0C7.5 13.0 12.3 6.8 13.0 6.4ZM19.1 10.5C19.4 11.1 19.1 15.8 19.2 16.8C19.2 17.0 19.2 17.2 19.0 17.4C18.7 17.3 18.1 16.4 17.9 16.1C17.4 15.5 16.6 14.6 16.4 14.0C16.5 13.3 18.4 11.1 18.9 10.5L19.1 10.5Z";

let uid = 0;

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
};
const f1 = (n) => n.toFixed(1);

// Mercator (en radians) et son inverse.
const RAD = Math.PI / 180;
const mercX = (lon) => lon * RAD;
const mercY = (lat) => -Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));
const latOf = (y) => (2 * Math.atan(Math.exp(-y)) - Math.PI / 2) / RAD;

// Bureaux lus dans la liste CMS, triés par ordre (sinon ordre de la liste).
export function readOffices(map) {
  const text = (item, attr) => item.querySelector(`[${attr}]`)?.textContent.trim() || "";
  let items = map.querySelectorAll("[data-office-map-office]");
  if (!items.length) items = document.querySelectorAll("[data-office-map-source] [data-office-map-office]");
  return [...items]
    .map((item, i) => {
      const [lat, lon] = (text(item, "data-office-map-coords").match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
      const order = parseFloat(text(item, "data-office-map-order"));
      return {
        name: text(item, "data-office-map-name"),
        slug: text(item, "data-office-map-slug"),
        lat,
        lon,
        order: Number.isFinite(order) ? order : 1000 + i,
      };
    })
    .filter((o) => o.name && Math.abs(o.lat) <= 85 && Math.abs(o.lon) <= 180)
    .sort((a, b) => a.order - b.order);
}

// Cadrage : échelle et décalage qui font tenir tous les bureaux dans la carte.
function fit(offices, w, h) {
  const xs = offices.map((o) => mercX(o.lon));
  const ys = offices.map((o) => mercY(o.lat));
  let [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const minSpan = mercX(MIN_SPAN);
  if (x1 - x0 < minSpan) [x0, x1] = [(x0 + x1 - minSpan) / 2, (x0 + x1 + minSpan) / 2];
  const scale = Math.min((w - 2 * PAD_X) / (x1 - x0), (h - 2 * PAD_Y) / Math.max(y1 - y0, 1e-6));
  const dx = w / 2 - ((x0 + x1) / 2) * scale;
  const dy = h / 2 - ((y0 + y1) / 2) * scale;
  return {
    toView: (lon, lat) => [mercX(lon) * scale + dx, mercY(lat) * scale + dy],
    toGeo: (x, y) => [(x - dx) / scale / RAD, latOf((y - dy) / scale)],
  };
}

// Croix sur les terres, sur une grille régulière. Apparition depuis le premier bureau
// (origin) : chaque croix reçoit un délai selon sa distance (+ un peu de désordre),
// puis les croix de même délai sont réunies en un seul tracé (« anneau ») : une
// trentaine d'éléments animés au lieu de milliers (l'arrivée sur la carte ramait).
const DOTS_SPREAD = 0.9; // durée de propagation (s)
const DOTS_JITTER = 0.12; // désordre, pour un front moins régulier (s)
const DOTS_STEP = 0.035; // écart entre deux anneaux (s)

function drawMotif(svg, proj, w, h, origin) {
  const motif = el("g", { "data-office-map-motif": "" });
  const group = el("g", { stroke: "#00002E", "stroke-width": "0.5", opacity: "0.6" });
  const crosses = [];
  for (let y = GRID / 2; y < h; y += GRID) {
    for (let x = GRID / 2; x < w; x += GRID) {
      const [lon, lat] = proj.toGeo(x, y);
      if (isLand(lon, lat)) crosses.push([x, y, Math.hypot(x - origin[0], y - origin[1])]);
    }
  }
  const max = Math.max(1, ...crosses.map((c) => c[2]));
  const rings = new Map();
  crosses.forEach(([x, y, d]) => {
    const ring = Math.round(((d / max) * DOTS_SPREAD + Math.random() * DOTS_JITTER) / DOTS_STEP);
    if (!rings.has(ring)) rings.set(ring, []);
    rings.get(ring).push(`M${f1(x - 2)} ${f1(y)}H${f1(x + 2)}M${f1(x)} ${f1(y - 1.95)}V${f1(y + 1.95)}`);
  });
  [...rings.keys()]
    .sort((a, b) => a - b)
    .forEach((ring) => {
      const path = el("path", { d: rings.get(ring).join(""), "data-office-map-ring": "" });
      path.style.setProperty("--d", `${(ring * DOTS_STEP).toFixed(3)}s`);
      group.appendChild(path);
    });
  motif.appendChild(group);
  svg.appendChild(motif);
}

// Fondus sur les bords, dans la couleur du fond de la carte.
function drawFades(svg, defs, w, h, color) {
  const id = `office-map-${++uid}`;
  // [côté, sens du dégradé (bord plein -> intérieur transparent), rectangle]
  const sides = [
    ["l", [0, 0, 1, 0], [0, 0, 50, h]],
    ["r", [1, 0, 0, 0], [w - 50, 0, 50, h]],
    ["t", [0, 0, 0, 1], [0, 0, w, 35]],
    ["b", [0, 1, 0, 0], [0, h - 35, w, 35]],
  ];
  sides.forEach(([side, [x1, y1, x2, y2], [x, y, rw, rh]]) => {
    const grad = el("linearGradient", { id: `${id}-${side}`, x1, y1, x2, y2 });
    grad.append(el("stop", { "stop-color": color }), el("stop", { offset: "1", "stop-color": color, "stop-opacity": "0" }));
    defs.appendChild(grad);
    svg.appendChild(el("rect", { x: f1(x), y: f1(y), width: f1(rw), height: f1(rh), fill: `url(#${id}-${side})` }));
  });
}

// Liaison en tirets du bureau de départ vers un autre : courbe bombée vers le haut.
function dashesBetween(a, b) {
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let [nx, ny] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  if (ny > 0) [nx, ny] = [-nx, -ny];
  const c = [mx + nx * len * 0.18, my + ny * len * 0.18];
  const at = (s) => [
    (1 - s) ** 2 * a[0] + 2 * (1 - s) * s * c[0] + s ** 2 * b[0],
    (1 - s) ** 2 * a[1] + 2 * (1 - s) * s * c[1] + s ** 2 * b[1],
  ];
  // Points serrés le long de la courbe, puis découpe en tirets de longueur fixe.
  const steps = Math.max(20, Math.ceil(len * 2));
  const pts = Array.from({ length: steps + 1 }, (_, i) => at(i / steps));
  const dashes = [];
  let run = 0;
  let current = null;
  for (let i = 1; i < pts.length; i++) {
    run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const inDash = run % (DASH + GAP) < DASH;
    if (inDash) {
      current = current || [pts[i - 1]];
      current.push(pts[i]);
    } else if (current) {
      dashes.push(current);
      current = null;
    }
  }
  if (current) dashes.push(current);
  // Rien sous les pastilles (départ et arrivée).
  const clear = BADGE / 2 + 2;
  return dashes
    .filter((d) => d.every((p) => Math.hypot(p[0] - a[0], p[1] - a[1]) > clear && Math.hypot(p[0] - b[0], p[1] - b[1]) > clear))
    .map((d) => `M${d.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L")}`);
}

function drawLinks(svg, points) {
  const links = el("g", { "data-office-map-links": "" });
  const lines = points.slice(1).map((p) => {
    const line = el("g", { stroke: "#0053DE", "stroke-width": "0.3" });
    const dashes = dashesBetween(points[0], p).map((d) => {
      const dash = el("path", { d, "data-office-map-dash": "" });
      line.appendChild(dash);
      return dash;
    });
    links.appendChild(line);
    return dashes;
  });
  svg.appendChild(links);
  return lines.filter((l) => l.length);
}

// Largeur d'un nom, mesurée avec la police de la carte.
function measure(map) {
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `500 13px ${getComputedStyle(map).fontFamily}`;
  return (text) => ctx.measureText(text).width;
}

const overlap = (a, b) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

// Pastille 3D (variante 1) : tuile bleu nuit en relief, comme les chevrons 3D du site.
// Face en dégradé + reflet, liseré de lumière, épaisseur dessous, chevron vert bombé,
// pas d'ombre au sol. Dégradés dans <defs>. Version de secours des repères WebGL
// (office-pins-3d.js) : affichée si le WebGL ou Three.js ne sont pas disponibles.
function pinDefs(defs, id) {
  const stops = (grad, list) =>
    list.forEach(([offset, color, opacity = 1]) =>
      grad.appendChild(el("stop", { offset, "stop-color": color, "stop-opacity": opacity })),
    );
  const face = el("linearGradient", { id: `${id}-face`, x1: "0", y1: "0", x2: "0", y2: "1" });
  stops(face, [["0", "#2C2172"], ["0.55", "#160B4C"], ["1", "#0B0434"]]);
  const rim = el("linearGradient", { id: `${id}-rim`, x1: "0", y1: "0", x2: "1", y2: "1" });
  stops(rim, [["0", "#fff", 0.6], ["0.45", "#fff", 0.08], ["0.8", "#fff", 0], ["1", "#fff", 0.18]]);
  const gloss = el("radialGradient", { id: `${id}-gloss`, cx: "0.3", cy: "0", r: "0.85" });
  stops(gloss, [["0", "#fff", 0.28], ["1", "#fff", 0]]);
  const chev = el("linearGradient", { id: `${id}-chev`, x1: "0", y1: "0", x2: "0", y2: "1" });
  stops(chev, [["0", "#F3F9B0"], ["0.5", "#DAE94F"], ["1", "#B5C537"]]);
  defs.append(face, rim, gloss, chev);
}

function badge3d(id) {
  const badge = el("g", { "data-office-map-badge": "" });
  badge.append(
    el("rect", { y: "2.5", width: BADGE, height: BADGE, rx: "4.2", fill: "#05011C" }), // épaisseur
    el("rect", { width: BADGE, height: BADGE, rx: "4.2", fill: `url(#${id}-face)` }),
    el("rect", { width: BADGE, height: BADGE, rx: "4.2", fill: `url(#${id}-gloss)` }),
    el("rect", { x: "0.4", y: "0.4", width: BADGE - 0.8, height: BADGE - 0.8, rx: "3.9", stroke: `url(#${id}-rim)`, "stroke-width": "0.8" }),
    el("path", { d: CHEVRON, fill: "#000", opacity: "0.4", transform: "translate(0.5 1.1)" }), // relief
    el("path", { d: CHEVRON, fill: `url(#${id}-chev)` }),
  );
  return badge;
}

// Pastilles et noms. Le nom va à droite, sinon à gauche (débordement ou chevauchement).
function drawPins(svg, map, offices, points, w, defs) {
  const flat = isVariant2();
  const id = `office-pin-${++uid}`;
  if (!flat) {
    pinDefs(defs, id);
    svg.setAttribute("data-office-map-3d", "");
  }
  const width = measure(map);
  const half = BADGE / 2;
  const boxes = points.map(([x, y]) => [x - half - 2, y - half - 2, x + half + 2, y + half + 2]);
  offices.forEach((office, i) => {
    const [x, y] = points[i];
    const lw = Math.ceil(width(office.name)) + LABEL_PAD * 2;
    const options = [half + LABEL_GAP, -half - LABEL_GAP - lw].map((lx) => {
      const box = [x + lx, y - LABEL_H / 2, x + lx + lw, y + LABEL_H / 2];
      const out = Math.max(0, 2 - box[0]) + Math.max(0, box[2] - (w - 2));
      const hit = boxes.reduce((sum, b, j) => sum + (j === i ? 0 : overlap(box, b)), 0);
      return { lx, box, cost: out * 1000 + hit };
    });
    const best = options[1].cost < options[0].cost ? options[1] : options[0];
    boxes.push(best.box);

    const pin = el("g", { transform: `translate(${f1(x)} ${f1(y)})`, "data-office-map-pin": office.name, "data-office-pin": office.name });
    const place = el("g", { transform: `translate(${-half} ${-half})` });
    if (flat) {
      const badge = el("g", { "data-office-map-badge": "" });
      badge.append(el("rect", { width: BADGE, height: BADGE, rx: "4.2", fill: "#11083F" }), el("path", { d: CHEVRON, fill: "#DAE94F" }));
      place.appendChild(badge);
    } else {
      place.appendChild(badge3d(id));
    }
    const text = el("text", {
      x: f1(best.lx + LABEL_PAD),
      y: "4.5",
      fill: "#00002E",
      "font-size": "13",
      "font-weight": "500",
      style: "font-family:inherit",
      "data-office-map-label": "",
    });
    text.textContent = office.name;
    pin.append(
      place,
      el("rect", { x: f1(best.lx), y: -LABEL_H / 2, width: lw, height: LABEL_H, rx: "4", fill: "#fff", "data-office-map-label": "" }),
      text,
    );
    // Lien vers la page du bureau : slug du CMS (sinon déduit du nom par office-map.js).
    if (office.slug) pin.setAttribute("data-office-map-href", `${getLocale().prefix}/bureaux/${office.slug}`);
    svg.appendChild(pin);
  });
}

// Couleur de fond de la carte (ou du premier parent qui en a une) pour les fondus.
function backgroundOf(node) {
  for (let n = node; n && n !== document.documentElement; n = n.parentElement) {
    const bg = getComputedStyle(n).backgroundColor;
    if (bg && bg !== "transparent" && !/rgba\(.*,\s*0\)$/.test(bg)) return bg;
  }
  return "#FAF9FC";
}

// Dessine (ou redessine) la carte. Renvoie les tirets à animer, ou null.
export function buildGeoMap(map) {
  const offices = readOffices(map);
  const rect = map.getBoundingClientRect();
  if (!offices.length || !rect.width || !rect.height) return null;
  const scale = Math.min(rect.width / VIEW_W, MAX_SCALE);
  const w = rect.width / scale;
  const h = rect.height / scale;
  const proj = fit(offices, w, h);
  const points = offices.map((o) => proj.toView(o.lon, o.lat));

  const svg = el("svg", {
    viewBox: `0 0 ${f1(w)} ${f1(h)}`,
    width: "100%",
    height: "100%",
    fill: "none",
    preserveAspectRatio: "xMidYMid meet",
    role: "img",
    "aria-label": t("office.map", { cities: offices.map((o) => o.name).join(", ") }),
    "data-office-map-svg": "",
  });
  const defs = el("defs");
  svg.appendChild(defs);
  drawMotif(svg, proj, w, h, points[0]);
  drawFades(svg, defs, w, h, backgroundOf(map));
  const lines = drawLinks(svg, points);
  drawPins(svg, map, offices, points, w, defs);

  map.querySelector(":scope > [data-office-map-svg]")?.remove();
  map.appendChild(svg);
  // Croix : délais déjà posés sur leurs anneaux (rien à mesurer dans office-map.js).
  return { dots: [], lines };
}
