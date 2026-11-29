import { Link } from 'react-router-dom';

export default function DmcaPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 text-text-primary">
      <div className="rounded-2xl border border-white/10 bg-card p-8 shadow-elev-2 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-torii">
            Legal &amp; Compliance
          </p>
          <h1 className="mt-2 font-heading text-3xl font-bold">
            Copyright, DMCA &amp; Takedown Policy
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            Last updated: November 29, 2026
          </p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-lg font-semibold text-text-primary">1. Independence &amp; Open-Source Licences</h2>
          <p>
            Torii is an independent, community-operated rhythm game project and is not affiliated with, endorsed by, or sponsored by any third-party rhythm game or its creators.
          </p>
          <p>
            Portions of the Torii client and framework derive from MIT-licensed open-source software, distributed in full compliance with their MIT licences and copyright notices. All bundled client audio, tracks, icons, and artwork are original Torii assets or third-party assets documented in our repository notices.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-lg font-semibold text-text-primary">2. User-Submitted &amp; Third-Party Content</h2>
          <p>
            Users may upload profile avatars, banners, team flags, and custom content subject to our{' '}
            <Link to="/terms" className="text-torii hover:underline">Terms of Service</Link>.
            Torii respects intellectual property rights and responds promptly to valid copyright or trademark takedown notices concerning any specific content hosted on our infrastructure.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-lg font-semibold text-text-primary">3. How to Submit a Takedown Notice</h2>
          <p>
            If you believe that specific material hosted on our website or API infringes your copyright or trademark rights, please send a notice to{' '}
            <a href="mailto:shikkesora@gmail.com" className="text-torii hover:underline font-medium">
              shikkesora@gmail.com
            </a>{' '}
            with the following information:
          </p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Identification of the copyrighted work or trademark claimed to be infringed.</li>
            <li>The exact URL(s) on our infrastructure where the allegedly infringing material is located.</li>
            <li>Your name, contact email, and a statement explaining your authority to act on behalf of the rights holder.</li>
            <li>A good-faith statement that the disputed use is not authorized by the rights holder, its agent, or applicable open-source licences.</li>
          </ul>
          <p className="pt-1">
            Upon receiving a complete notice identifying specific unauthorized material hosted on our servers, we will promptly investigate and remove or disable access to confirmed infringing content, and apply repeat-infringer sanctions to offending user accounts where applicable.
          </p>
        </section>
      </div>
    </div>
  );
}
