// src/components/header-theme.js — header clair ou sombre selon ce qui défile dessous.
//
// Comme le prototype : header sombre sur les sections sombres (hero, chiffres,
// carte « nuit » des missions, bloc fin), clair sur les sections claires.
// Le JS lit la couleur de fond réelle sous le bas du header : aucun réglage
// à faire par section. Les cartes et médias plus étroits que leur section sont
// ignorés (le header garde le thème de la section).
//
// STRUCTURE (Webflow) :
//   [data-header]                 le header (sticky)
// OPTION (sur n'importe quel bloc) :
//   data-header-theme="dark|light"   force le thème quand ce bloc passe sous le header
//                                    (posé aussi par le JS des missions pendant l'animation)
//   data-header-bg="#00002e"         avec data-header-theme : fond du header en haut de
//                                    page (ex. hero clair sous une bande sombre)
//                                    "transparent" : header transparent en haut de page,
//                                    la section (1re de <main>) remonte sous le header
//                                    (hero à photo des pages offre, voir _header.scss)
// ÉTAT : .is-light sur le header (variables de thème claires, voir _header.scss) ;
// .is-top en haut de page (fond du bloc suivant sous le verre, --header-under).
// Pas de bascule pendant que le menu mobile est ouvert.

import { onScrollFrame } from "../utils/scroll-loop.js";

