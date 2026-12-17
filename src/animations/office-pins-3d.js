// src/animations/office-pins-3d.js — repères des bureaux en volume (Three.js), sur la
// carte géo (office-map-geo.js). Variante 1 seulement.
//
// Rien à poser dans Webflow. Un canvas WebGL se pose sur la carte et dessine chaque
// bureau en 3D : tuile bleu nuit vernie, biseautée, chevron vert en relief (matières
// en matcap, légères à afficher). Les pastilles SVG restent en place, invisibles : elles
// gardent le survol, le clic vers la page du bureau, le focus clavier et le lien avec
// la liste des bureaux (office-list.js). Le canvas ne reçoit aucun clic.
//
// Three.js est chargé depuis jsDelivr quand la carte approche de l'écran (hors bundle).
// Sans WebGL, ou si le chargement échoue : les pastilles SVG réapparaissent.
//
// Mouvement :
//   - apparition : la tuile bascule en place au moment où sa liaison arrive
//     (--pin-delay posé par office-map.js), comme les pastilles SVG ;
//   - survol, focus, bureau courant (.is-current) : la tuile se soulève et se tourne
//     vers l'écran ; les autres s'estompent comme leur pastille SVG ;
//   - souris : léger balancement tant que la carte est visible. Écran tactile : rien
//     n'est redessiné en continu, seulement pendant une animation.
//   Mouvement réduit : tuiles posées, sans apparition ni balancement.
// ÉTAT : .is-pins-3d sur la carte (pastilles SVG masquées : _office-map.scss).

import { CHEVRON, BADGE } from "./office-map-geo.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { hasFinePointer } from "../utils/env.js";

const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
const PAD = 40; // px de canvas autour de la carte : une tuile soulevée n'est pas coupée
const SIZE = 1.12; // tuile un peu plus grande que la pastille SVG (le volume l'amincit)
const TILT_X = 0.42; // inclinaison au repos : on voit le dessus de la tuile
const TILT_Y = 0.38; // tournée vers la droite (on voit son flanc gauche)
const ENTER_MS = 900;

let threePromise = null;
const loadThree = () => (threePromise ||= import(/* @vite-ignore */ THREE_URL));

// Courbe « back » : léger dépassement à l'arrivée, comme $ease-back des pastilles.
const easeBack = (t) => {
  const c = 1.7;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};
const clamp = (v) => Math.min(1, Math.max(0, v));

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

// Tracé « d » (commandes absolues M C L Z) -> formes Three, centrées, y vers le haut.
function chevronShapes(THREE) {
  const tokens = CHEVRON.match(/[MCLZ]|-?\d*\.?\d+/g);
  const shapes = [];
  const half = BADGE / 2;
  const X = (v) => v - half;
  const Y = (v) => half - v;
  let shape = null;
  let cmd = "";
  for (let i = 0; i < tokens.length; ) {
    if (/[MCLZ]/.test(tokens[i])) cmd = tokens[i++];
    const n = () => parseFloat(tokens[i++]);
    if (cmd === "M") {
      shape = new THREE.Shape();
      shapes.push(shape);
      shape.moveTo(X(n()), Y(n()));
      cmd = "L";
    } else if (cmd === "L") shape.lineTo(X(n()), Y(n()));
    else if (cmd === "C") shape.bezierCurveTo(X(n()), Y(n()), X(n()), Y(n()), X(n()), Y(n()));
    else if (cmd === "Z") shape = null;
  }
  return shapes;
}

// Carré arrondi centré.
function roundedSquare(THREE, size, radius) {
  const s = new THREE.Shape();
  const h = size / 2;
  s.moveTo(-h + radius, -h);
  s.lineTo(h - radius, -h);
  s.quadraticCurveTo(h, -h, h, -h + radius);
  s.lineTo(h, h - radius);
  s.quadraticCurveTo(h, h, h - radius, h);
  s.lineTo(-h + radius, h);
  s.quadraticCurveTo(-h, h, -h, h - radius);
  s.lineTo(-h, -h + radius);
  s.quadraticCurveTo(-h, -h, -h + radius, -h);
  return s;
}

// Matcap : éclairage et reflets peints d'avance sur une petite sphère (canvas 2D),
// appliqués selon l'orientation de chaque face. Shader très léger, pas de calcul de
// reflets : la 3D ne ralentit pas l'arrivée sur la carte.
//   base : couleur de la matière ; light : reflet de la fenêtre (haut gauche) ;
//   rim : liseré froid sur le bord bas droit, comme les chevrons du site.
function matcap(THREE, { base, dark, light, rim }) {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const r = size / 2;
  // Sphère : couleur exacte au centre (face avant), plus sombre vers les bords
  // (flancs et biseaux).
  let grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, base);
  grad.addColorStop(0.5, base);
  grad.addColorStop(1, dark);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  // Liseré froid sur le bord.
  grad = g.createRadialGradient(r * 1.25, r * 1.3, r * 0.55, r, r, r * 1.02);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, rim);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  // Reflet net de la fenêtre (vernis).
  grad = g.createRadialGradient(r * 0.45, r * 0.4, 0, r * 0.45, r * 0.4, r * 0.4);
  grad.addColorStop(0, light);
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Temps mort du navigateur (2 s au plus).
const idle = () =>
  new Promise((resolve) =>
    "requestIdleCallback" in window ? requestIdleCallback(resolve, { timeout: 2000 }) : setTimeout(resolve, 200),
  );

