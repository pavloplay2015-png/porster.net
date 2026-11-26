import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Globe, Menu, Palette, Search, User as UserIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import { getLanguageMeta } from '../i18n/languages.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, publicProfile, notifications, theme, signInWithGoogle, markNotificationRead } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const currentLangMeta = getLanguageMeta(i18n.language);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/store?q=${encodeURIComponent(q)}` : '/store');
  };

  return (
    <header className="sticky top-0 z-20 bg-[var(--p-surface)]/95 backdrop-blur-md border-b border-[var(--p-border)]">
      <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-[var(--p-text)] shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>

          <Link to="/" className="lg:hidden shrink-0">
            <BrandLogo />
          </Link>

          <form onSubmit={handleSearchSubmit} className="hidden sm:flex items-center relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--p-muted)] absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('nav.searchPlaceholder')}
              aria-label={t('nav.searchPlaceholder')}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] text-sm text-[var(--p-text)] placeholder-[var(--p-muted)] focus:outline-none focus:border-[var(--p-accent)] transition-colors"
            />
          </form>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Quick link to Themes inside My Account */}
          <Link
            to="/account?tab=appearance"
            title={t('account.themeTitle')}
            className="hidden md:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)] hover:border-[var(--p-accent)] transition-colors whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5 text-[var(--p-accent)]" />
            <span className="capitalize">{theme}</span>
          </Link>

          {/* Quick link to 144 Languages inside My Account */}
          <Link
            to="/account?tab=appearance"
            title={t('account.languageTitle')}
            className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)] hover:border-[var(--p-accent)] transition-colors whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-[var(--p-accent)]" />
            <span className="max-w-24 truncate">{currentLangMeta.code.toUpperCase()}</span>
          </Link>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label={t('nav.notifications')}
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-[var(--p-text)] hover:border-[var(--p-accent)] transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[var(--p-accent)] text-[10px] font-bold text-[var(--p-accent-fg)] flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-[var(--p-surface)] border border-[var(--p-border)] rounded-xl shadow-2xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[var(--p-border)] flex items-center justify-between">
                  <span className="text-sm font-semibold text-[var(--p-text)]">{t('nav.notifications')}</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        notifications.filter((n) => !n.read).forEach((n) => void markNotificationRead(n.id));
                      }}
                      className="text-xs text-[var(--p-accent)] hover:underline"
                    >
                      {t('nav.markAllRead')}
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[var(--p-border)]">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-xs text-[var(--p-muted)]">{t('nav.noNotifications')}</div>
                  ) : (
                    notifications.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          void markNotificationRead(n.id);
                          setNotifOpen(false);
                          if (n.link) navigate(n.link);
                        }}
                        className={`w-full text-left p-3.5 hover:bg-[var(--p-elevated)] transition-colors ${
                          n.read ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="text-xs font-semibold text-[var(--p-text)]">{n.title}</div>
                        <div className="text-xs text-[var(--p-muted)] mt-0.5 line-clamp-2">{n.message}</div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Account / Sign In */}
          {user ? (
            <Link
              to="/account"
              className="inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] hover:border-[var(--p-accent)] text-xs font-medium text-[var(--p-text)] transition-colors whitespace-nowrap shrink-0"
            >
              <UserIcon className="w-3.5 h-3.5 text-[var(--p-accent)]" />
              <span className="max-w-28 truncate">
                {publicProfile?.displayName || user.displayName || t('nav.myAccount')}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)] transition-colors whitespace-nowrap shrink-0"
            >
              {t('nav.signIn')}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
