// src/components/office-list.js — carte des bureaux (composant « Carte des bureaux ») et liste liée.
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-office-map]           la carte (racine du composant « Carte des bureaux »)
//     [data-office-pin="Paris"] un repère (composant « Pin carte ») ; la valeur (sinon le
//                               texte du repère) est comparée au début du texte de chaque ligne
//     [data-office-link]        une liaison entre bureaux (se dessine à l'entrée)
//   [data-office-list]          liste facultative, dans la même section que la carte
//     [data-office-row]         une ligne (sinon : 1er enfant de chaque item CMS)
//       data-office="<slug>"    slug du bureau (lié au champ Slug) : la ligne mène à
//                               /bureaux/<slug> (le lien « page de l'item » de Webflow
//                               sort en « # » sur ces listes)
// OPTIONS :
//   data-office-current="Paris" sur la carte (prop « Ville active ») : bureau mis en
//                               avant quand la carte n'a pas de liste (page d'un bureau)
// ÉTAT : .is-current sur la ligne mise en avant et ses enfants (combos
// .office-row.is-current, .office-row-photo.is-current…) et sur le repère lié.
// [data-office-photo] posé par le JS sur la photo de chaque ligne : elle se dévoile
// de bas en haut avec un léger dézoom quand la ligne devient courante.
// .is-in sur la carte quand elle entre à l'écran (repères qui apparaissent).
// .is-static sur une carte sans liste.
// Avec une liste, la première ligne est mise en avant ; survol ou focus clavier d'un
// repère déplacent l'état, comme dans le prototype.
// Clic (ou Entrée) sur un repère : page du bureau, /bureaux/<slug> (slug de la ligne liée,
// sinon nom de la ville sans accents). Pas de lien vers le bureau de la page en cours.
// Mobile (< 992 px) : pas de photo (mise en page Webflow : ville + flèche, adresse,
// coordonnées), toutes les lignes au même niveau.

import { setState, topLevelItems } from "../utils/state.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { getLocale, t } from "../utils/i18n.js";


const normalize = (str) =>
  (str || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// Repères d'une carte ; carte géo : ceux du SVG dessiné (l'ancien contenu, invisible,
// ne garde que sa taille).
const pinsOf = (map) =>
  [...map.querySelectorAll(map.getAttribute("data-office-map") === "geo" ? "[data-office-map-svg] [data-office-pin]" : "[data-office-pin]")];

const pinCity = (pin) => normalize(pin.getAttribute("data-office-pin") || pin.textContent);

// Ligne dont le texte commence par le nom de la ville du repère.
function rowForPin(pin, rows) {
  const city = pinCity(pin);
  if (!city) return null;
  return rows.find((row) => normalize(row.textContent).startsWith(city)) || null;
}

// Ligne-lien sans adresse (« # ») : page du bureau d'après son slug.
function linkRow(row) {
  const slug = row.getAttribute("data-office");
  const href = row.getAttribute("href");
  if (row.tagName !== "A" || !slug || (href && href !== "#")) return;
  row.setAttribute("href", `${getLocale().prefix}/bureaux/${encodeURIComponent(slug)}`);
}

// Repère cliquable : mène à la page du bureau (lien de la ligne liée, sinon slug
// tiré du nom de la ville). La carte n'est plus une simple image pour les lecteurs
// d'écran : chaque repère y devient un lien.
// name : nom de la ville (par défaut : data-office-pin, sinon le texte du repère).
export function pinToPage(pin, row, name = pin.getAttribute("data-office-pin") || pin.textContent) {
  // Déjà relié (la carte géo et la liste passent toutes deux par ici).
  if (pin.hasAttribute("data-office-pin-link")) return;
  const city = (name || "").trim();
  const rowHref = row?.tagName === "A" ? row.getAttribute("href") : "";
  const slug = normalize(city).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const href = rowHref && rowHref !== "#" ? rowHref : `${getLocale().prefix}/bureaux/${slug}`;
  if (!slug || new URL(href, location.href).pathname === location.pathname) return;

  const map = pin.closest("[data-office-map]");
  if (map?.getAttribute("role") === "img") map.setAttribute("role", "group");
  pin.setAttribute("role", "link");
  pin.setAttribute("tabindex", "0");
  pin.setAttribute("aria-label", t("office.pin", { city }));
  pin.setAttribute("data-office-pin-link", "");
  const go = (e) => {
    // Cmd / Ctrl + clic : nouvel onglet, comme un vrai lien.
    if (e.metaKey || e.ctrlKey) window.open(href, "_blank", "noopener");
    else window.location.href = href;
  };
  pin.addEventListener("click", go);
  pin.addEventListener("keydown", (e) => {
    if (e.key === "Enter") go(e);
  });
}

// Repères qui apparaissent quand la carte entre à l'écran.
function revealMap(map) {
  const pins = map.querySelectorAll("[data-office-pin]");
  pins.forEach((pin, i) => pin.style.setProperty("--pin-delay", `${0.35 + i * 0.4}s`));

  if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
    map.classList.add("is-in");
    return;
  }
  map.classList.add("is-map-ready");
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      map.classList.add("is-in");
      io.disconnect();
    },
    { rootMargin: "0px 0px -20% 0px" },
  );
  io.observe(map);
}

