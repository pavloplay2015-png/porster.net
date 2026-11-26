import { useEffect, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface HtmlGameFrameProps {
  title: string;
  entryUrl?: string;
  bundleId?: string;
  fileCount?: number;
  localHtmlContent?: string;
  reloadKey: number;
  className?: string;
}

export function HtmlGameFrame({
  title,
  entryUrl,
  bundleId,
  fileCount = 1,
  localHtmlContent,
  reloadKey,
  className = 'w-full h-full border-0',
}: HtmlGameFrameProps) {
  const { t } = useTranslation();
  const [fetchedHtml, setFetchedHtml] = useState<string | null>(null);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  const shouldFetchInline = !localHtmlContent && Boolean(entryUrl) && fileCount <= 1;

  useEffect(() => {
    if (!shouldFetchInline || !entryUrl) {
      setFetchedHtml(null);
      setFetchFailed(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFetchFailed(false);

    fetch(entryUrl, { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((html) => {
        if (!cancelled) {
          setFetchedHtml(html);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFetchFailed(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [entryUrl, reloadKey, shouldFetchInline]);

  if (localHtmlContent) {
    return (
      <iframe
        key={`local-${reloadKey}`}
        srcDoc={localHtmlContent}
        title={title}
        sandbox="allow-scripts allow-pointer-lock allow-forms"
        allow="fullscreen; gamepad"
        className={className}
      />
    );
  }

  if (shouldFetchInline) {
    if (loading) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#080A0F] text-[var(--p-muted)] text-sm">
          <div className="w-8 h-8 rounded-full border-2 border-[var(--p-accent)] border-t-transparent animate-spin" />
          <span>Loading HTML5 runtime...</span>
        </div>
      );
    }

    if (fetchedHtml && !fetchFailed) {
      return (
        <iframe
          key={`${bundleId || entryUrl}-${reloadKey}`}
          srcDoc={fetchedHtml}
          title={title}
          sandbox="allow-scripts allow-pointer-lock allow-forms"
          allow="fullscreen; gamepad"
          className={className}
        />
      );
    }

    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-4 p-6 bg-[#080A0F] text-center">
        <p className="text-sm text-[#CBD3E2] max-w-md">
          If your browser proxy blocks embedded iframes, open the launcher tab or download the .html package to play directly via Porster Library File Locator.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {entryUrl && (
            <a
              href={entryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {t('game.openNewTab')}
            </a>
          )}
          {bundleId && (
            <a
              href={`/api/games/download/${encodeURIComponent(bundleId)}`}
              download
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1E2A] border border-white/15 text-xs font-medium text-white hover:border-white/30"
            >
              <Download className="w-3.5 h-3.5" />
              {t('game.downloadPackage')}
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <iframe
      key={`${bundleId || entryUrl}-${reloadKey}`}
      src={entryUrl}
      title={title}
      sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
      allow="fullscreen; gamepad"
      className={className}
    />
  );
}
