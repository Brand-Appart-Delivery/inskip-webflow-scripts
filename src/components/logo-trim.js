// src/components/logo-trim.js — logos recadrés sur leur dessin, à taille optique égale.
//
// Les logos du CMS sont des PNG 560 × 240 avec le logo centré et beaucoup de vide
// autour (plus ou moins selon le client) : impossible de les aligner à gauche en CSS.
// Le script lit les pixels de l'image (le CDN Webflow autorise CORS), trouve le
// cadre du dessin, remplace l'image par sa version recadrée et lui donne une
// surface constante : un logo large et un logo carré pèsent pareil à l'œil.
//
// STRUCTURE (attribut à poser dans Webflow) :
//   img[data-logo-trim]        le logo (ex. cards de /clients)
// OPTIONS :
//   data-logo-trim="4200"      surface visée en px² (4200 par défaut)
//   data-logo-max-h="44"       hauteur maximale en px (44 par défaut)
//   data-logo-max-w="170"      largeur maximale en px (170 par défaut)
// ÉTAT : .is-logo-wait (masqué le temps du calcul), retiré ensuite.
// ÉVÉNEMENT : "inskip:logo-trim" (remonte) quand un logo est prêt (recadré ou non) ;
// marquee.js s'en sert pour recalculer sa boucle.
// Si la lecture échoue (CORS, image absente) : le logo reste tel quel.

const AREA = 4200;
const MAX_H = 44;
const MAX_W = 170;
const MIN_H = 20;

// Cadre des pixels visibles (alpha > 20) d'une image chargée en CORS.
function boundsOf(img) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;
  let left = w;
  let right = -1;
  let top = h;
  let bottom = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 20) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < 0) return null;
  return { canvas, x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

function load(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function trim(el) {
  const src = el.currentSrc || el.src;
  if (!src) return;
  const box = boundsOf(await load(src));
  if (!box) return;

  // Version recadrée de l'image.
  const out = document.createElement("canvas");
  out.width = box.w;
  out.height = box.h;
  out.getContext("2d").drawImage(box.canvas, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);

  // Taille : surface constante, bornée en hauteur et en largeur.
  const area = parseFloat(el.getAttribute("data-logo-trim")) || AREA;
  const maxH = parseFloat(el.getAttribute("data-logo-max-h")) || MAX_H;
  const maxW = parseFloat(el.getAttribute("data-logo-max-w")) || MAX_W;
  const ratio = box.w / box.h;
  let height = Math.sqrt(area / ratio);
  height = Math.min(maxH, Math.max(MIN_H, height), maxW / ratio);

  el.removeAttribute("srcset");
  el.removeAttribute("sizes");
  el.src = out.toDataURL("image/png");
  el.style.height = `${Math.round(height)}px`;
  el.style.width = `${Math.round(height * ratio)}px`;
  el.style.maxWidth = "none";
  el.style.marginLeft = "0";
}

export function initLogoTrim(root = document) {
  const logos = [...root.querySelectorAll("img[data-logo-trim]")];
  if (!logos.length) return;

  logos.forEach((el) => {
    el.classList.add("is-logo-wait");
    // Petits fichiers : chargés tout de suite. En « lazy », un logo hors de sa bande
    // (masquée par overflow) ne se chargeait jamais et restait caché, copies comprises.
    if (el.loading === "lazy") el.loading = "eager";

    // Fin du recadrage, réussi ou non : le logo réapparaît et l'événement prévient
    // le marquee de refaire ses copies (sinon des copies faites pendant l'attente
    // restent cachées). Filet : au plus tard 4 s après, même si rien n'a répondu.
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      el.classList.remove("is-logo-wait");
      el.dispatchEvent(new CustomEvent("inskip:logo-trim", { bubbles: true }));
    };
    const fallback = setTimeout(finish, 4000);
    const run = () =>
      trim(el)
        .catch(() => {})
        .finally(() => {
          clearTimeout(fallback);
          finish();
        });
    if (el.complete && el.naturalWidth) run();
    else {
      el.addEventListener("load", run, { once: true });
      el.addEventListener("error", finish, { once: true });
    }
  });
}
