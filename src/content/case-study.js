// src/content/case-study.js — page Étude de cas (modèle CMS).
//
// Met en forme le contenu CMS de la fiche, avant les composants et animations :
//   - les actions (liste à puces) deviennent des cartes numérotées 01, 02… ;
//   - le contexte : 1er paragraphe en grand (animé), la suite en plus petit ;
//   - les blocs de résultats vides sont masqués, avec leur lien du sommaire ;
//   - les sections facultatives (citation, équipe) vides sont masquées ;
//   - la bande de chiffres clés sur l'image ne garde que les chiffres de l'accueil.
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-cas-steps]          texte riche des actions : <ul><li><strong>Titre</strong> description</li></ul>
//                             (sans <strong>, tout le point devient le titre de la carte)
//   [data-cas-context]        texte riche du contexte
//   [data-cas-toc-link]       lien du sommaire (href="#id-du-bloc")
//   [data-cas-bullets]        texte riche d'un bloc de résultats (puces « — »)
//   [data-cas-optional]       section facultative : masquée si sa liste CMS est vide
//                             ou si un de ses [data-cas-required] est vide
//   [data-cas-figures]        bande de chiffres (liste CMS « Chiffres clés ») :
//                             chaque chiffre porte [data-cas-figure-order] (champ Ordre)
//                             et n'est visible que si « Afficher sur l'accueil » est coché.
// ÉTATS : .is-hidden sur ce qui est masqué ; cartes générées .cas-step (styles : _case-study.scss).

const isEmpty = (el) =>
  !el || el.classList.contains("w-dyn-bind-empty") || !el.textContent.trim();

const hide = (el) => {
  if (!el) return;
  el.classList.add("is-hidden");
  el.hidden = true;
};

// Actions : <ul><li> → liste ordonnée de cartes numérotées.
function buildSteps(rich) {
  const items = [...rich.querySelectorAll("li")];
  if (!items.length) return;
  const list = document.createElement("ol");
  list.className = "cas-steps";
  items.forEach((li, i) => {
    const strong = li.querySelector("strong, b");
    let title = "";
    let desc = "";
    if (strong) {
      title = strong.textContent.trim();
      strong.remove();
      // Retire la ponctuation qui suit le titre (« : », « — », « . »).
      desc = li.textContent.replace(/^\s*[:\-–—.]\s*/, "").trim();
    } else {
      title = li.textContent.trim();
    }
    if (!title) return;

    const card = document.createElement("li");
    card.className = "cas-step";
    const num = document.createElement("span");
    num.className = "cas-step-num";
    num.setAttribute("aria-hidden", "true");
    num.textContent = String(i + 1).padStart(2, "0");
    const body = document.createElement("div");
    body.className = "cas-step-body";
    const h = document.createElement("p");
    h.className = "cas-step-title";
    h.textContent = title;
    body.appendChild(h);
    if (desc) {
      const p = document.createElement("p");
      p.className = "cas-step-desc";
      p.textContent = desc;
      body.appendChild(p);
    }
    card.append(num, body);
    list.appendChild(card);
  });
  rich.replaceChildren(list);
  rich.classList.add("is-steps");
}

// Contexte : l'animation de lettres ne porte que sur le 1er paragraphe.
function setupContext(rich) {
  const paras = [...rich.children].filter((el) => el.textContent.trim());
  if (paras.length < 2 || !rich.hasAttribute("data-text-reveal")) return;
  rich.removeAttribute("data-text-reveal");
  paras[0].setAttribute("data-text-reveal", "");
}

// Sommaire et blocs de résultats : un bloc vide disparaît avec son lien.
function hideEmptyBlocks(root) {
  root.querySelectorAll("[data-cas-toc-link]").forEach((link) => {
    const id = decodeURIComponent((link.getAttribute("href") || "").slice(1));
    const block = id ? document.getElementById(id) : null;
    if (!block) return;
    const rich = block.querySelector("[data-cas-bullets], .w-richtext");
    if (isEmpty(rich)) {
      hide(block);
      hide(link);
    }
  });
}

// Sections facultatives (citation, équipe ; la galerie n'existe plus dans le CMS).
function hideEmptySections(root) {
  root.querySelectorAll("[data-cas-optional]").forEach((section) => {
    const list = section.querySelector(".w-dyn-list");
    const noItems = list && !list.querySelector(".w-dyn-item");
    const required = [...section.querySelectorAll("[data-cas-required]")];
    if (noItems || required.some(isEmpty)) hide(section);
  });
}

// Bande de chiffres : retire les chiffres masqués, trie selon le champ Ordre.
function setupFigures(band) {
  const list = band.querySelector(".w-dyn-items");
  if (!list) return;
  const items = [...list.children];
  items.forEach((item) => {
    const visible = item.querySelector(":scope > :not(.w-condition-invisible)");
    if (!visible) item.remove();
  });
  const order = (item) =>
    parseFloat(item.querySelector("[data-cas-figure-order]")?.getAttribute("data-cas-figure-order")) || 0;
  [...list.children].sort((a, b) => order(a) - order(b)).forEach((item) => list.appendChild(item));
  if (!list.children.length) hide(band);
}

export function initCaseStudy(root = document) {
  root.querySelectorAll("[data-cas-steps]").forEach(buildSteps);
  root.querySelectorAll("[data-cas-context]").forEach(setupContext);
  hideEmptyBlocks(root);
  hideEmptySections(root);
  root.querySelectorAll("[data-cas-figures]").forEach(setupFigures);
}
