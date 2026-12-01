/** Add loading="lazy" decoding="async" to <img> tags that don't set loading. */
export const lazyImages = (html: string): string =>
  html.replace(/<img\b(?![^>]*\sloading=)/gi, '<img loading="lazy" decoding="async"');
