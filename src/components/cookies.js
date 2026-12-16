// src/components/cookies.js — bandeau cookies (tarteaucitron.js) et chargement
// des traceurs après consentement. Même montage que Work'n'Share.
//
// Remplace Cookie-Script de l'ancien site. Service (demande un consentement) :
//   inskip_gtm   Google Tag Manager (mesure d'audience) + mode consentement Google
//
// Les traceurs ne se chargent qu'en production (PROD_HOSTS) : sur le staging
// Webflow, le bandeau s'affiche et enregistre le choix, sans fausser les stats.
//
// STRUCTURE (Webflow) :
//   [data-cookie-settings]   lien « Gestion des cookies » (footer) : rouvre le panneau
//
// tarteaucitron vient de jsDelivr (version figée) ; ses fichiers de langue et
// son CSS sont chargés depuis le même dossier. Habillage (maquette Figma
// « bandeau cookies ») : _cookies.scss.

import { loadScript } from "../utils/load-asset.js";
import { getLang, getLocale, t } from "../utils/i18n.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { getLenis } from "../core/core.js";
import { onReady } from "../utils/on-ready.js";

const TAC_VERSION = "1.38.0";
const TAC_SRC = `https://cdn.jsdelivr.net/npm/tarteaucitronjs@${TAC_VERSION}/tarteaucitron.min.js`;
const COOKIE_NAME = "inskip-cookies";
const GTM_ID = "GTM-P5PPN63H"; // conteneur de l'ancien site www.inskip.fr
const PROD_HOSTS = ["www.inskip.fr", "inskip.fr"];
const PRIVACY_PATH = "/politique-confidentialite";
const OPEN_SELECTOR = "[data-cookie-settings], [data-cookies-open]";

const CLOSE_DURATION = 250; // ms, comme les animations de sortie (_cookies.scss)

const isProd = () => PROD_HOSTS.includes(location.hostname);

// Animation de sortie : tarteaucitron masque d'un coup (display: none). On pose
// .is-closing sur les éléments visibles, puis on laisse tarteaucitron fermer
// une fois l'animation jouée. Rien si les animations sont réduites.
function animateClose(tac, method, ids) {
  const ui = tac.userInterface;
  const original = ui[method];
  if (typeof original !== "function") return;
  let closing = false;
  ui[method] = function (...args) {
    const els = ids
      .map((elId) => document.getElementById(elId))
      .filter((el) => el && getComputedStyle(el).display !== "none");
    if (closing || prefersReducedMotion() || !els.length) return original.apply(this, args);
    closing = true;
    els.forEach((el) => el.classList.add("is-closing"));
    setTimeout(() => {
      closing = false;
      els.forEach((el) => el.classList.remove("is-closing"));
      original.apply(this, args);
    }, CLOSE_DURATION);
  };
}

// Panneau ouvert : page figée derrière (comme le méga-menu : classe sur <html>
// et Lenis arrêté).
function onPanel(open) {
  document.documentElement.classList.toggle("is-cookies-open", open);
  // La liste du panneau garde sa molette quand Lenis est arrêté
  document.getElementById("tarteaucitron")?.setAttribute("data-lenis-prevent", "");
  const lenis = getLenis();
  if (lenis) open ? lenis.stop() : lenis.start();
}

// Mode consentement Google : tout refusé par défaut, mis à jour au choix
window.dataLayer = window.dataLayer || [];
window.gtag =
  window.gtag ||
  function () {
    window.dataLayer.push(arguments);
  };

// Le bandeau ne demande que la mesure d'audience : seul analytics_storage suit le
// choix. Les signaux publicitaires (ad_*) et la personnalisation restent refusés.
function googleConsent(granted) {
  window.gtag("consent", "update", {
    analytics_storage: granted ? "granted" : "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    personalization_storage: "denied",
  });
}

