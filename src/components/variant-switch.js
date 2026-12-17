// src/components/variant-switch.js — bouton flottant (en bas à gauche) pour passer
// de la variante 1 à la variante 2 du site (voir utils/variant.js).
//
// Créé par le code, rien à poser dans Webflow. Affiché seulement sur le staging
// (*.webflow.io) et en local / tunnel de dev : jamais sur le domaine du client.
// Styles : _variant-switch.scss.

import { t } from "../utils/i18n.js";
import { getVariant, setVariant } from "../utils/variant.js";

const HOSTS = /(\.webflow\.io|^localhost|^127\.0\.0\.1|^dev\.michelaxel\.fr)$/;

export function initVariantSwitch() {
  if (!HOSTS.test(location.hostname) || document.querySelector(".variant-switch")) return;
  const current = getVariant();
  const box = document.createElement("div");
  box.className = "variant-switch";
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", t("variant.label"));
  ["1", "2"].forEach((value) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "variant-switch-option";
    button.textContent = `V${value}`;
    button.setAttribute("aria-label", t("variant.option", { n: value }));
    button.setAttribute("aria-pressed", String(value === current));
    button.addEventListener("click", () => {
      if (value !== current) setVariant(value);
    });
    box.appendChild(button);
  });
  document.body.appendChild(box);
}
