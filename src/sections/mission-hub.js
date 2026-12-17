// src/sections/mission-hub.js — section Missions de l'accueil, animée au scroll (5 étapes).
//
// Reprise du prototype « Hub Missions » (Figma 3038:55536 / 3025:38514) :
//   É1 Mosaïque      carte nuit au centre, 4 photos autour, titre dans la carte
//   É2 Ouverture     la carte s'agrandit, les photos sortent de l'écran
//   É3 Plein écran   carte plein écran, grand titre avec pastille photo
//   É4 Passage clair la carte passe du nuit au blanc, le titre au bleu nuit
//   É5 Onglets       le grand titre rejoint sa place, les onglets apparaissent
//
// STRUCTURE (attributs à poser dans Webflow, section Missions) :
//   [data-mission-hub]              la section
//     [data-hub-content]            bloc final (titre + onglets + bouton), déjà en place
//       [data-hub-title]            le titre (h2)
//       [data-hub-cta]              bouton « Planifier un entretien » (copié dans la carte)
//     [data-hub-photo]  ×4          images de la mosaïque (masquées dans Webflow)
//     [data-hub-pastille]           image de la pastille du grand titre (masquée)
// Le JS construit la scène (carte, photos, grand titre) autour du bloc final.
// Sans JS, ou si le visiteur réduit les animations : section normale, sans scène.
// Pendant l'animation, la scène pilote le thème du header (data-header-theme).

import { onScrollFrame, requestScrollFrame, clamp, lerp, easeInOutCubic as ease } from "../utils/scroll-loop.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { preparePastilleCycle } from "../utils/pastille-cycle.js";

// Géométrie des états, en px de maquette (repris tel quel du prototype).
const LAYOUTS = {
  desktop: {
    D: { W: 1440, H: 810 },
    mosaic: {
      card: [400, 185, 640, 440],
      photos: [
        [80, 185, 296, 200],
        [80, 409, 296, 216],
        [1064, 185, 296, 260],
        [1064, 469, 296, 156],
      ],
    },
    out: [
      [-400, 90],
      [-400, 400],
      [1544, 90],
      [1544, 374],
    ],
    fs: { start: 52, big: 96 },
    cardPad: 64,
    padTop: 125,
  },
  mobile: {
    D: { W: 375, H: 760 },
    mosaic: {
      card: [20, 200, 335, 360],
      photos: [
        [20, 96, 160, 88],
        [20, 576, 160, 88],
        [195, 96, 160, 88],
        [195, 576, 160, 88],
      ],
    },
    out: [
      [-200, 96],
      [-200, 576],
      [395, 96],
      [395, 576],
    ],
    fs: { start: 30, big: 46 },
    cardPad: 24,
    padTop: 96,
  },
};

// Phases de l'animation (part de la progression 0 → 1).
const PHASES = { open: [0.04, 0.36], light: [0.46, 0.64], tabs: [0.7, 0.92] };
const SCROLL_VH = 4.2; // longueur de scroll de l'animation, en hauteurs d'écran
const NAVY = [0, 0, 46];

const seg = (p, [a, b]) => ease(clamp((p - a) / (b - a)));
const mixWhiteToNavy = (t) => `rgb(${NAVY.map((c) => Math.round(lerp(255, c, t))).join(",")})`;

function el(tag, className, parent) {
  const node = document.createElement(tag);
  node.className = className;
  if (parent) parent.appendChild(node);
  return node;
}

// "rgb(a, b, c)" → [a, b, c]
const parseRgb = (str) => (str.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
const mixRgb = (a, b, t) => `rgb(${a.map((c, i) => Math.round(lerp(c, b[i], t))).join(",")})`;

// Découpe le texte en mots (span inline-block, déplaçables un par un).
function splitWords(node) {
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  texts.forEach((text) => {
    const frag = document.createDocumentFragment();
    text.textContent.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (!part.trim()) frag.appendChild(document.createTextNode(part));
      else el("span", "hub-word", frag).textContent = part;
    });
    text.replaceWith(frag);
  });
  return [...node.querySelectorAll(".hub-word")];
}

