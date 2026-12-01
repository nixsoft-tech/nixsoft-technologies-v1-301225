import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Newspaper, Rss } from 'lucide-react';
import SEO from '../components/SEO';
import NewsletterSignup from '../components/NewsletterSignup';
import { getBlogPosts, peekBlogPosts } from '../services/blogService';
import { itemListNode, listId } from '../lib/schema';
import { NEWSLETTER_NAME, issueNumber, newsletterIssues } from '../lib/newsletter';
import type { BlogPost } from '../types';

const DESCRIPTION =
  'The Nixsoft Monthly Newsletter: each month’s articles, a note from our directors, a client story, product updates and open-source DevOps and security news.';

/** /newsletter: every issue of the monthly newsletter, newest first. */
const Newsletter: React.FC = () => {
  // Prerendered page starts with the posts in the cache.
  const [posts, setPosts] = useState<BlogPost[]>(() => peekBlogPosts() ?? []);
  const [loading, setLoading] = useState(() => !peekBlogPosts());

  useEffect(() => {
    if (peekBlogPosts()) return;
    let live = true;
    getBlogPosts().then((data) => {
      if (!live) return;
      setPosts(data);
      setLoading(false);
    });
    return () => { live = false; };
  }, []);

  const issues = newsletterIssues(posts);

  return (
    <div className="pt-24 min-h-screen bg-slate-50">
      <SEO
        title={NEWSLETTER_NAME}
        description={DESCRIPTION}
        path="/newsletter"
        keywords="Nixsoft newsletter, DevOps newsletter India, open-source security news, monthly IT newsletter"
        pageType="CollectionPage"
        // No issues yet: keep the empty page out of search results.
        noindex={!loading && issues.length === 0}
        {...(issues.length > 0 && {
          mainEntityId: listId('/newsletter'),
          entities: [itemListNode('/newsletter', issues.map((p) => ({ name: p.title, path: `/newsletter/${p.slug}` })))],
        })}
      />
      <link rel="alternate" type="application/rss+xml" title={NEWSLETTER_NAME} href="https://nixsoftech.in/newsletter/feed.xml" />

      <section className="bg-nixDark py-20 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-nixBlue/20 to-transparent z-0"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-3xl">
            <div className="inline-flex items-center space-x-2 bg-nixGreen/20 rounded-full px-4 py-1.5 border border-nixGreen/30 mb-6">
              <Newspaper size={16} className="text-nixGreen" aria-hidden="true" />
              <span className="text-nixGreen text-xs font-semibold uppercase tracking-wider">Published monthly</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-display font-bold text-white mb-6">{NEWSLETTER_NAME}</h1>
            <p className="text-xl text-blue-100 leading-relaxed">
              Each month: our latest articles, a note from our directors, a client story, product updates and the
              open-source news worth your time.
            </p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3 mt-6">
              <a href="#subscribe" className="inline-flex items-center bg-nixGreen text-nixBlue font-bold px-6 py-3 rounded-xl hover:bg-green-400 transition-colors">
                Subscribe <ArrowRight size={16} className="ml-1" aria-hidden="true" />
              </a>
              <a href="/newsletter/feed.xml" className="inline-flex items-center text-nixGreen font-semibold hover:text-white transition-colors">
                <Rss size={16} className="mr-2" aria-hidden="true" /> Follow by RSS
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="space-y-6">
              {[1, 2].map((i) => <div key={i} className="bg-white rounded-2xl h-40 animate-pulse border border-gray-100"></div>)}
            </div>
          ) : issues.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center">
              <h2 className="text-2xl font-bold text-slate-900 mb-3">The first issue is on its way</h2>
              <p className="text-slate-600 mb-6">Meanwhile, read our latest articles on DevOps, cloud and security.</p>
              <Link to="/blog" className="inline-flex items-center text-nixBlue font-bold hover:text-blue-700">
                Go to the blog <ArrowRight size={16} className="ml-1" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <ol className="space-y-6">
              {issues.map((issue) => (
                <li key={issue.id}>
                  <article className="bg-white rounded-2xl border border-gray-100 shadow-lg hover:shadow-xl transition-shadow p-8 group">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mb-3">
                      <span className="font-bold uppercase tracking-widest text-orange-700">Issue No. {issueNumber(issue, posts)}</span>
                      <span className="flex items-center"><Calendar size={14} className="mr-1.5" aria-hidden="true" />{issue.date}</span>
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 mb-3 group-hover:text-nixBlue transition-colors">
                      <Link to={`/newsletter/${issue.slug}`}>{issue.title}</Link>
                    </h2>
                    <p className="text-slate-600 leading-relaxed mb-5">{issue.excerpt}</p>
                    <Link to={`/newsletter/${issue.slug}`} className="inline-flex items-center text-nixBlue font-bold text-sm hover:text-blue-700">
                      Read this issue <ArrowRight size={16} className="ml-1" aria-hidden="true" />
                    </Link>
                  </article>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <NewsletterSignup source="newsletter" />
    </div>
  );
};

export default Newsletter;
