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
- Fiches créées en brouillon : 6 missions, 26 offres (reliées à leur mission), 9 secteurs,
  3 bureaux (non indexés), 3 applications. « Prospective & forseight » corrigé en « foresight ».

## Pages statiques

| Page | Slug |
|---|---|
| Accueil | `/` |
| Secteurs | `/secteurs` |
| Missions | `/missions` |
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
| Missions | `/missions/{x}` | `6b12a20d905c31517f4c009f` | oui |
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

Bloc SEO (Missions, Offres, Secteurs, Études de cas, Ressources, Membres, Bureaux) :
`titre-seo`, `meta-description`, `image-de-partage`, `recherche-principale`.
(Le switch `ne-pas-indexer` a été supprimé le 16/12/2026 : aucune page à exclure de Google ;
sauvegarde dans `backups/cms-backup-2026-12-16-ne-pas-indexer.json`.)

- **Missions** : `name`, `libelle-de-menu`, `titre-h1`, `introduction`, `notre-approche`,
  `secteurs-servis` → Secteurs, `questions` → Questions, `ordre`, `visuel` (image).
- **Offres** : `name`, `mission` → Missions, `titre-h1`, `introduction`, `ce-que-fait-inskip`,
  `clients` → Clients, `secteurs` → Secteurs, `questions` → Questions, `nom-commercial`,
  `outils` → Applications, `raccourci-navbar`, `ordre`, `section-titre`, `section-contenu`,
  `image`.
- **Secteurs** : `name`, `titre-h1`, `introduction`, `ce-que-fait-inskip`, `clients` → Clients,
  `offres` → Offres, `ordre`, `image`, `questions` → Questions.
- **Études de cas** : `name` (titre du cas), `client` → Clients, `secteurs`, `offres`, `missions`,
  `annee`, `intro`, `contexte`, `actions`, `resultats`, `chiffre-mis-en-avant`,
  `financeur` → Clients, `pays`, `bureau` → Bureaux, `image`, `mettre-en-avant`,
  `cas-lies` → Études de cas, `citation`, `auteur-de-la-citation`, `role-de-l-auteur`,
  `photo-de-l-auteur`, `galerie` (multi-image), `equipe-du-projet` → Membres.
- **Ressources** : `name` (titre), `type` (Article / Livre blanc / étude), `chapo`,
  `auteur` → Membres, `date-de-publication`, `mis-a-jour-le`, `categorie` → Catégories,
  `corps`, `image-principale`, `offres-liees`, `secteurs-lies`, `ressource-telechargeable`,
  `telechargement-contre-e-mail`, `texte-du-bouton`, `temps-de-lecture` (minutes).
- **Membres** : `name`, `role`, `photo`, `bureau` → Bureaux, `mis-en-avant`, `bio`,
  `linkedin`, `ordre`.
- **Bureaux** : `name`, `titre-h1`, `introduction`, `image`, `phrase-manifeste`, `titre-du-bloc-expertises`,
  `missions`, `offres-mises-en-avant`, `secteurs-prioritaires`, `pays`, `adresse`,
  `telephone`, `lien-de-prise-de-rdv`, `contacts-de-la-zone` → Membres, `e-mail`, `coordonnees`,
  `ordre`, `fuseau-horaire`.
- **Applications** : `name`, `accroche`, `description`, `modules`, `visuel`, `ordre`.
- **Clients** : `name`, `logo`, `type` (option), `afficher-sur-l-accueil`, `ordre`.
- **Chiffres clés** : `name`, `valeur`, `libelle`, `perimetre`, `mis-a-jour-le`,
  `afficher-sur-l-accueil`, `ordre`.
- **Catégories d'article** : `name`, `description`, `ordre`.
- **Questions** : `name` (question), `reponse`, `ordre`.

## Sections « qui remontent seules » (listes filtrées, sans champ)

- Mission → ses offres : Offres où `mission` = la mission courante.
- Mission / Offre / Secteur → études de cas : Études de cas où `missions` / `offres` /
  `secteurs` contient la page courante.
- Bureau → études de cas locales : `bureau` = le bureau courant (bloc masqué si vide).
- Bureau → équipe : Membres où `mis-en-avant` est coché (même bloc sur les 3 bureaux).
- Membre → ressources signées : Ressources où `auteur` = le membre courant.
