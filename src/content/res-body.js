// src/content/res-body.js — remise en forme du corps des anciens articles.
//
// Les articles repris de l'ancien site n'ont pas de vrais intertitres : ce sont des
// paragraphes entièrement en gras (« 1. Qu'est-ce que la CSRD ? »), et leurs listes
// sont des lignes « - … » séparées par des retours à la ligne. Résultat : pas de
// sommaire, pas de styles de titre ni de liste. Le JS corrige avant le sommaire :
//   - <p><strong>Texte court</strong></p>  → <h2>Texte court</h2>
//   - lignes « - » ou « • » d'un paragraphe → <ul><li>…</li></ul>
// Les articles déjà structurés (avec des h2) ne sont pas touchés.
//
// STRUCTURE (attribut à poser dans Webflow) :
//   [data-res-body]   corps de l'article (rich text CMS)

const MAX_HEADING = 120; // au-delà, un paragraphe en gras reste un paragraphe
const BULLET = /^\s*[-–•]\s+/;

// Paragraphe dont tout le texte est en gras → intertitre.
function boldParagraphsToHeadings(body) {
  body.querySelectorAll(":scope > p").forEach((p) => {
    const text = p.textContent.trim();
    if (!text || text.length > MAX_HEADING) return;
    const strong = p.querySelector("strong, b");
    if (!strong || strong.textContent.trim() !== text) return;
    const h2 = document.createElement("h2");
    h2.textContent = text;
    p.replaceWith(h2);
  });
}

// Lignes « - » d'un paragraphe (séparées par <br>) → vraie liste.
function dashLinesToLists(body) {
  body.querySelectorAll(":scope > p").forEach((p) => {
    if (!p.querySelector("br")) return;
    const lines = p.innerHTML.split(/<br\s*\/?>/i);
    const plain = (html) => {
      const tmp = document.createElement("div");
      tmp.innerHTML = html;
      return tmp.textContent;
    };
    if (lines.filter((l) => BULLET.test(plain(l))).length < 2) return;

    const frag = document.createDocumentFragment();
    let para = [];
    let list = null;
    const flushPara = () => {
      if (!para.length) return;
      const el = document.createElement("p");
      el.innerHTML = para.join("<br>");
      frag.appendChild(el);
      para = [];
    };
    lines.forEach((line) => {
      if (BULLET.test(plain(line))) {
        flushPara();
        if (!list) list = frag.appendChild(document.createElement("ul"));
        const li = document.createElement("li");
        li.innerHTML = line.replace(/^\s*[-–•]\s+/, "").replace(/[,;]\s*$/, "");
        list.appendChild(li);
      } else {
        list = null;
        if (line.trim()) para.push(line);
      }
    });
    flushPara();
    p.replaceWith(frag);
  });
}

export function initResBody(root = document) {
  root.querySelectorAll("[data-res-body]").forEach((body) => {
    if (!body.querySelector("h2")) boldParagraphsToHeadings(body);
    dashLinesToLists(body);
  });
}
