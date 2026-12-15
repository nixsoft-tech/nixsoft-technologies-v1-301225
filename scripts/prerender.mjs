#!/usr/bin/env node
/**
 * Build-time prerender: writes real HTML for every indexable page,
 * so crawlers that don't run JavaScript (ChatGPT's, Claude's and Perplexity's
 * crawlers, link previews) see the full page, its <title>/<meta> tags and its
 * structured data. The browser then hydrates the same markup (index.tsx).
 *
 * Runs after `vite build` (client, into dist/) and `vite build --ssr`
 * (entry-server.tsx, into dist-ssr/). See the "build" script in package.json.
 *
 * Pages: staticRoutes() from entry-server.tsx (built from the site's data)
 * plus one page per WordPress post.
 *
 * Output
 *   dist/index.html                   home page
 *   dist/<path>/index.html            every other page
 *   dist/app.html                     the plain app shell, for URLs that are
 *                                     not prerendered (nginx @app, 404s)
 *   dist/feed.xml                     RSS 2.0 feed of the blog posts (newest
 *                                     first), linked from every page
 *   dist/newsletter/feed.xml          RSS feed of the newsletter issues
 *   dist/sitemap.xml                  generated from the pages written: each
 *                                     URL with the images it shows
 *                                     (<image:loc>), and <lastmod> only where
 *                                     the date is real (WordPress's modified
 *                                     date for posts and the blog index)
 * Posts in WordPress's "Newsletter" category are newsletter issues
 * (/newsletter/<slug>, lib/newsletter.ts); the rest are blog articles.
 * Blog posts come from the WordPress API at build time
 * (VITE_WORDPRESS_API_URL). If it is set but unreachable, the build fails
 * (nginx 404s any /blog/<slug> without a prerendered page, so a build
 * without them would take the blog down); every other page must render too.
 * Search titles and descriptions set in Rank Math are applied (applyRankMath).
 * Posts published or edited after a build show their old (or no) static
 * page until the next build. The Dockerfile ADDs a snapshot of the posts
 * before building, so `docker compose up -d --build app` re-runs the build
 * whenever any post has changed (and reuses the cache when none has).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
import createDOMPurify from 'dompurify';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const started = Date.now();

// Same sanitiser as the browser (services/sanitize.ts), bound to a jsdom window.
const purify = createDOMPurify(new JSDOM('').window);
globalThis.__nixSanitize = (html) => purify.sanitize(html);

const { render, mapWordPressPost, seedBlogCache, rankMathSeo, staticRoutes, REVIEWER_PROFILE } = await import(
  pathToFileURL(path.join(root, 'dist-ssr', 'entry-server.js')).href
);

// The shell from `vite build`. On a re-run (dist/index.html is already the
// prerendered home page) start again from the saved shell.
const shellFile = fs.existsSync(path.join(dist, 'app.html')) ? 'app.html' : 'index.html';
const template = fs.readFileSync(path.join(dist, shellFile), 'utf8');
if (!template.includes('<div id="root"></div>')) throw new Error(`prerender: dist/${shellFile} has no empty #root`);

// The untouched shell, for everything that isn't prerendered.
fs.writeFileSync(path.join(dist, 'app.html'), template);

// Blog posts from WordPress (same request and mapping as the app).
let posts = null;
const api = process.env.VITE_WORDPRESS_API_URL;
if (api) {
  let wpPosts;
  try {
    const res = await fetch(`${api}/posts?_embed&per_page=100`, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    wpPosts = await res.json();
  } catch (err) {
    // Stop rather than build a site without blog pages: nginx returns 404
    // for any /blog/<slug> that has no prerendered page, so every post would
    // disappear. A failed build leaves the running site as it is.
    console.error(`prerender: WordPress API unreachable (${err.message}); stopping the build so the live blog stays up`);
    process.exit(1);
  }
  posts = wpPosts.map(mapWordPressPost);
  await applyRankMath(wpPosts, posts, api);
} else {
  console.warn('prerender: VITE_WORDPRESS_API_URL not set; blog pages fall back to the app shell');
}

/**
 * Search titles and descriptions set in Rank Math replace the post's
 * data/blogSeo.ts entry or WordPress title and excerpt (rankMathSeo in
 * services/blogService.ts decides what counts as set). They then flow into
 * <title>, the meta description, og/twitter tags, the schema description,
 * the /blog card and the RSS feed, like the blogSeo.ts values. Only the
 * title and description are taken: the site writes its own schema and social
 * tags, so Rank Math's would be duplicates (and they name blog.nixsoftech.in).
 * If the endpoint is off or fails, the build goes on without it.
 */
