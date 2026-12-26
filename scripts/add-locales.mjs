// Пост-обработка dist-static: hreflang, языковой виджет, sitemap.
// Языковые страницы лежат в public/{code}.html и попадают в сборку Vite.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "dist-static");
const BASE = "https://vikser.net";
const CODES = ["en", "zh", "ar", "fa", "tk", "az", "fr", "uz", "tg", "kk", "ky", "hy", "ka"];
const widget = fs.readFileSync(path.join(ROOT, "scripts", "xlang-ru.html"), "utf8");
const indexFile = path.join(OUT, "index.html");
let html = fs.readFileSync(indexFile, "utf8");

// Синхронизировать актуальный CSS-хэш в языковых страницах со сборкой.
const mainCss = (html.match(/href="([^"]+\.css)"/) || [])[1];
if (mainCss) {
  for (const c of CODES) {
    const f = path.join(OUT, `${c}.html`);
    if (!fs.existsSync(f)) continue;
    let loc = fs.readFileSync(f, "utf8");
    const old = (loc.match(/href="([^"]+\.css)"/) || [])[1];
    if (old && old !== mainCss) loc = loc.replaceAll(old, mainCss);
    fs.writeFileSync(f, loc);
  }
}

if (!html.includes('hreflang="en"')) {
  const links = `<link rel="alternate" hreflang="ru" href="${BASE}/"/>` + CODES.map(
    (c) => `<link rel="alternate" hreflang="${c}" href="${BASE}/${c}.html"/>`,
  ).join("") + `<link rel="alternate" hreflang="x-default" href="${BASE}/"/>`;
  html = html.replace(/(<link rel="canonical" href="[^"]+"\/?>)/, `$1${links}`);
}
if (!html.includes('class="xlang"')) {
  html = html.replace("</body>", `${widget}</body>`);
}
if (!html.includes("xlang-position.js")) {
  html = html.replace("</body>", '<script src="xlang-position.js" defer></script></body>');
}
if (!html.includes("lang-autoswitch.js")) {
  html = html.replace("</body>", '<script src="lang-autoswitch.js" defer></script></body>');
}
fs.writeFileSync(indexFile, html);

const smFile = path.join(OUT, "sitemap.xml");
let sm = fs.readFileSync(smFile, "utf8");
const today = new Date().toISOString().slice(0, 10);
for (const c of CODES) {
  if (!sm.includes(`${BASE}/${c}.html</loc>`)) {
    sm = sm.replace(
      "</urlset>",
      `<url><loc>${BASE}/${c}.html</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>\n</urlset>`,
    );
  }
}
fs.writeFileSync(smFile, sm);
console.log("add-locales: index + sitemap patched, locales:", CODES.length);
