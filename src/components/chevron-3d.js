// src/components/chevron-3d.js — chevrons de fond en volume (WebGL).
//
// STRUCTURE : un bloc vide [data-chevron-3d], dimensionné dans Webflow (356 × 446 au
//   ratio du chevron). Le tracé du chevron est dans ce fichier : plus de SVG dans
//   Webflow (l'ancien SVG est sauvegardé dans webflow/chevron-svg-fallback.html).
//   S'il reste un SVG dans le bloc, il est caché (CSS) : jamais de repli affiché.
//   Le bloc peut aussi porter data-parallax : la parallaxe déplace le bloc, la 3D suit.
// Variante 2 (utils/variant.js) : pas de 3D, le SVG d'origine (tracé et dégradés
//   blancs du chevron de l'accueil) est posé dans le bloc à la place.
// OPTION : data-chevron-3d-intensity="2.5" : chevron plus marqué (1 par défaut),
//   utile sur fond clair où le blanc translucide se voit peu.
//
// Rendu : volume discret, dans l'esprit du SVG d'origine (sans reflet ni effet verre) :
//   - face avant translucide comme le SVG, mais on ne voit pas l'arrière à travers
//     (passe de profondeur d'abord : seules les surfaces les plus proches sont peintes) ;
//   - flancs en dégradé : visibles au bord avant, ils s'effacent vers l'arrière ;
//   - contours fins en trait, comme le stroke du SVG ;
//   - fondu vers le bas (dégradé de la forme + masque du canvas) dans le fond.
// WebGL direct, sans Three.js : rien à télécharger, le chevron s'affiche à la première
//   image après le chargement de main.js.
// Mouvement : léger balancement continu et petite rotation au scroll, aucune
//   interaction. Un chevron visible au chargement pivote de 45° vers sa pose en
//   glissant un peu depuis son côté, avec un départ et une arrivée doux (sans fondu).
//   Statique et sans entrée si mouvement réduit.
// Écran tactile (mobile, tablette) : rendu allégé pour un scroll fluide. Définition
//   plafonnée à 1,5, 30 images/s, pas de rotation au scroll, et rien n'est redessiné
//   pendant le défilement : la page glisse sans attendre le WebGL.

import { prefersReducedMotion } from "../utils/motion.js";
import { isVariant2 } from "../utils/variant.js";
import { hasFinePointer } from "../utils/env.js";

// Tracé du chevron (viewBox 0 0 356.3 446) : grand chevron + petit triangle à gauche
const CHEVRON_D =
  "M176.729 0.5C181.13 0.5 185.286 2.52256 188.001 5.98535L355.037 219.042C356.048 220.331 356.054 222.142 355.054 223.438L188.001 439.927C185.289 443.441 181.1 445.499 176.661 445.499H48.707C44.2904 445.499 41.7619 440.465 44.3984 436.922L204.891 221.233L44.5244 9.11035C41.8497 5.5722 44.3741 0.5 48.8096 0.5H176.729Z" +
  "M0.5 127.412C0.5 124.077 4.65849 122.553 6.81348 125.099L83.665 215.876C87.0512 219.876 87.0565 225.736 83.6777 229.742L6.81738 320.866C4.66493 323.417 0.500292 321.896 0.5 318.558V127.412Z";
const VIEWBOX = [0, 0, 356.3, 446];

const PAD = 0.3; // marge du canvas autour du bloc (en part de sa taille), pour la rotation
const FOV = 30;
const DEPTH = 0.16; // épaisseur, en part de la hauteur du chevron
const LINE = 1; // épaisseur des contours, en px CSS
const CURVE_SEGMENTS = 18; // points par arrondi
const ENTER_MS = 2800; // durée de l'entrée
const ENTER_DELAY = 100; // ms : démarre avec les mots du titre
const ENTER_SHIFT = 120; // px de glissement, depuis le côté du chevron
// Rotation à l'entrée : 45° (π / 4), dans le sens opposé à sa pose, jusqu'à sa pose.
const ENTER_YAW = Math.PI / 4;
const LITE_FPS = 30; // écran tactile : images par seconde du balancement
const SCROLL_IDLE = 180; // ms sans scroll avant de redessiner (écran tactile)

