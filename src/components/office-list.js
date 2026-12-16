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
// .is-static sur une carte sans liste (repères non cliquables).
// Avec une liste, la première ligne est mise en avant ; survol, focus clavier ou
// clic sur un repère déplacent l'état, comme dans le prototype.
// Mobile (< 992 px) : chaque ligne avec photo se replie en « ville + flèche » ; le
// reste (photo, adresse, coordonnées) est regroupé par le JS dans [data-office-more]
// et se déplie quand la ligne passe au-dessus de 60 % de l'écran, au scroll
// (la précédente se replie). En desktop ce bloc est transparent (display: contents).

import { setState, topLevelItems } from "../utils/state.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { getLocale } from "../utils/i18n.js";
import { onScrollFrame } from "../utils/scroll-loop.js";

const MOBILE = window.matchMedia("(max-width: 991px)");
// Ligne de l'écran (en fraction de hauteur) que le haut d'une ligne doit passer.
const SCROLL_LINE = 0.6;

const normalize = (str) =>
  (str || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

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

// Regroupe ce qui suit la ville (photo, adresse, coordonnées) dans un bloc
// dépliable ; la ville (1er enfant) et la flèche (dernier) restent en tête.
function wrapDetails(row) {
  const img = row.querySelector("img");
  const middle = [...row.children].slice(1, -1);
  if (!img || !middle.length || row.querySelector("[data-office-more]")) return;
  if (img.parentElement !== row) img.parentElement.setAttribute("data-office-photo-box", "");
  const more = document.createElement("div");
  more.setAttribute("data-office-more", "");
  const inner = document.createElement("div");
  inner.append(...middle);
  more.append(inner);
  row.insertBefore(more, row.lastElementChild);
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
function linkMap(map, rows, setCurrent) {
  const pins = [...map.querySelectorAll("[data-office-pin]")];
  const links = new Map();
  pins.forEach((pin) => {
    const row = rowForPin(pin, rows);
    if (!row) return;
    links.set(row, pin);
    pin.addEventListener("pointerenter", () => setCurrent(row));
    pin.addEventListener("click", () => setCurrent(row));
  });
  return (row) => pins.forEach((pin) => setState(pin, "is-current", links.get(row) === pin));
}

// Carte seule : met en avant le bureau indiqué par data-office-current.
function staticMap(map) {
  map.classList.add("is-static");
  const city = normalize(map.getAttribute("data-office-current"));
  if (!city) return;
  map.querySelectorAll("[data-office-pin]").forEach((pin) => {
    setState(pin, "is-current", pinCity(pin) === city);
  });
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
    const setCurrent = (row) => {
      if (row === current) return;
      current = row;
      rows.forEach((r) => setState(r, "is-current", r === row));
      if (syncMap) syncMap(row);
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
      wrapDetails(row);
      // Survol : souris seulement (au toucher, c'est le scroll qui décide en mobile).
      row.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && setCurrent(row));
      row.addEventListener("focusin", () => setCurrent(row));
    });
    setCurrent(rows[0]);

    // Mobile : la ligne courante suit le scroll (la dernière passée au-dessus de la ligne).
    onScrollFrame(() => {
      if (!MOBILE.matches) return;
      const line = window.innerHeight * SCROLL_LINE;
      let next = rows[0];
      rows.forEach((row) => {
        if (row.getBoundingClientRect().top < line) next = row;
      });
      setCurrent(next);
    });
  });

  root.querySelectorAll("[data-office-map]").forEach((map) => {
    if (!linked.has(map)) staticMap(map);
    revealMap(map);
  });
}
