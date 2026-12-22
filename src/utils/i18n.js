// src/utils/i18n.js
// Langue de la page et textes d'interface générés par le code (aria-label,
// messages, boutons). Le contenu Webflow / CMS est déjà traduit par Webflow.
//
// La langue vient de <html lang>, rempli par Webflow Localization sur chaque
// version. Ajouter une langue : une entrée dans LOCALES + son dictionnaire.

const DEFAULT_LANG = "fr";

const LOCALES = {
  fr: { tag: "fr-FR", prefix: "" },
  en: { tag: "en-GB", prefix: "/en" },
};

const DICT = {
  fr: {
    "menu.open": "Ouvrir le menu",
    "menu.close": "Fermer le menu",
    "menu.back": "Retour au menu",
    "menu.backShort": "Retour",
    "slider.prev": "Précédent",
    "slider.next": "Suivant",
    "tabs.select": "Choisir un onglet",
    "share.linkedin": "Partager sur LinkedIn",
    "share.copy": "Copier le lien",
    "share.copied": "Lien copié",
    "reading.time": "{min} min de lecture",
    "a11y.skip": "Aller au contenu",
    "crumb.home": "Accueil",
    "crumb.blog": "Ressources",
    "crumb.clients": "Nos clients",
    "crumb.expertises": "Expertises",
    "crumb.secteurs": "Secteurs",
    "crumb.equipe": "Notre équipe",
    "member.close": "Fermer le profil",
    "member.prev": "Membre précédent : {name}",
    "member.next": "Membre suivant : {name}",
    "member.linkedin": "Profil LinkedIn de {name} (nouvel onglet)",
    "office.pin": "Bureau de {city}",
    "office.map": "Carte des bureaux Inskip : {cities}",
    "variant.label": "Variante d'affichage du site",
    "variant.option": "Variante {n}",
    "jobs.count.one": "1 offre",
    "jobs.count": "{n} offres",
    "cookies.title": "Vos préférences de cookies",
    "cookies.text":
      "Nous utilisons des cookies nécessaires au fonctionnement du site et, avec votre accord, des cookies de mesure d’audience pour l’améliorer. Vous pouvez changer d’avis à tout moment via « Gestion des cookies » en bas de page.",
    "cookies.acceptAll": "Tout accepter",
    "cookies.denyAll": "Tout refuser",
    "cookies.personalize": "Personnaliser mes choix",
    "cookies.panelTitle": "Gestion des cookies",
    "cookies.google": "Google Tag Manager : mesure d’audience",
    "recap.title": "Merci, votre demande est bien envoyée.",
    "recap.sub": "Un associé vous répond sous 48 heures. Vous préférez en parler tout de suite ?",
    "news.title": "Merci, votre inscription est confirmée.",
    "news.sub": "Première lettre le mois prochain. Désinscription en un clic, à tout moment.",
    "recap.sujet": "Sujet",
    "recap.bureau": "Bureau",
    "recap.email": "E-mail",
    "recap.message": "Message",
    "bureau.directions": "Itinéraire vers {address} (nouvel onglet)",
  },
  en: {
    "menu.open": "Open menu",
    "menu.close": "Close menu",
    "menu.back": "Back to menu",
    "menu.backShort": "Back",
    "slider.prev": "Previous",
    "slider.next": "Next",
    "tabs.select": "Choose a tab",
    "share.linkedin": "Share on LinkedIn",
    "share.copy": "Copy link",
    "share.copied": "Link copied",
    "reading.time": "{min} min read",
    "a11y.skip": "Skip to content",
    "crumb.home": "Home",
    "crumb.blog": "Resources",
    "crumb.clients": "Our clients",
    "crumb.expertises": "Expertise",
    "crumb.secteurs": "Industries",
    "crumb.equipe": "Our team",
    "member.close": "Close profile",
    "member.prev": "Previous member: {name}",
    "member.next": "Next member: {name}",
    "member.linkedin": "{name}'s LinkedIn profile (new tab)",
    "office.pin": "{city} office",
    "office.map": "Map of Inskip offices: {cities}",
    "variant.label": "Site display variant",
    "variant.option": "Variant {n}",
    "jobs.count.one": "1 opening",
    "jobs.count": "{n} openings",
    "cookies.title": "Your cookie preferences",
    "cookies.text":
      "We use cookies that the site needs to work and, with your consent, audience measurement cookies to improve it. You can change your mind at any time via “Cookie settings” at the bottom of the page.",
    "cookies.acceptAll": "Accept all",
    "cookies.denyAll": "Reject all",
    "cookies.personalize": "Customise my choices",
    "cookies.panelTitle": "Cookie settings",
    "cookies.google": "Google Tag Manager: audience measurement",
    "recap.title": "Thank you, your request has been sent.",
    "recap.sub": "A partner will get back to you within 48 hours. Prefer to talk right away?",
    "news.title": "Thank you, you're subscribed.",
    "news.sub": "Your first letter arrives next month. Unsubscribe in one click, anytime.",
    "recap.sujet": "Subject",
    "recap.bureau": "Office",
    "recap.email": "Email",
    "recap.message": "Message",
    "bureau.directions": "Directions to {address} (new tab)",
  },
};

export function getLang() {
  const lang = (document.documentElement.lang || DEFAULT_LANG).slice(0, 2).toLowerCase();
  return LOCALES[lang] ? lang : DEFAULT_LANG;
}

export function getLocale() {
  return LOCALES[getLang()];
}

// t("slider.position", { index: 1, total: 4 }) -> "1 sur 4"
export function t(key, vars = {}) {
  const str = DICT[getLang()][key] ?? DICT[DEFAULT_LANG][key] ?? key;
  return str.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? vars[name] : `{${name}}`));
}
