import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from './BrandLogo.tsx';

export function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-[var(--p-border)] bg-[var(--p-surface)] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <BrandLogo />
          <p className="text-xs text-[var(--p-muted)] max-w-md">
            Porster is an HTML5 game publishing platform for independent studios and instant browser play.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-[var(--p-muted)]">
          <Link to="/store" className="hover:text-[var(--p-text)] transition-colors">
            {t('nav.store')}
          </Link>
          <Link to="/library" className="hover:text-[var(--p-text)] transition-colors">
            {t('nav.library')}
          </Link>
          <Link to="/community" className="hover:text-[var(--p-text)] transition-colors">
            {t('nav.community')}
          </Link>
          <Link to="/account" className="hover:text-[var(--p-text)] transition-colors">
            {t('nav.myAccount')}
          </Link>
          <span className="opacity-70">© {new Date().getFullYear()} Porster</span>
        </div>
      </div>
    </footer>
  );
}
