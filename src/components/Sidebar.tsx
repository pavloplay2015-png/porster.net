import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Edit3,
  Gamepad2,
  Home,
  Library,
  MessageSquare,
  Palette,
  PlusCircle,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import { BrandLogo } from './BrandLogo.tsx';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { t } = useTranslation();
  const { user, publicProfile, signInWithGoogle } = useAuth();
  const location = useLocation();

  const mainNav = [
    { to: '/', label: t('nav.home'), icon: Home, end: true },
    { to: '/store', label: t('nav.store'), icon: ShoppingBag, end: false },
    { to: '/library', label: t('nav.library'), icon: Library, end: false },
    { to: '/community', label: t('nav.community'), icon: MessageSquare, end: false },
    { to: '/account', label: t('nav.myAccount'), icon: UserIcon, end: false },
  ];

  const accountQuickLinks = [
    { to: '/account?tab=appearance', label: t('account.tabAppearance'), icon: Palette },
    { to: '/account?tab=add', label: t('account.tabAddGame'), icon: PlusCircle },
    { to: '/account?tab=edit', label: t('account.tabEditGames'), icon: Edit3 },
  ];

  const sidebarBody = (
    <div className="flex flex-col h-full bg-[var(--p-surface)] border-r border-[var(--p-border)] w-64 select-none">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[var(--p-border)] shrink-0">
        <Link
          to="/"
          onClick={onCloseMobile}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p-accent)] rounded-lg"
        >
          <BrandLogo />
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--p-elevated)] text-[var(--p-text)] border border-[var(--p-border)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <nav className="space-y-1" aria-label="Left panel navigation">
          {mainNav.map((item) => {
            const Icon = item.icon;
            const isAccountMatch =
              item.to === '/account' &&
              (location.pathname.startsWith('/account') ||
                location.pathname.startsWith('/developers') ||
                location.pathname.startsWith('/profile'));
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onCloseMobile}
                className={({ isActive }) => {
                  const active = isActive || isAccountMatch;
                  return `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--p-accent)] text-[var(--p-accent-fg)] shadow-sm'
                      : 'text-[var(--p-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-elevated)]'
                  }`;
                }}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-[var(--p-border)] space-y-1.5">
          <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--p-muted)]">
            {t('account.title')}
          </div>
          {accountQuickLinks.map((sub) => {
            const Icon = sub.icon;
            const currentFull = `${location.pathname}${location.search}`;
            const active = currentFull === sub.to;
            return (
              <Link
                key={sub.to}
                to={sub.to}
                onClick={onCloseMobile}
                className={`flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--p-elevated)] text-[var(--p-accent)] border border-[var(--p-border)]'
                    : 'text-[var(--p-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-elevated)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{sub.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="p-3 border-t border-[var(--p-border)] shrink-0">
        {user ? (
          <Link
            to="/account"
            onClick={onCloseMobile}
            className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--p-elevated)] border border-[var(--p-border)] hover:border-[var(--p-accent)] transition-colors"
          >
            <div className="w-8 h-8 rounded-lg bg-[var(--p-accent)] text-[var(--p-accent-fg)] flex items-center justify-center font-display font-bold text-xs shrink-0">
              {(publicProfile?.displayName || user.displayName || 'P').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--p-text)] truncate">
                {publicProfile?.displayName || user.displayName || t('nav.myAccount')}
              </div>
              <div className="text-[11px] text-[var(--p-muted)] truncate">
                @{publicProfile?.handle || 'player'}
              </div>
            </div>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)] transition-colors"
          >
            <Gamepad2 className="w-4 h-4" />
            {t('nav.signIn')}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent left panel */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen z-30">
        {sidebarBody}
      </aside>

      {/* Mobile slide-over left panel */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
