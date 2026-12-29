// Собирает папку dist-static — готовый сайт для хостинга без Node
// (GitHub Pages, обычный виртуальный хостинг с загрузкой файлов по FTP).
//
// Запускается после `vite build --mode static`.
//
// VITE_SITE_URL — адрес, на котором будет открываться сайт (для canonical и sitemap).
// VITE_BASE_PATH — подпапка, если сайт живёт не в корне домена (GitHub Pages без своего домена).

import { cp, mkdir, readdir, rm, writeFile, readFile, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, ".vercel", "output", "static");
const out = join(root, "dist-static");

const rawDomain = (process.env.VITE_SITE_URL || process.env.SITE_URL || "").trim();
const siteUrl = (rawDomain || "https://example.com").replace(/\/+$/, "");
const isPlaceholder = !rawDomain;

const basePath = (process.env.VITE_BASE_PATH || "/").replace(/\/?$/, "/");
const baseNoSlash = basePath.replace(/\/$/, "");

const PAGES = [
  // Статический хостинг отдаёт страницу из папки /privacy/ и редиректит на слэш,
  // поэтому в sitemap и canonical указываем адрес со слэшем.
  { path: "/", priority: "1.0" },
  { path: "/privacy/", priority: "0.3" },
];

if (!existsSync(join(src, "index.html")) && !existsSync(join(src, baseNoSlash, "index.html"))) {
  console.error("Нет готовых HTML — сначала выполните: vite build --mode static");
  process.exit(1);
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(src, out, { recursive: true });

// Если сборка сделана под подпапку (base = /Vikser/), нитро кладёт HTML в <base>/.
// Хостинг сам отдаёт содержимое dist-static из этой подпапки, поэтому поднимаем файлы в корень.
if (baseNoSlash) {
  const nested = join(out, ...baseNoSlash.split("/").filter(Boolean));
  if (existsSync(join(nested, "index.html"))) {
    for (const entry of await readdir(nested)) {
      await rename(join(nested, entry), join(out, entry));
    }
    await rm(nested, { recursive: true, force: true });
  }
}

// 404.html: GitHub Pages и обычные хостинги отдают его на несуществующие адреса
const notFoundDir = join(out, "404");
if (existsSync(join(notFoundDir, "index.html"))) {
  await rename(join(notFoundDir, "index.html"), join(out, "404.html"));
  await rm(notFoundDir, { recursive: true, force: true });
}

// 404.html prerender-нут для адреса /404, а открывается на произвольном
// несуществующем URL — клиентский роутер не совпадает с серверной разметкой,
// и React пишет в консоль ошибку гидратации #418. Интерактива на странице нет
// (только обычные ссылки на "/" и tel:), поэтому убираем гидратационные
// скрипты и modulepreload; CSS, разметка и Метрика остаются. Ссылки работают
// нативно, без React.
const notFoundFile = join(out, "404.html");
if (existsSync(notFoundFile)) {
  const beforeNotFound = await readFile(notFoundFile, "utf8");
  const staticNotFound = beforeNotFound
    .replace(/<script\b[^>]*data-tsr-stream-part[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<script\b[^>]*\btype="module"[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<script>[^<]*document\.currentScript\.remove\(\)[^<]*<\/script>/g, "")
    .replace(/<link\b[^>]*\brel="modulepreload"[^>]*>/g, "");
  await writeFile(notFoundFile, staticNotFound);
  console.log(`404.html: статическая версия без гидратации (${beforeNotFound.length} → ${staticNotFound.length} байт)`);
}

// Канонический адрес страницы политики — со слэшем, как его отдаёт статический хостинг
const policyHtml = join(out, "privacy", "index.html");
if (existsSync(policyHtml)) {
  const html = await readFile(policyHtml, "utf8");
  await writeFile(
    policyHtml,
    html.replaceAll(`${siteUrl}/privacy"`, `${siteUrl}/privacy/"`),
  );
}

// GitHub Pages не должен прогонять файлы через Jekyll
await writeFile(join(out, ".nojekyll"), "");

await writeFile(
  join(out, "robots.txt"),
  `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`,
);

const today = new Date().toISOString().slice(0, 10);
const urls = PAGES.map(
  (p) => `  <url>
    <loc>${siteUrl}${p.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${p.priority}</priority>
  </url>`,
).join("\n");

await writeFile(
  join(out, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`,
);

// Проверка: все ссылки из HTML должны существовать в сборке
const htmlFiles = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.name.endsWith(".html")) htmlFiles.push(full);
  }
}
await walk(out);

// Next/Vite меняет хэш CSS между сборками. Языковые страницы лежат в public/
// и приходят с прошлым хэшем — синхронизируем их со свежей главной до проверки ссылок.
const mainHtml = await readFile(join(out, "index.html"), "utf8");
const mainCss = (mainHtml.match(/href="([^"]+\.css)"/) || [])[1];
if (mainCss) {
  for (const file of htmlFiles) {
    const html = await readFile(file, "utf8");
    const old = (html.match(/href="([^"]+\.css)"/) || [])[1];
    if (old && old !== mainCss) {
      await writeFile(file, html.replaceAll(old, mainCss));
    }
  }
}

const missing = new Set();
for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  for (const match of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    let ref = match[1];
    if (ref.startsWith("//")) continue;
    if (baseNoSlash && ref.startsWith(basePath)) ref = ref.slice(baseNoSlash.length) || "/";
    const target = join(out, decodeURIComponent(ref.split("?")[0]));
    const asDir = join(target, "index.html");
    if (!existsSync(target) && !existsSync(asDir)) missing.add(ref);
  }
}

const count = (await readdir(out, { recursive: true })).length;
console.log(`dist-static: ${count} файлов, адрес ${siteUrl}${isPlaceholder ? " (ЗАГЛУШКА)" : ""}`);
if (isPlaceholder) {
  console.log("! VITE_SITE_URL не задан: canonical и sitemap указывают на example.com");
}
if (missing.size) {
  console.error("битые ссылки в HTML:", [...missing].join(", "));
  process.exit(1);
}
console.log("все ссылки в HTML разрешаются");
