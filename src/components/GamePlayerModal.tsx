import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ExternalLink, Maximize2, RotateCcw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GameRecord, LocalHtmlGame } from '../types/porster.ts';
import { HtmlGameFrame } from './HtmlGameFrame.tsx';

interface GamePlayerModalProps {
  game?: GameRecord;
  localGame?: LocalHtmlGame;
  onClose: () => void;
}

export function GamePlayerModal({ game, localGame, onClose }: GamePlayerModalProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const localBlobUrl = useMemo(() => {
    if (!localGame) return null;
    const blob = new Blob([localGame.htmlContent], { type: 'text/html' });
    return URL.createObjectURL(blob);
  }, [localGame]);

  useEffect(() => {
    return () => {
      if (localBlobUrl) URL.revokeObjectURL(localBlobUrl);
    };
  }, [localBlobUrl]);

  const title = game?.title || localGame?.name || 'HTML5 Game';
  const subtitle = game
    ? `${game.developerName} · ${game.genre} · v${game.version}`
    : localGame
      ? `Local file · ${localGame.relativePath} · ${(localGame.sizeBytes / 1024).toFixed(1)} KB`
      : '';

  const handleFullscreen = () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void containerRef.current.requestFullscreen();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={containerRef}
        className="w-full max-w-6xl h-[88vh] bg-[var(--p-canvas)] border border-[var(--p-border)] rounded-xl overflow-hidden flex flex-col shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[var(--p-surface)] border-b border-[var(--p-border)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {game?.logoUrl ? (
              <img
                src={game.logoUrl}
                alt={title}
                className="w-8 h-8 rounded-md object-cover border border-[var(--p-border)] shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-md bg-[var(--p-elevated)] border border-[var(--p-border)] flex items-center justify-center font-display font-bold text-xs text-[var(--p-text)] shrink-0">
                {game?.iconCode || 'HT'}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--p-text)] truncate">{title}</div>
              <div className="text-xs text-[var(--p-muted)] truncate">{subtitle}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {game && (
              <>
                <a
                  href={`/api/games/download/${encodeURIComponent(game.bundleId)}`}
                  download
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--p-elevated)] hover:border-[var(--p-accent)] text-xs font-medium text-[var(--p-text)] border border-[var(--p-border)] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('game.downloadPackage')}
                </a>
                <a
                  href={game.entryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--p-elevated)] hover:border-[var(--p-accent)] text-xs font-medium text-[var(--p-text)] border border-[var(--p-border)] transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {t('game.openNewTab')}
                </a>
              </>
            )}

            {localBlobUrl && (
              <a
                href={localBlobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--p-elevated)] hover:border-[var(--p-accent)] text-xs font-medium text-[var(--p-text)] border border-[var(--p-border)] transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {t('game.openNewTab')}
              </a>
            )}

            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--p-elevated)] hover:border-[var(--p-accent)] text-xs font-medium text-[var(--p-text)] border border-[var(--p-border)] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('game.reloadGame')}
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--p-elevated)] hover:border-[var(--p-accent)] text-xs font-medium text-[var(--p-text)] border border-[var(--p-border)] transition-colors whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              {t('game.fullscreen')}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close game player"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--p-elevated)] hover:bg-[var(--p-accent)] text-[var(--p-text)] hover:text-[var(--p-accent-fg)] border border-[var(--p-border)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-black relative">
          <HtmlGameFrame
            title={title}
            entryUrl={game?.entryUrl}
            bundleId={game?.bundleId}
            fileCount={game?.fileCount ?? 1}
            localHtmlContent={localGame?.htmlContent}
            reloadKey={reloadNonce}
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