export function setupPins3d(map) {
  if (!hasWebGL()) return;
  // Pastilles SVG masquées dès maintenant (pas de saut à l'arrivée de la 3D).
  map.classList.add("is-pins-3d");
  const fallback = () => map.classList.remove("is-pins-3d");

  const start = () =>
    loadThree()
      // Préparation (géométries, reflets, shaders) dans un temps mort du navigateur.
      .then((THREE) => idle().then(() => run(THREE, map)))
      .catch((err) => {
        console.warn("[Inskip] repères 3D indisponibles :", err);
        fallback();
      });

  if (typeof IntersectionObserver === "undefined") return start();
  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      start();
    },
    // Bien avant l'arrivée : tout est prêt quand la carte entre dans l'écran.
    { rootMargin: "1200px 0px" },
  );
  io.observe(map);
}

function run(THREE, map) {
  const reduced = prefersReducedMotion();
  const fine = hasFinePointer();

  // Canvas posé sur la carte, un peu plus grand qu'elle.
  if (getComputedStyle(map).position === "static") map.style.position = "relative";
  const canvas = document.createElement("canvas");
  canvas.setAttribute("data-office-pins-3d", "");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = `position:absolute;left:${-PAD}px;top:${-PAD}px;pointer-events:none;z-index:2`;
  map.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, fine ? 2 : 1.5));
  // Pas de tone mapping : couleurs de la charte exactes (bleu nuit, vert).
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();

  // Caméra orthographique en px CSS : x vers la droite, y vers le haut, origine en
  // haut à gauche du canvas (les tuiles tombent exactement sur leurs pastilles).
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -500, 500);
  camera.position.z = 100;

  // Géométries communes : tuile biseautée, chevron en relief posé sur sa face.
  const BEVEL = 1.3;
  const DEPTH = 6;
  const tileGeo = new THREE.ExtrudeGeometry(roundedSquare(THREE, BADGE - BEVEL * 2, 4.2 - BEVEL), {
    depth: DEPTH,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 4,
    curveSegments: 10,
  });
  tileGeo.translate(0, 0, -DEPTH / 2);
  const chevGeo = new THREE.ExtrudeGeometry(chevronShapes(THREE), {
    depth: 1.2,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.3,
    bevelSegments: 3,
    curveSegments: 8,
  });
  chevGeo.translate(0, 0, DEPTH / 2 + BEVEL - 0.2);

  // Caméra orthographique : le regard est le même partout (le shader matcap de Three
  // le déduit de la position, ce qui teintait les tuiles selon leur place sur la carte).
  const ortho = (mat) => {
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "vec3 viewDir = normalize( vViewPosition );",
        "vec3 viewDir = vec3( 0.0, 0.0, 1.0 );",
      );
    };
    return mat;
  };
  const tileMat = new THREE.MeshMatcapMaterial({
    matcap: matcap(THREE, { base: "#160b4c", dark: "#04011a", light: "rgba(255,255,255,0.6)", rim: "rgba(111,141,255,0.6)" }),
    transparent: true,
  });
  ortho(tileMat);
  const chevMat = new THREE.MeshMatcapMaterial({
    matcap: matcap(THREE, { base: "#dae94f", dark: "#9fae25", light: "rgba(255,255,255,0.7)", rim: "rgba(255,255,255,0.2)" }),
    transparent: true,
  });
  ortho(chevMat);

  let pins = [];
  let width = 0;
  let height = 0;
  let enterAt = 0; // instant où la carte est entrée dans l'écran (.is-in)
  // Carte sans apparition (mouvement réduit) : tuiles posées tout de suite.
  const instant = reduced || !map.classList.contains("is-map-ready");
  // Three.js arrivé après l'entrée de la carte : les tuiles apparaissent en cascade.
  const late = map.classList.contains("is-in");

  const delayOf = (el) => {
    const v = getComputedStyle(el).getPropertyValue("--pin-delay").trim();
    if (v) return parseFloat(v) * (v.endsWith("ms") ? 1 : 1000);
    const i = parseFloat(getComputedStyle(el).getPropertyValue("--i")) || 0;
    return 600 + i * 150;
  };

  // Lit les pastilles du SVG actuel : position (centre de la pastille) en px CSS.
  function sync() {
    const svg = map.querySelector(":scope > [data-office-map-svg]");
    if (!svg) return;
    // Position réelle du SVG dans la carte (matrice écran) : juste même si le SVG ne
    // remplit pas toute la carte (redessin sauté, « meet ») ou si un parent est
    // transformé (zoom, apparition) ; k ramène les px écran aux px de mise en page.
    const r = map.getBoundingClientRect();
    const ctm = svg.getScreenCTM();
    if (!ctm || !map.offsetWidth) return;
    const k = r.width / map.offsetWidth || 1;
    width = map.offsetWidth;
    height = map.offsetHeight;
    const scale = Math.hypot(ctm.a, ctm.b) / k;
    const old = new Map(pins.map((p) => [p.name, p]));
    pins.forEach((p) => scene.remove(p.group));
    pins = [...svg.querySelectorAll("[data-office-map-pin]")].map((el, i) => {
      const name = el.getAttribute("data-office-map-pin");
      const m = (el.getAttribute("transform") || "").match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/);
      const x = m ? parseFloat(m[1]) : 0;
      const y = m ? parseFloat(m[2]) : 0;
      const prev = old.get(name);
      const group = prev?.group || new THREE.Group();
      if (!prev) {
        const tile = new THREE.Mesh(tileGeo, ortho(tileMat.clone()));
        const chev = new THREE.Mesh(chevGeo, ortho(chevMat.clone()));
        group.add(tile, chev);
      }
      const sx = (ctm.a * x + ctm.c * y + ctm.e - r.left) / k;
      const sy = (ctm.b * x + ctm.d * y + ctm.f - r.top) / k;
      group.userData.base = { x: sx + PAD, y: -(sy + PAD), s: scale * SIZE };
      scene.add(group);
      return {
        name,
        el,
        group,
        i,
        delay: delayOf(el),
        lift: prev?.lift || 0,
        fade: prev?.fade ?? 1,
        appear: prev?.appear ?? (instant ? 1 : 0),
      };
    });
    const w = width + PAD * 2;
    const h = height + PAD * 2;
    renderer.setSize(w, h, true);
    camera.right = w;
    camera.bottom = -h;
    camera.updateProjectionMatrix();
    kick();
  }

  // Boucle : tourne seulement quand c'est utile (animation en cours, ou balancement
  // à la souris tant que la carte est visible).
  let raf = 0;
  let last = 0;
  let visible = true;
  const swing = fine && !reduced;

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    let busy = false;
    const t = now / 1000;
    const k = 1 - Math.exp(-dt * 10);

    pins.forEach((p) => {
      // Apparition, à l'arrivée de la liaison.
      if (p.appear < 1) {
        if (enterAt) p.appear = clamp((now - enterAt - p.delay) / ENTER_MS);
        busy = true;
      }
      // Survol / focus / bureau courant : la tuile se soulève et se tourne vers nous.
      const on = p.el.matches(":hover, :focus-visible, .is-current") ? 1 : 0;
      p.lift += (on - p.lift) * (reduced ? 1 : k);
      // Estompage : suit l'opacité de la pastille SVG (transition CSS).
      const fade = parseFloat(getComputedStyle(p.el).opacity) || 0;
      if (Math.abs(fade - p.fade) > 0.002 || Math.abs(on - p.lift) > 0.002) busy = true;
      p.fade = fade;

      const e = easeBack(p.appear);
      const { x, y, s } = p.group.userData.base;
      const sway = swing ? Math.sin(t * 0.9 + p.i * 1.7) : 0;
      p.group.visible = p.appear > 0;
      p.group.position.set(x, y + (1 - Math.min(1, e)) * 18 + p.lift * 4 + sway * 0.8, p.lift * 20);
      p.group.scale.setScalar(s * Math.max(0.001, e) * (1 + p.lift * 0.14));
      p.group.rotation.set(
        TILT_X * (1 - p.lift * 0.75) + (1 - Math.min(1, e)) * 0.9,
        TILT_Y * (1 - p.lift) + sway * 0.06 + (1 - Math.min(1, e)) * 1.2,
        0,
      );
      p.group.children.forEach((mesh) => (mesh.material.opacity = fade));
    });

    renderer.render(scene, camera);
    if (busy || (swing && visible)) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function kick() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  // Entrée de la carte dans l'écran (.is-in posé par office-map.js).
  const watchIn = () => {
    if (map.classList.contains("is-in") && !enterAt) {
      enterAt = performance.now();
      pins.forEach((p) => (p.delay = late ? p.i * 120 : delayOf(p.el)));
      kick();
    }
  };
  new MutationObserver(watchIn).observe(map, { attributes: true, attributeFilter: ["class"] });

  // Survol, focus, bureau courant : on relance la boucle.
  ["pointerover", "pointerout", "focusin", "focusout"].forEach((type) => map.addEventListener(type, kick));
  new MutationObserver(kick).observe(map, { attributes: true, subtree: true, attributeFilter: ["class"] });

  // Carte redessinée (format changé) ou redimensionnée : on se recale.
  map.addEventListener("office-map:drawn", sync);
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(sync).observe(map);
  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) kick();
    }).observe(map);
  }

  sync();
  // Shaders compilés en tâche de fond (tuiles rendues visibles le temps de la
  // compilation) : pas de saccade au premier affichage.
  const shown = pins.map((p) => p.group.visible);
  pins.forEach((p) => (p.group.visible = true));
  const compiled = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve();
  compiled
    .catch(() => {})
    .then(() => {
      pins.forEach((p, i) => (p.group.visible = shown[i]));
      watchIn();
      kick();
    });
}
