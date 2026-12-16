// src/components/accordion.js — FAQ et listes dépliables.
//
// STRUCTURE (attributs à poser dans Webflow) :
//   [data-accordion]                    conteneur (ex. .faq)
//     [data-accordion-item]             une question (ex. .faq-item)
//       [data-accordion-trigger]        bouton / lien qui ouvre et ferme
//       [data-accordion-panel]          réponse (masquée par le style Webflow)
// ÉTAT : .is-open sur l'item et ses enfants (combos .faq-item.is-open,
// .faq-answer.is-open, .accordion-panel.is-open…). Un item qui a déjà .is-open
// dans Webflow reste ouvert au chargement.
//
// OPTIONS :
//   data-accordion-single   une seule réponse ouverte à la fois
//   data-accordion-animate  ouverture / fermeture animées (hauteur + fondu)

import { setState, ensureId, asButton } from "../utils/state.js";
import { prefersReducedMotion } from "../utils/motion.js";

const DURATION = 450;
const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";

// Panneau qui se déplie (open) ou se replie, de sa hauteur réelle à 0.
// Marges intérieures haut / bas animées aussi : sinon le panneau ne descend
// pas sous leur hauteur (box-sizing: border-box).
function animatePanel(panel, open) {
  const cs = getComputedStyle(panel);
  const full = {
    height: `${panel.offsetHeight}px`,
    paddingTop: cs.paddingTop,
    paddingBottom: cs.paddingBottom,
    opacity: 1,
  };
  const closed = { height: "0px", paddingTop: "0px", paddingBottom: "0px", opacity: 0 };
  panel.style.overflow = "hidden";
  const anim = panel.animate(open ? [closed, full] : [full, closed], {
    duration: open ? DURATION : DURATION * 0.75,
    easing: EASE,
  });
  const clean = () => (panel.style.overflow = "");
  anim.addEventListener("finish", clean);
  anim.addEventListener("cancel", clean);
  return anim;
}

export function initAccordions(root = document) {
  root.querySelectorAll("[data-accordion]").forEach((acc) => {
    const single = acc.hasAttribute("data-accordion-single");
    const animated = acc.hasAttribute("data-accordion-animate");
    const items = [...acc.querySelectorAll("[data-accordion-item]")].filter(
      (item) => item.closest("[data-accordion]") === acc,
    );

    const entries = items
      .map((item) => ({
        item,
        trigger: item.querySelector("[data-accordion-trigger]"),
        panel: item.querySelector("[data-accordion-panel]"),
      }))
      .filter((e) => e.trigger && e.panel);

    function setOpen(entry, open, { instant = false } = {}) {
      const { item, trigger, panel } = entry;
      const wasOpen = item.classList.contains("is-open");
      trigger.setAttribute("aria-expanded", String(open));
      entry.anim?.cancel();
      entry.anim = null;
      setState(item, "is-open", open);
      if (!animated || instant || open === wasOpen || prefersReducedMotion()) return;

      if (open) {
        entry.anim = animatePanel(panel, true);
        return;
      }
      // Fermeture : l'icône bascule tout de suite, le panneau reste affiché
      // (.is-open) le temps de se replier.
      setState(panel, "is-open", true);
      entry.anim = animatePanel(panel, false);
      entry.anim.addEventListener("finish", () => {
        setState(panel, "is-open", false);
        entry.anim = null;
      });
    }

    entries.forEach((entry) => {
      entry.trigger.setAttribute("aria-controls", ensureId(entry.panel, "faq"));
      setOpen(entry, entry.item.classList.contains("is-open"), { instant: true });

      asButton(entry.trigger, () => {
        const open = !entry.item.classList.contains("is-open");
        if (open && single) entries.forEach((other) => other !== entry && setOpen(other, false));
        setOpen(entry, open);
      });
    });
  });
}
