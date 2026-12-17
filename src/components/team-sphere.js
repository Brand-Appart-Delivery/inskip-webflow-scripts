// src/components/team-sphere.js — portraits de l'équipe sur une sphère 3D qui tourne
// (variante 1) ou en deux bandes qui défilent en sens opposés (variante 2, marquee.js).
//
// En place : composant « Section newsletter » (bloc .blog-news-mosaic).
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-team-sphere]                 bloc qui reçoit la scène (taille fixée en Webflow,
//                                      ex. aspect-ratio). Photos lues dans ses propres <img> :
//                                      une liste CMS Membres (image = champ Photo), masquée
//                                      en CSS. Sans <img>, lues sur les cartes
//                                      [data-equipe-member] de la page. Moins de 6 photos
//                                      (pages où Webflow refuse une liste CMS de plus) :
//                                      lues sur la page /equipe, chargée à l'approche du bloc.
// OPTIONS :
//   data-team-sphere-tiles="56"        nombre minimum de vignettes (photos répétées si besoin)
//   data-team-sphere-size="0.86"       diamètre en part de la hauteur du bloc
//   data-team-sphere-x="0.5"           centre de la sphère, en part de la largeur du bloc
//   data-team-sphere-y="0.5"           centre de la sphère, en part de la hauteur
//   Carte newsletter : size 1.45, x 0.28, y 0.8, tiles 220 (11 rangées) → grande sphère en bas à
//   gauche, coupée par la carte, on en voit le quart haut-droit.
//   data-team-sphere-speed="30"        variante 2 : vitesse des bandes en px/s
//
// Purement décorative : elle tourne seule, sans aucune interaction.
// Three.js est chargé à la demande depuis jsDelivr : rien dans le bundle.

import { prefersReducedMotion } from "../utils/motion.js";
import { isVariant2 } from "../utils/variant.js";
import { initMarquees } from "./marquee.js";

const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
// import() natif : esbuild (cible es2018) ne doit pas le transformer.
const loadModule = new Function("u", "return import(u)");

const BG = [6 / 255, 4 / 255, 40 / 255]; // bleu nuit du halo derrière la sphère
const BASE_PITCH = 0.22; // vue un peu du dessus
const AUTO_SPEED = 0.12; // rad/s, rotation au repos
const GAP = 0; // espace entre vignettes, en part de leur hauteur (0 = bord à bord)
const RADIUS = 0; // arrondi des coins, en part de leur hauteur (0 = coins vifs)

const MEMBER_IMG = "[data-equipe-member][data-equipe-slug] img:first-of-type";
const TEAM_PAGE = "/equipe";
const CACHE_KEY = "inskip-team-photos";
const MIN_PHOTOS = 6;

// Adresses des photos (une fois chacune), membres sans photo exclus.
function photoSrcs(imgs) {
  const srcs = new Set();
  imgs.forEach((img) => {
    if (img.classList.contains("w-dyn-bind-empty")) return; // membre sans photo
    const src = img.currentSrc || img.getAttribute("src");
    if (src) srcs.add(src);
  });
  return [...srcs];
}

// Photos à poser : celles du bloc, sinon les cartes de la page.
function readPhotos(host) {
  const own = [...host.querySelectorAll("img")];
  return photoSrcs(own.length ? own : [...document.querySelectorAll(MEMBER_IMG)]);
}

// Photos lues sur la page /equipe (une seule requête, gardées le temps de la visite).
let teamPhotos;
function fetchTeamPhotos() {
  if (teamPhotos) return teamPhotos;
  teamPhotos = (async () => {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY));
      if (Array.isArray(cached) && cached.length >= MIN_PHOTOS) return cached;
    } catch (e) {
      // stockage indisponible : on relit la page
    }
    const res = await fetch(TEAM_PAGE, { credentials: "same-origin" });
    if (!res.ok) return [];
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    const srcs = photoSrcs([...doc.querySelectorAll(MEMBER_IMG)]);
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(srcs));
    } catch (e) {
      // stockage plein ou bloqué : tant pis
    }
    return srcs;
  })().catch(() => []);
  return teamPhotos;
}

// Couleur de fond du bloc (pour fondre les bords de la sphère), sinon bleu nuit.
function readBg(host) {
  const m = getComputedStyle(host).backgroundColor.match(/[\d.]+/g);
  if (!m || (m[3] !== undefined && +m[3] === 0)) return BG;
  return m.slice(0, 3).map((v) => v / 255);
}

