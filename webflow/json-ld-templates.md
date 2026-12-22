# JSON-LD des templates CMS (à coller dans Webflow)

Données structurées écrites dans le HTML : visibles des robots IA (GPTBot, ClaudeBot,
Perplexity), qui ne lancent pas le JavaScript. L'API Webflow ne sait pas les poser sur
un template (testé le 16/12/2026 : accepté puis ignoré), d'où le collage à la main.

## Mode d'emploi

1. Template → Page settings → **Custom code → Inside `<head>` tag**.
2. Coller le bloc du template.
3. Remplacer chaque `⟪…⟫` par le champ CMS : sélectionner le repère, puis **+ Add field**
   → le champ indiqué. Un champ de référence s'écrit `Champ › sous-champ`
   (ex. `⟪Expertise › Slug⟫` = champ « Expertise », puis son « Slug »).
4. Enregistrer, publier sur le staging : je vérifie que chaque JSON est valide.

Règles du contenu inséré (sinon le JSON casse) : pas de guillemets droits `"` ni de
retour à la ligne dans les champs utilisés (Name, Meta description, Titre SEO). Utiliser
« » en FR et “ ” en EN. Les 2 fiches qui en avaient ont été corrigées le 16/12.

Quand ces blocs sont en place, `page-schema.js` n'ajoute plus son propre JSON-LD sur ces
pages (il ne garde que la FAQ).

---

## Expertises — `/expertises/{slug}`

```html
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[
{"@type":"Service","name":"⟪Name⟫","serviceType":"⟪Name⟫","description":"⟪Meta description⟫","url":"https://www.inskip.fr/expertises/⟪Slug⟫","image":"⟪Visuel⟫","provider":{"@id":"https://www.inskip.fr/#organization"},"areaServed":["France","Maroc","Émirats arabes unis"]},
{"@type":"BreadcrumbList","itemListElement":[
{"@type":"ListItem","position":1,"name":"Accueil","item":"https://www.inskip.fr/"},
{"@type":"ListItem","position":2,"name":"Expertises","item":"https://www.inskip.fr/expertises"},
{"@type":"ListItem","position":3,"name":"⟪Name⟫"}]}
]}
</script>
```

## Offres — `/offres/{slug}`

```html
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[
{"@type":"Service","name":"⟪Name⟫","serviceType":"⟪Name⟫","description":"⟪Meta description⟫","url":"https://www.inskip.fr/offres/⟪Slug⟫","image":"⟪Image⟫","category":"⟪Expertise › Name⟫","provider":{"@id":"https://www.inskip.fr/#organization"},"areaServed":["France","Maroc","Émirats arabes unis"]},
{"@type":"BreadcrumbList","itemListElement":[
{"@type":"ListItem","position":1,"name":"Accueil","item":"https://www.inskip.fr/"},
{"@type":"ListItem","position":2,"name":"Expertises","item":"https://www.inskip.fr/expertises"},
{"@type":"ListItem","position":3,"name":"⟪Expertise › Name⟫","item":"https://www.inskip.fr/expertises/⟪Expertise › Slug⟫"},
{"@type":"ListItem","position":4,"name":"⟪Name⟫"}]}
]}
</script>
```

## Secteurs — `/secteurs/{slug}`

```html
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[
{"@type":"WebPage","name":"⟪Titre SEO⟫","description":"⟪Meta description⟫","url":"https://www.inskip.fr/secteurs/⟪Slug⟫","primaryImageOfPage":"⟪Image⟫","about":{"@type":"Thing","name":"⟪Name⟫"},"publisher":{"@id":"https://www.inskip.fr/#organization"}},
{"@type":"BreadcrumbList","itemListElement":[
{"@type":"ListItem","position":1,"name":"Accueil","item":"https://www.inskip.fr/"},
{"@type":"ListItem","position":2,"name":"Secteurs","item":"https://www.inskip.fr/secteurs"},
{"@type":"ListItem","position":3,"name":"⟪Name⟫"}]}
]}
</script>
```

## Études de cas — `/clients/{slug}`

```html
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[
{"@type":"Article","headline":"⟪Name⟫","description":"⟪Meta description⟫","url":"https://www.inskip.fr/clients/⟪Slug⟫","image":"⟪Image⟫","about":{"@type":"Organization","name":"⟪Client › Name⟫"},"author":{"@id":"https://www.inskip.fr/#organization"},"publisher":{"@id":"https://www.inskip.fr/#organization"}},
{"@type":"BreadcrumbList","itemListElement":[
{"@type":"ListItem","position":1,"name":"Accueil","item":"https://www.inskip.fr/"},
{"@type":"ListItem","position":2,"name":"Nos clients","item":"https://www.inskip.fr/clients"},
{"@type":"ListItem","position":3,"name":"⟪Name⟫"}]}
]}
</script>
```

## Ressources — `/blog/{slug}`

```html
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[
{"@type":"BlogPosting","headline":"⟪Name⟫","description":"⟪Meta description⟫","url":"https://www.inskip.fr/blog/⟪Slug⟫","image":"⟪Image principale⟫","datePublished":"⟪Date de publication⟫","author":{"@type":"Person","name":"⟪Auteur › Name⟫","worksFor":{"@id":"https://www.inskip.fr/#organization"}},"publisher":{"@id":"https://www.inskip.fr/#organization"}},
{"@type":"BreadcrumbList","itemListElement":[
{"@type":"ListItem","position":1,"name":"Accueil","item":"https://www.inskip.fr/"},
{"@type":"ListItem","position":2,"name":"Ressources","item":"https://www.inskip.fr/blog"},
{"@type":"ListItem","position":3,"name":"⟪Name⟫"}]}
]}
</script>
```

Date de publication : si Webflow propose un format, choisir la forme ISO (2024-02-06).
Sinon, on regarde ce qu'il sort sur le staging et j'adapte.

## Bureaux — `/bureaux/{slug}`

L'`@id` est le même que dans la fiche d'identité de l'accueil (`department`) : les deux
se relient.

```html
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[
{"@type":"ProfessionalService","@id":"https://www.inskip.fr/bureaux/⟪Slug⟫#bureau","name":"INSKIP ⟪Name⟫","description":"⟪Meta description⟫","url":"https://www.inskip.fr/bureaux/⟪Slug⟫","image":"⟪Image⟫","address":"⟪Adresse⟫","telephone":"⟪Téléphone⟫","email":"⟪E-mail⟫","parentOrganization":{"@id":"https://www.inskip.fr/#organization"}},
{"@type":"BreadcrumbList","itemListElement":[
{"@type":"ListItem","position":1,"name":"Accueil","item":"https://www.inskip.fr/"},
{"@type":"ListItem","position":2,"name":"INSKIP ⟪Name⟫"}]}
]}
</script>
```