// Supprime des cookies sur le domaine courant et le domaine racine
function removeCookies(names) {
  const host = location.hostname;
  const bare = host.replace(/^www\./, "");
  const domains = ["", host, `.${host}`, bare, `.${bare}`];
  names.forEach((name) =>
    domains.forEach((domain) => {
      document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax${domain ? `; domain=${domain}` : ""}${
        location.protocol === "https:" ? "; Secure" : ""
      }`;
    }),
  );
}

export function initCookies() {
  if (window.__inskipCookies) return;
  window.__inskipCookies = true;

  window.gtag("consent", "default", {
    ad_storage: "denied",
    analytics_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    personalization_storage: "denied",
    functionality_storage: "granted",
    security_storage: "granted",
  });

  // Réglages lus par tarteaucitron à son chargement (textes de la maquette)
  window.tarteaucitronForceLanguage = getLang();
  // Durée du choix : 6 mois (recommandation CNIL), puis le bandeau revient.
  window.tarteaucitronForceExpire = 180;
  window.tarteaucitronCustomText = {
    alertBigPrivacy: `<strong class="cookies-title">${t("cookies.title")}</strong>${t("cookies.text")}`,
    acceptAll: t("cookies.acceptAll"),
    denyAll: t("cookies.denyAll"),
    personalize: t("cookies.personalize"),
    title: t("cookies.panelTitle"),
  };

  // « Gestion des cookies » : rouvre le panneau (lien du footer, href="#")
  onReady(() =>
    document.querySelectorAll(OPEN_SELECTOR).forEach((link) => {
      if (link.getAttribute("href") === "#") link.setAttribute("role", "button");
      link.setAttribute("aria-haspopup", "dialog");
    }),
  );
  document.addEventListener("click", (e) => {
    const link = e.target.closest(OPEN_SELECTOR);
    if (!link) return;
    e.preventDefault();
    window.tarteaucitron?.userInterface?.openPanel();
  });

  loadScript(TAC_SRC)
    .then(setup)
    .catch(() => {});
}

function setup() {
  const tac = window.tarteaucitron;
  if (!tac) return;
  const loaded = {};

  tac.services.inskip_gtm = {
    key: "inskip_gtm",
    type: "analytic",
    name: t("cookies.google"),
    uri: "https://policies.google.com/privacy",
    needConsent: true,
    cookies: ["_ga", "_gid", "_gat", "_gcl_au"],
    js() {
      googleConsent(true);
      if (!isProd()) return;
      loaded.inskip_gtm = true;
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      tac.addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_ID)}`);
    },
    fallback() {
      googleConsent(false);
    },
  };

  (tac.job = tac.job || []).push("inskip_gtm");

  tac.init({
    privacyUrl: `${getLocale().prefix}${PRIVACY_PATH}`,
    bodyPosition: "bottom",
    hashtag: "#tarteaucitron",
    cookieName: COOKIE_NAME,
    orientation: "bottom",
    groupServices: false,
    showDetailsOnClick: true,
    serviceDefaultState: "wait",
    showAlertSmall: false,
    cookieslist: false,
    closePopup: false,
    showIcon: false,
    adblocker: false,
    DenyAllCta: true,
    AcceptAllCta: true,
    highPrivacy: true,
    handleBrowserDNTRequest: false,
    removeCredit: true,
    moreInfoLink: true,
    useExternalCss: false,
    useExternalJs: false,
    mandatory: true,
    mandatoryCta: true,
    googleConsentMode: false,
    partnersList: false,
  });

  animateClose(tac, "closePanel", ["tarteaucitron", "tarteaucitronBack"]);
  animateClose(tac, "closeAlert", ["tarteaucitronAlertBig"]);
  window.addEventListener("tac.open_panel", () => onPanel(true));
  window.addEventListener("tac.close_panel", () => onPanel(false));

  // Consentement retiré : on coupe Google, on efface ses cookies et on recharge
  // la page (un script déjà chargé ne peut pas être « déchargé »)
  document.addEventListener("tac.consent_updated", () => {
    const cookie = tac.cookie.read();
    Object.keys(loaded).forEach((key) => {
      if (cookie.includes(`!${key}=true`)) return;
      googleConsent(false);
      const names = document.cookie
        .split(";")
        .map((c) => c.trim().split("=")[0])
        .filter((name) => /^(_ga|_gid|_gat|_gcl_)/.test(name));
      removeCookies(names);
      tac.reloadThePage = true;
    });
  });
}
