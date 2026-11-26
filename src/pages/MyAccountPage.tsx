import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  FileArchive,
  Film,
  Globe,
  ImagePlus,
  Lock,
  Palette,
  Play,
  PlusCircle,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import { useCatalog } from '../context/CatalogContext.tsx';
import { SUPPORTED_LANGUAGES } from '../i18n/languages.ts';
import {
  GAME_GENRES,
  GameGenre,
  GameRecord,
  GameVisibility,
  PorsterTheme,
} from '../types/porster.ts';
import { HtmlGameFrame } from '../components/HtmlGameFrame.tsx';

type AccountTab = 'profile' | 'appearance' | 'add' | 'edit';

const PRESET_COVERS = [
  '/src/assets/images/cover_orbital_drift_1795719941961.jpg',
  '/src/assets/images/cover_crypt_echoes_1795719941669.jpg',
  '/src/assets/images/cover_prism_logic_1795719943028.jpg',
  '/src/assets/images/cover_chrono_bastion_1795719943234.jpg',
  '/src/assets/images/cover_velocity_horizon_1795719944647.jpg',
  '/src/assets/images/cover_valkyrie_protocol_1795719944499.jpg',
];

const THEME_OPTIONS: Array<{
  id: PorsterTheme;
  labelKey: string;
  canvasHex: string;
  surfaceHex: string;
  accentHex: string;
  textHex: string;
}> = [
  { id: 'white', labelKey: 'account.themeWhite', canvasHex: '#F8FAFC', surfaceHex: '#FFFFFF', accentHex: '#E04826', textHex: '#0F172A' },
  { id: 'black', labelKey: 'account.themeBlack', canvasHex: '#0B0D12', surfaceHex: '#13161F', accentHex: '#FF5A36', textHex: '#F2F4F8' },
  { id: 'beige', labelKey: 'account.themeBeige', canvasHex: '#F4EFE6', surfaceHex: '#FFFDF8', accentHex: '#C84B31', textHex: '#2A2118' },
  { id: 'blue', labelKey: 'account.themeBlue', canvasHex: '#0A1628', surfaceHex: '#11223D', accentHex: '#38BDF8', textHex: '#EAF2FF' },
];

const SAMPLE_STARTER_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Pulse Target — Porster HTML5 Starter</title>
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0d111a; color: #f2f4f8; font-family: system-ui, sans-serif; }
    canvas { display: block; width: 100%; height: 100%; cursor: crosshair; }
  </style>
</head>
<body>
  <canvas id="game"></canvas>
  <script>
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, score = 0;
    const target = { x: 240, y: 200, r: 28, vx: 2.8, vy: 2.2 };
    function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
    window.addEventListener('resize', resize); resize();
    canvas.addEventListener('pointerdown', (e) => {
      if (Math.hypot(e.clientX - target.x, e.clientY - target.y) <= target.r + 8) {
        score += 10;
        target.x = 40 + Math.random() * (W - 80);
        target.y = 40 + Math.random() * (H - 80);
        target.vx *= 1.04; target.vy *= 1.04;
      }
    });
    function loop() {
      target.x += target.vx; target.y += target.vy;
      if (target.x < target.r || target.x > W - target.r) target.vx *= -1;
      if (target.y < target.r || target.y > H - target.r) target.vy *= -1;
      ctx.fillStyle = '#0d111a'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ff5a36'; ctx.beginPath(); ctx.arc(target.x, target.y, target.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2f4f8'; ctx.font = '600 18px system-ui';
      ctx.fillText('Click the moving orb · Score: ' + score, 24, 36);
      requestAnimationFrame(loop);
    }
    loop();
  </script>
