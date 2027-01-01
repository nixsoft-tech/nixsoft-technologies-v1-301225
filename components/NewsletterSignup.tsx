import React, { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import Honeypot from './Honeypot';
import { submitForm, HONEYPOT_FIELD } from '../services/formApi';
import { trackLead } from './Analytics';
import { NEWSLETTER_NAME } from '../lib/newsletter';

const AltchaWidget = lazy(() => import('./AltchaWidget'));

type Source = 'newsletter' | 'newsletter-issue' | 'blog';

/**
 * Sign-up form for the Nixsoft Monthly Newsletter: name, email and
 * (optional) company, with the same bot checks as the other forms (puzzle,
 * honeypot, rate limit). POST /api/newsletter saves it to the month's CSV on
 * the server (server/newsletter.js), which is emailed to sales@ on the 1st
 * of each month. `card` is the boxed version used inside an issue; `compact`
 * (with card) leaves out the pitch, for a custom-designed issue whose own
 * closing section already invites readers to subscribe.
 */
const NewsletterSignup: React.FC<{ source: Source; card?: boolean; compact?: boolean }> = ({ source, card = false, compact = false }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The puzzle appears once the visitor starts on the form.
  const [showPuzzle, setShowPuzzle] = useState(false);
  const [puzzle, setPuzzle] = useState<string | null>(null);
  const [puzzleKey, setPuzzleKey] = useState(0);
  const [honeypot, setHoneypot] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puzzle) {
      setShowPuzzle(true);
      setError('Please tick "I\'m not a robot" first.');
      return;
    }
    setError(null);
    setSending(true);
    const result = await submitForm('/api/newsletter', {
      name: name.trim(), email: email.trim(), company: company.trim(), source, altcha: puzzle, [HONEYPOT_FIELD]: honeypot,
    });
    setSending(false);
    // Each solved puzzle works once, so start a fresh one whatever happened.
    setPuzzle(null);
    setPuzzleKey((k) => k + 1);
    if (result.ok) {
      if (!honeypot) trackLead('newsletter_signup', { source });
      setDone(true);
    } else {
      setError(result.message);
    }
  };

  const field = 'w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-blue-200 focus:outline-none focus:ring-2 focus:ring-nixGreen/50';
  const id = `nl-${source}`;

  const body = (
    <div className={card ? '' : 'max-w-3xl mx-auto px-4 relative z-10'}>
      <h2 id={`${id}-title`} className={`${compact ? 'text-2xl mb-6' : 'text-3xl mb-3'} font-display font-bold text-white text-center`}>
        {compact ? 'Subscribe to the newsletter' : <>Get the {NEWSLETTER_NAME}</>}
      </h2>
      {!compact && (
        <p className="text-blue-100 mb-8 text-center">
          Once a month: our new articles, a client story, product news and open-source updates. Sign up and we'll email
          you each new issue.
        </p>
      )}
      {done ? (
        <p role="status" className="max-w-md mx-auto bg-white text-green-700 p-4 rounded-xl font-semibold text-center">
          Thank you for signing up! You'll hear from us when the next issue is out.
        </p>
      ) : (
        <form onSubmit={handleSubmit} aria-labelledby={`${id}-title`} className="max-w-2xl mx-auto">
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="sr-only" htmlFor={`${id}-name`}>Your name</label>
            <input
              id={`${id}-name`} type="text" required minLength={2} maxLength={100} autoComplete="name" placeholder="Your name *"
              value={name} onFocus={() => setShowPuzzle(true)} onChange={(e) => setName(e.target.value)} className={field}
            />
            <label className="sr-only" htmlFor={`${id}-email`}>Your email address</label>
            <input
              id={`${id}-email`} type="email" required maxLength={254} autoComplete="email" placeholder="Work email *"
              value={email} onFocus={() => setShowPuzzle(true)} onChange={(e) => setEmail(e.target.value)} className={field}
            />
            <label className="sr-only" htmlFor={`${id}-company`}>Company (optional)</label>
            <input
              id={`${id}-company`} type="text" maxLength={200} autoComplete="organization" placeholder="Company"
              value={company} onFocus={() => setShowPuzzle(true)} onChange={(e) => setCompany(e.target.value)} className={field}
            />
          </div>
          <Honeypot value={honeypot} onChange={setHoneypot} />
          {showPuzzle && (
            <div className="mt-4 min-h-[60px] flex justify-center">
              <Suspense fallback={null}>
                <AltchaWidget
                  key={puzzleKey}
                  onChange={(payload) => {
                    setPuzzle(payload);
                    if (payload) setError(null);
                  }}
                />
              </Suspense>
            </div>
          )}
          <div className="mt-4 flex justify-center">
            <button
              type="submit"
              disabled={sending}
              className="bg-nixGreen hover:bg-green-400 text-nixBlue font-bold px-10 py-3 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {sending ? 'Sending...' : 'Subscribe'}
            </button>
          </div>
          {error && <p role="alert" className="text-white bg-red-600/80 rounded-lg text-sm mt-3 px-3 py-2 text-center">{error}</p>}
        </form>
      )}
      <p className="text-sm text-blue-100 mt-5 text-center leading-relaxed">
        One email a month, no spam. Unsubscribe any time by replying to any issue email. See our{' '}
        {/* Inline padding enlarges the tap area without moving the text. */}
        <Link to="/privacy-policy" className="underline underline-offset-2 hover:text-white py-2">privacy policy</Link>.
      </p>
    </div>
  );

  return card ? (
    <section id="subscribe" className={`mt-12 bg-nixBlue rounded-3xl ${compact ? 'p-6 sm:p-8' : 'p-8 md:p-10'} scroll-mt-28`}>{body}</section>
  ) : (
    <section id="subscribe" className="py-20 bg-nixBlue relative overflow-hidden scroll-mt-20">{body}</section>
  );
};

export default NewsletterSignup;
