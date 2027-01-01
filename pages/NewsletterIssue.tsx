import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, Calendar, ChevronLeft, Clock } from 'lucide-react';
import SEO from '../components/SEO';
import ShareButtons from '../components/ShareButtons';
import NewsletterSignup from '../components/NewsletterSignup';
import CustomNewsletterIssue from '../components/CustomNewsletterIssue';
import NotFound from './NotFound';
import { NEWSLETTER_FALLBACK_IMAGE, getBlogPostBySlug, getBlogPosts, peekBlogPost, peekBlogPosts } from '../services/blogService';
import { sanitizeHtml } from '../services/sanitize';
import { lazyImages } from '../lib/articleHtml';
import { absUrl, articleId, blogPostingNode } from '../lib/schema';
import { NEWSLETTER_NAME, issueArticles, issueLabel, issueNumber, issueParts } from '../lib/newsletter';
import { PRODUCTS_DATA } from '../data/products';
import type { BlogPost } from '../types';

const PROSE =
  'wp-content prose prose-lg max-w-none prose-slate prose-headings:font-display prose-headings:font-bold prose-headings:scroll-mt-28 prose-a:text-nixBlue prose-strong:text-slate-900 prose-img:rounded-xl prose-h2:mt-12 prose-h2:pb-3 prose-h2:border-b prose-h2:border-slate-200';

/**
 * /newsletter/<slug>: one issue. The editor's intro, then the blog articles
 * published since the previous issue (added by the site), then the editor's
 * sections (empty ones are left out), then the products and a call to action.
 * An issue tagged "custom-layout" in WordPress is a complete design of its
 * own and is shown by components/CustomNewsletterIssue.tsx instead.
 */
