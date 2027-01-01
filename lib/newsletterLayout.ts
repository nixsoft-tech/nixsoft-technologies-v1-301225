/**
 * Custom-designed newsletter issues (WordPress tag "custom-layout", see
 * services/blogService.ts). The issue's body is one Custom HTML block holding
 * the whole design (e.g. <div class="nx-jan27 not-prose">): cover, in-issue
 * menu, sections, blog cards, closing and footer, styled inline. The site
 * shows it as it is and only makes these changes, so the same code serves
 * every future issue written this way:
 *
 * - Headings: the design marks headings as <p role="heading" aria-level="N">
 *   (inline styles can't style real headings in every editor). They become
 *   <hN> (never <h1>: the page's one <h1> is the issue title), so the page has
 *   a real heading outline for search engines and screen readers.
 * - A <main> inside the design becomes a <div> (the site layout has the page's
 *   only <main>).
 * - Each code example (<pre>) gets a "Copy SQL" / "Copy code" button above it.
 *   pages/NewsletterIssue.tsx handles the click.
 * - Links to nixsoftech.in become site-relative and open in the same tab; a
 *   link to this same issue becomes an in-page anchor (#subscribe).
 * - A link around an <img> that points to an image file opens the image in
 *   an on-page viewer instead of leaving the page (data-nx-zoom); without
 *   JavaScript it still opens the image file.
 * - The first image (the cover logo) loads eagerly: it's above the fold.
 *
 * Input is sanitised HTML (services/sanitize.ts); the added markup is fixed,
 * not taken from the content. Plain string work, so the build's prerender
 * and the browser produce the same HTML.
 */

const HEADING_P = /<p\b([^>]*?)\srole=(["'])heading\2([^>]*)>([\s\S]*?)<\/p>/gi;
const ARIA_LEVEL = /\saria-level=(["'])(\d)\1/i;
const PRE_BLOCK = /<pre\b[\s\S]*?<\/pre>/gi;
const SQL_WORDS = /\b(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|USING|VALUES)\b/;
const A_TAG = /<a\b[^>]*>/gi;
const SITE_HREF = /\shref=(["'])https?:\/\/(?:www\.)?nixsoftech\.in(\/[^"']*)?\1/i;
const IMAGE_LINK = /<a\b([^>]*\shref=(["'])[^"']+\.(?:png|jpe?g|webp|gif|avif)(?:\?[^"']*)?\2[^>]*)>(\s*<img\b)/gi;

const stripTrailingSlash = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p);

function headings(html: string): string {
  return html.replace(HEADING_P, (_m, before: string, _q, after: string, inner: string) => {
    const attrs = `${before}${after}`;
    const level = Math.min(6, Math.max(2, Number(attrs.match(ARIA_LEVEL)?.[2] ?? 2)));
    return `<h${level}${attrs.replace(ARIA_LEVEL, '')}>${inner}</h${level}>`;
  });
}

function copyButtons(html: string): string {
  return html.replace(PRE_BLOCK, (pre) => {
    const code = pre.replace(/<[^>]*>/g, '');
    const label = SQL_WORDS.test(code) ? 'SQL' : 'code';
    return (
      `<div class="nx-copy-bar"><button type="button" class="nx-copy" data-nx-copy data-label="Copy ${label}" ` +
      `aria-label="Copy ${label} to clipboard">Copy ${label}</button></div>${pre}`
    );
  });
}

function siteLinks(html: string, path: string): string {
  const here = stripTrailingSlash(path);
  return html.replace(A_TAG, (tag) => {
    const m = tag.match(SITE_HREF);
    if (!m) return tag;
    const full = m[2] || '/';
    const hashAt = full.indexOf('#');
    const target = stripTrailingSlash(hashAt >= 0 ? full.slice(0, hashAt) : full) || '/';
    const hash = hashAt >= 0 ? full.slice(hashAt) : '';
    const href = target === here && hash ? hash : `${target}${hash}`;
    return tag
      .replace(SITE_HREF, ` href="${href}"`)
      .replace(/\starget=(["'])_blank\1/i, '')
      .replace(/\srel=(["'])[^"']*\1/i, '');
  });
}

function zoomableImages(html: string): string {
  return html.replace(IMAGE_LINK, (_m, attrs: string, _q, img: string) =>
    `<a${attrs} data-nx-zoom aria-haspopup="dialog">${img}`
  );
}

function eagerFirstImage(html: string): string {
  return html.replace(/<img\b([^>]*?)\sloading=(["'])lazy\2/i, '<img$1 loading="eager"');
}

/** The issue body, ready to render (path: the issue's site path). */
export function prepareCustomIssue(html: string, path: string): string {
  let out = headings(html);
  out = out.replace(/<main\b/gi, '<div').replace(/<\/main>/gi, '</div>');
  out = copyButtons(out);
  out = siteLinks(out, path);
  out = zoomableImages(out);
  return eagerFirstImage(out);
}
