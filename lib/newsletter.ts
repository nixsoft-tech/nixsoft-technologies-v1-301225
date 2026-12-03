/**
 * Monthly newsletter (/newsletter). Issues are WordPress posts in the
 * "Newsletter" category (services/blogService.ts sets `newsletter`), written
 * from the "Newsletter issue layout" pattern: an intro, then sections under
 * <h2> headings (From the Director's desk, Case study, Product update,
 * Community updates, Did you know?). The site adds the issue number and the
 * blog articles published since the previous issue.
 */
import type { BlogPost } from '../types';

export const NEWSLETTER_NAME = 'Nixsoft Monthly Newsletter';

/** Blog articles only (newsletter issues are listed under /newsletter). */
export const blogArticles = (posts: BlogPost[]): BlogPost[] => posts.filter((p) => !p.newsletter);

const byDate = (p: BlogPost) => p.datePublished ?? '';

/** Newsletter issues, newest first. */
export const newsletterIssues = (posts: BlogPost[]): BlogPost[] =>
  posts.filter((p) => p.newsletter).sort((a, b) => byDate(b).localeCompare(byDate(a)));

/** Issue number: 1 for the first issue published, and so on. */
export function issueNumber(issue: BlogPost, posts: BlogPost[]): number {
  const oldestFirst = newsletterIssues(posts).reverse();
  return oldestFirst.findIndex((p) => p.slug === issue.slug) + 1;
}

/**
 * Short name of an issue for the breadcrumb (Home > Newsletter > December
 * 2026): its title without the leading newsletter name. A title that doesn't
 * start with the name is used as it is.
 */
export function issueLabel(issue: BlogPost): string {
  const rest = issue.title.startsWith(NEWSLETTER_NAME)
    ? issue.title.slice(NEWSLETTER_NAME.length).replace(/^[\s:–—-]+/, '').trim()
    : '';
  return rest || issue.title;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Blog articles featured in an issue: those published after the previous
 * issue (or in the 31 days before the first issue) and up to this one,
 * newest first.
 */
export function issueArticles(issue: BlogPost, posts: BlogPost[]): BlogPost[] {
  if (!issue.datePublished) return [];
  const end = issue.datePublished;
  const previous = newsletterIssues(posts).find((p) => byDate(p) < end);
  const start = previous?.datePublished ?? new Date(Date.parse(end) - 31 * DAY_MS).toISOString();
  return blogArticles(posts)
    .filter((p) => p.datePublished && p.datePublished > start && p.datePublished <= end)
    .sort((a, b) => byDate(b).localeCompare(byDate(a)));
}

// Blocks the editor left empty (the pattern's placeholders are empty blocks).
const EMPTY_BLOCK = /<(p|h[1-6]|li)\b[^>]*>(?:\s|&nbsp;|&#160;|<br\s*\/?>)*<\/\1>/gi;
const EMPTY_LIST = /<(ul|ol)\b[^>]*>\s*<\/\1>/gi;
const H2_START = /(?=<h2\b)/i;
const LEADING_H2 = /^\s*<h2\b[^>]*>[\s\S]*?<\/h2>/i;
const hasText = (html: string) =>
  html.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;/g, ' ').trim().length > 0 || /<img\b/i.test(html);

/**
 * An issue's body in two parts: the intro (before the first section heading)
 * and the sections. Empty blocks are removed, and a section with nothing under
 * its heading is left out, so an editor can skip a section (e.g. no case study
 * this month) by leaving it empty.
 */
export function issueParts(html: string): { intro: string; sections: string } {
  const cleaned = html.replace(EMPTY_BLOCK, '').replace(EMPTY_LIST, '');
  const parts = cleaned.split(H2_START);
  const intro = LEADING_H2.test(parts[0]) ? '' : parts.shift() ?? '';
  const sections = parts.filter((s) => hasText(s.replace(LEADING_H2, '')));
  return { intro: hasText(intro) ? intro.trim() : '', sections: sections.join('').trim() };
}