// Grand titre : copie du titre, pastille photo juste avant le retour à la ligne.
function buildBigTitle(title, pastilleSrc) {
  const big = title.cloneNode(true);
  big.removeAttribute("id");
  big.removeAttribute("data-hub-title");
  big.className = "hub-big-title";
  const pastille = document.createElement("span");
  pastille.className = "hub-pastille";
  if (pastilleSrc) {
    const img = document.createElement("img");
    img.src = pastilleSrc;
    img.alt = "";
    pastille.appendChild(img);
  }
  const br = big.querySelector("br");
  // Pastille en fin de 1re ligne : même découpage que le titre final, pour que le
  // passage de l'un à l'autre soit un simple rétrécissement, sans mots qui se croisent.
  if (br) br.before(" ", pastille);
  else big.appendChild(pastille);
  return { big, pastille };
}

function setupHub(section) {
  const content = section.querySelector("[data-hub-content]");
  const title = section.querySelector("[data-hub-title]");
  if (!content || !title) return;
  const cta = section.querySelector("[data-hub-cta]");
  const photoSrcs = [...section.querySelectorAll("[data-hub-photo]")].map((img) => img.currentSrc || img.src);
  const pastilleImg = section.querySelector("[data-hub-pastille]");

  // ---- Scène ----
  // Marge basse normale de la section (lue avant .is-hub, qui la remet à 0).
  const gap = parseFloat(getComputedStyle(section).paddingBottom) || 96;
  section.classList.add("is-hub");
  const stage = el("div", "hub-stage");
  const photos = photoSrcs.slice(0, 4).map((src) => {
    const box = el("div", "hub-photo", stage);
    const img = el("img", "", box);
    img.src = src;
    img.alt = "";
    img.loading = "eager";
    return box;
  });
  const card = el("div", "hub-card", stage);
  const day = el("div", "hub-day", card);
  const inner = el("div", "hub-inner", card);
  const bigWrap = el("div", "hub-big", inner);
  bigWrap.setAttribute("aria-hidden", "true");
  // Mots découpés avant la copie : le grand titre et le titre final ont les mêmes mots,
  // dans le même ordre, pour que chaque mot rejoigne sa place (É4 → É5).
  const finalWords = splitWords(title);
  const { big, pastille } = buildBigTitle(title, pastilleImg && (pastilleImg.currentSrc || pastilleImg.src));
  const bigWords = [...big.querySelectorAll(".hub-word")];
  // Pastille ouverte : défilement des photos des missions (images des onglets).
  const cycle = preparePastilleCycle(pastilleImg, pastille, { images: "[data-mission-hub] [data-mission-panel] img" });
  bigWrap.appendChild(big);
  let ctaCopy = null;
  if (cta) {
    ctaCopy = cta.cloneNode(true);
    ctaCopy.setAttribute("tabindex", "-1");
    bigWrap.appendChild(ctaCopy);
  }
  content.parentNode.insertBefore(stage, content);
  inner.appendChild(content);
  content.classList.add("hub-content");

  // Le titre final et le reste du bloc apparaissent séparément.
  const rest = [...content.children].filter((child) => !child.contains(title));

  let extra = 0; // contenu final plus haut que l'écran : place ajoutée sous la scène
  let morph = null; // trajets mot à mot du grand titre vers le titre final (mesurés une fois)
  // Hauteur d'écran STABLE : celle de la scène (100vh). Sur mobile, window.innerHeight
  // change quand la barre d'adresse apparaît / disparaît pendant le scroll : la section
  // (5 hauteurs d'écran) changeait de hauteur à chaque fois et la page sautait.
  let viewH = 0;
  let viewW = 0;
  let contentH = 0;
  function measure() {
    const H = stage.clientHeight || window.innerHeight;
    const L = window.innerWidth < 768 ? LAYOUTS.mobile : LAYOUTS.desktop;
    viewH = H;
    viewW = stage.clientWidth;
    contentH = content.offsetHeight;
    extra = Math.max(0, L.padTop + contentH - H);
    // La place du contenu qui dépasse de l'écran va dans la marge basse, pas dans la
    // zone de la scène : la scène se décroche toujours au même endroit, même quand un
    // onglet plus haut ou plus court change la hauteur du bloc (pas de saut de scroll),
    // et le bloc garde la marge normale de la section avant la suivante.
    const bottom = extra + gap;
    section.style.paddingBottom = `${bottom}px`;
    section.style.height = `${H * (1 + SCROLL_VH) + bottom}px`;
    stage.style.setProperty("--hub-extra", `${extra}px`);
    // Valeurs fixes pour une mise en page : posées ici, pas à chaque image.
    inner.style.setProperty("--hub-pad", `${L.cardPad}px`);
    inner.style.paddingTop = `${L.padTop}px`;
    morph = null;
    last = null; // tout est à réécrire
    requestScrollFrame();
  }

  // Redimensionnement : rien à refaire si seule la hauteur de la fenêtre a bougé
  // (barre d'adresse mobile) et que la scène garde sa taille.
  function onResize() {
    if (stage.clientHeight === viewH && stage.clientWidth === viewW) return;
    measure();
  }

  // Centre et taille de chaque mot, au repos, dans les deux titres. Mesuré quand la carte
  // est plein écran (taille du grand titre fixe), transformations retirées le temps de lire.
  function measureMorph() {
    bigWrap.style.transform = "none";
    title.style.transform = "none";
    [...bigWords, ...finalWords].forEach((w) => (w.style.transform = "none"));
    const center = (w) => {
      const b = w.getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2, b.height];
    };
    // Rapport des tailles de police (la hauteur des mots dépend de l'interligne).
    const sc = parseFloat(getComputedStyle(title).fontSize) / parseFloat(getComputedStyle(big).fontSize);
    morph = bigWords.map((w, i) => {
      const from = center(w);
      const to = center(finalWords[i] || w);
      return {
        dx: to[0] - from[0],
        dy: to[1] - from[1],
        sc,
        color: parseRgb(getComputedStyle(finalWords[i] || title).color),
      };
    });
    title.style.transform = "";
  }

  let last = null; // dernière image dessinée : rien à réécrire si rien n'a bougé
  let inertState = null;
  function frame() {
    const W = viewW;
    const H = viewH;
    const rect = section.getBoundingClientRect();
    const p = clamp(-rect.top / (H * SCROLL_VH));
    if (last && last.p === p && last.W === W && last.H === H) return;
    last = { p, W, H };
    const L = W < 768 ? LAYOUTS.mobile : LAYOUTS.desktop;
    const s = Math.min(W / L.D.W, H / L.D.H);
    const ox = (W - L.D.W * s) / 2;
    const oy = (H - L.D.H * s) / 2;
    const map = ([x, y, w, h]) => [ox + x * s, oy + y * s, w * s, h * s];

    const tOpen = seg(p, PHASES.open);
    const tLight = seg(p, PHASES.light);
    const tTabs = seg(p, PHASES.tabs);

    // Carte : de la mosaïque au plein écran.
    const c0 = map(L.mosaic.card);
    const r = c0.map((v, i) => lerp(v, [0, 0, W, H][i], tOpen));
    Object.assign(card.style, {
      left: `${r[0]}px`,
      top: `${r[1]}px`,
      width: `${r[2]}px`,
      height: `${r[3]}px`,
      borderRadius: `${lerp(12, 0, tOpen)}px`,
      overflow: tTabs > 0.01 ? "visible" : "hidden",
    });

    // Photos : elles sortent de l'écran, en léger décalé.
    photos.forEach((box, i) => {
      const a = map(L.mosaic.photos[i]);
      const out = L.out[i];
      const t = seg(p, [PHASES.open[0] + 0.02 * i, PHASES.open[1]]);
      const dx = (ox + out[0] * s - a[0]) * t;
      const dy = (oy + out[1] * s - a[1]) * t;
      Object.assign(box.style, {
        left: `${a[0]}px`,
        top: `${a[1]}px`,
        width: `${a[2]}px`,
        height: `${a[3]}px`,
        transform: `translate(${dx}px, ${dy}px)`,
      });
    });

    // Grand titre : grossit pendant l'ouverture, la pastille s'ouvre à la fin.
    const k = W < 768 ? 1 : Math.min(1, W / 1440);
    const fs = lerp(L.fs.start * k * Math.min(1, s), L.fs.big * k, tOpen);
    Object.assign(big.style, {
      fontSize: `${fs}px`,
      lineHeight: fs > 70 ? "0.96" : "1.08",
      letterSpacing: `${-fs / 24}px`,
      maxWidth: `${Math.min(1280, r[2] - 2 * L.cardPad)}px`,
      color: mixWhiteToNavy(tLight),
    });
    const tPast = clamp((tOpen - 0.55) / 0.45);
    if (tPast > 0.97) cycle.play(); // pastille ouverte (la valeur plafonne juste sous 1)
    Object.assign(pastille.style, {
      width: `${1.25 * fs * tPast}px`,
      marginLeft: `${0.25 * fs * tPast}px`,
      marginRight: `${0.25 * fs * tPast}px`,
      opacity: tPast,
    });
    // Nuit → jour.
    day.style.opacity = tLight;

    // É4 → É5 : chaque mot du grand titre glisse et rétrécit jusqu'à sa place dans le
    // titre final, en prenant sa couleur (mots d'accent en bleu) ; la pastille se referme.
    // Arrivés, les mots se superposent exactement au vrai titre, qui prend le relais.
    // (Grand titre centré dans la carte en CSS : plus de mesure à chaque image.)
    const bigColor = parseRgb(mixWhiteToNavy(tLight));
    if (tTabs > 0 && !morph) measureMorph();
    bigWords.forEach((w, i) => {
      const m = morph && morph[i];
      if (!m || tTabs <= 0) {
        w.style.transform = "";
        w.style.color = "";
        return;
      }
      const t = clamp(tTabs / 0.94); // déjà adouci par seg()
      w.style.transform = `translate(${m.dx * t}px, ${m.dy * t}px) scale(${lerp(1, m.sc, t)})`;
      w.style.color = mixRgb(bigColor, m.color, t);
    });
    bigWrap.style.transform = "";
    const tPastOut = clamp(tTabs / 0.4);
    pastille.style.opacity = tPast * (1 - tPastOut);
    pastille.style.transform = `translateY(-0.06em) scale(${1 - 0.5 * tPastOut})`;
    if (ctaCopy) {
      ctaCopy.style.opacity = 1 - clamp(tTabs / 0.3);
      ctaCopy.style.transform = `translateY(${lerp(0, 24, clamp(tTabs / 0.3))}px)`;
    }
    const swap = clamp((tTabs - 0.94) / 0.06);
    bigWrap.style.opacity = 1 - swap;
    title.style.transform = "";
    title.style.opacity = swap;
    const tm = ease(clamp((tTabs - 0.5) / 0.5));
    rest.forEach((child) => {
      child.style.opacity = tm;
      child.style.transform = `translateY(${lerp(40, 0, tm)}px)`;
    });
    const live = tTabs >= 0.9;
    if (live !== inertState) {
      inertState = live;
      content.style.pointerEvents = live ? "auto" : "none";
      content.inert = !live; // pas de focus clavier sur un contenu invisible
    }

    // Header : sombre tant que la carte nuit couvre le haut de l'écran.
    const dark = tOpen > 0.6 && tLight < 0.5;
    stage.setAttribute("data-header-theme", dark ? "dark" : "light");
  }

  measure();
  window.addEventListener("resize", onResize);
  // Police chargée après coup : les mots changent de largeur, trajets à remesurer.
  document.fonts?.ready.then(measure);
  // Contenu qui change de hauteur (onglet plus long…) : seulement carte plein écran.
  // Pendant l'ouverture, la carte s'élargit à chaque image et le contenu avec : la
  // mesure complète tournait à chaque image (saccades sur mobile).
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => {
      if (card.offsetWidth < stage.clientWidth - 1) return;
      if (content.offsetHeight !== contentH) measure();
    }).observe(content);
  }
  onScrollFrame(frame);
}

export function initMissionHub(root = document) {
  if (prefersReducedMotion()) return;
  root.querySelectorAll("[data-mission-hub]").forEach(setupHub);
}
