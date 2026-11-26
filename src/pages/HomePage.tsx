import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Play, Star, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCatalog } from '../context/CatalogContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { GAME_GENRES, GameRecord } from '../types/porster.ts';
import { GameCard } from '../components/GameCard.tsx';
import { GamePlayerModal } from '../components/GamePlayerModal.tsx';

export function HomePage() {
  const { t } = useTranslation();
  const { games, developers, loadingGames, incrementGamePlayCount } = useCatalog();
  const { recordPlaySession } = useAuth();

  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [activeGame, setActiveGame] = useState<GameRecord | null>(null);

  const featuredGames = useMemo(() => {
    const flagged = games.filter((g) => g.featured);
    return flagged.length > 0 ? flagged.slice(0, 4) : games.slice(0, 4);
  }, [games]);

  const currentHero = featuredGames[featuredIndex % Math.max(1, featuredGames.length)] || games[0];

  const trendingGames = useMemo(
    () => games.filter((g) => g.trending).slice(0, 3),
    [games]
  );

  const popularGames = useMemo(
    () => [...games].sort((a, b) => b.playCount - a.playCount).slice(0, 3),
    [games]
  );

  const recentlyPublished = useMemo(
    () => [...games].sort((a, b) => b.createdAtMs - a.createdAtMs).slice(0, 3),
    [games]
  );

  const recommendedGames = useMemo(
    () => [...games].sort((a, b) => b.ratingAvg - a.ratingAvg).slice(0, 3),
    [games]
  );

  const newReleases = useMemo(
    () => [...games].sort((a, b) => b.updatedAtMs - a.updatedAtMs).slice(0, 3),
    [games]
  );

  const handleLaunch = (game: GameRecord) => {
    setActiveGame(game);
    void recordPlaySession(game.id);
    void incrementGamePlayCount(game);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-14">
      {/* Featured Games Hero */}
      {currentHero ? (
        <section aria-label="Featured games" className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 relative rounded-2xl overflow-hidden bg-[var(--p-surface)] border border-[var(--p-border)] min-h-[380px] lg:min-h-[430px] flex flex-col justify-end">
            <img
              src={currentHero.coverUrl}
              alt={currentHero.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/65 to-transparent" />

            <div className="relative z-10 p-6 sm:p-8 max-w-2xl space-y-4">
              <div className="flex items-center gap-2 text-xs font-medium text-[#FFB09E]">
                <span>{t('home.featuredBadge')}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#E2E8F0]">{currentHero.genre}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#E2E8F0]">{currentHero.developerName}</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
                {currentHero.title}
              </h1>

              <p className="text-sm sm:text-base text-[#CBD3E2] leading-relaxed max-w-xl">
                {currentHero.shortDescription || currentHero.description}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleLaunch(currentHero)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-sm font-semibold text-[var(--p-accent-fg)] transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {t('home.playNow')}
                </button>
                <Link
                  to={`/game/${currentHero.slug}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-black/70 hover:bg-black/90 border border-white/20 text-sm font-medium text-white transition-colors whitespace-nowrap"
                >
                  {t('home.viewDetails')}
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-2.5 justify-between bg-[var(--p-surface)] border border-[var(--p-border)] rounded-2xl p-3">
            <div className="px-2 pt-1 text-xs font-semibold text-[var(--p-muted)] uppercase tracking-wider">
              {t('home.featuredBadge')}
            </div>
            <div className="flex flex-col gap-2 flex-1">
              {featuredGames.map((g, idx) => {
                const selected = g.id === currentHero.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setFeaturedIndex(idx)}
                    className={`flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors border ${
                      selected
                        ? 'bg-[var(--p-elevated)] border-[var(--p-accent)]'
                        : 'bg-transparent border-transparent hover:bg-[var(--p-elevated)]'
                    }`}
                  >
                    <img
                      src={g.coverUrl}
                      alt={g.title}
                      referrerPolicy="no-referrer"
                      className="w-20 h-12 rounded-lg object-cover shrink-0 bg-[var(--p-elevated)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[var(--p-text)] truncate">{g.title}</div>
                      <div className="text-xs text-[var(--p-muted)] truncate">
                        {g.genre} · {g.ratingAvg > 0 ? g.ratingAvg.toFixed(1) : 'New'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <Link
              to="/store"
              className="mt-1 inline-flex items-center justify-between px-3 py-2.5 rounded-lg bg-[var(--p-elevated)] hover:border-[var(--p-accent)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)] transition-colors"
            >
              <span>{t('home.seeAllStore')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--p-accent)]" />
            </Link>
          </div>
        </section>
      ) : loadingGames ? (
        <div className="h-[420px] rounded-2xl bg-[var(--p-surface)] border border-[var(--p-border)] animate-pulse" />
      ) : null}

      {/* Game Categories */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[var(--p-text)]">{t('home.categories')}</h2>
          <Link to="/store" className="text-xs font-medium text-[var(--p-accent)] hover:underline">
            {t('home.seeAllStore')}
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {GAME_GENRES.map((genre) => {
            const count = games.filter((g) => g.genre === genre).length;
            return (
              <Link
                key={genre}
                to={`/store?genre=${encodeURIComponent(genre)}`}
                className="flex flex-col justify-between p-4 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] hover:border-[var(--p-accent)] transition-colors"
              >
                <span className="text-sm font-semibold text-[var(--p-text)]">{genre}</span>
                <span className="text-xs text-[var(--p-muted)] mt-1 tabular-nums">{count} titles</span>
              </Link>
            );
          })}
        </div>
      </section>

      <GameSection title={t('home.trending')} games={trendingGames} />
      <GameSection title={t('home.popular')} games={popularGames} />
      <GameSection title={t('home.recentlyPublished')} games={recentlyPublished} />
      <GameSection title={t('home.recommended')} games={recommendedGames} />
      <GameSection title={t('home.newReleases')} games={newReleases} />

      {/* Popular Developers */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[var(--p-text)]">{t('home.popularDevelopers')}</h2>
          <Link to="/account?tab=add" className="text-xs font-medium text-[var(--p-accent)] hover:underline">
            {t('account.tabAddGame')}
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {developers.slice(0, 4).map((dev) => (
            <Link
              key={dev.uid}
              to={`/store?q=${encodeURIComponent(dev.studioName || dev.displayName)}`}
              className="p-5 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] hover:border-[var(--p-accent)] transition-colors space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] flex items-center justify-center font-display font-bold text-sm text-[var(--p-accent)]">
                  {(dev.studioName || dev.displayName).slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--p-text)] truncate">
                    {dev.studioName || dev.displayName}
                  </div>
                  <div className="text-xs text-[var(--p-muted)] truncate">@{dev.handle}</div>
                </div>
              </div>
              <p className="text-xs text-[var(--p-muted)] line-clamp-2">{dev.bio}</p>
              <div className="flex items-center gap-4 text-xs text-[var(--p-muted)] tabular-nums pt-1">
                <span className="inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-[#F59E0B]" />
                  {dev.publishedCount} games
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {dev.followersCount} followers
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {activeGame && <GamePlayerModal game={activeGame} onClose={() => setActiveGame(null)} />}
    </div>
  );
}

function GameSection({ title, games }: { title: string; games: GameRecord[] }) {
  const { t } = useTranslation();
  if (games.length === 0) return null;
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-[var(--p-text)]">{title}</h2>
        <Link to="/store" className="text-xs font-medium text-[var(--p-muted)] hover:text-[var(--p-text)] transition-colors">
          {t('home.seeAllStore')}
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {games.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </div>
    </section>
  );
}
