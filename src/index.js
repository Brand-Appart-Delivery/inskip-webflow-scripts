// src/index.js — point d'entrée du bundle (compilé en /main.js).
//
// Chaque module exporte initXxx(root = document) et ne fait rien si sa
// section est absente de la page. L'ordre compte :
//   - transformations du contenu CMS (rich text, offres rangées dans leurs
//     panneaux, sommaire généré) avant tout ce qui lit la mise en page ;
//   - composants interactifs ensuite ;
//   - animations en dernier, mesurées sur la mise en page finale.
// Ajouter une fonctionnalité : créer son fichier, l'importer ici, l'appeler.

import { onReady } from "./utils/on-ready.js";
import { initJsAttrs } from "./utils/js-attrs.js";
import { initLocaleAttrs } from "./utils/locale-attrs.js";
import { initLocaleLinks } from "./utils/locale-links.js";
import { initCore } from "./core/core.js";
import { initResBody } from "./content/res-body.js";
import { initDateFormat } from "./content/date-format.js";
import { initReadingTime } from "./content/reading-time.js";
import { initResAuthor } from "./content/res-author.js";
import { initTitleAccent } from "./content/title-accent.js";
import { initCaseStudy } from "./content/case-study.js";
import { initTabOffers } from "./components/tab-offers.js";
import { initTocs } from "./components/toc.js";
import { initCollapses } from "./components/collapse.js";
import { initAccordions } from "./components/accordion.js";
import { initTabs } from "./components/tabs.js";
import { initSteppers } from "./components/stepper.js";
import { initFilters } from "./components/filters.js";
import { initMore } from "./components/more.js";
import { initSliders } from "./components/slider.js";
import { initSectionCtas } from "./components/section-cta.js";
import { initMarquees } from "./components/marquee.js";
import { initOfficeLists } from "./components/office-list.js";
import { initLogoTrim } from "./components/logo-trim.js";
import { initLogoCycles } from "./components/logo-cycle.js";
import { initMemberPanel } from "./components/member-panel.js";
import { initMemberLinks } from "./components/member-link.js";
import { initBureauLinks } from "./components/bureau-links.js";
import { initBookingLinks } from "./components/booking-link.js";
import { initTeamSphere } from "./components/team-sphere.js";
import { initChevron3d } from "./components/chevron-3d.js";
import { initShare } from "./components/share.js";
import { initJobs } from "./components/jobs.js";
import { initFormRecap } from "./components/form-recap.js";
import { initSelects } from "./components/select.js";
import { initSelectSources } from "./components/select-source.js";
import { initFormPrefill } from "./components/form-prefill.js";
import { initTextReveal } from "./animations/text-reveal.js";
import { initHeroIntro } from "./animations/hero-intro.js";
import { initReveal } from "./animations/reveal.js";
import { initMemberReveal } from "./animations/member-reveal.js";
import { initLinkReveal } from "./animations/link-reveal.js";
import { initParallax } from "./animations/parallax.js";
import { initOfficeMaps } from "./animations/office-map.js";
import { initHoverScale } from "./animations/hover-scale.js";
import { initLineDraw } from "./animations/line-draw.js";
import { initMissionHub } from "./sections/mission-hub.js";
import { initHeaderTheme } from "./components/header-theme.js";
import { initHeaderIntro } from "./components/header-intro.js";
import { initHeaderAway } from "./components/header-away.js";
import { initSkipLink } from "./components/skip-link.js";
import { initHeaderMenu } from "./components/header-menu.js";
import { initSiteSearch } from "./components/site-search.js";
import { initLangSwitch } from "./components/lang-switch.js";
import { initSchema } from "./schema/page-schema.js";
import { initCookies } from "./components/cookies.js";
import { initTouchHover } from "./utils/touch-hover.js";
import { applyVariantClass } from "./utils/variant.js";
import { initVariantSwitch } from "./components/variant-switch.js";

// Variante d'affichage (1 par défaut, 2 en test) : classe sur <html> avant tout.
applyVariantClass();

// Bandeau cookies le plus tôt possible : mode consentement Google « refusé »
// avant tout traceur, puis tarteaucitron (components/cookies.js).
initCookies();

onReady(() => {
  // Écrans tactiles : aucun effet de survol (états :hover retirés des feuilles de style).
  initTouchHover();
  // Puis : recrée les attributs data-* des composants (prop « Attribut JS »).
  initJsAttrs();
  // Chevrons 3D de fond : tôt, pour que celui du hero arrive au plus vite.
  initChevron3d();
  // Bouton de variante (staging et dev seulement).
  initVariantSwitch();
  // Options de formulaire venues du CMS : avant la traduction EN et le menu personnalisé.
  initSelectSources();
  // Champs pré-remplis depuis l'URL (?bureau=paris) : après les options du CMS.
  initFormPrefill();
  // Version EN : attributs que Webflow ne sait pas traduire (aria-label, placeholder…).
  initLocaleAttrs();
  initLocaleLinks();
  initCore();
  initSkipLink();

  // Contenu CMS
  initResBody();
  initDateFormat();
  initReadingTime();
  initResAuthor();
  initTitleAccent();
  initCaseStudy();
  initTabOffers();
  initTocs();

  // Mobile : bouton d'en-tête de section placé après sa liste (avant les animations,
  // qui mesurent la mise en page).
  initSectionCtas();

  // Composants
  initHeaderMenu();
  initSiteSearch();
  initLangSwitch();
  initCollapses();
  initAccordions();
  initTabs();
  initSteppers();
  initFilters();
  initMore();
  initSliders();
  initTeamSphere();
  initMarquees();
  initOfficeLists();
  initLogoTrim();
  initLogoCycles();
  initMemberPanel();
  initMemberLinks();
  initBureauLinks();
  initBookingLinks();
  initShare();
  initJobs();
  initSelects();
  initFormRecap();

  // Sections animées (après les onglets : la scène déplace leur bloc)
  initMissionHub();
  initHeaderTheme();
  initHeaderIntro();
  initHeaderAway();

  // Animations
  initHeroIntro();
  initTextReveal();
  initReveal();
  initMemberReveal();
  initLinkReveal();
  initParallax();
  initOfficeMaps();
  initHoverScale();
  initLineDraw();

  // Données structurées (lit le contenu final, FAQ comprises)
  initSchema();
});

console.log(`%c[Inskip] main.js — build ${__BUILD_DATE__}`, "color:#7dd3fc");
