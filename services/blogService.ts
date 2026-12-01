import { BlogPost } from '../types';
import { BLOG_SEO } from '../data/blogSeo';
import { TEAM, type TeamMember } from '../data/team';

const WP_API_URL = import.meta.env.VITE_WORDPRESS_API_URL;

// Simple in-memory cache for WordPress posts
interface CacheEntry<T> {
  data: T;
  expiry: number;
}

const blogCache: Record<string, CacheEntry<any>> = {};
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getCachedData<T>(key: string): T | null {
  const entry = blogCache[key];
  if (entry && entry.expiry > Date.now()) {
    return entry.data;
  }
  return null;
}

function setCachedData<T>(key: string, data: T): void {
  blogCache[key] = {
    data,
    expiry: Date.now() + CACHE_TTL_MS
  };
}

// Falls back to mock data if no API URL is provided or if the API fails
const MOCK_POSTS: BlogPost[] = [
  {
    id: '1',
    slug: 'future-of-devops-automation',
    title: 'The Future of DevOps Automation in 2026',
    excerpt: 'Explore how AI-driven agents are transforming infrastructure management from reactive to proactive self-healing systems.',
    content: '<p>The landscape of DevOps is shifting rapidly...</p>',
    author: 'Sarah Chen',
    date: 'April 15, 2026',
    category: 'DevOps',
    image: 'https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?auto=format&fit=crop&q=80&w=1000',
    readTime: '5 min read'
  }
];

// WordPress returns titles and excerpts as HTML ("Doesn&#8217;t"), but they're
// rendered as plain text, so convert entities to characters. DOMParser never
// executes scripts or loads resources, so this is safe on untrusted input.
// In Node (the build-time prerender) there is no DOMParser: strip tags and
// decode the entities WordPress emits.
const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', hellip: '…',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
};
const htmlToText = (html: string): string => {
  if (typeof DOMParser !== 'undefined') {
    return new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? '';
  }
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED_ENTITIES[n.toLowerCase()] ?? m)
    .trim();
};

// Shared with components/SEO.tsx (social descriptions); re-exported for callers here.
import { summarize } from '../lib/summarize';
export { summarize };

// WordPress *_gmt fields carry no zone suffix; mark them as UTC.
const gmtToIso = (gmt?: string): string | undefined =>
  gmt ? new Date(`${gmt}Z`).toISOString() : undefined;

/**
 * srcset for a featured image from WordPress's generated copies (300, 768,
 * 1024, 1536 px …) plus the original. Cropped sizes (the square thumbnail)
 * are skipped: only copies with the original's aspect ratio are listed, so
 * the browser can swap them freely.
 */
function featuredSrcSet(media: any): string | undefined {
  const md = media?.media_details;
  if (!md?.width || !md?.height || !media?.source_url) return undefined;
  const ratio = md.width / md.height;
  const candidates = Object.values<any>(md.sizes ?? {})
    .filter((s) => s?.source_url && s.width && s.height && Math.abs(s.width / s.height - ratio) < 0.02)
    .map((s) => ({ url: s.source_url as string, w: s.width as number }));
  candidates.push({ url: media.source_url, w: md.width });
  const byWidth = new Map(candidates.map((c) => [c.w, c.url]));
  if (byWidth.size < 2) return undefined;
  return [...byWidth.entries()].sort((a, b) => a[0] - b[0]).map(([w, url]) => `${url} ${w}w`).join(', ');
}

/**
 * New posts open with a byline paragraph written in WordPress
 * ("By Pravin Kore, Director, Nixsoft Technologies | Last reviewed: …").
 * The page header already shows the author, so when that paragraph names a
 * director it is taken out of the body, and the director becomes the post's
 * author in place of the WordPress account name ("Nixsoft Team", the shared
 * publishing account). Posts without such a byline are left as they are.
 */
const FIRST_PARAGRAPH = /^\s*<p\b[^>]*>([\s\S]*?)<\/p>\s*/i;
export function splitByline(html: string): { author?: TeamMember; content: string } {
  const first = html.match(FIRST_PARAGRAPH);
  if (!first) return { content: html };
  const text = htmlToText(first[1]).replace(/\s+/g, ' ');
  const byline = text.match(/^By (.+)/i);
  const author = byline ? TEAM.find((m) => byline[1].startsWith(m.name)) : undefined;
  return author ? { author, content: html.slice(first[0].length) } : { content: html };
}

/** WordPress category slug of the monthly newsletter issues. */
export const NEWSLETTER_CATEGORY = 'newsletter';

// A newsletter issue with no featured image uses the site's branded share
// image (1200x630), not the stock photo blog posts fall back to.
export const NEWSLETTER_FALLBACK_IMAGE = 'https://nixsoftech.in/og-image.png?v=2';
const BRAND_IMAGE = { image: NEWSLETTER_FALLBACK_IMAGE, imageWidth: 1200, imageHeight: 630 };

