// src/animations/hover-scale.js — zoom au survol proportionné à la taille de l'élément.
//
// Un même facteur (×1.04) ne se ressent pas pareil sur une vignette de 100 px et sur
// une bannière de 1000 px : le bord bouge de 2 px dans un cas, de 20 px dans l'autre.
// Ici, au survol (ou au focus), chaque image qui zoome reçoit --hover-scale, calculé
// pour que son bord se déplace d'environ TARGET px, quelle que soit sa taille
// (borné entre MIN et MAX). Les styles l'utilisent : scale(var(--hover-scale, 1.04)).
//
// STRUCTURE (rien à poser : ce sont les zooms existants) :
//   [data-hover-zoom]                       image ou bloc qui zoome (_hover.scss)
//   [data-clients-case] > img               cartes de la page Clients
//   [data-equipe-member] img                portraits des membres (_member-panel.scss)
// Calcul à la volée au survol : marche aussi pour les cartes ajoutées après coup
// (fiches recopiées sur les bureaux, articles chargés plus tard…).

const TARGET = 12; // déplacement ressenti du bord, en px
const MIN = 1.015;
const MAX = 1.05;

const ZOOMS = "[data-hover-zoom], [data-clients-case] > img, [data-equipe-member] img";

// Taille « ressentie » : moyenne géométrique largeur × hauteur (taille de mise en page,
// sans le zoom en cours).
function scaleFor(el) {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  if (!w || !h) return null;
  const size = Math.sqrt(w * h);
  return Math.min(MAX, Math.max(MIN, 1 + (2 * TARGET) / size));
}

// Bloc dont le survol déclenche un zoom : la carte (lien, membre) ou,
// à défaut, le parent direct d'un [data-hover-zoom] (règle « :hover > [data-hover-zoom] »).
const TRIGGER = "a, [data-equipe-member], [data-clients-case], :has(> [data-hover-zoom])";

function update(from) {
  // Lien de couverture posé à côté de l'image (cartes d'études de cas) : ce bloc-là
  // n'a pas d'image, on remonte au bloc suivant (3 au plus).
  let card = from instanceof Element ? from.closest(TRIGGER) : null;
  for (let i = 0; card && i < 3; i++, card = card.parentElement?.closest(TRIGGER)) {
    const zooms = card.querySelectorAll(ZOOMS);
    if (!zooms.length) continue;
    zooms.forEach((el) => {
      const scale = scaleFor(el);
      if (scale) el.style.setProperty("--hover-scale", scale.toFixed(4));
    });
    return;
  }
}

export function initHoverScale(root = document) {
  root.addEventListener("pointerover", (e) => update(e.target), { passive: true });
  root.addEventListener("focusin", (e) => update(e.target));
}
