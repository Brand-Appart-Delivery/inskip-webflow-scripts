// src/schema/page-schema.js — données structurées JSON-LD des pages CMS.
//
// Les pages statiques ont leur JSON-LD dans Webflow (Page settings). Les
// templates CMS ne peuvent pas lier leurs champs au JSON-LD par l'API : ce
// module le génère depuis le contenu affiché, selon l'URL :
//   /blog/x      -> BlogPosting (article)
//   /clients/x   -> Article (étude de cas)
//   /expertises/x, /offres/x -> Service
//   /secteurs/x  -> WebPage (sujet = le secteur)
//   /equipe/x    -> ProfilePage + Person
//   /bureaux/x   -> ProfessionalService (bureau d'INSKIP)
// Sur toutes ces pages : BreadcrumbList. Sur toute page : FAQPage si un
// accordéon contient des questions (texte du déclencheur terminé par « ? »).
//
// STRUCTURE (attributs déjà posés dans Webflow, tous facultatifs) :
//   h1                                   nom de la page
//   [data-res-author], [data-res-author-linkedin]   auteur d'un article
//   [data-membre-linkedin]               profil LinkedIn d'un membre
//   [data-bureau-adresse], [data-bureau-tel], [data-bureau-email]   bureau
//   [data-accordion-item] > [data-accordion-trigger] + [data-accordion-panel]   FAQ
// L'organisation est déclarée sur l'accueil avec l'@id ORG_ID : on y renvoie.
//
// Si le template a déjà son JSON-LD dans le HTML (Page settings, voir
// webflow/json-ld-templates.md), le module n'ajoute plus que la FAQ : pas de doublon.

import { getLocale, t } from "../utils/i18n.js";

const SITE = "https://www.inskip.fr";
const ORG_ID = `${SITE}/#organization`;
const ORG = { "@id": ORG_ID };

// Préfixe d'URL -> type de page et page parente du fil d'Ariane (null = aucune).
const TEMPLATES = {
  blog: { type: "article", parent: "/blog", label: "crumb.blog" },
  clients: { type: "case", parent: "/clients", label: "crumb.clients" },
  expertises: { type: "service", parent: "/expertises", label: "crumb.expertises" },
  offres: { type: "service", parent: null },
  secteurs: { type: "sector", parent: "/secteurs", label: "crumb.secteurs" },
  equipe: { type: "member", parent: "/equipe", label: "crumb.equipe" },
  bureaux: { type: "office", parent: null },
};

// Texte propre d'un élément (espaces regroupés), "" si absent.
const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const meta = (sel) => document.querySelector(sel)?.getAttribute("content") || undefined;
// Élément visible : ignore les éléments masqués par une condition Webflow.
const shown = (el) => el && !el.closest(".w-condition-invisible");

function pageUrl() {
  const canonical = document.querySelector("link[rel='canonical']")?.href;
  return canonical || `${location.origin}${location.pathname}`;
}

// Chemin sans le préfixe de langue ("/en/blog/x" -> ["blog", "x"]).
function pathParts() {
  let path = location.pathname;
  const prefix = getLocale().prefix;
  if (prefix && path.startsWith(`${prefix}/`)) path = path.slice(prefix.length);
  return path.split("/").filter(Boolean);
}

function breadcrumb(tpl, name, url) {
  const prefix = getLocale().prefix;
  const items = [{ name: t("crumb.home"), item: `${location.origin}${prefix}/` }];
  if (tpl.parent) items.push({ name: t(tpl.label), item: `${location.origin}${prefix}${tpl.parent}` });
  items.push({ name, item: url });
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, ...it })),
  };
}

// Données propres à chaque type de template.
function mainEntity(type, name, url) {
  const description = meta("meta[name='description']");
  const image = meta("meta[property='og:image']");
  const base = { name, url, description, image };

  if (type === "article" || type === "case") {
    // Nom seul (la carte contient aussi le poste et « LinkedIn »).
    const authorName = text(
      document.querySelector("[data-res-author] :is(a, h3, h4, h5, h6):not([data-res-author-linkedin])"),
    );
    const linkedin = document.querySelector("[data-res-author-linkedin]");
    const authorLink = linkedin && linkedin.getAttribute("href") !== "#" ? linkedin.href : undefined;
    return {
      "@type": type === "article" ? "BlogPosting" : "Article",
      headline: name,
      url,
      description,
      image,
      inLanguage: document.documentElement.lang || "fr",
      mainEntityOfPage: url,
      publisher: ORG,
      author: authorName
        ? { "@type": "Person", name: authorName, sameAs: authorLink ? [authorLink] : undefined, worksFor: ORG }
        : ORG,
    };
  }
  if (type === "service") return { "@type": "Service", ...base, serviceType: name, provider: ORG };
  if (type === "sector") return { "@type": "WebPage", ...base, about: { "@type": "Thing", name }, publisher: ORG };
  if (type === "member") {
    const linkedin = document.querySelector("[data-membre-linkedin]")?.href;
    return {
      "@type": "ProfilePage",
      url,
      mainEntity: { "@type": "Person", name, image, sameAs: linkedin ? [linkedin] : undefined, worksFor: ORG },
    };
  }
  if (type === "office") {
    const tel = text(document.querySelector("[data-bureau-tel]"));
    const email = text(document.querySelector("[data-bureau-email]"));
    const address = text(document.querySelector("[data-bureau-adresse]"));
    return {
      "@type": "ProfessionalService",
      ...base,
      name: `INSKIP ${name}`,
      parentOrganization: ORG,
      address: address || undefined,
      telephone: tel || undefined,
      email: email || undefined,
    };
  }
  return null;
}

// Questions / réponses des accordéons de FAQ.
function faq() {
  const items = [...document.querySelectorAll("[data-accordion-item]")].filter(shown);
  const qa = items
    .map((item) => ({
      q: text(item.querySelector("[data-accordion-trigger]")),
      a: text(item.querySelector("[data-accordion-panel]")),
    }))
    .filter(({ q, a }) => q.endsWith("?") && a);
  if (!qa.length) return null;
  return {
    "@type": "FAQPage",
    mainEntity: qa.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

function inject(graph) {
  if (!graph.length || document.getElementById("inskip-schema")) return;
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.id = "inskip-schema";
  // JSON.stringify retire les clés undefined (champs vides).
  script.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
  document.head.appendChild(script);
}

export function initSchema() {
  const graph = [];
  const parts = pathParts();
  const tpl = parts.length === 2 ? TEMPLATES[parts[0]] : null;
  const name = text(document.querySelector("h1"));

  // JSON-LD déjà écrit dans le HTML par Webflow (autre que le nôtre) ?
  const hasStatic = [...document.querySelectorAll("script[type='application/ld+json']")].some(
    (s) => s.id !== "inskip-schema",
  );

  if (tpl && name && !hasStatic) {
    const url = pageUrl();
    const entity = mainEntity(tpl.type, name, url);
    if (entity) graph.push(entity);
    graph.push(breadcrumb(tpl, name, url));
  }
  const faqPage = faq();
  if (faqPage) graph.push(faqPage);
  inject(graph);
}
