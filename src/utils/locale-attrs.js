// src/utils/locale-attrs.js — traduit en anglais les attributs restés en français.
//
// Webflow Localization traduit les textes, mais son API ne sait pas écrire
// certains attributs (aria-label, placeholder, texte d'attente et valeur des
// boutons d'envoi, options de listes, alt d'images fixes). Sur la version EN
// (<html lang="en">), ce module remplace ces valeurs d'après la table EN
// ci-dessous, clé = texte français exact posé dans Webflow.
//
// Ne fait rien en français. Un attribut absent de la table reste tel quel :
// pour en ajouter un, une ligne dans EN (ou une localisation dans le Designer,
// qui reste la solution la plus propre).

import { getLang } from "./i18n.js";

const EN = {
  // aria-label (header, footer, navigation)
  "Navigation principale": "Main navigation",
  "Menu principal": "Main menu",
  "INSKIP, accueil": "INSKIP, home",
  Rechercher: "Search",
  "Ouvrir le menu": "Open menu",
  "Fermer le menu": "Close menu",
  "Fil d'Ariane": "Breadcrumb",
  "Plan du site": "Sitemap",
  "Informations légales": "Legal information",
  "INSKIP sur LinkedIn": "INSKIP on LinkedIn",
  "Inscription à la lettre mensuelle": "Monthly newsletter sign-up",
  // aria-label (pages)
  "Nos expertises": "Our expertise",
  "Expertises du secteur": "Expertise for this industry",
  // Anciens libellés (avant le renommage Missions → Expertises), gardés tant que
  // tous les attributs n'ont pas été changés dans Webflow.
  "Nos missions": "Our expertise",
  "Missions du secteur": "Expertise for this industry",
  "Ce que fait INSKIP": "What INSKIP does",
  "Secteurs prioritaires": "Priority industries",
  "Carte des bureaux Inskip : Paris, Berlin, Casablanca, Dubaï":
    "INSKIP office map: Paris, Berlin, Casablanca, Dubai",
  "Filtrer l'équipe par bureau": "Filter the team by office",
  "Formulaire de contact": "Contact form",
  "Rendez-vous et autres contacts": "Meetings and other contacts",
  "Profil LinkedIn (nouvel onglet)": "LinkedIn profile (new tab)",
  "Partager sur LinkedIn": "Share on LinkedIn",
  "Copier le lien": "Copy link",
  Précédent: "Previous",
  Suivant: "Next",
  "Publication précédente": "Previous article",
  "Publication suivante": "Next article",
  "Secteur précédent": "Previous industry",
  "Secteur suivant": "Next industry",
  "Étape 1 : Cadrer": "Step 1: Frame",
  "Étape 2 : Sourcer": "Step 2: Source",
  "Étape 3 : Accompagner": "Step 3: Support",
  "Étape 4 : Passer à l'échelle": "Step 4: Scale",
  // Formulaires
  Prénom: "First name",
  Nom: "Last name",
  "Nom de l'organisation": "Organization name",
  "Décrivez votre enjeu en quelques lignes": "Describe your challenge in a few lines",
  "Rechercher un article": "Search articles",
  "Rechercher sur le site": "Search the site",
  "Rechercher une expertise, un secteur, une étude de cas…": "Search expertise, industries, case studies…",
  "Rechercher une mission, un secteur, une étude de cas…": "Search expertise, industries, case studies…",
  "nom@entreprise.com": "name@company.com",
  "Envoyer ma demande": "Send my request",
  "S'inscrire": "Subscribe",
  "Envoi en cours…": "Sending…",
  "Envoi…": "Sending…",
  "Inscription…": "Subscribing…",
  // Options des listes (formulaire Contact)
  "Innovation, stratégie, financement, IA…": "Innovation, strategy, financing, AI…",
  Stratégie: "Strategy",
  "Stratégie financière et financement": "Financial strategy & financing",
  "Data & IA": "Data & AI",
  "Recherche & développement": "Research & Development",
  "Autre sujet": "Other topic",
  "Paris, Casablanca, Dubaï, Berlin": "Paris, Casablanca, Dubai, Berlin",
  Dubaï: "Dubai",
  // Images fixes
  "L'équipe Inskip réunie dans les bureaux de Paris": "The INSKIP team at the Paris office",
};

// Options du formulaire Contact, par valeur (data-ia, marketing-growth…).
const OPTION_BY_VALUE = {
  "marketing-growth": "Marketing & Growth",
  "data-ia": "Data & AI",
  "recherche-developpement": "Research & Development",
};

const ATTRS = ["aria-label", "placeholder", "data-wait", "alt", "title"];

// Apostrophe typographique ou droite, espaces multiples : même clé.
const norm = (s) => s.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
const TABLE = new Map(Object.entries(EN).map(([fr, en]) => [norm(fr), en]));
const tr = (s) => (s ? TABLE.get(norm(s)) : undefined);

export function initLocaleAttrs(root = document) {
  if (getLang() !== "en") return;

  ATTRS.forEach((attr) => {
    root.querySelectorAll(`[${attr}]`).forEach((el) => {
      const en = tr(el.getAttribute(attr));
      if (en) el.setAttribute(attr, en);
    });
  });

  // Boutons d'envoi : le libellé est dans value (on ne touche pas aux autres inputs).
  root.querySelectorAll('input[type="submit"]').forEach((el) => {
    const en = tr(el.value);
    if (en) el.value = en;
  });

  // Options de listes : seul le texte affiché change, la valeur envoyée reste.
  // Les libellés avec « & » arrivent tronqués de Webflow : on part de la valeur.
  root.querySelectorAll("option").forEach((el) => {
    const en = OPTION_BY_VALUE[el.value] || tr(el.textContent);
    if (en) el.textContent = en;
  });
}
