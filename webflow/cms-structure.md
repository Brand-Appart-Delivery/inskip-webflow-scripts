# Structure CMS et pages — site Inskip

Source : Figma « Sitemap cible V1 » + « Champs par collection V1 » (node 520:2).
Créé via l'API Webflow le 04/12/2026. Site ID : `6b12a0a3300a86974fe26750`.

## Choix de mise en place

- Les champs marqués « oui » au sitemap ne sont **pas** bloquants dans Webflow : leur aide
  commence par « Obligatoire. ». Ça permet d'importer les fiches petit à petit (cas sans
  rattachement, offres sans texte). À passer en obligatoire une fois le contenu complet.
- La collection **Questions (FAQ)** est créée (proposition du sitemap, encore « à trancher ») :
  si Inskip préfère un champ texte riche, on supprime la collection et les 2 champs Questions.
- Le bloc SEO (5 champs) est rangé dans un groupe « SEO » sur chaque collection qui a une page.
- Fiches créées en brouillon : 6 expertises (ex-missions), 26 offres (reliées à leur expertise), 9 secteurs,
  3 bureaux (non indexés), 3 applications. « Prospective & forseight » corrigé en « foresight ».

## Renommage du 22/12/2026

La rubrique « Missions » s’appelle désormais « Expertises » (demande client), URL `/expertises`.
Les slugs d’API des champs (`mission`, `missions`) et les attributs `data-mission-*` restent
inchangés. L’ancienne collection interne « Expertises » (pastilles des membres, 18 fiches)
devient « Compétences » (slug `competences`). Sauvegarde :
`backups/cms-backup-2026-12-22-missions-vers-expertises.json`.

## Pages statiques

| Page | Slug |
|---|---|
| Accueil | `/` |
| Secteurs | `/secteurs` |
| Expertises | `/expertises` |
| Nos clients | `/clients` |
| Notre équipe | `/equipe` |
| Nous rejoindre | `/nous-rejoindre` |
| Ressources | `/blog` |
| Contact | `/contact` |
| Mentions légales | `/legal` |
| Politique de confidentialité | `/politique-confidentialite` |
| 404 | page système Webflow |

## Collections

| Collection | Slug (URL) | ID | Page publique |
|---|---|---|---|
| Expertises | `/expertises/{x}` | `6b12a20d905c31517f4c009f` | oui |
| Offres | `/offres/{x}` | `6b12a20e37c49f3581ddeb3f` | oui |
| Secteurs | `/secteurs/{x}` | `6b12a20e37a3a05b64abb53f` | oui |
| Études de cas | `/clients/{x}` | `6b12a210360014b02e4433ea` | oui |
| Ressources | `/blog/{x}` | `6b12a211c899d3bad1fba346` | oui |
| Membres | `/equipe/{x}` | `6b12a2112cea32758d3f664f` | oui |
| Bureaux | `/bureaux/{x}` | `6b12a2121dba6cb28a4c9dd8` | oui |
| Applications | `applications` | `6b12a20ff7c5bec53f299c50` | non |
| Clients (logos) | `logos-clients` | `6b12a2132dbaf0c0d551b88d` | non |
| Chiffres clés | `chiffres-cles` | `6b12a213564efd5c6868c3e2` | non |
| Catégories d'article | `categories-article` | `6b12a214336bbd38ed2aa1fe` | non |
| Questions | `questions` | `6b12a2154b2b14a21a21e164` | non |

Les collections « non » ont quand même un modèle de page dans Webflow : à exclure du
sitemap et de l'indexation (réglage du modèle de page dans le Designer).

## Champs (slugs API)

Bloc SEO (Expertises, Offres, Secteurs, Études de cas, Ressources, Bureaux) :
`titre-seo`, `meta-description`, `image-de-partage` (Membres : aucun, la page membre n'est pas publiée).
(Le 17/12/2026, 28 champs jamais affichés ont été supprimés, dont `recherche-principale` partout ;
sauvegarde complète dans `backups/cms-backup-2026-12-17-champs-cms.json`.)
(Le switch `ne-pas-indexer` a été supprimé le 16/12/2026 : aucune page à exclure de Google ;
sauvegarde dans `backups/cms-backup-2026-12-16-ne-pas-indexer.json`.)

- **Expertises** : `name`, `titre-h1`, `introduction`, `notre-approche`,
  `questions` → Questions, `ordre`, `visuel` (image).
- **Offres** : `name`, `mission` (« Expertise ») → Expertises, `titre-h1`, `introduction`, `ce-que-fait-inskip`,
  `clients` → Clients, `questions` → Questions,
  `outils` → Applications, `ordre`, `section-titre`, `section-contenu`,
  `image`.
- **Secteurs** : `name`, `titre-h1`, `introduction`, `ce-que-fait-inskip`, `clients` → Clients,
  `offres` → Offres, `ordre`, `image`, `questions` → Questions.
- **Études de cas** : `name` (titre du cas), `client` → Clients, `secteurs`, `offres`, `missions` (« Expertises »),
  `annee`, `intro`, `contexte`, `actions`, `resultats`, `chiffre-mis-en-avant`,
  `bureau` → Bureaux, `image`, `mettre-en-avant`,
  `cas-lies` → Études de cas, `citation`, `auteur-de-la-citation`, `role-de-l-auteur`,
  `photo-de-l-auteur`, `equipe-du-projet` → Membres.
- **Ressources** : `name` (titre), `type` (Article / Livre blanc / étude), `chapo`,
  `auteur` → Membres, `date-de-publication`, `categorie` → Catégories,
  `corps`, `image-principale`, `offres-liees`, `secteurs-lies`, `ressource-telechargeable`,
  `texte-du-bouton`, `temps-de-lecture` (minutes).
- **Membres** : `name`, `role`, `photo`, `bureau` → Bureaux, `mis-en-avant`, `bio`,
  `linkedin`, `ordre`.
- **Bureaux** : `name`, `titre-h1`, `introduction`, `image`, `phrase-manifeste`, `titre-du-bloc-expertises`,
  `offres-mises-en-avant`, `secteurs-prioritaires`, `pays`, `adresse`,
  `telephone`, `lien-de-prise-de-rdv`, `contacts-de-la-zone` → Membres, `e-mail`, `coordonnees`,
  `ordre`, `references` → Clients (bandeau « Nos références », ajouté le 22/12/2026).
- **Applications** : `name`, `accroche`, `visuel`, `ordre`.
- **Clients** : `name`, `logo`, `type` (option), `afficher-sur-l-accueil`, `ordre`.
- **Chiffres clés** : `name`, `valeur`, `libelle`,
  `afficher-sur-l-accueil`, `ordre`.
- **Catégories d'article** : `name`, `ordre`.
- **Questions** : `name` (question), `reponse`, `ordre`.

## Sections « qui remontent seules » (listes filtrées, sans champ)

- Expertise → ses offres : Offres où `mission` = l’expertise courante.
- Expertise / Offre / Secteur → études de cas : Études de cas où `missions` / `offres` /
  `secteurs` contient la page courante.
- Bureau → études de cas locales : `bureau` = le bureau courant (bloc masqué si vide).
- Bureau → références : liste sur `references` (logo-light), bandeau masqué si vide
  (`data-marquee-hide-empty` sur le bloc, ex. Berlin).
- Bureau → équipe : Membres où `mis-en-avant` est coché (même bloc sur les 3 bureaux).
- Membre → ressources signées : Ressources où `auteur` = le membre courant.