// Courbe douce : départ progressif (pas d'à-coup sur un si grand objet), longue
// arrivée en douceur. Même famille que $ease-hero des titres, départ plus lent.
function bezier(x1, y1, x2, y2) {
  const a = (p1, p2) => 1 - 3 * p2 + 3 * p1;
  const b = (p1, p2) => 3 * p2 - 6 * p1;
  const c = (p1) => 3 * p1;
  const at = (t, p1, p2) => ((a(p1, p2) * t + b(p1, p2)) * t + c(p1)) * t;
  const slope = (t, p1, p2) => 3 * a(p1, p2) * t * t + 2 * b(p1, p2) * t + c(p1);
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const d = slope(t, x1, x2);
      if (Math.abs(d) < 1e-6) break;
      t -= (at(t, x1, x2) - x) / d;
    }
    return at(Math.min(1, Math.max(0, t)), y1, y2);
  };
}
const easeEnter = bezier(0.35, 0, 0.1, 1);

// ---------- Forme ----------

// Découpe un attribut « d » (commandes absolues M L H V C Z) en contours de points
// [x, y]. Coordonnées ramenées à une hauteur 1, centrées, y vers le haut.
function parsePath(d, vb) {
  const k = 1 / vb[3];
  const X = (v) => (v - vb[0] - vb[2] / 2) * k;
  const Y = (v) => -(v - vb[1] - vb[3] / 2) * k;
  const tokens = d.match(/[MLHVCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) || [];
  const contours = [];
  let pts = null;
  let cmd = "";
  let x = 0;
  let y = 0;
  let i = 0;
  const num = () => parseFloat(tokens[i++]);
  const push = (px, py) => pts.push([X(px), Y(py)]);
  while (i < tokens.length) {
    if (/[A-Z]/i.test(tokens[i])) cmd = tokens[i++].toUpperCase();
    if (cmd === "M") {
      x = num(); y = num();
      pts = [];
      contours.push(pts);
      push(x, y);
      cmd = "L"; // des coordonnées après M sont des L
    } else if (cmd === "L") {
      x = num(); y = num(); push(x, y);
    } else if (cmd === "H") {
      x = num(); push(x, y);
    } else if (cmd === "V") {
      y = num(); push(x, y);
    } else if (cmd === "C") {
      const a = [num(), num(), num(), num(), num(), num()];
      for (let s = 1; s <= CURVE_SEGMENTS; s++) {
        const t = s / CURVE_SEGMENTS;
        const u = 1 - t;
        const b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t;
        push(b0 * x + b1 * a[0] + b2 * a[2] + b3 * a[4], b0 * y + b1 * a[1] + b2 * a[3] + b3 * a[5]);
      }
      x = a[4]; y = a[5];
    } else if (cmd === "Z") {
      cmd = "";
    } else {
      i++; // commande non gérée : on avance
    }
  }
  return contours.map(clean).filter((c) => c.length >= 3);
}

// Retire les points en double (dont le dernier = le premier) et oriente le contour
// dans le sens inverse des aiguilles d'une montre.
function clean(pts) {
  const out = [];
  pts.forEach((p) => {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) out.push(p);
  });
  while (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= 1e-6) out.pop();
  if (area(out) < 0) out.reverse();
  return out;
}