async function applyRankMath(wpPosts, mapped, api) {
  const wpRoot = api.replace(/\/wp\/v2\/?$/, '');
  let siteName = '';
  try {
    siteName = (await (await fetch(`${wpRoot}/`, { signal: AbortSignal.timeout(15000) })).json()).name ?? '';
  } catch {
    // Without the site name, Rank Math's default "<title> - <site name>"
    // can't be told apart from a custom title, so don't use Rank Math.
    console.warn('prerender: WordPress site name unavailable; Rank Math titles skipped');
    return;
  }
  const head = async (link) => {
    const res = await fetch(`${wpRoot}/rankmath/v1/getHead?url=${encodeURIComponent(link)}`, {
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 404) throw Object.assign(new Error('endpoint off'), { off: true });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()).head ?? '';
  };
  try {
    // A few at a time, to stay well under the WordPress host's rate limit.
    const heads = [];
    for (let i = 0; i < wpPosts.length; i += 4) {
      heads.push(...(await Promise.all(wpPosts.slice(i, i + 4).map((p) => head(p.link)))));
    }
    // Applied only once every head has loaded, so a failure part-way leaves
    // all posts on the fallback rather than a mix.
    let titles = 0;
    let descriptions = 0;
    wpPosts.forEach((wpPost, i) => {
      const seo = rankMathSeo(heads[i], wpPost, siteName);
      if (seo.title) { mapped[i].seoTitle = seo.title; titles++; }
      if (seo.description) { mapped[i].excerpt = seo.description; descriptions++; }
    });
    console.log(`prerender: Rank Math SEO for ${wpPosts.length} posts (${titles} custom titles, ${descriptions} custom descriptions)`);
  } catch (err) {
    console.warn(
      err.off
        ? 'prerender: Rank Math headless endpoint is off (Rank Math > General Settings > Others > Headless CMS Support); using blogSeo.ts and WordPress titles'
        : `prerender: Rank Math head unavailable (${err.message}); using blogSeo.ts and WordPress titles`,
    );
  }
}

const SITE = 'https://nixsoftech.in';

// Share cards (og:image) for the posts: dist/og/blog/<slug>.png. Set on the
// post before its page is rendered, so the page's meta tags and the post data
// embedded for the browser both name the card. A post published after this
// build has no card (and no prerendered page) until the next deploy.
// If the cards can't be made (e.g. the image library fails to load on the
// build machine), posts keep their featured image and the build goes on.
if (posts) {
  const t = Date.now();
  try {
    const { writeShareCards } = await import('./share-cards/index.mjs');
    const cards = await writeShareCards(posts, dist);
    for (const p of posts) p.shareImage = `${SITE}${cards[p.slug]}`;
    console.log(`prerender: ${posts.length} share cards in ${((Date.now() - t) / 1000).toFixed(1)}s`);
  } catch (err) {
    console.warn(`prerender: share cards not made (${err.message}); posts use their featured image`);
  }
}

// Blog articles and newsletter issues (WordPress "Newsletter" category).
const articles = posts?.filter((p) => !p.newsletter) ?? [];
const issues = posts?.filter((p) => p.newsletter) ?? [];
const postPath = (p) => `${p.newsletter ? '/newsletter' : '/blog'}/${p.slug}`;

// Pages to render: the site's pages, with the posts right after /blog and
// the issues right after /newsletter.
const routes = staticRoutes().flatMap((r) =>
  r === '/blog' ? [r, ...articles.map(postPath)] : r === '/newsletter' ? [r, ...issues.map(postPath)] : [r]
);
const isPostRoute = (r) => r === '/blog' || r.startsWith('/blog/') || r === '/newsletter' || r.startsWith('/newsletter/');

