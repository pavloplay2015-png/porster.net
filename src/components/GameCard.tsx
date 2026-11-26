import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, Lock, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GameRecord } from '../types/porster.ts';

export function GameCard({ game }: { game: GameRecord }) {
  const { t } = useTranslation();
  const [imgError, setImgError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const priceLabel =
    game.priceCents <= 0
      ? t('home.free')
      : `$${(game.priceCents / 100).toFixed(2)}`;

  return (
    <Link
      to={`/game/${game.slug}`}
      className="group flex flex-col bg-[var(--p-surface)] border border-[var(--p-border)] rounded-xl overflow-hidden transition-transform duration-150 ease-out hover:-translate-y-0.5 hover:border-[var(--p-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p-accent)]"
    >
      <div className="relative aspect-video w-full bg-[var(--p-elevated)] overflow-hidden">
        {!imgError && game.coverUrl ? (
          <img
            src={game.coverUrl}
            alt={game.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[var(--p-elevated)] text-[var(--p-muted)]">
            <Gamepad2 className="w-8 h-8 text-[var(--p-accent)]" />
            <span className="text-xs font-medium">{game.title}</span>
          </div>
        )}
        {game.visibility === 'private' && (
          <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-medium">
            <Lock className="w-3 h-3" />
            Private
          </span>
        )}
      </div>

      <div className="flex flex-col flex-1 p-4 gap-3">
        <div className="flex items-start gap-3">
          {game.logoUrl && !logoError ? (
            <img
              src={game.logoUrl}
              alt={`${game.title} logo`}
              onError={() => setLogoError(true)}
              className="w-10 h-10 rounded-lg object-cover border border-[var(--p-border)] shrink-0 bg-[var(--p-elevated)]"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] flex items-center justify-center shrink-0 font-display font-bold text-xs text-[var(--p-text)] tracking-wide">
              {game.iconCode || 'GM'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-[var(--p-text)] truncate group-hover:text-[var(--p-accent)] transition-colors">
              {game.title}
            </h3>
            <div className="flex items-center gap-1.5 text-xs text-[var(--p-muted)] truncate">
              <span className="truncate">{game.developerName}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{game.genre}</span>
            </div>
          </div>
        </div>

        <p className="text-sm text-[var(--p-muted)] line-clamp-2 leading-relaxed flex-1">
          {game.shortDescription || game.description || `${game.genre} HTML5 game on Porster.`}
        </p>

        <div className="pt-2 border-t border-[var(--p-border)] flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-[var(--p-text)] tabular-nums">
            <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" aria-hidden="true" />
            <span>{game.ratingCount > 0 ? game.ratingAvg.toFixed(1) : 'New'}</span>
            <span className="text-[var(--p-muted)]">·</span>
            <span className="text-[var(--p-muted)]">
              {game.playCount.toLocaleString()} {t('game.plays')}
            </span>
          </div>
          <span className="font-semibold text-[var(--p-text)] tabular-nums">{priceLabel}</span>
        </div>
      </div>
    </Link>
  );
}
