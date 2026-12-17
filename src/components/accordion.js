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
//   (par défaut, une seule réponse ouverte à la fois : en ouvrir une ferme les autres)
//   data-accordion-multi    plusieurs réponses ouvertes en même temps
//   data-accordion-animate  ouverture / fermeture animées (hauteur + fondu)

import { setState, ensureId, asButton } from "../utils/state.js";
import { prefersReducedMotion } from "../utils/motion.js";

const DURATION = 450;
const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";

// Panneau qui se déplie (open) ou se replie, de sa hauteur réelle à 0.
// Marges intérieures et marge haute (négative sur .faq-answer) animées aussi : sinon
// le panneau ne descend pas sous leur hauteur et la liste saute au départ.
// Le texte n'apparaît qu'une fois la place faite (et disparaît d'abord à la fermeture) :
// il ne passe jamais sur la question du dessous.
// Le contenu reste immobile : son décalage (marge haute + marge intérieure haute) est
// compensé par un translate inverse, seule la hauteur du panneau se déplie.
function animatePanel(panel, open) {
  const cs = getComputedStyle(panel);
  const full = {
    height: `${panel.offsetHeight}px`,
    paddingTop: cs.paddingTop,
    paddingBottom: cs.paddingBottom,
    marginTop: cs.marginTop,
  };
  const closed = { height: "0px", paddingTop: "0px", paddingBottom: "0px", marginTop: "0px" };
  panel.style.overflow = "hidden";
  const duration = open ? DURATION : DURATION * 0.75;
  const anim = panel.animate(open ? [closed, full] : [full, closed], { duration, easing: EASE });
  const shift = parseFloat(full.paddingTop) + parseFloat(full.marginTop);
  const still = [...panel.children].map((child) =>
    child.animate(
      open
        ? [{ transform: `translateY(${shift}px)` }, { transform: "none" }]
        : [{ transform: "none" }, { transform: `translateY(${shift}px)` }],
      { duration, easing: EASE },
    ),
  );
  const fade = panel.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: open ? duration * 0.6 : duration * 0.4,
    delay: open ? duration * 0.35 : 0,
    direction: open ? "normal" : "reverse",
    easing: "ease",
    fill: "both",
  });
  const clean = () => {
    panel.style.overflow = "";
    fade.cancel();
    still.forEach((a) => a.cancel());
  };
  anim.addEventListener("finish", clean);
  anim.addEventListener("cancel", clean);
  return anim;
}

export function initAccordions(root = document) {
  root.querySelectorAll("[data-accordion]").forEach((acc) => {
    const single = !acc.hasAttribute("data-accordion-multi");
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