// Luminance d'une couleur « rgb(a)(r, g, b[, a]) » ou « #rrggbb » ; null si transparente.
function luminance(color) {
  const hex = color && color.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
  if (hex) color = `rgb(${hex.slice(1).map((h) => parseInt(h, 16)).join(",")})`;
  const m = color && color.match(/[\d.]+/g);
  if (!m) return null;
  const [r, g, b, a = 1] = m.map(Number);
  if (a < 0.5) return null;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

// Couleur d'un dégradé linéaire au point (x, y) de l'élément (rect) : la couleur
// réellement vue juste sous le header (ex. haut du dégradé du hero), pas la 1re
// couleur écrite. null si pas de dégradé linéaire.
function gradientAt(image, rect, x, y) {
  const g = image.match(/linear-gradient\((.*)\)/)?.[1];
  if (!g) return null;
  // Angle : « 0deg » = du bas vers le haut ; 180deg par défaut (haut → bas).
  const sides = { "to top": 0, "to right": 90, "to bottom": 180, "to left": 270 };
  const head = g.split(/,\s*(?=rgba?\(|#)/)[0].trim();
  const deg = /deg$/.test(head) ? parseFloat(head) : (sides[head] ?? 180);
  const stops = [...g.matchAll(/(rgba?\([^)]*\))\s*(-?[\d.]+%)?/g)].map((m) => ({
    c: m[1].match(/[\d.]+/g).map(Number),
    p: m[2] ? parseFloat(m[2]) / 100 : null,
  }));
  if (!stops.length) return null;
  // Positions manquantes : 0 / 1 aux extrémités, réparties entre deux positions connues.
  if (stops[0].p === null) stops[0].p = 0;
  if (stops.at(-1).p === null) stops.at(-1).p = 1;
  for (let i = 1; i < stops.length; i++) {
    if (stops[i].p !== null) continue;
    let j = i;
    while (stops[j].p === null) j++;
    stops[i].p = stops[i - 1].p + (stops[j].p - stops[i - 1].p) / (j - i + 1);
  }
  // Position du point sur la ligne du dégradé (0 → 1), comme le calcule le navigateur.
  const a = (deg * Math.PI) / 180;
  const len = Math.abs(rect.width * Math.sin(a)) + Math.abs(rect.height * Math.cos(a)) || 1;
  const dx = x - (rect.left + rect.width / 2);
  const dy = y - (rect.top + rect.height / 2);
  const t = 0.5 + (dx * Math.sin(a) - dy * Math.cos(a)) / len;
  let i = stops.findIndex((s) => s.p >= t);
  if (i === -1) i = stops.length - 1;
  const A = stops[Math.max(0, i - 1)], B = stops[i];
  const k = B.p > A.p ? Math.min(1, Math.max(0, (t - A.p) / (B.p - A.p))) : 1;
  const mix = [0, 1, 2, 3].map((n) => (A.c[n] ?? 1) + ((B.c[n] ?? 1) - (A.c[n] ?? 1)) * k);
  return `rgba(${mix.slice(0, 3).map(Math.round).join(", ")}, ${mix[3].toFixed(2)})`;
}

// Fond d'un bloc au point (x, y) : dégradé (il couvre la couleur unie), sinon
// couleur unie. null si le bloc est transparent à cet endroit.
function backgroundOf(el, style, x, y) {
  if (style.backgroundImage.includes("gradient")) {
    const c = gradientAt(style.backgroundImage, el.getBoundingClientRect(), x, y)
      || style.backgroundImage.match(/rgba?\([^)]*\)/)?.[0];
    if (luminance(c) !== null) return c;
  }
  return luminance(style.backgroundColor) !== null ? style.backgroundColor : null;
}

// Calque de fond posé en absolu dans `parent` (ex. dégradé du hero) : invisible
// pour elementsFromPoint (pointer-events: none) mais c'est lui qu'on voit.
function layerAt(parent, hit, x, y) {
  let color = null;
  for (const child of parent.children) {
    if (child.contains(hit)) continue;
    const style = getComputedStyle(child);
    if (style.position !== "absolute" || style.pointerEvents !== "none") continue;
    const r = child.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
    color = backgroundOf(child, style, x, y) || color;
  }
  return color;
}

// Bloc sous le point (x, y), hors header et menus : { theme, color }.
function sampleAt(header, x, y) {
  const stack = document.elementsFromPoint(x, y);
  const el = stack.find(
    (n) => !header.contains(n) && !n.closest("[data-mega-panel], [data-mobile-menu], .mega-scrim"),
  );
  if (!el) return null;
  let color = null;
  // Seuls comptent les fonds « de section » (presque toute la largeur de la section) :
  // cartes, portraits, médias sont du contenu. Sinon le header clignote à chaque
  // rangée de cartes sombres dans une section claire.
  const section = el.closest("section, footer") || document.documentElement;
  const minWidth = section.getBoundingClientRect().width * 0.95;
  for (let n = el; n && n !== document.body && !color; n = n.parentElement) {
    if (n !== section && n.getBoundingClientRect().width < minWidth) continue;
    color = layerAt(n, el, x, y) || backgroundOf(n, getComputedStyle(n), x, y);
  }
  // Aucun fond trouvé : thème Webflow du bloc (variable redéfinie par .theme-dark).
  // Lu sur la section : une carte en .theme-dark ne doit pas faire basculer le header.
  const themed = section === document.documentElement ? el : section;
  if (!color) color = getComputedStyle(themed).getPropertyValue("--_thème---bg-page").trim() || null;
  const forced = el.closest("[data-header-theme]");
  const l = luminance(color);
  const bg = forced?.getAttribute("data-header-bg");
  if (bg) return { theme: forced.getAttribute("data-header-theme"), color: bg };
  const theme = forced ? forced.getAttribute("data-header-theme") : l !== null && l < 0.5 ? "dark" : "light";
  return { theme, color };
}

export function initHeaderTheme(root = document) {
  const header = root.querySelector("[data-header]");
  if (!header) return;
  // .is-theme-init : le premier thème s'applique sans transition (sinon fondu
  // depuis le header sombre de Webflow), retirée une fois ce thème affiché.
  // Le code head prépare déjà le header clair des heros clairs (missions, secteurs) :
  // mêmes variables que le mixin theme-light de _header.scss, à tenir à jour ensemble.
  // Premier calcul tout de suite (pas à l'image suivante) : le header ne s'affiche
  // jamais en mode JS sans son thème.
  let first = true;
  header.classList.add("has-theme-switch", "is-theme-init");

  const update = () => {
    if (document.documentElement.classList.contains("is-menu-open")) return;
    const rect = header.getBoundingClientRect();
    const y = rect.bottom + 2;
    // Deux points (gauche et centre) : le centre peut tomber sur une photo.
    const sample = sampleAt(header, window.innerWidth / 2, y) || sampleAt(header, 4, y);
    header.classList.toggle("is-light", sample?.theme === "light");
    // Haut de page : le header (sticky) n'a encore rien dessous, sinon le fond blanc
    // de la page. On y met la couleur du bloc suivant, comme le proto où le header
    // passe par-dessus le hero. Couleur tenue à jour à chaque image (pas seulement
    // en haut) : en remontant vite, .is-top arrive avec la bonne couleur, sans
    // laisser voir le blanc de la page.
    if (sample?.color) header.style.setProperty("--header-under", sample.color);
    header.classList.toggle("is-top", window.scrollY < rect.height);
    if (first) {
      first = false;
      setTimeout(() => header.classList.remove("is-theme-init"), 350);
    }
  };
  update();
  onScrollFrame(update);
}