// Vignettes en rangées horizontales (portraits toujours droits), du haut vers le bas.
// On réduit leur taille jusqu'à avoir au moins `minTiles` places.
function buildSlots(minTiles) {
  const DEG = Math.PI / 180;
  let th = 26 * DEG; // hauteur d'une vignette (arc)
  let slots = [];
  for (let tries = 0; tries < 30; tries++) {
    slots = [];
    const tw = th * 0.78; // largeur réelle visée (portrait)
    const gap = th * GAP;
    const lats = [0];
    for (let lat = th + gap; lat + th / 2 < 78 * DEG; lat += th + gap) lats.push(lat, -lat);
    lats.sort((a, b) => b - a);
    lats.forEach((lat, row) => {
      const n = Math.floor((2 * Math.PI * Math.cos(lat)) / (tw + gap));
      if (n < 3) return;
      const shift = row % 2 ? 0.5 : 0; // rangées décalées : effet « brique »
      const step = (Math.PI * 2) / n; // la rangée est répartie sur tout le tour
      const phiLen = step - gap / Math.cos(lat);
      const width = phiLen * Math.cos(lat); // largeur réelle obtenue
      for (let i = 0; i < n; i++) {
        slots.push({ lat, lon: (i + shift) * step, th, tw: width, phiLen });
      }
    });
    if (slots.length >= minTiles) break;
    th *= 0.94;
  }
  return slots;
}

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vP;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vP = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Coins arrondis, photo en « cover », bords de la sphère assombris vers le fond,
// faces arrière (vues à travers les interstices) très sombres.
const FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform vec4 uCover;
  uniform float uAspect;
  uniform float uRadius;
  uniform vec3 uBg;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vP;
  void main() {
    vec2 halfSize = vec2(uAspect, 1.0) * 0.5;
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float r = max(uRadius, 0.0001);
    float d = length(max(abs(p) - halfSize + r, 0.0)) - r;
    float aa = fwidth(d) * 1.2;
    float mask = 1.0 - smoothstep(-aa, aa, d);
    if (mask <= 0.0) discard;

    vec3 col = vec3(0.13, 0.11, 0.33);
    if (uHasMap > 0.5) col = texture2D(uMap, vUv * uCover.xy + uCover.zw).rgb;

    float light;
    if (gl_FrontFacing) {
      float facing = dot(normalize(vN), normalize(cameraPosition - vP));
      light = mix(0.16, 1.0, smoothstep(0.05, 0.8, facing));
    } else {
      light = 0.11;
      col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))), 0.6);
    }
    gl_FragColor = vec4(mix(uBg, col, light), mask);
  }
