import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronLeft, Clock, X } from 'lucide-react';
import ShareButtons from './ShareButtons';
import NewsletterSignup from './NewsletterSignup';
import { AUTOHIDE_CLASS } from './ChatWidget';
import { sanitizeHtml } from '../services/sanitize';
import { lazyImages } from '../lib/articleHtml';
import { prepareCustomIssue } from '../lib/newsletterLayout';
import { absUrl } from '../lib/schema';
import type { BlogPost } from '../types';


const COPIED_MS = 2000;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or no clipboard permission: the hidden-textarea route.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

/**
 * The design's HTML. Memoised so that state changes around it (the "copied"
 * message, the image viewer) don't re-render it: React would put the HTML
 * back, closing any "Show the SQL" panel the reader had opened.
 */
const IssueBody = memo(function IssueBody({ html, onClick }: { html: string; onClick: React.MouseEventHandler<HTMLDivElement> }) {
  return <div className="nx-issue" onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
});

/**
 * A newsletter issue tagged "custom-layout": the editor's own design, shown
 * as it is (lib/newsletterLayout.ts), under a slim header that carries the
 * page's <h1>, date and reading time. After it: the working sign-up form
 * (the design's "Subscribe" button links to #subscribe) and share buttons.
 * The site's own issue header, blog list, products and banner are left out:
 * the design has its own.
 */
const CustomNewsletterIssue: React.FC<{ issue: BlogPost; path: string }> = ({ issue, path }) => {
  const html = useMemo(
    () => prepareCustomIssue(lazyImages(sanitizeHtml(issue.content)), path),
    [issue.content, path]
  );
  const [status, setStatus] = useState('');
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  // In the viewer, tapping the image switches between fit-to-screen and its
  // full size (scrollable), so a wide screenshot is readable on a phone.
  const [fullSize, setFullSize] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);

  // Phones: the floating chat button hides while the reader scrolls down.
  useEffect(() => {
    document.documentElement.classList.add(AUTOHIDE_CLASS);
    return () => document.documentElement.classList.remove(AUTOHIDE_CLASS);
  }, []);

  useEffect(() => {
    if (zoom && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [zoom]);

  // Stable (no dependencies) so IssueBody never re-renders for it.
  const copy = useCallback(async (button: HTMLButtonElement) => {
    const pre = button.closest('.nx-copy-bar')?.nextElementSibling;
    if (!(pre instanceof HTMLElement)) return;
    const label = button.dataset.label ?? 'Copy code';
    const what = label.replace(/^Copy /, '');
    const ok = await copyText(pre.textContent ?? '');
    button.textContent = ok ? 'Copied!' : 'Press Ctrl+C';
    button.dataset.copied = ok ? 'true' : 'false';
    if (!ok) {
      // Select the code so the reader can copy it by hand.
      const range = document.createRange();
      range.selectNodeContents(pre);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    setStatus(ok ? `${what} copied to clipboard` : `Could not copy. The ${what} is selected: press Ctrl+C to copy it.`);
    window.setTimeout(() => {
      button.textContent = label;
      delete button.dataset.copied;
      setStatus('');
    }, COPIED_MS);
  }, []);

  const onClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const button = target.closest<HTMLButtonElement>('[data-nx-copy]');
    if (button) {
      copy(button);
      return;
    }
    const link = target.closest<HTMLAnchorElement>('a[data-nx-zoom]');
    if (link && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      trigger.current = link;
      setZoom({ src: link.href, alt: link.querySelector('img')?.alt ?? '' });
    }
  }, [copy]);

  const closeZoom = () => dialog.current?.close();

  return (
    <article>
      <header className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-6">
        <Link to="/newsletter" className="inline-flex items-center min-h-[44px] text-nixBlue hover:text-blue-700 font-semibold group">
          <ChevronLeft size={20} className="mr-1 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
          All issues
        </Link>
        <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold text-slate-900 leading-tight">{issue.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-slate-500 text-sm">
          <span className="flex items-center"><Calendar size={18} className="mr-2 text-slate-400" aria-hidden="true" />{issue.date}</span>
          <span className="flex items-center"><Clock size={18} className="mr-2 text-slate-400" aria-hidden="true" />{issue.readTime}</span>
        </div>
      </header>

      <div className="max-w-5xl mx-auto sm:px-6 lg:px-8 pb-24">
        <IssueBody html={html} onClick={onClick} />
        <div className="px-4 sm:px-0">
          <NewsletterSignup source="newsletter-issue" card compact />
          <div className="mt-12 pt-8 border-t border-slate-100">
            <ShareButtons url={absUrl(path)} title={issue.title} />
          </div>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">{status}</p>

      <dialog
        ref={dialog}
        className={`nx-lightbox${fullSize ? ' nx-lightbox--full' : ''}`}
        aria-label={zoom?.alt || 'Enlarged image'}
        onClose={() => {
          setZoom(null);
          setFullSize(false);
          trigger.current?.focus();
        }}
        onClick={(e) => {
          if (e.target === dialog.current) closeZoom();
        }}
      >
        {zoom && (
          <>
            <button
              type="button"
              className="nx-lightbox-image"
              onClick={() => setFullSize((v) => !v)}
              aria-label={fullSize ? 'Fit image to screen' : 'Show image at full size'}
            >
              <img src={zoom.src} alt={zoom.alt} />
            </button>
            <button type="button" onClick={closeZoom} className="nx-lightbox-close" aria-label="Close enlarged image" autoFocus>
              <X size={24} aria-hidden="true" />
            </button>
          </>
        )}
      </dialog>
    </article>
  );
};

export default CustomNewsletterIssue;