function area(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

// Triangulation d'un contour simple (sans trou), par « oreilles » : on retire un à un
// les sommets saillants dont le triangle ne contient aucun autre point.
function triangulate(pts) {
  const idx = pts.map((_, i) => i);
  const tris = [];
  let guard = idx.length * idx.length;
  while (idx.length > 3 && guard-- > 0) {
    let cut = -1;
    for (let k = 0; k < idx.length && cut < 0; k++) {
      const a = pts[idx[(k + idx.length - 1) % idx.length]];
      const b = pts[idx[k]];
      const c = pts[idx[(k + 1) % idx.length]];
      if (cross(a, b, c) <= 1e-12) continue; // creux ou aligné
      let inside = false;
      for (let m = 0; m < idx.length && !inside; m++) {
        const p = pts[idx[m]];
        if (p === a || p === b || p === c) continue;
        inside = cross(a, b, p) > 0 && cross(b, c, p) > 0 && cross(c, a, p) > 0;
      }
      if (!inside) cut = k;
    }
    // aucune oreille (points alignés) : on retire le sommet le plus plat
    if (cut < 0) {
      let best = Infinity;
      idx.forEach((_, k) => {
        const v = Math.abs(cross(pts[idx[(k + idx.length - 1) % idx.length]], pts[idx[k]], pts[idx[(k + 1) % idx.length]]));
        if (v < best) { best = v; cut = k; }
      });
      idx.splice(cut, 1);
      continue;
    }
    tris.push(idx[(cut + idx.length - 1) % idx.length], idx[cut], idx[(cut + 1) % idx.length]);
    idx.splice(cut, 1);
  }
  if (idx.length === 3) tris.push(idx[0], idx[1], idx[2]);
  return tris;
}

// Volume (faces avant, arrière et flancs, normales plates) + contours de la face avant.
// Calculé une seule fois, partagé par tous les chevrons de la page.
let shapeCache = null;
function buildShape() {
  if (shapeCache) return shapeCache;
  const contours = parsePath(CHEVRON_D, VIEWBOX);
  const h = DEPTH / 2;
  const pos = [];
  const nor = [];
  const tri = (a, b, c, n) => {
    pos.push(...a, ...b, ...c);
    nor.push(...n, ...n, ...n);
  };
  let minY = Infinity, maxY = -Infinity;
  contours.forEach((pts) => {
    pts.forEach((p) => { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
    const t = triangulate(pts);
    for (let i = 0; i < t.length; i += 3) {
      const [a, b, c] = [pts[t[i]], pts[t[i + 1]], pts[t[i + 2]]];
      tri([a[0], a[1], h], [b[0], b[1], h], [c[0], c[1], h], [0, 0, 1]); // avant
      tri([a[0], a[1], -h], [c[0], c[1], -h], [b[0], b[1], -h], [0, 0, -1]); // arrière
    }
    // flancs : un quadrilatère par segment, normale vers l'extérieur
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      const n = [dy / l, -dx / l, 0];
      const aF = [a[0], a[1], h], bF = [b[0], b[1], h], aB = [a[0], a[1], -h], bB = [b[0], b[1], -h];
      tri(aB, bB, bF, n);
      tri(aB, bF, aF, n);
    }
  });

  // Contours : chaque segment de la face avant devient un ruban de LINE px tracé à
  // l'écran (les lignes WebGL natives font 1 px physique, trop fin sur écran Retina).
  const start = [];
  const end = [];
  const corner = [];
  const index = [];
  const corners = [[0, -1], [0, 1], [1, -1], [1, 1]];
  let n = 0;
  contours.forEach((pts) => {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      corners.forEach((c) => {
        start.push(a[0], a[1], h);
        end.push(b[0], b[1], h);
        corner.push(...c);
      });
      const o = n * 4;
      index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
      n++;
    }
  });

  shapeCache = {
    solid: { position: new Float32Array(pos), normal: new Float32Array(nor), count: pos.length / 3 },
    edges: {
      position: new Float32Array(start),
      aEnd: new Float32Array(end),
      aCorner: new Float32Array(corner),
      index: new Uint16Array(index),
    },
    box: { minY, maxY, minZ: -h, maxZ: h },
  };
  return shapeCache;
}

// ---------- Shaders ----------

// Fondu vertical commun : plein en haut, presque rien en bas (comme les dégradés du SVG).
const FADE_GLSL = `
  uniform float uMinY; uniform float uMaxY; uniform float uMinZ; uniform float uMaxZ;
  uniform float uGain; // intensité (data-chevron-3d-intensity)
  uniform vec2 uView; // taille du canvas en pixels
  // Fondu vers le bas du canvas (ancien mask-image CSS, plus coûteux sur mobile) :
  // plein jusqu'à 42 % de la hauteur, transparent à 86 %.
  float maskY() { float f = 1.0 - gl_FragCoord.y / uView.y; return clamp((0.86 - f) / 0.44, 0.0, 1.0); }
  float fadeY(float y) { return mix(0.12, 1.0, smoothstep(0.0, 0.95, clamp((y - uMinY) / (uMaxY - uMinY), 0.0, 1.0))); }
  float depthZ(float z) { return clamp((z - uMinZ) / (uMaxZ - uMinZ), 0.0, 1.0); }
`;
const HEAD = "precision highp float;\n";
const MATRICES = "uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix;\n";

// 1. profondeur seule (rien d'affiché) : masque l'arrière de la forme
const DEPTH_VS = HEAD + MATRICES + `
  attribute vec3 position;
  void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DEPTH_FS = HEAD + "void main() { gl_FragColor = vec4(0.0); }";

// 2. remplissage : face avant unie et translucide, flancs en dégradé vers l'arrière
const FILL_VS = HEAD + MATRICES + `
  uniform mat3 normalMatrix;
  attribute vec3 position; attribute vec3 normal;
  varying vec3 vN; varying vec3 vON; varying vec3 vOP;
  void main() {
    vON = normal;
    vOP = position;
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const FILL_FS = HEAD + FADE_GLSL + `
  varying vec3 vN; varying vec3 vON; varying vec3 vOP;
  void main() {
    float a;
    if (vON.z > 0.5) {
      a = 0.09; // face avant : comme le fill du SVG
    } else {
      // flanc : un peu plus clair s'il regarde vers la lumière (haut gauche),
      // et dégradé doux du bord avant vers l'arrière
      float d = dot(normalize(vN), normalize(vec3(-0.5, 0.8, 0.3)));
      float tone = 0.09 + 0.15 * smoothstep(-0.4, 0.9, d);
      a = tone * smoothstep(0.0, 1.0, depthZ(vOP.z));
    }
    gl_FragColor = vec4(1.0, 1.0, 1.0, min(1.0, a * fadeY(vOP.y) * uGain) * maskY());
  }`;

// 3. contours : rubans élargis à l'écran, en pixels
const EDGE_VS = HEAD + MATRICES + `
  attribute vec3 position; attribute vec3 aEnd; attribute vec2 aCorner;
  uniform vec2 uRes; uniform float uWidth;
  varying vec3 vOP;
  void main() {
    vec4 cs = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec4 ce = projectionMatrix * modelViewMatrix * vec4(aEnd, 1.0);
    vec2 ss = cs.xy / cs.w * uRes * 0.5;
    vec2 se = ce.xy / ce.w * uRes * 0.5;
    vec2 dir = normalize(se - ss + 1e-6);
    vec2 nrm = vec2(-dir.y, dir.x);
    bool isEnd = aCorner.x > 0.5;
    vec4 c = isEnd ? ce : cs;
    vOP = isEnd ? aEnd : position;
    // décalage en pixels (largeur + léger dépassement pour joindre les segments)
    vec2 off = nrm * aCorner.y * uWidth * 0.5 + dir * (isEnd ? 1.0 : -1.0) * uWidth * 0.5;
    c.xy += off / (uRes * 0.5) * c.w;
    c.z -= 0.002 * c.w; // un rien devant les faces, pour passer le test de profondeur
    gl_Position = c;
  }`;
const EDGE_FS = HEAD + FADE_GLSL + `
  varying vec3 vOP;
  void main() {
    float z = depthZ(vOP.z); // 1 = arête avant, 0 = arête arrière
    float a = 0.3 * pow(z, 1.5) * fadeY(vOP.y) * uGain;
    gl_FragColor = vec4(1.0, 1.0, 1.0, min(1.0, a) * maskY());
  }`;

// ---------- WebGL ----------

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
  });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "shader");
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name;
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