// Carte reliée à une liste : renvoie la fonction qui synchronise les repères.
// Le repère n'est mis en avant (.is-current) que PENDANT le survol ou le focus de sa
// ligne ou de lui-même : sync(null) le relâche. La ligne, elle, reste courante
// (sa photo reste affichée).
function linkMap(map, rows, setCurrent) {
  let pins = [];
  let links = new Map();
  let current = null;
  const sync = (row) => {
    current = row;
    pins.forEach((pin) => setState(pin, "is-current", !!row && links.get(row) === pin));
  };
  const bind = () => {
    pins = pinsOf(map);
    links = new Map();
    pins.forEach((pin) => {
      const row = rowForPin(pin, rows);
      if (!row) return;
      links.set(row, pin);
      pin.addEventListener("pointerenter", () => setCurrent(row));
      pin.addEventListener("focus", () => setCurrent(row));
      pin.addEventListener("pointerleave", () => sync(null));
      pin.addEventListener("blur", () => sync(null));
      pinToPage(pin, row);
    });
    if (current) sync(current);
  };
  bind();
  // Carte géo : repères dessinés (ou redessinés au redimensionnement) après coup.
  map.addEventListener("office-map:drawn", bind);
  return sync;
}

// Carte seule : met en avant le bureau indiqué par data-office-current.
function staticMap(map) {
  map.classList.add("is-static");
  const city = normalize(map.getAttribute("data-office-current"));
  if (!city) return;
  const apply = () =>
    pinsOf(map).forEach((pin) => {
      setState(pin, "is-current", pinCity(pin) === city);
      pinToPage(pin, null);
    });
  apply();
  map.addEventListener("office-map:drawn", apply);
}

export function initOfficeLists(root = document) {
  const linked = new Set();

  root.querySelectorAll("[data-office-list]").forEach((list) => {
    const explicit = [...list.querySelectorAll("[data-office-row]")];
    const rows = explicit.length
      ? explicit
      : topLevelItems(list)
          .map((item) => item.firstElementChild)
          .filter(Boolean);
    if (!rows.length) return;

    let syncMap = null;
    let current = null;
    // `linkPin` : false au chargement (ligne courante par défaut, repère au repos).
    const setCurrent = (row, linkPin = true) => {
      if (row !== current) {
        current = row;
        rows.forEach((r) => setState(r, "is-current", r === row));
      }
      if (syncMap) syncMap(linkPin ? row : null);
    };

    const scope = list.closest("section") || root;
    const map = scope.querySelector("[data-office-map]");
    if (map && !linked.has(map)) {
      linked.add(map);
      syncMap = linkMap(map, rows, setCurrent);
    }

    rows.forEach((row) => {
      // Attribut posé aussi sur les lignes trouvées seules : les styles mobiles le ciblent.
      row.setAttribute("data-office-row", "");
      linkRow(row);
      // Photo de la ligne : apparition animée au survol (styles/_offices.scss).
      row.querySelector("img")?.setAttribute("data-office-photo", "");
      // Survol : souris seulement.
      row.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && setCurrent(row));
      row.addEventListener("focusin", () => setCurrent(row));
      // Fin du survol / focus : le repère de la carte se repose.
      row.addEventListener("pointerleave", () => syncMap && syncMap(null));
      row.addEventListener("focusout", () => syncMap && syncMap(null));
    });
    setCurrent(rows[0], false);
  });

  root.querySelectorAll("[data-office-map]").forEach((map) => {
    if (!linked.has(map)) staticMap(map);
    revealMap(map);
  });
}
