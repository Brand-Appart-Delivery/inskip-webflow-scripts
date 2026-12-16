// src/components/select-source.js — options d'une liste déroulante de formulaire
// remplies depuis le CMS (ex. « Votre sujet » = les missions, « Bureau » = les bureaux).
//
// Webflow ne sait pas lier les options d'un <select> à une collection : on pose à
// côté une Collection List masquée, et le script recopie ses éléments en options.
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-select-source="sujet"]   bloc masqué (classe select-source) ; la valeur est
//                                  le name du <select> à remplir, dans le même formulaire
//     [data-select-option]         un élément par fiche : texte = libellé (champ Nom)
//       data-select-value="<slug>" valeur envoyée (liée au Slug) ; sinon le libellé
//                                  converti en slug
//       data-select-order="<n>"    rang (lié au champ Ordre), facultatif : les options
//                                  sont triées dessus (l'API Webflow refuse le tri de liste)
// OPTIONS :
//   data-select-keep="autre"       valeurs des options Webflow à garder après la liste
//                                  (séparées par des virgules). L'option à valeur vide
//                                  (texte d'aide) reste toujours en premier.
// Les options saisies dans Webflow servent de repli si le script ne tourne pas.
// À lancer avant initSelects() (menu personnalisé) et initLocaleAttrs().

const slugify = (str) =>
  str
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function initSelectSources(root = document) {
  root.querySelectorAll("[data-select-source]").forEach((source) => {
    const name = source.getAttribute("data-select-source");
    const scope = source.closest("form") || root;
    const select = name && scope.querySelector(`select[name="${CSS.escape(name)}"]`);
    if (!select) return;

    const items = [...source.querySelectorAll("[data-select-option]")]
      .map((el) => {
        const label = el.textContent.replace(/\s+/g, " ").trim();
        const order = parseFloat(el.getAttribute("data-select-order"));
        return {
          label,
          value: el.getAttribute("data-select-value") || slugify(label),
          order: Number.isFinite(order) ? order : Infinity,
        };
      })
      .filter((item) => item.label && item.value)
      .sort((a, b) => a.order - b.order);
    // Liste vide (CMS vide, liste non publiée) : on garde les options de Webflow.
    if (!items.length) return;

    const keep = (source.getAttribute("data-select-keep") || "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
    const current = select.value;
    const placeholder = [...select.options].find((o) => o.value === "");
    const kept = [...select.options].filter((o) => keep.includes(o.value));

    select.replaceChildren(
      ...(placeholder ? [placeholder] : []),
      ...items.map(({ label, value }) => new Option(label, value)),
      ...kept,
    );
    // Valeur déjà choisie (retour arrière du navigateur) : conservée si elle existe encore.
    if (current) select.value = current;
  });
}