function buffer(gl, data, target = gl.ARRAY_BUFFER) {
  const b = gl.createBuffer();
  gl.bindBuffer(target, b);
  gl.bufferData(target, data, gl.STATIC_DRAW);
  return b;
}

// Branche les attributs d'un programme sur leurs buffers ({ nom: [buffer, taille] })
function bindAttribs(gl, prog, attribs) {
  for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
  Object.entries(attribs).forEach(([name, [buf, size]]) => {
    const loc = gl.getAttribLocation(prog.p, name);
    if (loc < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  });
}

// Matrice de perspective (colonne par colonne, comme WebGL l'attend)
function perspective(fovDeg, aspect, near, far) {
  const f = 1 / Math.tan((fovDeg / 2) * (Math.PI / 180));
  const nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}

// Rotation (x puis y) + recul de la caméra ; renvoie modelView et sa matrice des normales
function modelView(rx, ry, camZ) {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry);
  const mv = new Float32Array([c, b * d, -a * d, 0, 0, a, b, 0, d, -b * c, a * c, 0, 0, 0, -camZ, 1]);
  const nm = new Float32Array([mv[0], mv[1], mv[2], mv[4], mv[5], mv[6], mv[8], mv[9], mv[10]]);
  return { mv, nm };
}

// ---------- Chevron ----------

