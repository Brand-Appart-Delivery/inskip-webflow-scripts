// src/components/form-prefill.js — pré-remplit les champs de formulaire depuis l'URL.
//
// Ex. /contact?bureau=paris → la liste « Bureau » arrive sur Paris.
// Le paramètre porte le name du champ ; pour une liste déroulante, la valeur doit
// être celle d'une option (le slug, voir select-source.js), sinon rien ne change.
// Aucun attribut à poser dans Webflow. Un champ déjà rempli n'est pas écrasé.
// À lancer après initSelectSources() (options du CMS) et avant initSelects()
// (le menu personnalisé affiche la valeur choisie au démarrage).

const SKIP = ["hidden", "file", "checkbox", "radio", "submit", "button", "password"];

export function initFormPrefill(root = document) {
  const params = new URLSearchParams(window.location.search);
  if (!params.toString()) return;

  root.querySelectorAll("form").forEach((form) => {
    params.forEach((value, name) => {
      const field = form.querySelector(`[name="${CSS.escape(name)}"]`);
      if (!field || field.value) return;

      if (field.tagName === "SELECT") {
        const option = [...field.options].find((o) => o.value === value);
        if (option) option.selected = true;
      } else if (field.tagName === "TEXTAREA" || !SKIP.includes(field.type)) {
        field.value = value;
      }
    });
  });
}
