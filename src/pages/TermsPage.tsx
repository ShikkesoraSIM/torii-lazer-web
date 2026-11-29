import { Link } from 'react-router-dom';

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 text-text-primary">
      <div className="rounded-2xl border border-white/10 bg-card p-8 shadow-elev-2 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-torii">
            Legal &amp; Compliance
          </p>
          <h1 className="mt-2 font-heading text-3xl font-bold">Terms of Service</h1>
          <p className="mt-2 text-sm text-text-secondary">
            Last updated: November 29, 2026
          </p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-lg font-semibold text-text-primary">1. Independent Community Service</h2>
          <p>
            Torii is an independent rhythm game client and online leaderboard service. Torii is not affiliated with, endorsed by, or supported by any third-party rhythm game or its creators. By creating an account or using Torii, you agree to these Terms and our{' '}
            <Link to="/privacy-policy" className="text-torii hover:underline">Privacy Policy</Link>.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-lg font-semibold text-text-primary">2. User Conduct &amp; Fair Play</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>One account per person. Account sharing, multi-accounting, and score-submission cheating are prohibited.</li>
            <li>Harassment, impersonation, hate speech, and illegal content are strictly forbidden.</li>
            <li>We may restrict or terminate accounts that violate these rules or abuse our infrastructure.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-lg font-semibold text-text-primary">3. User-Uploaded Content &amp; Intellectual Property</h2>
          <p>
            You are solely responsible for any avatars, banners, team graphics, messages, or beatmap files you upload or use. You must not upload material that infringes third-party copyrights, trademarks, or applicable laws. We enforce a repeat-infringer policy and respond to takedown requests submitted under our{' '}
            <Link to="/dmca" className="text-torii hover:underline">Copyright / DMCA Policy</Link>.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-lg font-semibold text-text-primary">4. Open-Source Notices &amp; Contact</h2>
          <p>
            The service is provided &ldquo;as is&rdquo; without warranty of uninterrupted availability. Open-source components remain governed by their respective MIT licences as documented in our source repositories. For abuse, takedown, or general inquiries, contact{' '}
            <a href="mailto:shikkesora@gmail.com" className="text-torii hover:underline font-medium">
              shikkesora@gmail.com
            </a>.
          </p>
        </section>
      </div>
    </div>
  );
}