function setupHost(host) {
  const stage = document.createElement("div");
  stage.className = "chevron-3d-stage";
  stage.style.inset = `${-PAD * 100}%`;
  stage.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  stage.appendChild(canvas);
  host.appendChild(stage);
  host.classList.add("is-chevron-3d");

  const run = (enter) => {
    try {
      start(host, stage, canvas, enter);
    } catch (e) {
      stage.remove(); // pas de WebGL : rien (le repli SVG n'est plus affiché)
    }
  };

  // Chevron déjà à l'écran : tout de suite. Sinon un peu avant qu'il arrive.
  const r = host.getBoundingClientRect();
  if (r.bottom > 0 && r.top < window.innerHeight && r.width) {
    run(true); // visible au chargement : avec l'entrée
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      run(false);
    },
    { rootMargin: "300px" }
  );
  io.observe(host);
}

function start(host, stage, canvas, enter) {
  const reduced = prefersReducedMotion();
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, stencil: true, premultipliedAlpha: true });
  if (!gl) throw new Error("WebGL indisponible");

  const shape = buildShape();
  const { box } = shape;
  const depthProg = compile(gl, DEPTH_VS, DEPTH_FS);
  const fillProg = compile(gl, FILL_VS, FILL_FS);
  const edgeProg = compile(gl, EDGE_VS, EDGE_FS);
  const solidPos = buffer(gl, shape.solid.position);
  const solidNor = buffer(gl, shape.solid.normal);
  const edgePos = buffer(gl, shape.edges.position);
  const edgeEnd = buffer(gl, shape.edges.aEnd);
  const edgeCorner = buffer(gl, shape.edges.aCorner);
  const edgeIndex = buffer(gl, shape.edges.index, gl.ELEMENT_ARRAY_BUFFER);
  const edgeCount = shape.edges.index.length;

  // Intensité : 1 par défaut (fond sombre) ; plus fort sur fond clair (ex. bento lime)
  const gain = Math.max(0, parseFloat(host.getAttribute("data-chevron-3d-intensity")) || 1);
  // Écran tactile : définition plafonnée à 1,5 (iPhone = 3), le canvas reste net
  // vu le flou du chevron et coûte deux fois moins à dessiner.
  const lite = !hasFinePointer();
  const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2);
  let proj = perspective(FOV, 1, 0.1, 20);
  let camZ = 5;
  let res = [1, 1];

  function setCommon(prog, mv) {
    gl.useProgram(prog.p);
    gl.uniformMatrix4fv(prog.u.projectionMatrix, false, proj);
    gl.uniformMatrix4fv(prog.u.modelViewMatrix, false, mv);
    if (prog.u.uMinY) {
      gl.uniform1f(prog.u.uMinY, box.minY);
      gl.uniform1f(prog.u.uMaxY, box.maxY);
      gl.uniform1f(prog.u.uMinZ, box.minZ);
      gl.uniform1f(prog.u.uMaxZ, box.maxZ);
      gl.uniform1f(prog.u.uGain, gain);
      gl.uniform2f(prog.u.uView, res[0], res[1]);
    }
  }

  function render(rx, ry) {
    const { mv, nm } = modelView(rx, ry, camZ);
    gl.viewport(0, 0, res[0], res[1]);
    // tout effacer (les masques doivent être ouverts pour que clear agisse)
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.stencilMask(0xff);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    // 1. profondeur, un rien en retrait : la face avant passe toujours devant (pas de damier)
    gl.disable(gl.BLEND);
    gl.colorMask(false, false, false, false);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 4);
    setCommon(depthProg, mv);
    bindAttribs(gl, depthProg, { position: [solidPos, 3] });
    gl.drawArrays(gl.TRIANGLES, 0, shape.solid.count);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // 2. surfaces visibles les plus proches (profondeur lue, pas écrite)
    gl.colorMask(true, true, true, true);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    setCommon(fillProg, mv);
    gl.uniformMatrix3fv(fillProg.u.normalMatrix, false, nm);
    bindAttribs(gl, fillProg, { position: [solidPos, 3], normal: [solidNor, 3] });
    gl.drawArrays(gl.TRIANGLES, 0, shape.solid.count);

    // 3. contours, les deux faces des rubans ; chaque pixel n'est peint qu'une fois
    //    (pas de points plus blancs là où les segments se chevauchent)
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.NOTEQUAL, 1, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    setCommon(edgeProg, mv);
    gl.uniform2f(edgeProg.u.uRes, res[0], res[1]);
    gl.uniform1f(edgeProg.u.uWidth, LINE * dpr);
    bindAttribs(gl, edgeProg, { position: [edgePos, 3], aEnd: [edgeEnd, 3], aCorner: [edgeCorner, 2] });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, edgeIndex);
    gl.drawElements(gl.TRIANGLES, edgeCount, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.STENCIL_TEST);
  }

  // Sens de la pose selon le côté (chevron à droite de l'écran : tourné vers la gauche).
  // Tout le mouvement (pose, balancement, scroll, entrée) est inversé d'un côté à l'autre.
  const getSide = () => {
    const r = host.getBoundingClientRect();
    return r.left + r.width / 2 > window.innerWidth / 2 ? 1 : -1;
  };
  let side = getSide();

  let t = Math.random() * 10;
  let scrollYaw = 0;
  let enterYaw = 0;
  const pose = () =>
    render(0.09 + Math.sin(t * 0.29) * 0.03, side * (0.44 + Math.sin(t * 0.21) * 0.06 + scrollYaw) + enterYaw);

  // Le chevron occupe exactement le bloc d'origine, au centre du canvas agrandi
  const ratio = VIEWBOX[2] / VIEWBOX[3];
  function resize() {
    const w = host.offsetWidth * (1 + 2 * PAD);
    const h = host.offsetHeight * (1 + 2 * PAD);
    if (!w || !h) return;
    side = getSide(); // le bloc peut changer de côté selon le breakpoint
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    res = [canvas.width, canvas.height];
    proj = perspective(FOV, w / h, 0.1, 20);
    // hauteur visible = (1 + 2 PAD) × hauteur du chevron, même si le bloc n'a pas son ratio
    const shapeH = Math.min(1, host.offsetWidth / host.offsetHeight / ratio);
    const visibleH = (1 + 2 * PAD) / shapeH;
    camZ = visibleH / 2 / Math.tan((FOV / 2) * (Math.PI / 180));
    // statique, ou canvas vidé par le redimensionnement : on redessine tout de suite
    // (pas au tout premier appel, l'entrée n'est pas encore en place)
    if (reduced || sized) pose();
    sized = true;
  }
  let sized = false;
  resize();
  new ResizeObserver(resize).observe(host);

  // Mouvement réduit : une image fixe, sans entrée ni balancement
  if (reduced) {
    pose();
    return;
  }

  // Entrée : tourné de 45° avant sa première image (aucun flash), décalé
  // vers son côté ; il pivote vers sa pose et glisse à sa place.
  let entering = false;
  let enterStart = 0;
  const setEnter = (p) => {
    const e = easeEnter(p);
    stage.style.transform = p < 1 ? `translate3d(${side * ENTER_SHIFT * (1 - e)}px, 0, 0)` : "";
    enterYaw = -side * ENTER_YAW * (1 - e);
  };
  if (enter) {
    entering = true;
    setEnter(0);
  }

  let visible = true;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(host);

  // Écran tactile : heure du dernier scroll, pour ne pas redessiner pendant le geste.
  let lastScroll = -Infinity;
  if (lite) window.addEventListener("scroll", () => { lastScroll = performance.now(); }, { passive: true });

  let last = performance.now();
  let lastDraw = -Infinity;
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (entering) {
      if (!enterStart) enterStart = now + ENTER_DELAY;
      const p = Math.min(1, Math.max(0, (now - enterStart) / ENTER_MS));
      setEnter(p);
      if (p >= 1) entering = false;
    }
    if (visible && !document.hidden) {
      t += dt;
      if (!lite) {
        // le chevron pivote un peu au fil du scroll (position du bloc dans l'écran)
        const hr = host.getBoundingClientRect();
        const p = (hr.top + hr.height / 2 - window.innerHeight / 2) / window.innerHeight;
        scrollYaw += (p * 0.18 - scrollYaw) * Math.min(1, dt * 4);
        pose();
      } else if (entering || (now - lastScroll > SCROLL_IDLE && now - lastDraw >= 1000 / LITE_FPS - 2)) {
        // tactile : l'entrée est toujours dessinée ; ensuite 30 images/s, hors scroll
        lastDraw = now;
        pose();
      }
    }
    requestAnimationFrame(frame);
  }
  // Première image tout de suite, sans attendre l'image suivante du navigateur
  frame(last);
}

