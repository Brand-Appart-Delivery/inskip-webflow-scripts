// src/utils/pastille-cycle.js — défilement image par image dans une pastille photo.
//
// Utilisé par la pastille du titre du hero (animations/hero-intro.js, accueil) et celle
// du grand titre de la section Missions (sections/mission-hub.js). Une fois la pastille
// ouverte, quelques images défilent une à une puis elle revient sur son image d'origine.
// Pas de fondu : chaque image se dévoile de gauche à droite (effet « reveal » avec parallaxe)
// et avance doucement (léger zoom continu tant qu'elle est visible).
// Mouvement réduit : pas de défilement, l'image d'origine reste.
//
// OPTIONS (sur l'image source masquée : [data-hero-pastille] ou [data-hub-pastille]) :
//   data-pastille-images="sélecteur"  images à faire défiler (ex. "[data-mission-panel] img")
//   data-pastille-page="/clients"     page où lire ces images (sinon : la page courante)
//   data-pastille-count="6"           nombre d'images tirées au hasard (défaut 6)
//   data-pastille-step="0.9"          durée d'affichage de chaque image, en s (défaut 0.9)
// Sans data-pastille-images, le module appelant donne ses valeurs par défaut.

import { prefersReducedMotion } from "./motion.js";
import { fetchPage, readCache, writeCache } from "./fetch-page.js";

const CACHE_PREFIX = "inskip-pastille:";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const MIN_WIDTH = 400; // largeur mini de la variante choisie dans un srcset (px)
const WAIT_MAX = 6000; // ms : images pas prêtes passé ce délai → pas de défilement

// Plus petite variante du srcset assez nette pour la pastille, sinon src.
function bestSrc(img) {
  const set = (img.getAttribute("srcset") || "")
    .split(",")
    .map((part) => part.trim().split(/\s+/))
    .map(([url, w]) => ({ url, w: parseInt(w, 10) || 0 }))
    .filter((c) => c.url && c.w >= MIN_WIDTH)
    .sort((a, b) => a.w - b.w);
  return set.length ? set[0].url : img.getAttribute("src") || "";
}

function uniqueSrcs(imgs) {
  return [...new Set(imgs.map(bestSrc).filter((src) => src && !src.startsWith("data:")))];
}

// Adresses des images d'une autre page (gardées le temps de la visite).
async function fetchSrcs(page, selector) {
  const key = `${CACHE_PREFIX}${page}|${selector}`;
  const cached = readCache(key);
  if (Array.isArray(cached) && cached.length) return cached;
  const doc = await fetchPage(page);
  const srcs = doc ? uniqueSrcs([...doc.querySelectorAll(selector)]) : [];
  if (srcs.length) writeCache(key, srcs);
  return srcs;
}

// Tirage au hasard de `count` adresses (sans l'image d'origine).
function sample(srcs, count, exclude) {
  const pool = srcs.filter((src) => src !== exclude);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

// Préchargement après le chargement de la page (ne gêne pas les images visibles).
function afterLoad() {
  return document.readyState === "complete"
    ? Promise.resolve()
    : new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));
}

// Images chargées ET décodées : ce sont ces éléments-là qui seront affichés,
// pour qu'aucune image n'apparaisse vide le temps d'une frame (clignotement).
async function preload(srcs) {
  await afterLoad();
  const loaded = await Promise.all(
    srcs.map((src) => {
      const img = new Image();
      img.decoding = "sync";
      img.alt = "";
      img.src = src;
      return img.decode().then(
        () => img,
        () => null,
      );
    }),
  );
  return loaded.filter(Boolean);
}

/**
 * Prépare le défilement d'une pastille.
 * `source` : image source masquée (porte les options) ; `pastille` : élément affiché,
 * qui contient l'image d'origine ; `defaults` : { images, page } si l'image source
 * n'a pas d'option. Renvoie { play } : play() lance le défilement (une seule fois).
 */
