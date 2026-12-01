import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, User, Clock, ArrowRight, BookOpen } from 'lucide-react';
import { getBlogPosts, peekBlogPosts } from '../services/blogService';
import { itemListNode, listId } from '../lib/schema';
import { BlogPost } from '../types';
import SEO from '../components/SEO';
import NewsletterSignup from '../components/NewsletterSignup';
import { getTeamMember } from '../data/team';
import { blogArticles, NEWSLETTER_NAME } from '../lib/newsletter';

const Blog: React.FC = () => {
  // Prerendered pages start with the posts already in the cache.
  // Newsletter issues are listed under /newsletter, not here.
  const [posts, setPosts] = useState<BlogPost[]>(() => blogArticles(peekBlogPosts() ?? []));
  const [loading, setLoading] = useState(() => !peekBlogPosts());

  useEffect(() => {
    if (peekBlogPosts()) return;
    const fetchPosts = async () => {
      const data = await getBlogPosts();
      setPosts(blogArticles(data));
      setLoading(false);
    };
    fetchPosts();
  }, []);

  return (
    <div className="pt-24 min-h-screen bg-slate-50">
      <SEO 
        title="DevOps, Cloud & IT Infrastructure Blog"
        description="Practical guides from Nixsoft engineers on DevOps, cloud, monitoring, databases, security testing and IT service management with open-source tools."
        path="/blog"
        keywords="DevOps blog, cloud infrastructure guides, Kubernetes tutorials, CI/CD best practices, IT infrastructure blog India"
        pageType="CollectionPage"
        {...(posts.length > 0 && {
          mainEntityId: listId('/blog'),
          entities: [itemListNode('/blog', posts.map((p) => ({ name: p.title, path: `/blog/${p.slug}` })))],
        })}
      />
      {/* Header */}
      <section className="bg-nixDark py-20 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-nixBlue/20 to-transparent z-0"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-3xl">
            <div className="inline-flex items-center space-x-2 bg-nixGreen/20 rounded-full px-4 py-1.5 border border-nixGreen/30 mb-6">
              <BookOpen size={16} className="text-nixGreen" />
              <span className="text-nixGreen text-xs font-semibold uppercase tracking-wider">Knowledge Hub</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-display font-bold text-white mb-6">
              Insights on <span className="text-nixGreen">Automation</span> & Security
            </h1>
            <p className="text-xl text-blue-100 leading-relaxed">
              Deep dives into DevOps, cloud native engineering, and the future of self-healing infrastructure.
            </p>
            <Link to="/newsletter" className="inline-flex items-center mt-6 text-nixGreen font-semibold hover:text-white transition-colors">
              Read the {NEWSLETTER_NAME} <ArrowRight size={16} className="ml-1" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Blog Grid */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3].map(i => (
                <div key={i} className="bg-white rounded-2xl h-96 animate-pulse border border-gray-100"></div>
              ))}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {posts.map((post, i) => {
                const author = getTeamMember(post.authorId);
                return (
                <article key={post.id} className="bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-lg hover:shadow-2xl transition-all duration-300 flex flex-col group">
                  <Link to={`/blog/${post.slug}`} className="block overflow-hidden h-48 relative">
                    <img
                      src={post.image}
                      srcSet={post.imageSrcSet}
                      sizes="(min-width: 1280px) 400px, (min-width: 1024px) 33vw, (min-width: 768px) 50vw, calc(100vw - 32px)"
                      alt={post.title}
                      // The first card's image is in view on load (on phones it is
                      // the page's Largest Contentful Paint): fetch it first.
                      loading={i === 0 ? 'eager' : 'lazy'}
                      fetchPriority={i === 0 ? 'high' : 'auto'}
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                    <div className="absolute top-4 left-4">
                      <span className="bg-nixBlue/90 backdrop-blur-md text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest border border-white/20">
                        {post.category}
                      </span>
                    </div>
                  </Link>
                  
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-center text-slate-400 text-xs mb-4 space-x-4">
                      <span className="flex items-center">
                        <Calendar size={14} className="mr-1.5" />
                        {post.date}
                      </span>
                      <span className="flex items-center">
                        <Clock size={14} className="mr-1.5" />
                        {post.readTime}
                      </span>
                    </div>
                    
                    <h2 className="text-xl font-bold text-slate-900 mb-3 group-hover:text-nixBlue transition-colors">
                      <Link to={`/blog/${post.slug}`}>{post.title}</Link>
                    </h2>
                    
                    <p className="text-slate-500 text-sm leading-relaxed mb-6 flex-1">
                      {post.excerpt}
                    </p>
                    
                    <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                      <div className="flex items-center space-x-2">
                        {author ? (
                          <img src={author.photo} alt="" width={32} height={32} loading="lazy" className="w-8 h-8 rounded-full object-cover object-top bg-slate-100" />
                        ) : (
                          <div className="w-8 h-8 bg-blue-50 rounded-full flex items-center justify-center text-nixBlue">
                            <User size={16} aria-hidden="true" />
                          </div>
                        )}
                        <span className="text-xs font-semibold text-slate-700">{post.author}</span>
                      </div>
                      
                      <Link 
                        to={`/blog/${post.slug}`} 
                        className="text-nixBlue hover:text-blue-700 font-bold text-sm flex items-center"
                      >
                        Read Post <ArrowRight size={16} className="ml-1" />
                      </Link>
                    </div>
                  </div>
                </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Newsletter sign-up (replaced the "new articles by email" box) */}
      <NewsletterSignup source="blog" />
    </div>
  );
};

export default Blog;