// Variante 2 : chevron en SVG d'origine (ids de dégradés propres à chaque bloc).
let svgCount = 0;
function insertSvg(host) {
  if (host.querySelector(".chevron-svg")) return;
  const id = `chevron-svg-${(svgCount += 1)}`;
  const [, , w, h] = VIEWBOX;
  host.insertAdjacentHTML(
    "beforeend",
    `<svg class="chevron-svg" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">` +
      `<path d="${CHEVRON_D}" fill="url(#${id}-f)" fill-opacity="0.1" stroke="url(#${id}-s)"/>` +
      `<defs><linearGradient id="${id}-f" gradientUnits="userSpaceOnUse" x1="178.15" y1="0.5" x2="178.15" y2="445.5">` +
      `<stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0.2"/></linearGradient>` +
      `<linearGradient id="${id}-s" gradientUnits="userSpaceOnUse" x1="178.15" y1="445.5" x2="178.15" y2="0.5">` +
      `<stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="0.2"/></linearGradient></defs></svg>`,
  );
}

export function initChevron3d(root = document) {
  const v2 = isVariant2();
  root.querySelectorAll("[data-chevron-3d]").forEach((host) => {
    if (v2) insertSvg(host);
    else if (!host.querySelector(".chevron-3d-stage")) setupHost(host);
  });
}