// ---- Sitemap helpers -------------------------------------------------------
// Images listed in the sitemap: content images on our own hosts. Logos and
// icons (SVG), data: URIs and images hotlinked from other sites are left out.
const IMAGE_HOSTS = new Set(['nixsoftech.in', 'blog.nixsoftech.in']);
const MAX_IMAGES_PER_URL = 1000; // sitemap protocol limit
const decodeAttr = (v) => v.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
const xmlEscape = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

function pageImages(html) {
  // From the app's <main> to the last </main> (blog posts nest a second
  // <main> around the article body): page content, without header and footer.
  const start = html.search(/<main\b/);
  const main = start < 0 ? '' : html.slice(start, html.lastIndexOf('</main>'));
  const urls = new Set();
  for (const [, raw] of main.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/g)) {
    const src = decodeAttr(raw);
    if (src.startsWith('data:') || /\.svg(\?|$)/i.test(src)) continue;
    let url;
    try { url = new URL(src, SITE); } catch { continue; }
    if (!IMAGE_HOSTS.has(url.hostname) || /logo/i.test(url.pathname)) continue;
    urls.add(url.href);
    if (urls.size >= MAX_IMAGES_PER_URL) break;
  }
  return [...urls];
}

const isoDate = (iso) => (iso ? iso.slice(0, 10) : undefined);
const sitemapEntries = [];

// React 19 emits hoisted <title>/<meta>/<link> tags first. Split them off so
// they go into <head>; the rest is the app's markup for #root.
const HOISTED = /^(?:<title>[\s\S]*?<\/title>|<meta\b[^>]*>|<link\b[^>]*>|<style\b[^>]*>[\s\S]*?<\/style>)/;
function splitHead(html) {
  let head = '';
  let rest = html;
  for (let m = rest.match(HOISTED); m; m = rest.match(HOISTED)) {
    head += m[0];
    rest = rest.slice(m[0].length);
  }
  return { head, body: rest };
}

// JSON inside <script>: escape "<" so "</script>" in content can't end it.
const jsonForScript = (data) => JSON.stringify(data).replace(/</g, '\\u003c');

