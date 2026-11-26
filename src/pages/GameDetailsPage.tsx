import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  Download,
  ExternalLink,
  Film,
  Heart,
  Lock,
  Maximize2,
  Play,
  RotateCcw,
  Star,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCatalog } from '../context/CatalogContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { GameReview } from '../types/porster.ts';
import { GamePlayerModal } from '../components/GamePlayerModal.tsx';
import { HtmlGameFrame } from '../components/HtmlGameFrame.tsx';

export function GameDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const {
    allVisibleGamesIncludingPrivate,
    subscribeGameReviews,
    submitReview,
    incrementGamePlayCount,
  } = useCatalog();
  const { user, library, signInWithGoogle, saveToLibrary, toggleFavorite, recordPlaySession } =
    useAuth();

  const game = allVisibleGamesIncludingPrivate.find((g) => g.slug === slug || g.id === slug);

  const [playingInline, setPlayingInline] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [reviews, setReviews] = useState<GameReview[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    if (!game) return;
    const unsub = subscribeGameReviews(game.id, setReviews);
    return () => unsub();
  }, [game?.id]);

  if (!game) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[var(--p-text)]">Game not found</h1>
        <Link
          to="/store"
          className="inline-flex px-4 py-2 rounded-lg bg-[var(--p-accent)] text-sm font-semibold text-[var(--p-accent-fg)]"
        >
          Back to Store
        </Link>
      </div>
    );
  }

  const libEntry = library.find((l) => l.gameId === game.id);
  const isSaved = Boolean(libEntry);
  const isFavorited = Boolean(libEntry?.favorite);

  const handleLaunchInline = () => {
    setPlayingInline(true);
    void recordPlaySession(game.id);
    void incrementGamePlayCount(game);
  };

  const handleLaunchModal = () => {
    setModalOpen(true);
    void recordPlaySession(game.id);
    void incrementGamePlayCount(game);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 3) {
      setReviewError('Please write at least 3 characters.');
      return;
    }
    setSubmittingReview(true);
    setReviewError('');
    try {
      await submitReview(game, rating, comment);
      setComment('');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Failed to post review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const isVideoFile = Boolean(game.trailerUrl && /\.(mp4|webm|ogg)(\?.*)?$/i.test(game.trailerUrl));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Playable Stage / Cover Banner */}
      <div className="bg-[var(--p-surface)] border border-[var(--p-border)] rounded-2xl overflow-hidden">
        {playingInline ? (
          <div className="flex flex-col">
            <div className="px-4 py-2.5 bg-[var(--p-elevated)] border-b border-[var(--p-border)] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-medium text-[var(--p-muted)] truncate">
                Playing <span className="text-[var(--p-text)] font-semibold">{game.title}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`/api/games/download/${encodeURIComponent(game.bundleId)}`}
                  download
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[var(--p-surface)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)]"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('game.downloadPackage')}
                </a>
                <a
                  href={game.entryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[var(--p-surface)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {t('game.openNewTab')}
                </a>
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[var(--p-surface)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t('game.reloadGame')}
                </button>
                <button
                  type="button"
                  onClick={handleLaunchModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-medium text-[var(--p-accent-fg)]"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  {t('game.fullscreen')}
                </button>
              </div>
            </div>
            <div className="aspect-video w-full bg-black">
              <HtmlGameFrame
                title={game.title}
                entryUrl={game.entryUrl}
                bundleId={game.bundleId}
                fileCount={game.fileCount}
                reloadKey={reloadKey}
                className="w-full h-full border-0"
              />
            </div>
          </div>
        ) : (
          <div className="relative aspect-video max-h-[500px] w-full bg-[var(--p-elevated)]">
            <img
              src={game.coverUrl}
              alt={game.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent flex items-end p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleLaunchInline}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-sm font-semibold text-[var(--p-accent-fg)] transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {t('game.launchBrowser')}
                </button>
                <button
                  type="button"
                  onClick={handleLaunchModal}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-black/75 hover:bg-black/90 border border-white/20 text-sm font-medium text-white transition-colors"
                >
                  <Maximize2 className="w-4 h-4" />
                  {t('game.fullscreen')}
                </button>
                <a
                  href={`/api/games/download/${encodeURIComponent(game.bundleId)}`}
                  download
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-black/75 hover:bg-black/90 border border-white/20 text-sm font-medium text-white transition-colors"
                >
                  <Download className="w-4 h-4" />
                  {t('game.downloadPackage')}
                </a>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Details + Sidebar */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              {game.logoUrl ? (
                <img
                  src={game.logoUrl}
                  alt={`${game.title} logo`}
                  className="w-14 h-14 rounded-xl object-cover border border-[var(--p-border)] shrink-0 bg-[var(--p-elevated)]"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-[var(--p-elevated)] border border-[var(--p-border)] flex items-center justify-center font-display font-bold text-lg text-[var(--p-text)] shrink-0">
                  {game.iconCode}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-3xl font-bold text-[var(--p-text)]">{game.title}</h1>
                  {game.visibility === 'private' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-muted)]">
                      <Lock className="w-3 h-3" />
                      Private
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--p-muted)] mt-1">
                  <span>{game.developerName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{game.genre}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {game.priceCents <= 0 ? t('home.free') : `$${(game.priceCents / 100).toFixed(2)}`}
                  </span>
                </div>
              </div>
            </div>

            {game.trailerUrl && (
              <div className="space-y-2 pt-4 border-t border-[var(--p-border)]">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--p-text)]">
                  <Film className="w-4 h-4 text-[var(--p-accent)]" />
                  <span>Trailer</span>
                </div>
                {isVideoFile || game.trailerUrl.startsWith('/api/covers/') ? (
                  <video
                    src={game.trailerUrl}
                    controls
                    className="w-full rounded-xl bg-black max-h-96 border border-[var(--p-border)]"
                  />
                ) : (
                  <a
                    href={game.trailerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--p-surface)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-accent)] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Watch Trailer ({game.trailerUrl})
                  </a>
                )}
              </div>
            )}

            <div className="space-y-3 pt-4 border-t border-[var(--p-border)]">
              <h2 className="text-lg font-semibold text-[var(--p-text)]">{t('game.about')}</h2>
              <p className="text-sm sm:text-base text-[var(--p-muted)] leading-relaxed whitespace-pre-line">
                {game.description || game.shortDescription || `Play ${game.title} directly in your browser on Porster.`}
              </p>
              {game.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-[var(--p-muted)]">
                  <span>Tags:</span>
                  {game.tags.map((tag, i) => (
                    <span key={tag}>
                      <Link to={`/store?q=${encodeURIComponent(tag)}`} className="hover:text-[var(--p-text)] underline-offset-2 hover:underline">
                        {tag}
                      </Link>
                      {i < game.tags.length - 1 ? ' · ' : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Reviews */}
          <div className="space-y-6 pt-6 border-t border-[var(--p-border)]">
            <h2 className="text-lg font-semibold text-[var(--p-text)]">{t('game.reviews')}</h2>

            {user ? (
              <form
                onSubmit={handleReviewSubmit}
                className="p-5 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] space-y-4"
              >
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm font-medium text-[var(--p-text)]">{t('game.writeReview')}</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-1"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            star <= rating ? 'text-[#F59E0B] fill-[#F59E0B]' : 'text-[var(--p-muted)]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share gameplay impressions, controls feedback, or tips..."
                  className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] p-3 text-sm text-[var(--p-text)] placeholder-[var(--p-muted)] focus:outline-none focus:border-[var(--p-accent)]"
                />
                {reviewError && <p className="text-xs text-[#EF4444]">{reviewError}</p>}
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-4 py-2 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] disabled:opacity-50 text-xs font-semibold text-[var(--p-accent-fg)] transition-colors"
                >
                  {submittingReview ? 'Posting...' : t('game.submitReview')}
                </button>
              </form>
            ) : (
              <div className="p-5 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] flex items-center justify-between gap-4">
                <p className="text-sm text-[var(--p-muted)]">{t('game.signInToReview')}</p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-4 py-2 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)] whitespace-nowrap"
                >
                  {t('nav.signIn')}
                </button>
              </div>
            )}

            <div className="space-y-3">
              {reviews.length === 0 ? (
                <p className="text-sm text-[var(--p-muted)]">No player reviews yet. Be the first to review this game.</p>
              ) : (
                reviews.map((rev) => (
                  <div key={rev.id} className="p-4 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--p-text)]">{rev.authorName}</span>
                      <span className="inline-flex items-center gap-1 text-[#F59E0B] tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#F59E0B]" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <p className="text-sm text-[var(--p-muted)]">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Actions & Package Telemetry */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="p-5 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] space-y-3">
            <button
              type="button"
              onClick={handleLaunchModal}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-sm font-semibold text-[var(--p-accent-fg)] transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              {t('home.playNow')}
            </button>

            <a
              href={`/api/games/download/${encodeURIComponent(game.bundleId)}`}
              download
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--p-elevated)] hover:border-[var(--p-accent)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              {t('game.downloadPackage')}
            </a>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => (user ? void saveToLibrary(game.id) : void signInWithGoogle())}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[var(--p-elevated)] hover:border-[var(--p-accent)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)] transition-colors"
              >
                {isSaved ? <BookmarkCheck className="w-3.5 h-3.5 text-[#22C55E]" /> : <Bookmark className="w-3.5 h-3.5" />}
                {isSaved ? t('game.inLibrary') : t('game.addToLibrary')}
              </button>

              <button
                type="button"
                onClick={() => (user ? void toggleFavorite(game.id) : void signInWithGoogle())}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[var(--p-elevated)] hover:border-[var(--p-accent)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)] transition-colors"
              >
                <Heart className={`w-3.5 h-3.5 ${isFavorited ? 'text-[var(--p-accent)] fill-[var(--p-accent)]' : ''}`} />
                {isFavorited ? t('game.favorited') : t('game.favorite')}
              </button>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-[var(--p-text)]">{t('game.packageInfo')}</h3>
            <dl className="space-y-2.5">
              <div className="flex justify-between">
                <dt className="text-[var(--p-muted)]">Version</dt>
                <dd className="font-mono text-[var(--p-text)]">{game.version}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--p-muted)]">Files extracted</dt>
                <dd className="font-mono tabular-nums text-[var(--p-text)]">{game.fileCount}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--p-muted)]">Bundle size</dt>
                <dd className="font-mono tabular-nums text-[var(--p-text)]">
                  {(game.totalBytes / 1024).toFixed(1)} KB
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--p-muted)]">Rating</dt>
                <dd className="font-mono tabular-nums text-[var(--p-text)]">
                  {game.ratingCount > 0 ? `${game.ratingAvg.toFixed(1)} (${game.ratingCount})` : 'Unrated'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--p-muted)]">Total plays</dt>
                <dd className="font-mono tabular-nums text-[var(--p-text)]">{game.playCount.toLocaleString()}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>

      {modalOpen && <GamePlayerModal game={game} onClose={() => setModalOpen(false)} />}
    </div>
  );
}
