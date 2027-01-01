/**
 * Reading time from the words a reader actually reads: HTML comments, CSS,
 * scripts and all markup (tags and their attributes, inline styles included)
 * are left out, and so are <nav> and <footer> when `skipChrome` is set (a
 * custom newsletter design carries its own in-issue menu and footer). Used for
 * every post and newsletter issue (services/blogService.ts).
 * Works the same in the browser and in the build (no DOM needed).
 */
export const WORDS_PER_MINUTE = 200;

const NON_TEXT = /<!--[\s\S]*?-->|<(style|script|noscript|template|svg)\b[\s\S]*?<\/\1>/gi;
const CHROME = /<(nav|footer)\b[\s\S]*?<\/\1>/gi;

export function readableWordCount(html: string, skipChrome = false): number {
  let text = html.replace(NON_TEXT, ' ');
  if (skipChrome) text = text.replace(CHROME, ' ');
  text = text
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[#a-z0-9]+;/gi, ' ');
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export function readingTime(html: string, skipChrome = false): string {
  const minutes = Math.max(1, Math.ceil(readableWordCount(html, skipChrome) / WORDS_PER_MINUTE));
  return `${minutes} min read`;
}
