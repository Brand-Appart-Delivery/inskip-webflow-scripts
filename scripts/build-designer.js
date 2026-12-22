// scripts/build-designer.js — compile webflow/designer-styles.scss en un embed à coller
// dans Webflow (webflow/designer-styles.html). Voir l'en-tête du fichier SCSS.
//   npm run build:designer

const fs = require("fs");
const path = require("path");
const sass = require("sass");

const src = path.join(__dirname, "../webflow/designer-styles.scss");
const out = path.join(__dirname, "../webflow/designer-styles.html");

// Limite d'un embed HTML Webflow
const LIMIT = 50000;

const { css } = sass.compile(src, { style: "compressed" });
// Sass ajoute un BOM (caractères accentués) : inutile dans un embed.
const html = `<style>${css.replace(/^\uFEFF/, "")}</style>`;
fs.writeFileSync(out, html);

console.log(`✅ webflow/designer-styles.html : ${html.length} caractères (limite ${LIMIT})`);
if (html.length > LIMIT) {
  console.error("❌ Trop long pour un embed Webflow : alléger designer-styles.scss.");
  process.exit(1);
}
