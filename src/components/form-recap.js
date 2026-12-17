// src/components/form-recap.js — carte « demande envoyée » avec le récapitulatif
// de ce que la personne a saisi (formulaire de contact).
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-form-recap]   sur le Form Block (wrapper Webflow du formulaire)
//
// OPTIONS :
//   data-form-recap="sujet,bureau,email,message"
//     noms des champs (attribut name) à reprendre, dans l'ordre. Libellés : i18n
//     « recap.<nom> » (sinon le texte du <label> du champ). Vide : carte sans tableau,
//     en version compacte (newsletter).
//   data-form-recap-text="news"
//     textes de la carte : i18n « <valeur>.title » et « <valeur>.sub » (par défaut
//     « recap », formulaire de contact ; « news » pour la newsletter).
//
// Fonctionnement : à l'envoi, on lit les valeurs (texte de l'option pour les
// listes). Quand Webflow affiche son message de succès (.w-form-done), on le
// remplace par la carte : coche, titre, sous-titre et tableau des valeurs.
// Sans JS, le message de succès Webflow d'origine reste affiché.
//
// Entrée (dans l'esprit du titre des heros, sans fondu) : la pastille s'ouvre, la
// coche se trace, puis titre, sous-titre et lignes montent depuis leur masque, les
// traits du tableau se dessinent de gauche à droite. Rien si mouvement réduit.
// ÉTATS : .is-ready (positions de départ) puis .is-in (entrée) sur .form-recap.

import { t } from "../utils/i18n.js";
import { prefersReducedMotion } from "../utils/motion.js";

const CHECK_SVG =
  '<svg width="24" height="24" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path pathLength="1" d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Texte dans un masque : le contenu monte depuis le bas du masque à l'entrée.
function masked(el, text) {
  const mask = document.createElement("span");
  mask.className = "form-recap-mask";
  const inner = document.createElement("span");
  inner.className = "form-recap-mask-inner";
  inner.textContent = text;
  mask.append(inner);
  el.append(mask);
  return el;
}

// Valeur lisible d'un champ : texte de l'option choisie pour une liste.
function readField(form, name) {
  const field = form.elements.namedItem(name);
  if (!field) return "";
  if (field.tagName === "SELECT") {
    const opt = field.options[field.selectedIndex];
    return opt && opt.value ? opt.textContent.trim() : "";
  }
  return (field.value || "").trim();
}

// Libellé : dictionnaire d'abord, sinon le <label> du champ sans l'astérisque.
function labelFor(form, name) {
  const key = `recap.${name}`;
  const fromDict = t(key);
  if (fromDict !== key) return fromDict;
  const field = form.elements.namedItem(name);
  const label = field?.id && form.querySelector(`label[for="${field.id}"]`);
  return label ? label.textContent.replace(/\*/g, "").trim() : name;
}

function buildCard(rows, text) {
  const card = document.createElement("div");
  card.className = rows.length ? "form-recap" : "form-recap is-compact";

  const head = document.createElement("div");
  head.className = "form-recap-head";
  head.innerHTML = `<span class="form-recap-check">${CHECK_SVG}</span>`;
  const title = masked(document.createElement("p"), t(`${text}.title`));
  title.className = "form-recap-title";
  const sub = masked(document.createElement("p"), t(`${text}.sub`));
  sub.className = "form-recap-sub";
  // Version compacte (newsletter) : coche à gauche, textes à droite, sur une ligne.
  if (rows.length) head.append(title, sub);
  else {
    const text = document.createElement("div");
    text.className = "form-recap-text";
    text.append(title, sub);
    head.append(text);
  }
  card.append(head);

  if (rows.length) {
    const list = document.createElement("dl");
    list.className = "form-recap-list";
    rows.forEach(({ label, value }, i) => {
      const row = document.createElement("div");
      row.className = "form-recap-row";
      row.style.setProperty("--row-i", i); // décalage de l'entrée, ligne par ligne
      const dt = masked(document.createElement("dt"), label);
      const dd = masked(document.createElement("dd"), value);
      row.append(dt, dd);
      list.append(row);
    });
    card.append(list);
  }
  return card;
}

export function initFormRecap(root = document) {
  root.querySelectorAll("[data-form-recap]").forEach((block) => {
    const form = block.querySelector("form");
    const done = block.querySelector(".w-form-done");
    if (!form || !done) return;

    const names = (block.getAttribute("data-form-recap") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const text = block.getAttribute("data-form-recap-text") || "recap";
    let rows = [];

    // Lecture des valeurs avant que Webflow ne vide / masque le formulaire.
    form.addEventListener(
      "submit",
      () => {
        rows = names
          .map((name) => ({ label: labelFor(form, name), value: readField(form, name) }))
          .filter((row) => row.value);
      },
      true,
    );

    // Webflow affiche .w-form-done en style inline : on attend ce moment.
    const observer = new MutationObserver(() => {
      if (getComputedStyle(done).display === "none" || done.dataset.recapDone) return;
      done.dataset.recapDone = "true";
      const card = buildCard(rows, text);
      if (!prefersReducedMotion()) card.classList.add("is-ready");
      done.replaceChildren(card);
      // Deux images : positions de départ peintes avant de lancer l'entrée.
      requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add("is-in")));
      done.setAttribute("role", "status");
      done.setAttribute("tabindex", "-1");
      done.focus({ preventScroll: true });
      done.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    observer.observe(done, { attributes: true, attributeFilter: ["style", "class"] });
  });
}