export const mapWordPressPost = (wpPost: any): BlogPost => {
  const { author, content } = splitByline(wpPost.content.rendered);
  const categories: any[] = wpPost._embedded?.['wp:term']?.[0] ?? [];
  const newsletter = categories.some((c) => c?.slug === NEWSLETTER_CATEGORY);
  const media = wpPost._embedded?.['wp:featuredmedia']?.[0];
  return {
    id: wpPost.id.toString(),
    slug: wpPost.slug,
    title: htmlToText(wpPost.title.rendered),
    // Written summary when there is one; otherwise the WordPress excerpt.
    seoTitle: BLOG_SEO[wpPost.slug]?.title,
    excerpt: BLOG_SEO[wpPost.slug]?.description ?? summarize(htmlToText(wpPost.excerpt.rendered)),
    content,
    author: author?.name || wpPost._embedded?.author?.[0]?.name || 'Nixsoft Team',
    authorId: author?.id,
    date: new Date(wpPost.date).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    }),
    datePublished: gmtToIso(wpPost.date_gmt),
    dateModified: gmtToIso(wpPost.modified_gmt),
    category: newsletter ? 'Newsletter' : categories[0]?.name || 'Technology',
    ...(newsletter && { newsletter: true }),
    image: wpPost._embedded?.['wp:featuredmedia']?.[0]?.source_url || 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&q=80&w=1000',
    imageWidth: wpPost._embedded?.['wp:featuredmedia']?.[0]?.media_details?.width,
    imageHeight: wpPost._embedded?.['wp:featuredmedia']?.[0]?.media_details?.height,
    imageSrcSet: featuredSrcSet(wpPost._embedded?.['wp:featuredmedia']?.[0]),
    ...(newsletter && !media?.source_url && BRAND_IMAGE),
    wordCount: htmlToText(content).split(/\s+/).filter(Boolean).length,
    readTime: `${Math.ceil(content.split(' ').length / 200)} min read`
  };
};

export const getBlogPosts = async (): Promise<BlogPost[]> => {
  if (!WP_API_URL || WP_API_URL.includes('PLACEHOLDER')) {
    console.warn("WordPress API URL not configured, using mock data.");
    return MOCK_POSTS;
  }

  const cacheKey = 'blog_posts_all';
  const cached = getCachedData<BlogPost[]>(cacheKey);
  if (cached) return cached;

  try {
    // 100 is the WordPress REST maximum per request; the /blog page has no
    // pagination, so fetch them all (the migrated archive is 17 posts).
    const response = await fetch(`${WP_API_URL}/posts?_embed&per_page=100`);
    if (!response.ok) throw new Error('Failed to fetch posts');
    const data = await response.json();
    const mapped = data.map(mapWordPressPost);
    setCachedData(cacheKey, mapped);
    return mapped;
  } catch (error) {
    console.error("WordPress API Error:", error);
    return MOCK_POSTS;
  }
};

export const getBlogPostBySlug = async (slug: string): Promise<BlogPost | undefined> => {
  if (!WP_API_URL || WP_API_URL.includes('PLACEHOLDER')) {
    return MOCK_POSTS.find(p => p.slug === slug);
  }

  const cacheKey = `blog_post_slug_${slug}`;
  const cached = getCachedData<BlogPost | undefined>(cacheKey);
  if (cached !== null) return cached;

  try {
    const response = await fetch(`${WP_API_URL}/posts?_embed&slug=${slug}`);
    if (!response.ok) throw new Error('Failed to fetch post');
    const data = await response.json();
    if (data.length > 0) {
      const mapped = mapWordPressPost(data[0]);
      setCachedData(cacheKey, mapped);
      return mapped;
    }
    setCachedData(cacheKey, undefined);
    return undefined;
  } catch (error) {
    console.error("WordPress API Error:", error);
    return MOCK_POSTS.find(p => p.slug === slug);
  }
};

/** Blog data embedded in a prerendered page (see scripts/prerender.mjs). */
export interface BlogSeed {
  posts?: BlogPost[];
  post?: BlogPost;
}

/**
 * Put prefetched posts in the cache, so the first render of a prerendered
 * page (on the server, and when the browser hydrates it) already has them.
 */
export function seedBlogCache(seed: BlogSeed): void {
  if (seed.posts) setCachedData('blog_posts_all', seed.posts);
  if (seed.post) setCachedData(`blog_post_slug_${seed.post.slug}`, seed.post);
}

/** Cached post list, if any (no network). */
export const peekBlogPosts = (): BlogPost[] | undefined =>
  getCachedData<BlogPost[]>('blog_posts_all') ?? undefined;

/** Cached post, if any (no network). */
export const peekBlogPost = (slug: string): BlogPost | undefined =>
  getCachedData<BlogPost | undefined>(`blog_post_slug_${slug}`) ?? undefined;
