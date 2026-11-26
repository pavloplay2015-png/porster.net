import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCatalog } from '../context/CatalogContext.tsx';
import { GAME_GENRES } from '../types/porster.ts';
import { GameCard } from '../components/GameCard.tsx';

export function StorePage() {
  const { t } = useTranslation();
  const { games, loadingGames } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') || '';
  const initialGenre = searchParams.get('genre') || 'All';

  const [queryText, setQueryText] = useState(initialQuery);
  const [selectedGenre, setSelectedGenre] = useState(initialGenre);
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'newest' | 'rating'>('popular');

  const allTags = useMemo(() => {
    const tagCounts = new Map<string, number>();
    for (const g of games) {
      for (const tag of g.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }
    return Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([tag]) => tag);
  }, [games]);

  const filteredGames = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const result = games.filter((g) => {
      if (selectedGenre !== 'All' && g.genre !== selectedGenre) return false;
      if (selectedTag !== 'All' && !g.tags.includes(selectedTag)) return false;
      if (priceFilter === 'free' && g.priceCents > 0) return false;
      if (priceFilter === 'paid' && g.priceCents <= 0) return false;
      if (q) {
        const hay = `${g.title} ${g.developerName} ${g.genre} ${g.shortDescription} ${g.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'popular') {
      result.sort((a, b) => b.playCount - a.playCount);
    } else if (sortBy === 'newest') {
      result.sort((a, b) => b.createdAtMs - a.createdAtMs);
    } else if (sortBy === 'rating') {
      result.sort((a, b) => b.ratingAvg - a.ratingAvg);
    }
    return result;
  }, [games, queryText, selectedGenre, selectedTag, priceFilter, sortBy]);

  const resetAll = () => {
    setQueryText('');
    setSelectedGenre('All');
    setSelectedTag('All');
    setPriceFilter('all');
    setSortBy('popular');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--p-border)] pb-6">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-bold text-[var(--p-text)]">{t('store.title')}</h1>
          <p className="text-sm text-[var(--p-muted)] max-w-2xl">{t('store.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--p-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={t('nav.searchPlaceholder')}
              className="w-64 pl-9 pr-3 py-2 rounded-lg bg-[var(--p-surface)] border border-[var(--p-border)] text-sm text-[var(--p-text)] placeholder-[var(--p-muted)] focus:outline-none focus:border-[var(--p-accent)]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'popular' | 'newest' | 'rating')}
            aria-label="Sort games"
            className="px-3 py-2 rounded-lg bg-[var(--p-surface)] border border-[var(--p-border)] text-sm text-[var(--p-text)] focus:outline-none focus:border-[var(--p-accent)]"
          >
            <option value="popular">{t('store.sortPopular')}</option>
            <option value="newest">{t('store.sortNewest')}</option>
            <option value="rating">{t('store.sortRating')}</option>
          </select>
        </div>
      </div>

      {/* Category & Pricing Filter Controls */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedGenre('All')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedGenre === 'All'
                  ? 'bg-[var(--p-accent)] text-[var(--p-accent-fg)]'
                  : 'bg-[var(--p-surface)] text-[var(--p-muted)] hover:text-[var(--p-text)] border border-[var(--p-border)]'
              }`}
            >
              {t('store.allCategories')}
            </button>
            {GAME_GENRES.map((genre) => (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedGenre === genre
                    ? 'bg-[var(--p-accent)] text-[var(--p-accent-fg)]'
                    : 'bg-[var(--p-surface)] text-[var(--p-muted)] hover:text-[var(--p-text)] border border-[var(--p-border)]'
                }`}
              >
                {genre}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-[var(--p-surface)] border border-[var(--p-border)]">
            {(
              [
                ['all', t('store.allPrices')],
                ['free', t('store.freeOnly')],
                ['paid', t('store.paidOnly')],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setPriceFilter(val)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  priceFilter === val
                    ? 'bg-[var(--p-elevated)] text-[var(--p-text)]'
                    : 'text-[var(--p-muted)] hover:text-[var(--p-text)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Tag Filter Bar */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--p-muted)] mr-1">Tags:</span>
            <button
              type="button"
              onClick={() => setSelectedTag('All')}
              className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                selectedTag === 'All'
                  ? 'bg-[var(--p-elevated)] text-[var(--p-text)] border border-[var(--p-border)]'
                  : 'text-[var(--p-muted)] hover:text-[var(--p-text)] bg-[var(--p-surface)]'
              }`}
            >
              All
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                  selectedTag === tag
                    ? 'bg-[var(--p-elevated)] text-[var(--p-text)] border border-[var(--p-accent)]'
                    : 'text-[var(--p-muted)] hover:text-[var(--p-text)] bg-[var(--p-surface)]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results */}
      {loadingGames ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] animate-pulse" />
          ))}
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="p-12 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] text-center space-y-3">
          <p className="text-sm text-[var(--p-muted)]">{t('store.noMatches')}</p>
          <button
            type="button"
            onClick={resetAll}
            className="px-4 py-2 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)] transition-colors"
          >
            {t('store.resetFilters')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredGames.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      )}
    </div>
  );
}
