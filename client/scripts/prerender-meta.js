const fs = require("fs");
const path = require("path");

const BUILD = path.join(__dirname, "..", "build");
const { origin, pages } = require("../src/seo/pages.json");
const base = fs.readFileSync(path.join(BUILD, "index.html"), "utf8");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const swap = (html, re, value, what) => {
  if (!re.test(html)) throw new Error(`prerender-meta: ${what} not found in build/index.html`);
  return html.replace(re, (_, a, b) => `${a}${esc(value)}${b}`);
};

for (const page of pages) {
  if (page.path === "/") continue;
  const url = `${origin}${page.path}`;
  let html = base;
  html = swap(html, /(<title>)[^<]*(<\/title>)/, page.title, "title");
  html = swap(html, /(<meta name="description" content=")[^"]*(")/, page.description, "description");
  html = swap(html, /(<link rel="canonical" href=")[^"]*(")/, url, "canonical");
  html = swap(html, /(<meta property="og:url" content=")[^"]*(")/, url, "og:url");
  html = swap(html, /(<meta property="og:title" content=")[^"]*(")/, page.title, "og:title");
  html = swap(html, /(<meta name="twitter:title" content=")[^"]*(")/, page.title, "twitter:title");
  html = swap(html, /(<meta property="og:description" content=")[^"]*(")/, page.description, "og:description");
  html = swap(html, /(<meta name="twitter:description" content=")[^"]*(")/, page.description, "twitter:description");

  html = html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, (all, json) => {
    const data = JSON.parse(json);
    data["@graph"] = data["@graph"].filter((n) => n["@type"] !== "FAQPage");
    return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
  });

  html = html.replace(/<main class="pre">[\s\S]*?<\/main>/,
    `<main class="pre"><h1>${esc(page.heading)}</h1><p>${esc(page.body)}</p>` +
    `<p><a href="/">Pinnacle home</a> · <a href="/auth?mode=signup">Create a free account</a></p></main>`);

  const dir = path.join(BUILD, page.path);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
  console.log(`prerender-meta: ${page.path} → build${page.path}/index.html`);
}
