import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ThumbsUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCatalog } from '../context/CatalogContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { CommunityCategory } from '../types/porster.ts';

const CATEGORIES: CommunityCategory[] = ['Devlog', 'Showcase', 'Feedback', 'Tournament'];

export function CommunityPage() {
  const { t } = useTranslation();
  const { games, communityPosts, createCommunityPost, likeCommunityPost } = useCatalog();
  const { user, signInWithGoogle } = useAuth();

  const [filter, setFilter] = useState<CommunityCategory | 'All'>('All');
  const [category, setCategory] = useState<CommunityCategory>('Devlog');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [gameId, setGameId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const visiblePosts = useMemo(() => {
    if (filter === 'All') return communityPosts;
    return communityPosts.filter((p) => p.category === filter);
  }, [communityPosts, filter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 4 || body.trim().length < 10) {
      setError('Title must be at least 4 characters and body at least 10 characters.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await createCommunityPost({
        category,
        title,
        body,
        gameId: gameId || undefined,
      });
      setTitle('');
      setBody('');
      setGameId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--p-border)] pb-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-[var(--p-text)]">{t('community.title')}</h1>
          <p className="text-sm text-[var(--p-muted)]">{t('community.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilter('All')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              filter === 'All'
                ? 'bg-[var(--p-accent)] text-[var(--p-accent-fg)]'
                : 'bg-[var(--p-surface)] text-[var(--p-muted)] hover:text-[var(--p-text)] border border-[var(--p-border)]'
            }`}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filter === cat
                  ? 'bg-[var(--p-accent)] text-[var(--p-accent-fg)]'
                  : 'bg-[var(--p-surface)] text-[var(--p-muted)] hover:text-[var(--p-text)] border border-[var(--p-border)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Composer */}
        <div className="lg:col-span-4 bg-[var(--p-surface)] border border-[var(--p-border)] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--p-text)]">{t('community.newPost')}</h2>
          {user ? (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs text-[var(--p-muted)] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CommunityCategory)}
                  className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[var(--p-muted)] mb-1">{t('community.postTitle')}</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                  placeholder="Devlog #4: WebGL shader optimization"
                  className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--p-muted)] mb-1">Related Game (optional)</label>
                <select
                  value={gameId}
                  onChange={(e) => setGameId(e.target.value)}
                  className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                >
                  <option value="">None</option>
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <textarea
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={2500}
                  placeholder={t('community.postBody')}
                  className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] p-3 text-sm text-[var(--p-text)]"
                />
              </div>
              {error && <p className="text-xs text-[#EF4444]">{error}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] disabled:opacity-50 text-xs font-semibold text-[var(--p-accent-fg)] transition-colors"
              >
                {submitting ? 'Publishing...' : t('community.submitPost')}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[var(--p-muted)]">
                Sign in with Google to share devlogs, showcase builds, and join discussions.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="w-full py-2.5 px-4 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)]"
              >
                {t('nav.signIn')}
              </button>
            </div>
          )}
        </div>

        {/* Feed */}
        <div className="lg:col-span-8 space-y-4">
          {visiblePosts.length === 0 ? (
            <div className="p-10 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] text-center text-sm text-[var(--p-muted)]">
              No community posts yet in this category. Start the conversation from the composer.
            </div>
          ) : (
            visiblePosts.map((post) => {
              const linkedGame = post.gameId ? games.find((g) => g.id === post.gameId) : null;
              return (
                <article
                  key={post.id}
                  className="p-5 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] space-y-3"
                >
                  <div className="flex items-center justify-between text-xs text-[var(--p-muted)]">
                    <div>
                      <span className="font-semibold text-[var(--p-text)]">{post.authorName}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{post.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{new Date(post.createdAtMs).toLocaleDateString()}</span>
                    </div>
                    {linkedGame && (
                      <Link
                        to={`/game/${linkedGame.slug}`}
                        className="text-[var(--p-accent)] hover:underline font-medium"
                      >
                        {linkedGame.title}
                      </Link>
                    )}
                  </div>

                  <h3 className="text-lg font-semibold text-[var(--p-text)]">{post.title}</h3>
                  <p className="text-sm text-[var(--p-muted)] whitespace-pre-line leading-relaxed">{post.body}</p>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => (user ? void likeCommunityPost(post) : void signInWithGoogle())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] hover:border-[var(--p-accent)] text-xs font-medium text-[var(--p-text)] tabular-nums transition-colors"
                    >
                      <ThumbsUp className="w-3.5 h-3.5 text-[var(--p-accent)]" />
                      <span>{post.likesCount}</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
