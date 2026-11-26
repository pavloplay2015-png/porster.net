import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  ExternalLink,
  FileCode2,
  FolderSearch,
  Heart,
  Play,
  Search,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import { useCatalog } from '../context/CatalogContext.tsx';
import { GameRecord, LocalHtmlGame } from '../types/porster.ts';
import { GamePlayerModal } from '../components/GamePlayerModal.tsx';

export function LibraryPage() {
  const { t } = useTranslation();
  const { user, library, signInWithGoogle, toggleFavorite, recordPlaySession } = useAuth();
  const { allVisibleGamesIncludingPrivate, incrementGamePlayCount } = useCatalog();

  const [filter, setFilter] = useState<'all' | 'favorites'>('all');
  const [activeGame, setActiveGame] = useState<GameRecord | null>(null);
  const [activeLocalGame, setActiveLocalGame] = useState<LocalHtmlGame | null>(null);

  // Local HTML file locator state
  const [localFiles, setLocalFiles] = useState<LocalHtmlGame[]>([]);
  const [localSearch, setLocalSearch] = useState('');
  const [scanningLocal, setScanningLocal] = useState(false);

  const libraryItems = useMemo(() => {
    return library
      .filter((entry) => (filter === 'favorites' ? entry.favorite : true))
      .map((entry) => ({
        entry,
        game: allVisibleGamesIncludingPrivate.find((g) => g.id === entry.gameId),
      }))
      .filter((pair): pair is { entry: typeof library[number]; game: GameRecord } => Boolean(pair.game));
  }, [library, allVisibleGamesIncludingPrivate, filter]);

  const filteredLocalFiles = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    if (!q) return localFiles;
    return localFiles.filter(
      (f) => f.name.toLowerCase().includes(q) || f.relativePath.toLowerCase().includes(q)
    );
  }, [localFiles, localSearch]);

  const handleLocalFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setScanningLocal(true);
    try {
      const discovered: LocalHtmlGame[] = [];
      for (const file of Array.from(fileList)) {
        if (!/\.html?$/i.test(file.name)) continue;
        const htmlContent = await file.text();
        const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        discovered.push({
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          relativePath: relPath,
          sizeBytes: file.size,
          htmlContent,
        });
      }
      setLocalFiles((prev) => {
        const merged = [...discovered, ...prev];
        const seen = new Set<string>();
        return merged.filter((item) => {
          const key = `${item.relativePath}:${item.sizeBytes}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      });
    } finally {
      setScanningLocal(false);
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--p-border)] pb-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-[var(--p-text)]">{t('library.title')}</h1>
          <p className="text-sm text-[var(--p-muted)]">{t('library.subtitle')}</p>
        </div>

        {user && (
          <div className="inline-flex items-center p-1 rounded-lg bg-[var(--p-surface)] border border-[var(--p-border)]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                filter === 'all'
                  ? 'bg-[var(--p-elevated)] text-[var(--p-text)]'
                  : 'text-[var(--p-muted)] hover:text-[var(--p-text)]'
              }`}
            >
              {t('library.allSaved')}
            </button>
            <button
              type="button"
              onClick={() => setFilter('favorites')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                filter === 'favorites'
                  ? 'bg-[var(--p-elevated)] text-[var(--p-text)]'
                  : 'text-[var(--p-muted)] hover:text-[var(--p-text)]'
              }`}
            >
              {t('library.favorites')}
            </button>
          </div>
        )}
      </div>

      {/* Local File Locator (.html) */}
      <section className="rounded-2xl bg-[var(--p-surface)] border border-[var(--p-border)] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[var(--p-text)] flex items-center gap-2">
              <FolderSearch className="w-5 h-5 text-[var(--p-accent)]" />
              <span>{t('library.localLocatorTitle')}</span>
            </h2>
            <p className="text-xs sm:text-sm text-[var(--p-muted)] max-w-2xl">
              {t('library.localLocatorDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)] cursor-pointer transition-colors">
              <FileCode2 className="w-4 h-4" />
              <span>{t('library.browseHtmlFile')}</span>
              <input
                type="file"
                accept=".html,.htm"
                multiple
                onChange={handleLocalFilesSelected}
                className="hidden"
              />
            </label>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--p-elevated)] hover:border-[var(--p-accent)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)] cursor-pointer transition-colors">
              <FolderSearch className="w-4 h-4 text-[var(--p-accent)]" />
              <span>{t('library.browseFolder')}</span>
              <input
                type="file"
                multiple
                {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
                onChange={handleLocalFilesSelected}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {scanningLocal && (
          <div className="text-xs text-[var(--p-muted)]">Scanning selected files for .html games...</div>
        )}

        {localFiles.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-[var(--p-border)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[var(--p-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder={t('library.searchLocalPlaceholder')}
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] text-xs text-[var(--p-text)] placeholder-[var(--p-muted)] focus:outline-none focus:border-[var(--p-accent)]"
                />
              </div>
              <button
                type="button"
                onClick={() => setLocalFiles([])}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--p-muted)] hover:text-[#EF4444] self-start sm:self-auto"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear list ({localFiles.length})
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
              {filteredLocalFiles.map((localFile) => (
                <LocalHtmlRow
                  key={localFile.id}
                  item={localFile}
                  playLabel={t('library.play')}
                  openTabLabel={t('game.openNewTab')}
                  onPlay={() => setActiveLocalGame(localFile)}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Cloud Library */}
      {!user ? (
        <div className="p-10 rounded-2xl bg-[var(--p-surface)] border border-[var(--p-border)] text-center space-y-4">
          <p className="text-sm text-[var(--p-muted)]">{t('library.signInPrompt')}</p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-6 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-sm font-semibold text-[var(--p-accent-fg)] transition-colors"
          >
            {t('nav.signIn')}
          </button>
        </div>
      ) : libraryItems.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[var(--p-surface)] border border-[var(--p-border)] text-center space-y-4">
          <p className="text-sm text-[var(--p-muted)]">{t('library.empty')}</p>
          <Link
            to="/store"
            className="inline-flex px-4 py-2 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)]"
          >
            {t('nav.store')}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {libraryItems.map(({ entry, game }) => (
            <div
              key={entry.id}
              className="flex flex-col bg-[var(--p-surface)] border border-[var(--p-border)] rounded-xl overflow-hidden"
            >
              <Link to={`/game/${game.slug}`} className="aspect-video bg-[var(--p-elevated)] overflow-hidden">
                <img
                  src={game.coverUrl}
                  alt={game.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </Link>
              <div className="p-4 flex flex-col gap-3 flex-1">
                <div>
                  <Link
                    to={`/game/${game.slug}`}
                    className="text-base font-semibold text-[var(--p-text)] hover:text-[var(--p-accent)] transition-colors"
                  >
                    {game.title}
                  </Link>
                  <div className="text-xs text-[var(--p-muted)] mt-0.5 tabular-nums">
                    {game.genre} · {entry.playCount} sessions
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 mt-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveGame(game);
                      void recordPlaySession(game.id);
                      void incrementGamePlayCount(game);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)] transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {t('library.play')}
                  </button>
                  <a
                    href={`/api/games/download/${encodeURIComponent(game.bundleId)}`}
                    download
                    title={t('library.download')}
                    aria-label={`${t('library.download')} ${game.title}`}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] hover:border-[var(--p-accent)] text-[var(--p-text)] transition-colors"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void toggleFavorite(game.id)}
                    aria-label="Toggle favorite"
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] hover:border-[var(--p-accent)] transition-colors"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        entry.favorite ? 'text-[var(--p-accent)] fill-[var(--p-accent)]' : 'text-[var(--p-muted)]'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeGame && <GamePlayerModal game={activeGame} onClose={() => setActiveGame(null)} />}
      {activeLocalGame && (
        <GamePlayerModal localGame={activeLocalGame} onClose={() => setActiveLocalGame(null)} />
      )}
    </div>
  );
}

function LocalHtmlRow({
  item,
  playLabel,
  openTabLabel,
  onPlay,
}: {
  item: LocalHtmlGame;
  playLabel: string;
  openTabLabel: string;
  onPlay: () => void;
}) {
  const blobUrl = useMemo(() => {
    const blob = new Blob([item.htmlContent], { type: 'text/html' });
    return URL.createObjectURL(blob);
  }, [item.htmlContent]);

  return (
    <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--p-canvas)] border border-[var(--p-border)]">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-[var(--p-text)] truncate">{item.name}</div>
        <div className="text-xs text-[var(--p-muted)] truncate font-mono">
          {item.relativePath} · {(item.sizeBytes / 1024).toFixed(1)} KB
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <a
          href={blobUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={openTabLabel}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] hover:border-[var(--p-accent)] text-[var(--p-text)] transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
        <button
          type="button"
          onClick={onPlay}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)] transition-colors"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{playLabel}</span>
        </button>
      </div>
    </div>
  );
}
