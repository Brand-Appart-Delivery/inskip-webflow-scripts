// src/components/form-recap.js — carte « demande envoyée » avec le récapitulatif
// de ce que la personne a saisi (formulaire de contact).
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-form-recap]   sur le Form Block (wrapper Webflow du formulaire)
//
// OPTIONS :
//   data-form-recap="sujet,bureau,email,message"
//     noms des champs (attribut name) à reprendre, dans l'ordre. Libellés : i18n
//     « recap.<nom> » (sinon le texte du <label> du champ).
//
// Fonctionnement : à l'envoi, on lit les valeurs (texte de l'option pour les
// listes). Quand Webflow affiche son message de succès (.w-form-done), on le
// remplace par la carte : coche, titre, sous-titre et tableau des valeurs.
// Sans JS, le message de succès Webflow d'origine reste affiché.

import { t } from "../utils/i18n.js";

const CHECK_SVG =
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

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

function buildCard(rows) {
  const card = document.createElement("div");
  card.className = "form-recap";

  const head = document.createElement("div");
  head.className = "form-recap-head";
  head.innerHTML = `<span class="form-recap-check">${CHECK_SVG}</span>`;
  const title = document.createElement("p");
  title.className = "form-recap-title";
  title.textContent = t("recap.title");
  const sub = document.createElement("p");
  sub.className = "form-recap-sub";
  sub.textContent = t("recap.sub");
  head.append(title, sub);
  card.append(head);

  if (rows.length) {
    const list = document.createElement("dl");
    list.className = "form-recap-list";
    rows.forEach(({ label, value }) => {
      const row = document.createElement("div");
      row.className = "form-recap-row";
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value;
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
      done.replaceChildren(buildCard(rows));
      done.setAttribute("role", "status");
      done.setAttribute("tabindex", "-1");
      done.focus({ preventScroll: true });
      done.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    observer.observe(done, { attributes: true, attributeFilter: ["style", "class"] });
  });
}