// ---- Page code preloads -------------------------------------------------------
// Each page's code is a lazy chunk that the browser only discovers after the
// main bundle runs (main bundle -> page chunk -> shared chunks), a chain
// PageSpeed flags. <link rel="modulepreload"> in the HTML lets the browser
// fetch them in parallel with the main bundle. Chunk names come from Vite's
// manifest (build.manifest), which is removed from dist afterwards.
const manifestFile = path.join(dist, '.vite', 'manifest.json');
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : null;
// The home page is in the main bundle (lazy-loading it made / slower:
// an extra chunk plus its icon chunks before it could render).
const PAGE_MODULES = [
  [/^\/about$/, 'pages/About.tsx'],
  [/^\/services$/, 'pages/Services.tsx'],
  [/^\/services\//, 'pages/ServiceDetail.tsx'],
  [/^\/solutions$/, 'pages/Solutions.tsx'],
  [/^\/solutions\//, 'pages/SolutionDetail.tsx'],
  [/^\/products$/, 'pages/Products.tsx'],
  [/^\/products\//, 'pages/ProductDetail.tsx'],
  [/^\/industries$/, 'pages/Industries.tsx'],
  [/^\/industries\//, 'pages/IndustryDetail.tsx'],
  [/^\/clients$/, 'pages/Clients.tsx'],
  [/^\/blog$/, 'pages/Blog.tsx'],
  [/^\/blog\//, 'pages/BlogPost.tsx'],
  [/^\/newsletter$/, 'pages/Newsletter.tsx'],
  [/^\/newsletter\//, 'pages/NewsletterIssue.tsx'],
  [/^\/contact$/, 'pages/Contact.tsx'],
  [/^\/privacy-policy$/, 'pages/PrivacyPolicy.tsx'],
  [/^\/terms-and-conditions$/, 'pages/Terms.tsx'],
  [/^\/team\//, 'pages/TeamMember.tsx'],
];
// Everything the entry already loads (no need to preload it again).
const entryKey = manifest && Object.keys(manifest).find((k) => manifest[k].isEntry);
const inEntry = new Set();
(function collect(key) {
  if (!manifest || !key || inEntry.has(key)) return;
  inEntry.add(key);
  (manifest[key].imports ?? []).forEach(collect);
})(entryKey);

/** JS files a route's page needs beyond the entry bundle (static imports only). */
function pageChunks(route) {
  const key = PAGE_MODULES.find(([re]) => re.test(route))?.[1];
  if (!manifest || !key || !manifest[key]) return [];
  const files = [];
  const seen = new Set();
  (function walk(k) {
    if (seen.has(k) || inEntry.has(k) || !manifest[k]) return;
    seen.add(k);
    files.push(`/${manifest[k].file}`);
    (manifest[k].imports ?? []).forEach(walk);
  })(key);
  return files;
}

function page(html, blogSeed, chunks = []) {
  const { head, body } = splitHead(html);
  const preloads = chunks.map((f) => `<link rel="modulepreload" crossorigin href="${f}">`).join('');
  let out = template
    // The page's own tags replace index.html's homepage defaults.
    .replace(/\s*<title data-default>[\s\S]*?<\/title>/, '')
    .replace(/\s*<meta data-default [^>]*>/g, '')
    .replace('</head>', `    ${preloads}${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
  if (blogSeed) {
    out = out.replace(
      '<div id="root">',
      `<script id="__BLOG_DATA__" type="application/json">${jsonForScript(blogSeed)}</script>\n    <div id="root">`,
    );
  }
  return out;
}

// List pages need the cards, not every article body.
const cards = posts?.map(({ content, ...card }) => ({ ...card, content: '' }));

let written = 0;
const skipped = [];
for (const route of routes) {
  let seed;
  if (isPostRoute(route)) {
    if (!posts) { skipped.push(route); continue; }
    if (route === '/blog' || route === '/newsletter') {
      seed = { posts: cards };
    } else {
      const post = posts.find((p) => postPath(p) === route);
      if (!post) { skipped.push(route); continue; }
      // An issue also lists the articles published since the previous issue
      // and shows its issue number: both need the post list.
      seed = post.newsletter ? { post, posts: cards } : { post };
    }
    seedBlogCache(seed);
  } else if (route === REVIEWER_PROFILE && posts) {
    // The blog reviewer's profile lists the posts he reviewed (cards only).
    seed = { posts: cards };
    seedBlogCache(seed);
  }

  const html = await render(route);
  if (!/<h1[\s>]/.test(html)) throw new Error(`prerender: ${route} rendered without an <h1>`);
  if (/Page not found/.test(html) && !/noindex/.test(route)) {
    throw new Error(`prerender: ${route} rendered the Not Found page`);
  }

  const file = route === '/' ? path.join(dist, 'index.html') : path.join(dist, route.slice(1), 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, page(html, seed, pageChunks(route)));
  written++;

  // A noindex page (e.g. /newsletter before the first issue) stays out of the sitemap.
  if (/<meta name="robots" content="noindex/.test(html)) continue;

  // lastmod only where it's real: a post's WordPress "modified" date, and
  // for /blog and /newsletter the latest of theirs. Other pages get none
  // rather than a guess.
  const latestModified = (list) => isoDate(list.map((p) => p.dateModified ?? '').sort().at(-1));
  let lastmod;
  if (seed?.post) lastmod = isoDate(seed.post.dateModified);
  else if (route === '/blog' && posts) lastmod = latestModified(articles);
  else if (route === '/newsletter' && issues.length) lastmod = latestModified(issues);
  sitemapEntries.push({ loc: route === '/' ? `${SITE}/` : `${SITE}${route}`, lastmod, images: pageImages(html) });
}

// ---- Write the sitemap -------------------------------------------------------
const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<!-- Generated by scripts/prerender.mjs at build time. Do not edit. -->',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ...sitemapEntries.map(({ loc, lastmod, images }) => [
    '  <url>',
    `    <loc>${xmlEscape(loc)}</loc>`,
    ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
    ...images.map((src) => `    <image:image><image:loc>${xmlEscape(src)}</image:loc></image:image>`),
    '  </url>',
  ].join('\n')),
  '</urlset>',
  '',
].join('\n');
fs.writeFileSync(path.join(dist, 'sitemap.xml'), xml);

// The chunk map is only for this script; don't publish it.
fs.rmSync(path.join(dist, '.vite'), { recursive: true, force: true });
const imageCount = sitemapEntries.reduce((n, e) => n + e.images.length, 0);
console.log(`prerender: sitemap.xml with ${sitemapEntries.length} URLs and ${imageCount} images`);

// ---- Write the RSS feeds -----------------------------------------------------
// Links point at nixsoftech.in (WordPress's own feed lists blog.nixsoftech.in).
// Each item carries its featured image (media:content) for feed readers and
// Google's "Follow". /feed.xml: blog articles; /newsletter/feed.xml: issues.
function writeFeed(file, { title, link: home, description, items }) {
  const rfc822 = (iso) => new Date(iso).toUTCString();
  const newest = [...items].sort((a, b) => String(b.datePublished).localeCompare(String(a.datePublished)));
  const latest = items.map((p) => p.dateModified ?? p.datePublished ?? '').sort().at(-1);
  const rss = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!-- Generated by scripts/prerender.mjs at build time. Do not edit. -->',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">',
    '  <channel>',
    `    <title>${xmlEscape(title)}</title>`,
    `    <link>${home}</link>`,
    `    <atom:link href="${SITE}/${file}" rel="self" type="application/rss+xml" />`,
    `    <description>${xmlEscape(description)}</description>`,
    '    <language>en-in</language>',
    ...(latest ? [`    <lastBuildDate>${rfc822(latest)}</lastBuildDate>`] : []),
    '    <image>',
    `      <url>${SITE}/logo.png?v=2</url>`,
    `      <title>${xmlEscape(title)}</title>`,
    `      <link>${home}</link>`,
    '    </image>',
    ...newest.map((p) => {
      const link = `${SITE}${postPath(p)}`;
      return [
        '    <item>',
        `      <title>${xmlEscape(p.title)}</title>`,
        `      <link>${link}</link>`,
        `      <guid isPermaLink="true">${link}</guid>`,
        ...(p.datePublished ? [`      <pubDate>${rfc822(p.datePublished)}</pubDate>`] : []),
        `      <description>${xmlEscape(p.excerpt)}</description>`,
        ...(p.category ? [`      <category>${xmlEscape(p.category)}</category>`] : []),
        ...(p.image
          ? [`      <media:content url="${xmlEscape(p.image)}" medium="image"${p.imageWidth && p.imageHeight ? ` width="${p.imageWidth}" height="${p.imageHeight}"` : ''} />`]
          : []),
        '    </item>',
      ].join('\n');
    }),
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
  fs.mkdirSync(path.dirname(path.join(dist, file)), { recursive: true });
  fs.writeFileSync(path.join(dist, file), rss);
  console.log(`prerender: ${file} with ${items.length} items`);
}

if (posts) {
  writeFeed('feed.xml', {
    title: 'Nixsoft Technologies Blog',
    link: `${SITE}/blog`,
    description: 'Practical guides on DevOps, cloud, security testing and IT infrastructure from Nixsoft Technologies, Mumbai.',
    items: articles,
  });
  // Written even before the first issue, so the RSS link on /newsletter works.
  writeFeed('newsletter/feed.xml', {
    title: 'Nixsoft Monthly Newsletter',
    link: `${SITE}/newsletter`,
    description: "Monthly newsletter from Nixsoft Technologies: new articles, a director's note, a client story, product updates and open-source news.",
    items: issues,
  });
} else {
  console.warn('prerender: no posts, feeds not written');
}

console.log(`prerender: ${written} pages written${skipped.length ? `, ${skipped.length} skipped (${skipped.join(', ')})` : ''} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