`;

export function initTeamSphere(root = document) {
  root.querySelectorAll("[data-team-sphere]").forEach(setupHost);
}

function setupHost(host) {
  const own = readPhotos(host);
  // Pas assez de photos sur la page : on prendra celles de /equipe.
  const getPhotos = own.length >= MIN_PHOTOS ? () => Promise.resolve(own) : fetchTeamPhotos;
  let stage = null;

  // Photos et Three.js ne sont chargés qu'à l'approche du bloc.
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      getPhotos()
        .then((srcs) => {
          if (srcs.length < MIN_PHOTOS) return;
          if (isVariant2()) return buildMarquee(host, srcs);
          return loadModule(THREE_URL).then((THREE) => {
            // Scène décorative : masquée aux lecteurs d'écran.
            host.setAttribute("aria-hidden", "true");
            stage = document.createElement("div");
            stage.className = "team-sphere-stage";
            const canvas = document.createElement("canvas");
            stage.append(canvas);
            host.append(stage);
            const photos = srcs.map((src) => ({ slug: src, src }));
            start(THREE, host, stage, canvas, photos);
          });
        })
        .catch((err) => {
          console.warn("[Inskip] sphère équipe :", err);
          stage?.remove();
        });
    },
    { rootMargin: "400px 0px" }
  );
  io.observe(host);
}

// Variante 2 : portraits en deux bandes qui défilent en sens opposés (sans Three.js).
function buildMarquee(host, srcs) {
  host.setAttribute("aria-hidden", "true");
  const wrap = document.createElement("div");
  wrap.className = "team-marquee";
  wrap.setAttribute("data-marquee", "");
  wrap.setAttribute("data-marquee-rows", "2");
  wrap.setAttribute("data-marquee-speed", host.dataset.teamSphereSpeed || "30");
  const track = document.createElement("div");
  track.setAttribute("data-marquee-track", "");
  srcs.forEach((src) => {
    const item = document.createElement("div");
    item.className = "team-marquee-item";
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.decoding = "async";
    item.append(img);
    track.append(item);
  });
  wrap.append(track);
  host.append(wrap);
  initMarquees(host);
}

function start(THREE, section, stage, canvas, members) {
  const size = +section.dataset.teamSphereSize || 0.86;
  const posX = section.dataset.teamSphereX ? +section.dataset.teamSphereX : 0.5;
  const posY = section.dataset.teamSphereY ? +section.dataset.teamSphereY : 0.5;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (e) {
    stage.remove();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const reduced = prefersReducedMotion();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const globe = new THREE.Group();
  scene.add(globe);

  // Une texture par membre, partagée par ses éventuels doublons.
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures = new Map();
  const loads = members.map(
    (m) =>
      new Promise((resolve) => {
        loader.load(
          m.src,
          (tex) => {
            tex.colorSpace = THREE.NoColorSpace; // couleurs brutes : pas de conversion
            tex.anisotropy = Math.min(4, maxAniso);
            textures.set(m.slug, tex);
            resolve();
          },
          undefined,
          () => resolve()
        );
      })
  );

  const minTiles = Math.max(members.length, +section.dataset.teamSphereTiles || 0);
  const slots = buildSlots(minTiles);
  const bg = new THREE.Vector3(...readBg(section));

  const tiles = slots.map((slot, i) => {
    const member = members[i % members.length];
    const geo = new THREE.SphereGeometry(
      1,
      10,
      8,
      slot.lon - slot.phiLen / 2,
      slot.phiLen,
      Math.PI / 2 - slot.lat - slot.th / 2,
      slot.th
    );
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.DoubleSide,
      alphaToCoverage: true,
      uniforms: {
        uMap: { value: null },
        uHasMap: { value: 0 },
        uCover: { value: new THREE.Vector4(1, 1, 0, 0) },
        uAspect: { value: slot.tw / slot.th },
        uRadius: { value: RADIUS },
        uBg: { value: bg },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData = { member };
    globe.add(mesh);
    return mesh;
  });

  // Photo en « cover » dans chaque vignette, une fois l'image connue.
  Promise.all(loads).then(() => {
    tiles.forEach((mesh) => {
      const tex = textures.get(mesh.userData.member.slug);
      if (!tex) return;
      const u = mesh.material.uniforms;
      const tileRatio = u.uAspect.value;
      const imgRatio = tex.image.width / tex.image.height;
      if (imgRatio > tileRatio) {
        const sx = tileRatio / imgRatio;
        u.uCover.value.set(sx, 1, (1 - sx) / 2, 0);
      } else {
        const sy = imgRatio / tileRatio;
        u.uCover.value.set(1, sy, 0, (1 - sy) / 2);
      }
      u.uMap.value = tex;
      u.uHasMap.value = 1;
    });
    ready = true;
  });

  // --- Taille : diamètre = `size` × hauteur du bloc ; centre placé en (posX, posY)
  // en décalant le cadre de la caméra (la sphère reste vue de face, sans déformation).
  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const target = height * size;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    camera.position.set(0, 0, (1.04 * height) / (target * tan));
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(width, height, width * (0.5 - posX), height * (0.5 - posY), width, height);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // --- Rotation automatique.
  // Pas d'entrée animée : la sphère est d'emblée à sa place et à sa taille.
  let yaw = -Math.PI / 2;

  // --- Boucle : ne tourne que si la section est visible et l'onglet actif.
  let ready = false;
  let visible = false;
  let raf = 0;
  let prev = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (prev || now)) / 1000);
    prev = now;
    if (!ready) return;

    if (!reduced) yaw += AUTO_SPEED * dt;
    globe.rotation.set(BASE_PITCH, yaw, 0);

    renderer.render(scene, camera);
  }

  function run() {
    const should = visible && !document.hidden;
    if (should && !raf) {
      prev = 0;
      raf = requestAnimationFrame(frame);
    } else if (!should && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }
  new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    run();
  }).observe(section);
  document.addEventListener("visibilitychange", run);
}
