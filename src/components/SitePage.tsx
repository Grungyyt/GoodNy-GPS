import { useEffect } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Logo } from './Logo';
import type { SiteRoute } from '../lib/siteRoutes';

interface SitePageProps {
  route: SiteRoute;
}

/** Page d'information autonome (aide, à propos, confidentialité, etc.). */
export function SitePage({ route }: SitePageProps) {
  const info = route.info;

  useEffect(() => {
    document.title = route.title;
  }, [route.title]);

  if (!info) return null;

  return (
    <div className="site-page">
      <div className="site-page__inner">
        <header className="site-page__top">
          <a className="site-page__brand" href="/" aria-label="GoodNy · Accueil">
            <Logo size={34} />
          </a>
          <a className="site-page__back" href="/">
            <ArrowLeft size={16} aria-hidden="true" />
            Ouvrir la carte
          </a>
        </header>

        <main id="contenu" tabIndex={-1}>
          <p className="site-page__eyebrow">{info.eyebrow}</p>
          <h1 className="site-page__title">{route.title.replace(' · GoodNy', '')}</h1>
          <p className="site-page__lead">{info.description}</p>

          <div className="site-page__grid">
            {info.sections.map((section) => (
              <section key={section.title} className="site-page__card">
                <h2>{section.title}</h2>
                <p>{section.body}</p>
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="site-page__bullets">
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          {info.links && info.links.length > 0 && (
            <nav className="site-page__links" aria-label="Pages GoodNy">
              {info.links.map((link) => (
                <a
                  key={link.href}
                  className="site-page__link"
                  href={link.href}
                  {...(link.href.startsWith('http')
                    ? { target: '_blank', rel: 'noreferrer' }
                    : {})}
                >
                  {link.label}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              ))}
            </nav>
          )}
        </main>

        <footer className="site-page__footer">
          <span>GoodNy · Votre GPS qui a le sourire.</span>
          <nav aria-label="Liens du site">
            <a href="/traffic">Trafic</a>
            <a href="/gps/start">GPS</a>
            <a href="/aide">Aide</a>
            <a href="/a-propos">À propos</a>
            <a href="/confidentialite">Confidentialité</a>
            <a href="/conditions">Conditions</a>
            <a href="/contact">Contact</a>
          </nav>
        </footer>
      </div>
    </div>
  );
}

export default SitePage;