export function preparePastilleCycle(source, pastille, defaults = {}) {
  const noop = { play() {} };
  if (!source || !pastille || prefersReducedMotion()) return noop;
  const selector = source.dataset.pastilleImages || defaults.images;
  if (!selector) return noop;
  const page = source.dataset.pastillePage || defaults.page || "";
  const count = parseInt(source.dataset.pastilleCount, 10) || 6;
  const step = (parseFloat(source.dataset.pastilleStep) || 0.9) * 1000;
  const original = pastille.querySelector("img");
  if (!original) return noop;
  const originalSrc = original.currentSrc || original.src;

  const list = page ? fetchSrcs(page, selector) : Promise.resolve(uniqueSrcs([...document.querySelectorAll(selector)]));
  // L'image d'origine passe en dernier : la pastille se pose dessus.
  const ready = list.then((srcs) => preload([...sample(srcs, count, originalSrc), originalSrc]));

  let played = false;
  return {
    play() {
      if (played) return;
      played = true;
      const timeout = new Promise((resolve) => setTimeout(() => resolve(null), WAIT_MAX));
      Promise.race([ready, timeout]).then((imgs) => {
        if (!imgs || imgs.length < 3 || prefersReducedMotion()) return;
        run(pastille, imgs, step);
      });
    },
  };
}

// Défilement « reveal » : la nouvelle image se dévoile de gauche à droite (bord net,
// pas de fondu) en glissant un peu dans son cadre, pendant que la précédente part vers
// la droite plus lentement (parallaxe). Le rythme ralentit un peu à la fin, avant de se
// poser sur l'image d'origine.
const REVEAL_EASE = "cubic-bezier(0.76, 0, 0.24, 1)";
const SHIFT = 30; // % de glissement de l'image dans son cadre
const ZOOM = 1.12; // échelle d'arrivée : l'image avance doucement (zoom) pendant qu'elle est visible

function run(pastille, layers, step) {
  pastille.classList.add("is-cycling");
  let i = 0;
  const next = () => {
    const layer = layers[i];
    const last = i === layers.length - 1;
    // Image affichée jusqu'ici : dernière couche, ou l'image d'origine au 1er passage.
    const previous = pastille.lastElementChild;
    layer.className = "pastille-layer";
    pastille.appendChild(layer);
    const options = { duration: Math.min(900, step * 0.85), easing: REVEAL_EASE };
    // Léger zoom continu (propriété « scale », indépendante du translate) : il dure
    // toute la présence de l'image, sortie comprise, pour que la pastille bouge sans arrêt.
    // La dernière image garde son zoom final.
    layer.animate([{ scale: 1 }, { scale: ZOOM }], {
      duration: step * (last ? 3 : 2.6),
      easing: last ? "cubic-bezier(0.22, 1, 0.36, 1)" : "cubic-bezier(0.33, 0, 0.67, 1)",
      fill: "forwards",
    });
    // Bord visible = décalage + part découverte : il balaie la pastille de 0 à 100 %.
    layer.animate(
      [
        { transform: `translateX(-${SHIFT}%)`, clipPath: `inset(0 ${100 - SHIFT}% 0 0)` },
        { transform: "translateX(0)", clipPath: "inset(0 0% 0 0)" },
      ],
      options,
    );
    const out = previous
      ? previous.animate([{ transform: "translateX(0)" }, { transform: `translateX(${SHIFT}%)` }], {
          ...options,
          fill: "forwards",
        })
      : null;
    (out ? out.finished : Promise.resolve())
      .then(() => {
        // Couche recouverte : retirée. L'image d'origine reste dessous (cachée par la
        // couche du dessus), remise à sa place.
        if (previous?.classList.contains("pastille-layer")) previous.remove();
        else out?.cancel();
        if (last) pastille.classList.remove("is-cycling");
      })
      .catch(() => {});
    i += 1;
    if (i < layers.length) {
      const progress = i / layers.length;
      setTimeout(next, step * (1 + 0.5 * progress * progress));
    }
  };
  next();
}