</body>
</html>`;

const designSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters.').max(80),
  developerName: z.string().trim().min(1, 'Developer or studio name is required.').max(80),
  version: z.string().trim().min(1).max(24),
  iconCode: z.string().trim().min(1).max(16),
});

interface UploadedBundleState {
  accepted: boolean;
  scanStatus: 'accepted' | 'rejected';
  findings: Array<{ file: string; reason: string; severity: 'critical' | 'warning' }>;
  bundleId: string;
  entryUrl: string;
  archiveKey: string;
  fileCount: number;
  totalBytes: number;
  fileList: string[];
  storageMode: string;
  fileName: string;
}

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return '00h 00m 00s';
  const totalSec = Math.floor(msRemaining / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function MyAccountPage({ defaultTab = 'profile' }: { defaultTab?: AccountTab }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    user,
    publicProfile,
    privateInfo,
    theme,
    publishLockedUntilMs,
    setThemePreference,
    setLanguagePreference,
    setPublishLockedUntil,
    signInWithGoogle,
    signOut,
    getIdToken,
    updateProfileSettings,
  } = useAuth();
  const {
    allVisibleGamesIncludingPrivate,
    publishGame,
    updatePublishedGame,
    deletePublishedGame,
  } = useCatalog();

  const tabParam = searchParams.get('tab') as AccountTab | null;
  const activeTab: AccountTab =
    tabParam && ['profile', 'appearance', 'add', 'edit'].includes(tabParam)
      ? tabParam
      : defaultTab;

  const setActiveTab = (tab: AccountTab) => {
    setSearchParams({ tab });
  };

  // Live 48h lock clock tick
  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    if (publishLockedUntilMs <= Date.now()) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [publishLockedUntilMs]);

  const isPublishLocked = publishLockedUntilMs > nowMs;
  const lockRemainingMs = Math.max(0, publishLockedUntilMs - nowMs);

  // --- Profile tab state ---
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [isDeveloper, setIsDeveloper] = useState(false);
  const [studioName, setStudioName] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');

  useEffect(() => {
    if (publicProfile) {
      setDisplayName(publicProfile.displayName);
      setHandle(publicProfile.handle);
      setBio(publicProfile.bio || '');
      setIsDeveloper(publicProfile.isDeveloper);
      setStudioName(publicProfile.studioName || '');
    }
  }, [publicProfile]);

  // --- Appearance (144 Languages) filter ---
  const [langSearch, setLangSearch] = useState('');
  const filteredLanguages = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (l) =>
        l.nativeName.toLowerCase().includes(q) ||
        l.englishName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [langSearch]);

  // --- Add Game 5-Step Wizard state ---
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [title, setTitle] = useState('');
  const [developerName, setDeveloperName] = useState('');
  const [genre, setGenre] = useState<GameGenre>('Arcade');
  const [tagsInput, setTagsInput] = useState('html5, indie, browser');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [iconCode, setIconCode] = useState('GM');
  const [logoUrl, setLogoUrl] = useState('');
  const [trailerUrl, setTrailerUrl] = useState('');
  const [priceUsd, setPriceUsd] = useState('0');
  const [coverUrl, setCoverUrl] = useState(PRESET_COVERS[0]);
  const [visibility, setVisibility] = useState<GameVisibility>('public');

  const [uploadingMedia, setUploadingMedia] = useState<'cover' | 'logo' | 'trailer' | null>(null);
  const [uploadingBundle, setUploadingBundle] = useState(false);
  const [uploadedBundle, setUploadedBundle] = useState<UploadedBundleState | null>(null);
  const [rejectedFindings, setRejectedFindings] = useState<
    Array<{ file: string; reason: string; severity: string }>
  >([]);
  const [previewReloadKey, setPreviewReloadKey] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [wizardError, setWizardError] = useState('');

  useEffect(() => {
    if (!developerName && (publicProfile?.studioName || publicProfile?.displayName)) {
      setDeveloperName(publicProfile.studioName || publicProfile.displayName);
    }
  }, [publicProfile, developerName]);

  // --- Edit Games tab state ---
  const myGames = useMemo(
    () => (user ? allVisibleGamesIncludingPrivate.filter((g) => g.developerUid === user.uid && !g.isBuiltIn) : []),
    [allVisibleGamesIncludingPrivate, user]
  );

  const [editingGame, setEditingGame] = useState<GameRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editShortDesc, setEditShortDesc] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editGenre, setEditGenre] = useState<GameGenre>('Arcade');
  const [editTags, setEditTags] = useState('');
  const [editVersion, setEditVersion] = useState('1.0.0');
  const [editIconCode, setEditIconCode] = useState('GM');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editTrailerUrl, setEditTrailerUrl] = useState('');
  const [editCoverUrl, setEditCoverUrl] = useState('');
  const [editPriceUsd, setEditPriceUsd] = useState('0');
  const [editVisibility, setEditVisibility] = useState<GameVisibility>('public');
  const [editSaving, setEditSaving] = useState(false);
  const [editMsg, setEditMsg] = useState('');

  const beginEdit = (g: GameRecord) => {
    setEditingGame(g);
    setEditTitle(g.title);
    setEditShortDesc(g.shortDescription || '');
    setEditDesc(g.description || '');
    setEditGenre(g.genre);
    setEditTags(g.tags.join(', '));
    setEditVersion(g.version);
    setEditIconCode(g.iconCode);
    setEditLogoUrl(g.logoUrl || '');
    setEditTrailerUrl(g.trailerUrl || '');
    setEditCoverUrl(g.coverUrl);
    setEditPriceUsd((g.priceCents / 100).toString());
    setEditVisibility(g.visibility);
    setEditMsg('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice('');
    try {
      await updateProfileSettings({
        displayName,
        handle,
        bio,
        isDeveloper,
        studioName,
      });
      setProfileNotice('Profile settings saved.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_STARTER_HTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'porster-sample-game.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  const uploadMediaFile = async (
    file: File,
    kind: 'cover' | 'logo' | 'trailer',
    onSuccess: (url: string) => void
  ) => {
    setWizardError('');
    setUploadingMedia(kind);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Sign in required to upload media.');
      const formData = new FormData();
      formData.append('cover', file);

      const res = await fetch('/api/covers/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Media upload failed.');
      onSuccess(data.coverUrl);
    } catch (err) {
      setWizardError(err instanceof Error ? err.message : 'Media upload failed.');
    } finally {
      setUploadingMedia(null);
    }
  };

  const handleBundleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setWizardError('');
    setRejectedFindings([]);
    setUploadingBundle(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Sign in required to upload games.');
      const formData = new FormData();
      formData.append('bundle', file);
      if (title.trim()) formData.append('title', title.trim());

      const res = await fetch('/api/games/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();

      if (res.status === 422) {
        // Security scan CANCELED + 48h publish lock
        setUploadedBundle(null);
        setRejectedFindings(Array.isArray(data.findings) ? data.findings : []);
        if (data.lockedUntilMs) {
          await setPublishLockedUntil(Number(data.lockedUntilMs));
        }
        setWizardError(data.error || t('account.scanCanceled'));
        setWizardStep(5);
        return;
      }

      if (res.status === 423) {
        if (data.lockedUntilMs) {
          await setPublishLockedUntil(Number(data.lockedUntilMs));
        }
        setWizardError(data.error || 'Publishing is locked for 48 hours.');
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload HTML5 package.');
      }

      setUploadedBundle({
        ...data,
        fileName: file.name,
      });
    } catch (err) {
      setWizardError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingBundle(false);
      e.target.value = '';
    }
  };

  const handlePublish = async () => {
    setWizardError('');
    if (isPublishLocked) {
      setWizardError(`Publishing is locked for ${formatCountdown(lockRemainingMs)}.`);
      return;
    }
    if (!uploadedBundle || uploadedBundle.scanStatus !== 'accepted') {
      setWizardError('Upload a verified HTML5 package (.zip or .html) first.');
      setWizardStep(2);
      return;
    }

    const effectiveDevName =
      developerName.trim() ||
      publicProfile?.studioName ||
      publicProfile?.displayName ||
      user?.displayName ||
      'Indie Studio';

    const parsed = designSchema.safeParse({
      title,
      developerName: effectiveDevName,
      version,
      iconCode: iconCode || title.slice(0, 2).toUpperCase(),
    });

    if (!parsed.success) {
      setWizardError(parsed.error.issues[0]?.message || 'Check your game design details.');
      setWizardStep(1);
      return;
    }

    const priceNum = Number(priceUsd);
    const priceCents = Number.isFinite(priceNum) && priceNum > 0 ? Math.round(priceNum * 100) : 0;

    setPublishing(true);
    try {
      const created = await publishGame({
        title: parsed.data.title,
        shortDescription: shortDescription.trim(),
        description: description.trim(),
        genre,
        tags: tagsInput.split(','),
        developerName: parsed.data.developerName,
        coverUrl,
        logoUrl: logoUrl.trim() || undefined,
        trailerUrl: trailerUrl.trim() || undefined,
        iconCode: parsed.data.iconCode,
        bundleId: uploadedBundle.bundleId,
        entryUrl: uploadedBundle.entryUrl,
        archiveKey: uploadedBundle.archiveKey,
        fileCount: uploadedBundle.fileCount,
        totalBytes: uploadedBundle.totalBytes,
        version: parsed.data.version,
        priceCents,
        visibility,
      });
      navigate(`/game/${created.slug}`);
    } catch (err) {
      setWizardError(err instanceof Error ? err.message : 'Failed to publish game.');
    } finally {
      setPublishing(false);
    }
  };

  const handleUpdateGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGame) return;
    setEditSaving(true);
    setEditMsg('');
    try {
      const priceNum = Number(editPriceUsd);
      const priceCents = Number.isFinite(priceNum) && priceNum > 0 ? Math.round(priceNum * 100) : 0;
      await updatePublishedGame(editingGame.id, {
        title: editTitle,
        shortDescription: editShortDesc,
        description: editDesc,
        genre: editGenre,
        tags: editTags.split(','),
        version: editVersion,
        iconCode: editIconCode,
        logoUrl: editLogoUrl,
        trailerUrl: editTrailerUrl,
        coverUrl: editCoverUrl,
        priceCents,
        visibility: editVisibility,
      });
      setEditMsg('Game changes saved.');
      setEditingGame(null);
    } catch (err) {
      setEditMsg(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleReuploadPackageForEdit = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingGame) return;
    setEditMsg('');
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Sign in required.');
      const formData = new FormData();
      formData.append('bundle', file);
      const res = await fetch('/api/games/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (res.status === 422 || res.status === 423) {
        if (data.lockedUntilMs) await setPublishLockedUntil(Number(data.lockedUntilMs));
        setEditMsg(data.error || 'Security scan rejected package. 48h lock active.');
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Package upload failed.');

      await updatePublishedGame(editingGame.id, {
        bundleId: data.bundleId,
        entryUrl: data.entryUrl,
        archiveKey: data.archiveKey,
        fileCount: data.fileCount,
        totalBytes: data.totalBytes,
      });
      setEditMsg('Updated game package uploaded and verified!');
    } catch (err) {
      setEditMsg(err instanceof Error ? err.message : 'Package upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header & Tabs */}
      <div className="space-y-5 border-b border-[var(--p-border)] pb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-[var(--p-text)]">{t('account.title')}</h1>
            <p className="text-sm text-[var(--p-muted)] mt-1">{t('account.subtitle')}</p>
          </div>
          {user && (
            <button
              type="button"
              onClick={() => void signOut()}
              className="px-4 py-2 rounded-lg bg-[var(--p-surface)] border border-[var(--p-border)] hover:border-[var(--p-accent)] text-xs font-medium text-[var(--p-text)] self-start sm:self-auto"
            >
              {t('nav.signOut')}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['profile', t('account.tabProfile'), UserIcon],
              ['appearance', t('account.tabAppearance'), Palette],
              ['add', t('account.tabAddGame'), PlusCircle],
              ['edit', t('account.tabEditGames'), Edit3],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors border ${
                activeTab === id
                  ? 'bg-[var(--p-accent)] text-[var(--p-accent-fg)] border-transparent'
                  : 'bg-[var(--p-surface)] text-[var(--p-muted)] hover:text-[var(--p-text)] border-[var(--p-border)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: PROFILE & SETTINGS */}
      {activeTab === 'profile' && (
        <div className="max-w-3xl">
          {!user ? (
            <div className="p-10 rounded-2xl bg-[var(--p-surface)] border border-[var(--p-border)] text-center space-y-4">
              <h2 className="text-xl font-bold text-[var(--p-text)]">{t('account.tabProfile')}</h2>
              <p className="text-sm text-[var(--p-muted)]">
                Sign in with Google to manage your Porster profile, publish HTML5 games, and sync themes across devices.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-6 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-sm font-semibold text-[var(--p-accent-fg)]"
              >
                {t('nav.signIn')}
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSaveProfile}
              className="bg-[var(--p-surface)] border border-[var(--p-border)] rounded-2xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--p-border)]">
                <div className="text-xs text-[var(--p-muted)]">{privateInfo?.email || user.email}</div>
                {user.emailVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#22C55E]">
                    <ShieldCheck className="w-4 h-4" />
                    Verified account
                  </span>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[var(--p-muted)] mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={64}
                    className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--p-muted)] mb-1">Public Handle</label>
                  <input
                    type="text"
                    required
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    maxLength={40}
                    className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm font-mono text-[var(--p-text)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[var(--p-muted)] mb-1">Bio</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={400}
                  className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] p-3 text-sm text-[var(--p-text)]"
                />
              </div>

              <div className="pt-2 border-t border-[var(--p-border)] space-y-3">
                <label className="flex items-center gap-2.5 text-sm text-[var(--p-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDeveloper}
                    onChange={(e) => setIsDeveloper(e.target.checked)}
                    className="rounded accent-[var(--p-accent)]"
                  />
                  <span>Enable public Developer Studio profile</span>
                </label>

                {isDeveloper && (
                  <div>
                    <label className="block text-xs text-[var(--p-muted)] mb-1">Studio Name</label>
                    <input
                      type="text"
                      value={studioName}
                      onChange={(e) => setStudioName(e.target.value)}
                      maxLength={80}
                      placeholder="Northstar Interactive"
                      className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                    />
                  </div>
                )}
              </div>

              {profileNotice && <p className="text-xs text-[#22C55E]">{profileNotice}</p>}

              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] disabled:opacity-50 text-xs font-semibold text-[var(--p-accent-fg)] transition-colors"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: THEMES (White, Black, Beige, Blue) & 144 LANGUAGES */}
      {activeTab === 'appearance' && (
        <div className="space-y-10">
          {/* 4 Themes */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-[var(--p-text)] flex items-center gap-2">
              <Palette className="w-5 h-5 text-[var(--p-accent)]" />
              <span>{t('account.themeTitle')}</span>
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {THEME_OPTIONS.map((opt) => {
                const selected = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void setThemePreference(opt.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition-all ${
                      selected
                        ? 'border-[var(--p-accent)] bg-[var(--p-surface)] shadow-md'
                        : 'border-[var(--p-border)] bg-[var(--p-surface)] hover:border-[var(--p-accent)]'
                    }`}
                  >
                    <div
                      className="h-20 rounded-xl border border-black/10 p-3 flex flex-col justify-between mb-3"
                      style={{ backgroundColor: opt.canvasHex, color: opt.textHex }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="inline-block w-10 h-2.5 rounded-sm"
                          style={{ backgroundColor: opt.surfaceHex }}
                        />
                        <span
                          className="inline-block w-4 h-4 rounded-full"
                          style={{ backgroundColor: opt.accentHex }}
                        />
                      </div>
                      <span className="text-xs font-bold">{t(opt.labelKey)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-semibold text-[var(--p-text)]">
                      <span>{t(opt.labelKey)}</span>
                      {selected && <CheckCircle2 className="w-4 h-4 text-[var(--p-accent)]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 144 Languages */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[var(--p-text)] flex items-center gap-2">
                <Globe className="w-5 h-5 text-[var(--p-accent)]" />
                <span>{t('account.languageTitle')}</span>
              </h2>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-[var(--p-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={langSearch}
                  onChange={(e) => setLangSearch(e.target.value)}
                  placeholder={t('account.languageSearch')}
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--p-surface)] border border-[var(--p-border)] text-xs text-[var(--p-text)] placeholder-[var(--p-muted)] focus:outline-none focus:border-[var(--p-accent)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[480px] overflow-y-auto p-1">
              {filteredLanguages.map((lang) => {
                const selected = i18n.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => void setLanguagePreference(lang.code)}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'bg-[var(--p-accent)] text-[var(--p-accent-fg)] border-transparent'
                        : 'bg-[var(--p-surface)] text-[var(--p-text)] border-[var(--p-border)] hover:border-[var(--p-accent)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{lang.nativeName}</div>
                      <div
                        className={`text-[11px] truncate ${
                          selected ? 'opacity-90' : 'text-[var(--p-muted)]'
                        }`}
                      >
                        {lang.englishName}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded shrink-0 ${
                        selected
                          ? 'bg-black/20'
                          : 'bg-[var(--p-elevated)] text-[var(--p-muted)]'
                      }`}
                    >
                      {lang.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: ADD GAME (5-STEP STUDIO) */}
      {activeTab === 'add' && (
        <div className="space-y-6">
          {!user ? (
            <div className="p-10 rounded-2xl bg-[var(--p-surface)] border border-[var(--p-border)] text-center space-y-4">
              <h2 className="text-xl font-bold text-[var(--p-text)]">{t('account.tabAddGame')}</h2>
              <p className="text-sm text-[var(--p-muted)]">
                Sign in with Google to upload and publish HTML5 games on Porster.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-6 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-sm font-semibold text-[var(--p-accent-fg)]"
              >
                {t('nav.signIn')}
              </button>
            </div>
          ) : (
            <>
              {/* 48h Security Cooldown Banner */}
              {isPublishLocked && (
                <div className="p-5 rounded-2xl bg-[#EF4444]/12 border border-[#EF4444]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="w-6 h-6 text-[#EF4444] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-[#EF4444]">
                        {t('account.publishLockedTitle')}
                      </div>
                      <p className="text-xs text-[var(--p-text)] mt-0.5">
                        A previously uploaded package was flagged by the security check (Canceled). Publishing is disabled for 48 hours.
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/30 font-mono text-sm font-bold text-[#EF4444] shrink-0 tabular-nums">
                    <Clock className="w-4 h-4" />
                    <span>{formatCountdown(lockRemainingMs)}</span>
                  </div>
                </div>
              )}

              {/* 5-Step Progress Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    [1, '1. Design'],
                    [2, '2. Package'],
                    [3, '3. Preview'],
                    [4, '4. Visibility'],
                    [5, '5. Security Check'],
                  ] as const
                ).map(([stepNum, stepLabel]) => (
                  <button
                    key={stepNum}
                    type="button"
                    onClick={() => setWizardStep(stepNum)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold text-left border transition-colors ${
                      wizardStep === stepNum
                        ? 'bg-[var(--p-accent)] text-[var(--p-accent-fg)] border-transparent'
                        : wizardStep > stepNum
                          ? 'bg-[var(--p-elevated)] text-[var(--p-text)] border-[var(--p-accent)]/40'
                          : 'bg-[var(--p-surface)] text-[var(--p-muted)] border-[var(--p-border)]'
                    }`}
                  >
                    {stepLabel}
                  </button>
                ))}
              </div>

              <div className="bg-[var(--p-surface)] border border-[var(--p-border)] rounded-2xl p-6 space-y-6">
                {/* STEP 1: DESIGN (Title, Logo, Trailer & Optional Description) */}
                {wizardStep === 1 && (
                  <div className="space-y-5">
                    <h2 className="text-lg font-bold text-[var(--p-text)]">{t('account.step1Design')}</h2>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-[var(--p-muted)] mb-1">Game Title *</label>
                        <input
                          type="text"
                          value={title}
                          onChange={(e) => {
                            setTitle(e.target.value);
                            if (!iconCode || iconCode === 'GM') {
                              const letters = e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase();
                              if (letters) setIconCode(letters);
                            }
                          }}
                          maxLength={80}
                          placeholder="Nebula Runner"
                          className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-[var(--p-muted)] mb-1">Developer / Studio *</label>
                        <input
                          type="text"
                          value={developerName}
                          onChange={(e) => setDeveloperName(e.target.value)}
                          maxLength={80}
                          placeholder="Your Studio"
                          className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-[var(--p-muted)] mb-1">Category</label>
                        <select
                          value={genre}
                          onChange={(e) => setGenre(e.target.value as GameGenre)}
                          className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                        >
                          {GAME_GENRES.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-xs text-[var(--p-muted)] mb-1">Version</label>
                          <input
                            type="text"
                            value={version}
                            onChange={(e) => setVersion(e.target.value)}
                            maxLength={24}
                            className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm font-mono text-[var(--p-text)]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-[var(--p-muted)] mb-1">Icon Code</label>
                          <input
                            type="text"
                            value={iconCode}
                            onChange={(e) => setIconCode(e.target.value.toUpperCase())}
                            maxLength={4}
                            className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm font-mono text-[var(--p-text)]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-[var(--p-muted)] mb-1">Price (USD)</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={priceUsd}
                            onChange={(e) => setPriceUsd(e.target.value)}
                            className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm font-mono text-[var(--p-text)]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Logo & Trailer */}
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-xl bg-[var(--p-canvas)] border border-[var(--p-border)] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[var(--p-text)]">Logo (optional image)</span>
                          <label className="inline-flex items-center gap-1 text-xs text-[var(--p-accent)] hover:underline cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" />
                            <span>{uploadingMedia === 'logo' ? 'Uploading...' : 'Upload Logo'}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/svg+xml"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void uploadMediaFile(f, 'logo', setLogoUrl);
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                        <input
                          type="text"
                          value={logoUrl}
                          onChange={(e) => setLogoUrl(e.target.value)}
                          placeholder="Or paste logo image URL..."
                          className="w-full rounded-lg bg-[var(--p-surface)] border border-[var(--p-border)] px-3 py-2 text-xs text-[var(--p-text)]"
                        />
                      </div>

                      <div className="p-4 rounded-xl bg-[var(--p-canvas)] border border-[var(--p-border)] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[var(--p-text)]">Trailer (optional video / URL)</span>
                          <label className="inline-flex items-center gap-1 text-xs text-[var(--p-accent)] hover:underline cursor-pointer">
                            <Film className="w-3.5 h-3.5" />
                            <span>{uploadingMedia === 'trailer' ? 'Uploading...' : 'Upload Video'}</span>
                            <input
                              type="file"
                              accept="video/mp4,video/webm"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void uploadMediaFile(f, 'trailer', setTrailerUrl);
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                        <input
                          type="text"
                          value={trailerUrl}
                          onChange={(e) => setTrailerUrl(e.target.value)}
                          placeholder="https://... or upload .mp4 / .webm"
                          className="w-full rounded-lg bg-[var(--p-surface)] border border-[var(--p-border)] px-3 py-2 text-xs text-[var(--p-text)]"
                        />
                      </div>
                    </div>

                    {/* Cover Artwork */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs text-[var(--p-muted)]">Cover Artwork (16:9)</label>
                        <label className="inline-flex items-center gap-1.5 text-xs text-[var(--p-accent)] hover:underline cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>{uploadingMedia === 'cover' ? 'Uploading...' : 'Upload custom cover'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void uploadMediaFile(f, 'cover', setCoverUrl);
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {PRESET_COVERS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCoverUrl(preset)}
                            className={`aspect-video rounded-lg overflow-hidden border-2 transition-colors ${
                              coverUrl === preset
                                ? 'border-[var(--p-accent)]'
                                : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                          >
                            <img src={preset} alt="Cover option" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-[var(--p-muted)] mb-1">Tags (comma-separated)</label>
                      <input
                        type="text"
                        value={tagsInput}
                        onChange={(e) => setTagsInput(e.target.value)}
                        className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                      />
                    </div>

                    {/* Optional Descriptions */}
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-[var(--p-muted)] mb-1">
                          Short Pitch (optional)
                        </label>
                        <input
                          type="text"
                          value={shortDescription}
                          onChange={(e) => setShortDescription(e.target.value)}
                          maxLength={220}
                          placeholder="Optional summary shown on game cards..."
                          className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[var(--p-muted)] mb-1">
                          Description & Controls (optional)
                        </label>
                        <textarea
                          rows={3}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          maxLength={4000}
                          placeholder="Optional gameplay details and controls..."
                          className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] p-3 text-sm text-[var(--p-text)]"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setWizardStep(2)}
                        className="px-5 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)]"
                      >
                        Next: 2. Package →
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 2: PACKAGE */}
                {wizardStep === 2 && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-bold text-[var(--p-text)]">{t('account.step2Package')}</h2>
                      <button
                        type="button"
                        onClick={handleDownloadSample}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)] hover:border-[var(--p-accent)]"
                      >
                        <Download className="w-3.5 h-3.5 text-[var(--p-accent)]" />
                        Download Sample .html
                      </button>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs text-[var(--p-text)] leading-relaxed">
                      {t('account.packageNote')}
                    </div>

                    <label
                      className={`flex flex-col items-center justify-center gap-2 p-8 rounded-xl border-2 border-dashed bg-[var(--p-canvas)] transition-colors ${
                        isPublishLocked
                          ? 'opacity-50 cursor-not-allowed border-[#EF4444]/40'
                          : 'border-[var(--p-border)] hover:border-[var(--p-accent)] cursor-pointer'
                      }`}
                    >
                      <input
                        type="file"
                        accept=".zip,.html,.htm"
                        disabled={isPublishLocked || uploadingBundle}
                        onChange={handleBundleUpload}
                        className="hidden"
                      />
                      {uploadingBundle ? (
                        <span className="text-sm text-[var(--p-muted)]">
                          Extracting &amp; running security virus scan...
                        </span>
                      ) : uploadedBundle ? (
                        <div className="text-center space-y-1.5">
                          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#22C55E]">
                            <CheckCircle2 className="w-4 h-4" />
                            Verified &amp; Extracted: {uploadedBundle.fileName}
                          </div>
                          <div className="text-xs text-[var(--p-muted)] font-mono tabular-nums">
                            {uploadedBundle.fileCount} files · {(uploadedBundle.totalBytes / 1024).toFixed(1)} KB ·{' '}
                            {uploadedBundle.storageMode.toUpperCase()}
                          </div>
                        </div>
                      ) : (
                        <>
                          <FileArchive className="w-8 h-8 text-[var(--p-accent)]" />
                          <span className="text-sm font-semibold text-[var(--p-text)]">
                            Upload .zip archive (with server/asset folders + .html inside) or standalone .html
                          </span>
                        </>
                      )}
                    </label>

                    {uploadedBundle && uploadedBundle.fileList.length > 0 && (
                      <div className="p-4 rounded-xl bg-[var(--p-canvas)] border border-[var(--p-border)] space-y-2">
                        <div className="text-xs font-semibold text-[var(--p-text)]">
                          Extracted Package Contents ({uploadedBundle.fileList.length}):
                        </div>
                        <div className="max-h-36 overflow-y-auto font-mono text-[11px] text-[var(--p-muted)] space-y-1">
                          {uploadedBundle.fileList.map((f) => (
                            <div key={f}>{f}</div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex justify-between">
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="px-4 py-2 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)]"
                      >
                        ← Back
                      </button>
                      <button
                        type="button"
                        onClick={() => setWizardStep(3)}
                        className="px-5 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)]"
                      >
                        Next: 3. Preview →
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3: PREVIEW BEFORE PUBLISHING */}
                {wizardStep === 3 && (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-bold text-[var(--p-text)] flex items-center gap-2">
                        <Eye className="w-5 h-5 text-[var(--p-accent)]" />
                        <span>{t('account.step3Preview')}</span>
                      </h2>
                      {uploadedBundle && (
                        <button
                          type="button"
                          onClick={() => setPreviewReloadKey((k) => k + 1)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)]"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reload Preview
                        </button>
                      )}
                    </div>

                    {/* Store Card Preview + Trailer Preview */}
                    <div className="grid md:grid-cols-2 gap-6 items-start">
                      <div className="rounded-xl bg-[var(--p-canvas)] border border-[var(--p-border)] overflow-hidden">
                        <img src={coverUrl} alt={title || 'Game preview'} className="aspect-video w-full object-cover" />
                        <div className="p-4 flex items-start gap-3">
                          {logoUrl ? (
                            <img src={logoUrl} alt="Logo" className="w-10 h-10 rounded-lg object-cover border border-[var(--p-border)]" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-[var(--p-elevated)] flex items-center justify-center font-bold text-xs text-[var(--p-text)]">
                              {iconCode || 'GM'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[var(--p-text)] truncate">
                              {title || 'Untitled HTML5 Game'}
                            </div>
                            <div className="text-xs text-[var(--p-muted)]">
                              {developerName || 'Studio'} · {genre}
                            </div>
                            {shortDescription && (
                              <p className="text-xs text-[var(--p-muted)] mt-1 line-clamp-2">{shortDescription}</p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl bg-[var(--p-canvas)] border border-[var(--p-border)] p-4 space-y-2">
                        <div className="text-xs font-semibold text-[var(--p-text)]">Trailer Preview</div>
                        {trailerUrl ? (
                          /\.(mp4|webm|ogg)(\?.*)?$/i.test(trailerUrl) || trailerUrl.startsWith('/api/covers/') ? (
                            <video src={trailerUrl} controls className="w-full rounded-lg aspect-video bg-black" />
                          ) : (
                            <a
                              href={trailerUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-[var(--p-accent)] hover:underline break-all"
                            >
                              {trailerUrl}
                            </a>
                          )
                        ) : (
                          <div className="aspect-video rounded-lg bg-[var(--p-elevated)] flex items-center justify-center text-xs text-[var(--p-muted)]">
                            No trailer provided (optional)
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Interactive Playable Game Preview */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[var(--p-text)]">Live HTML5 Playable Preview</div>
                      {uploadedBundle ? (
                        <div className="aspect-video w-full rounded-xl overflow-hidden border border-[var(--p-border)] bg-black">
                          <HtmlGameFrame
                            title={title || 'Preview'}
                            entryUrl={uploadedBundle.entryUrl}
                            bundleId={uploadedBundle.bundleId}
                            fileCount={uploadedBundle.fileCount}
                            reloadKey={previewReloadKey}
                            className="w-full h-full border-0"
                          />
                        </div>
                      ) : (
                        <div className="p-8 rounded-xl bg-[var(--p-canvas)] border border-[var(--p-border)] text-center text-xs text-[var(--p-muted)]">
                          Upload your game package in Step 2 to test it live here before publishing.
                        </div>
                      )}
                    </div>

                    <div className="flex justify-between">
                      <button
                        type="button"
                        onClick={() => setWizardStep(2)}
                        className="px-4 py-2 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)]"
                      >
                        ← Back
                      </button>
                      <button
                        type="button"
                        onClick={() => setWizardStep(4)}
                        className="px-5 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)]"
                      >
                        Next: 4. Visibility →
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 4: VISIBILITY (For Everyone vs Not for Everyone) */}
                {wizardStep === 4 && (
                  <div className="space-y-5">
                    <h2 className="text-lg font-bold text-[var(--p-text)]">{t('account.step4Visibility')}</h2>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <button
                        type="button"
                        onClick={() => setVisibility('public')}
                        className={`p-5 rounded-2xl border-2 text-left space-y-2 transition-colors ${
                          visibility === 'public'
                            ? 'border-[var(--p-accent)] bg-[var(--p-elevated)]'
                            : 'border-[var(--p-border)] bg-[var(--p-canvas)] hover:border-[var(--p-accent)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Globe className="w-5 h-5 text-[var(--p-accent)]" />
                          {visibility === 'public' && <CheckCircle2 className="w-4 h-4 text-[var(--p-accent)]" />}
                        </div>
                        <div className="text-sm font-bold text-[var(--p-text)]">{t('account.forEveryone')}</div>
                        <p className="text-xs text-[var(--p-muted)]">{t('account.forEveryoneDesc')}</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setVisibility('private')}
                        className={`p-5 rounded-2xl border-2 text-left space-y-2 transition-colors ${
                          visibility === 'private'
                            ? 'border-[var(--p-accent)] bg-[var(--p-elevated)]'
                            : 'border-[var(--p-border)] bg-[var(--p-canvas)] hover:border-[var(--p-accent)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Lock className="w-5 h-5 text-[var(--p-accent)]" />
                          {visibility === 'private' && <CheckCircle2 className="w-4 h-4 text-[var(--p-accent)]" />}
                        </div>
                        <div className="text-sm font-bold text-[var(--p-text)]">{t('account.privateOnly')}</div>
                        <p className="text-xs text-[var(--p-muted)]">{t('account.privateOnlyDesc')}</p>
                      </button>
                    </div>

                    <div className="flex justify-between">
                      <button
                        type="button"
                        onClick={() => setWizardStep(3)}
                        className="px-4 py-2 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)]"
                      >
                        ← Back
                      </button>
                      <button
                        type="button"
                        onClick={() => setWizardStep(5)}
                        className="px-5 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-xs font-semibold text-[var(--p-accent-fg)]"
                      >
                        Next: 5. Security Check →
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 5: SECURITY CHECK & PUBLISH (Accepted vs Canceled + 48h lock) */}
                {wizardStep === 5 && (
                  <div className="space-y-5">
                    <h2 className="text-lg font-bold text-[var(--p-text)]">{t('account.step5Security')}</h2>

                    {rejectedFindings.length > 0 || isPublishLocked ? (
                      <div className="p-5 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/40 space-y-3">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#EF4444]">
                          <AlertTriangle className="w-5 h-5" />
                          <span>{t('account.scanCanceled')}</span>
                        </div>
                        {rejectedFindings.length > 0 && (
                          <ul className="space-y-1 text-xs text-[var(--p-text)] font-mono">
                            {rejectedFindings.map((f, i) => (
                              <li key={i}>
                                [{f.severity.toUpperCase()}] {f.file}: {f.reason}
                              </li>
                            ))}
                          </ul>
                        )}
                        {isPublishLocked && (
                          <div className="text-xs font-semibold text-[#EF4444] tabular-nums">
                            Next publish unlocks in: {formatCountdown(lockRemainingMs)}
                          </div>
                        )}
                      </div>
                    ) : uploadedBundle ? (
                      <div className="p-5 rounded-2xl bg-[#22C55E]/10 border border-[#22C55E]/40 space-y-3">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#22C55E]">
                          <ShieldCheck className="w-5 h-5" />
                          <span>{t('account.scanAccepted')}</span>
                        </div>
                        <dl className="grid sm:grid-cols-2 gap-2 text-xs text-[var(--p-text)]">
                          <div>Title: <strong>{title || 'Untitled'}</strong></div>
                          <div>Visibility: <strong>{visibility === 'public' ? t('account.forEveryone') : t('account.privateOnly')}</strong></div>
                          <div>Package files: <strong className="font-mono">{uploadedBundle.fileCount}</strong></div>
                          <div>Size: <strong className="font-mono">{(uploadedBundle.totalBytes / 1024).toFixed(1)} KB</strong></div>
                        </dl>
                      </div>
                    ) : (
                      <div className="p-5 rounded-xl bg-[var(--p-canvas)] border border-[var(--p-border)] text-xs text-[var(--p-muted)]">
                        No package scanned yet. Return to Step 2 and upload your .zip or .html game package.
                      </div>
                    )}

                    {wizardError && <p className="text-xs text-[#EF4444]">{wizardError}</p>}

                    <div className="flex justify-between">
                      <button
                        type="button"
                        onClick={() => setWizardStep(4)}
                        className="px-4 py-2 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)]"
                      >
                        ← Back
                      </button>
                      <button
                        type="button"
                        disabled={publishing || isPublishLocked || !uploadedBundle}
                        onClick={() => void handlePublish()}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] disabled:opacity-50 text-xs font-semibold text-[var(--p-accent-fg)]"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{publishing ? 'Publishing...' : 'Publish to Porster'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {wizardError && wizardStep !== 5 && (
                  <p className="text-xs text-[#EF4444] pt-2">{wizardError}</p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: EDIT GAMES */}
      {activeTab === 'edit' && (
        <div className="space-y-6">
          {!user ? (
            <div className="p-10 rounded-2xl bg-[var(--p-surface)] border border-[var(--p-border)] text-center space-y-4">
              <h2 className="text-xl font-bold text-[var(--p-text)]">{t('account.tabEditGames')}</h2>
              <p className="text-sm text-[var(--p-muted)]">Sign in with Google to edit or manage your uploaded games.</p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-6 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-sm font-semibold text-[var(--p-accent-fg)]"
              >
                {t('nav.signIn')}
              </button>
            </div>
          ) : (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-3">
                <h2 className="text-base font-bold text-[var(--p-text)]">Your Published &amp; Private Games ({myGames.length})</h2>
                {myGames.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[var(--p-surface)] border border-[var(--p-border)] text-xs text-[var(--p-muted)] space-y-3">
                    <p>You have not uploaded any games yet.</p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('add')}
                      className="px-4 py-2 rounded-lg bg-[var(--p-accent)] text-xs font-semibold text-[var(--p-accent-fg)]"
                    >
                      {t('account.tabAddGame')}
                    </button>
                  </div>
                ) : (
                  myGames.map((g) => (
                    <div
                      key={g.id}
                      className={`p-4 rounded-xl bg-[var(--p-surface)] border flex items-center gap-3 ${
                        editingGame?.id === g.id ? 'border-[var(--p-accent)]' : 'border-[var(--p-border)]'
                      }`}
                    >
                      <img
                        src={g.coverUrl}
                        alt={g.title}
                        className="w-20 h-12 rounded-lg object-cover bg-[var(--p-elevated)] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Link
                            to={`/game/${g.slug}`}
                            className="text-sm font-semibold text-[var(--p-text)] hover:text-[var(--p-accent)] truncate"
                          >
                            {g.title}
                          </Link>
                          {g.visibility === 'private' && (
                            <Lock className="w-3 h-3 text-[var(--p-muted)] shrink-0" />
                          )}
                        </div>
                        <div className="text-xs text-[var(--p-muted)] tabular-nums">
                          v{g.version} · {g.visibility} · {g.playCount} plays
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => beginEdit(g)}
                          aria-label={`Edit ${g.title}`}
                          className="w-8 h-8 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] hover:border-[var(--p-accent)] text-[var(--p-text)] flex items-center justify-center"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <Link
                          to={`/game/${g.slug}`}
                          aria-label={`Play ${g.title}`}
                          className="w-8 h-8 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] hover:border-[var(--p-accent)] text-[var(--p-text)] flex items-center justify-center"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingGame?.id === g.id) setEditingGame(null);
                            void deletePublishedGame(g.id);
                          }}
                          aria-label={`Delete ${g.title}`}
                          className="w-8 h-8 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] hover:bg-[#EF4444] hover:text-white text-[var(--p-muted)] flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="lg:col-span-7">
                {editingGame ? (
                  <form
                    onSubmit={handleUpdateGame}
                    className="p-6 rounded-2xl bg-[var(--p-surface)] border border-[var(--p-border)] space-y-4"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-[var(--p-border)]">
                      <h3 className="text-base font-bold text-[var(--p-text)]">
                        Editing: {editingGame.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setEditingGame(null)}
                        className="text-xs text-[var(--p-muted)] hover:text-[var(--p-text)]"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-[var(--p-muted)] mb-1">Title</label>
                        <input
                          type="text"
                          required
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[var(--p-muted)] mb-1">Visibility</label>
                        <select
                          value={editVisibility}
                          onChange={(e) => setEditVisibility(e.target.value as GameVisibility)}
                          className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                        >
                          <option value="public">{t('account.forEveryone')}</option>
                          <option value="private">{t('account.privateOnly')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-[var(--p-muted)] mb-1">Category</label>
                        <select
                          value={editGenre}
                          onChange={(e) => setEditGenre(e.target.value as GameGenre)}
                          className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                        >
                          {GAME_GENRES.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-xs text-[var(--p-muted)] mb-1">Version</label>
                          <input
                            type="text"
                            value={editVersion}
                            onChange={(e) => setEditVersion(e.target.value)}
                            className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-2.5 py-2 text-xs font-mono text-[var(--p-text)]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-[var(--p-muted)] mb-1">Icon</label>
                          <input
                            type="text"
                            value={editIconCode}
                            onChange={(e) => setEditIconCode(e.target.value.toUpperCase())}
                            maxLength={4}
                            className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-2.5 py-2 text-xs font-mono text-[var(--p-text)]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-[var(--p-muted)] mb-1">Price $</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={editPriceUsd}
                            onChange={(e) => setEditPriceUsd(e.target.value)}
                            className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-2.5 py-2 text-xs font-mono text-[var(--p-text)]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-[var(--p-muted)] mb-1">Logo URL</label>
                        <input
                          type="text"
                          value={editLogoUrl}
                          onChange={(e) => setEditLogoUrl(e.target.value)}
                          className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-xs text-[var(--p-text)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[var(--p-muted)] mb-1">Trailer URL</label>
                        <input
                          type="text"
                          value={editTrailerUrl}
                          onChange={(e) => setEditTrailerUrl(e.target.value)}
                          className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-xs text-[var(--p-text)]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-[var(--p-muted)] mb-1">Tags</label>
                      <input
                        type="text"
                        value={editTags}
                        onChange={(e) => setEditTags(e.target.value)}
                        className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-[var(--p-muted)] mb-1">Short Pitch (optional)</label>
                      <input
                        type="text"
                        value={editShortDesc}
                        onChange={(e) => setEditShortDesc(e.target.value)}
                        className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] px-3 py-2 text-sm text-[var(--p-text)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-[var(--p-muted)] mb-1">Description (optional)</label>
                      <textarea
                        rows={3}
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="w-full rounded-lg bg-[var(--p-canvas)] border border-[var(--p-border)] p-3 text-sm text-[var(--p-text)]"
                      />
                    </div>

                    <div className="pt-2 border-t border-[var(--p-border)] flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--p-elevated)] border border-[var(--p-border)] text-xs font-medium text-[var(--p-text)] cursor-pointer hover:border-[var(--p-accent)]">
                        <FileArchive className="w-3.5 h-3.5 text-[var(--p-accent)]" />
                        <span>Replace .zip / .html Package</span>
                        <input
                          type="file"
                          accept=".zip,.html,.htm"
                          disabled={isPublishLocked}
                          onChange={handleReuploadPackageForEdit}
                          className="hidden"
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={editSaving}
                        className="px-5 py-2.5 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] disabled:opacity-50 text-xs font-semibold text-[var(--p-accent-fg)]"
                      >
                        {editSaving ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="p-10 rounded-2xl bg-[var(--p-surface)] border border-[var(--p-border)] text-center text-xs text-[var(--p-muted)]">
                    Select any game from the list on the left to edit its design, trailer, visibility, or HTML5 package.
                  </div>
                )}
                {editMsg && <p className="text-xs text-[#22C55E] mt-3">{editMsg}</p>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