const NewsletterIssue: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  // Prerendered pages start with the issue and the post list in the cache.
  const [issue, setIssue] = useState<BlogPost | undefined>(() => (slug ? peekBlogPost(slug) : undefined));
  const [posts, setPosts] = useState<BlogPost[] | undefined>(() => peekBlogPosts());
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug || (issue?.slug === slug && posts)) return;
    let live = true;
    // The issue on its own (the cached list may hold cards without content).
    Promise.all([getBlogPostBySlug(slug), getBlogPosts()]).then(([post, list]) => {
      if (!live) return;
      setIssue(post);
      setPosts(list);
      setNotFound(!post);
    });
    return () => { live = false; };
  }, [slug]);

  const parts = useMemo(
    () => (issue && !issue.customLayout ? issueParts(lazyImages(sanitizeHtml(issue.content))) : { intro: '', sections: '' }),
    [issue]
  );

  if (notFound) return <NotFound />;
  if (!issue || !posts) {
    return (
      <div className="pt-32 min-h-screen bg-white flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-nixBlue border-t-nixGreen rounded-full animate-spin"></div>
      </div>
    );
  }
  // A blog article opened under /newsletter: send it to its real address.
  if (!issue.newsletter) return <Navigate to={`/blog/${issue.slug}`} replace />;

  const path = `/newsletter/${issue.slug}`;
  const number = issueNumber(issue, posts);
  const articles = issueArticles(issue, posts);
  // The issue's own featured image (WordPress), if the editor set one.
  const hasHero = issue.image !== NEWSLETTER_FALLBACK_IMAGE;

  return (
    <div className="pt-24 min-h-screen bg-white">
      <SEO
        title={issue.seoTitle ?? issue.title}
        description={issue.excerpt}
        path={path}
        ogType="article"
        ogImage={issue.shareImage ?? issue.image}
        ogImageWidth={issue.shareImage ? 1200 : issue.imageWidth}
        ogImageHeight={issue.shareImage ? 630 : issue.imageHeight}
        ogImageAlt={issue.title}
        keywords={`${NEWSLETTER_NAME}, DevOps newsletter, open-source security news`}
        breadcrumbs={[
          { name: 'Newsletter', path: '/newsletter' },
          { name: issueLabel(issue), path },
        ]}
        datePublished={issue.datePublished}
        dateModified={issue.dateModified}
        mainEntityId={articleId(path)}
        // Structured data shows the issue's featured image; without one, its
        // share card (title on the Nixsoft layout), like the link previews.
        entities={[blogPostingNode(
          !hasHero && issue.shareImage ? { ...issue, image: issue.shareImage, imageWidth: 1200, imageHeight: 630 } : issue,
          undefined,
          path
        )]}
      />
      <link rel="alternate" type="application/rss+xml" title={NEWSLETTER_NAME} href="https://nixsoftech.in/newsletter/feed.xml" />

      {issue.customLayout ? <CustomNewsletterIssue issue={issue} path={path} /> : (<>
      <header className="py-12 bg-slate-50 border-b border-slate-100">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link to="/newsletter" className="inline-flex items-center text-nixBlue hover:text-blue-700 font-semibold mb-8 group">
            <ChevronLeft size={20} className="mr-1 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
            All issues
          </Link>
          <p className="text-sm font-bold uppercase tracking-widest text-orange-700 mb-4">
            {NEWSLETTER_NAME}{number > 0 && <> · Issue No. {number}</>}
          </p>
          <h1 className="text-4xl md:text-5xl font-display font-bold text-slate-900 mb-6 leading-tight">{issue.title}</h1>
          <div className="flex flex-wrap items-center gap-6 text-slate-500 text-sm">
            <span className="flex items-center"><Calendar size={18} className="mr-2 text-slate-400" aria-hidden="true" />{issue.date}</span>
            <span className="flex items-center"><Clock size={18} className="mr-2 text-slate-400" aria-hidden="true" />{issue.readTime}</span>
          </div>
        </div>
      </header>

      {/* Not <main>: the site layout's <main> holds the page. */}
      <div className="py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 min-w-0">
          {hasHero && (
            // The page's Largest Contentful Paint: high priority, and a
            // WordPress-sized copy for the screen instead of the original.
            <div className="aspect-video mb-10 rounded-3xl overflow-hidden shadow-2xl">
              <img
                src={issue.image}
                srcSet={issue.imageSrcSet}
                sizes="(min-width: 896px) 832px, calc(100vw - 32px)"
                alt={issue.title}
                width={issue.imageWidth}
                height={issue.imageHeight}
                fetchPriority="high"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          {parts.intro && <div className={PROSE} dangerouslySetInnerHTML={{ __html: parts.intro }} />}

          {articles.length > 0 && (
            <section className="mt-12">
              <h2 className="text-3xl font-display font-bold text-slate-900 pb-3 mb-6 border-b border-slate-200">New on the blog</h2>
              <div className="grid sm:grid-cols-2 gap-6">
                {articles.map((a) => (
                  <article key={a.id} className="rounded-2xl border border-gray-100 shadow-md overflow-hidden flex flex-col group">
                    <Link to={`/blog/${a.slug}`} className="block h-40 overflow-hidden" tabIndex={-1} aria-hidden="true">
                      <img src={a.image} srcSet={a.imageSrcSet} sizes="(min-width: 768px) 400px, calc(100vw - 32px)" alt="" loading="lazy" decoding="async" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    </Link>
                    <div className="p-5 flex-1 flex flex-col">
                      <h3 className="font-bold text-slate-900 mb-2 group-hover:text-nixBlue transition-colors">
                        <Link to={`/blog/${a.slug}`}>{a.title}</Link>
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed mb-4 flex-1">{a.excerpt}</p>
                      <Link to={`/blog/${a.slug}`} className="inline-flex items-center text-nixBlue font-bold text-sm hover:text-blue-700">
                        Read the article <ArrowRight size={16} className="ml-1" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {parts.sections && <div className={`${PROSE} mt-4`} dangerouslySetInnerHTML={{ __html: parts.sections }} />}

          <NewsletterSignup source="newsletter-issue" card />

          {/* Our products */}
          <section className="mt-16">
            <h2 className="text-3xl font-display font-bold text-slate-900 pb-3 mb-6 border-b border-slate-200">Our products</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              {PRODUCTS_DATA.map((p) => (
                <Link key={p.slug} to={`/products/${p.slug}`} className="block p-5 rounded-xl border border-slate-200 hover:border-nixBlue transition-colors group">
                  <span className="block font-bold text-slate-900 group-hover:text-nixBlue">{p.shortName}</span>
                  <span className="block text-sm text-slate-500 mt-1">{p.tagline}</span>
                </Link>
              ))}
            </div>
          </section>

          {/* Call to action */}
          <section className="mt-12 bg-nixDark rounded-3xl p-8 md:p-10 text-white flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">Need help with DevOps, cloud or security?</h2>
              <p className="text-blue-100">Talk to our engineers, or browse what we do.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/contact" className="bg-nixGreen text-nixBlue font-bold px-6 py-3 rounded-xl hover:bg-green-400 transition-colors">Talk to an Expert</Link>
              <Link to="/services" className="border border-white/30 font-bold px-6 py-3 rounded-xl hover:bg-white/10 transition-colors">Our services</Link>
            </div>
          </section>

          <div className="mt-12 pt-8 border-t border-slate-100">
            <ShareButtons url={absUrl(path)} title={issue.title} />
          </div>
        </div>
      </div>
      </>)}
    </div>
  );
};

export default NewsletterIssue;
