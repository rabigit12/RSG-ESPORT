import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDownloadCount } from '../types/catalog';
import { GameIcon, ResilientImage } from '../components/GameArtwork';
import { GameCard } from '../components/GameCard';

interface GameDetailsPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export const GameDetailsPage: React.FC<GameDetailsPageProps> = ({ slug, onNavigate }) => {
  const { games, publishedGames, isAdmin, loadingCatalog, triggerApkDownload } = useStore();

  const [downloading, setDownloading] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const game = useMemo(() => {
    const pool = isAdmin ? games : publishedGames;
    return pool.find((g) => g.slug === slug || g.id === slug);
  }, [games, isAdmin, publishedGames, slug]);

  const gallery = useMemo(() => {
    if (!game) return [];
    const list = game.screenshots.length > 0 ? game.screenshots : game.bannerUrl ? [game.bannerUrl] : [];
    return Array.from(new Set(list.filter(Boolean)));
  }, [game]);

  const related = useMemo(() => {
    if (!game) return [];
    return publishedGames
      .filter((g) => g.id !== game.id && (g.categoryId === game.categoryId || g.type === game.type))
      .sort((a, b) => Number(b.categoryId === game.categoryId) - Number(a.categoryId === game.categoryId))
      .slice(0, 3);
  }, [game, publishedGames]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') setLightboxIdx((i) => (i === null ? null : (i + 1) % gallery.length));
      if (e.key === 'ArrowLeft')
        setLightboxIdx((i) => (i === null ? null : (i - 1 + gallery.length) % gallery.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gallery.length, lightboxIdx]);

  if (loadingCatalog && !game) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <div className="h-80 rounded-2xl bg-slate-900/70 border border-slate-800 animate-pulse" />
        <div className="h-48 rounded-xl bg-slate-900/70 border border-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!game) {
    return (
      <div className="relative z-10 max-w-2xl mx-auto px-4 py-28 text-center space-y-5">
        <p className="text-xs font-mono text-cyan-300">Release Not Found</p>
        <h1 className="text-4xl font-extrabold text-white uppercase">Package Unavailable</h1>
        <p className="text-sm text-slate-400">
          The game or Android app you requested may have been unpublished or moved.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/games')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg rsg-btn-primary text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Browse All Games
        </button>
      </div>
    );
  }

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await triggerApkDownload(game);
    } finally {
      window.setTimeout(() => setDownloading(false), 600);
    }
  };

  const handleCopyHash = async () => {
    if (!game.sha256) return;
    try {
      await navigator.clipboard.writeText(game.sha256);
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 2000);
    } catch {
      // clipboard blocked in restricted iframe
    }
  };

  const listRoute = game.type === 'app' ? '/apps' : '/games';

  return (
    <div className="relative z-10">
      {/* Large Cinematic Game Banner */}
      <div className="relative border-b border-slate-800/80 overflow-hidden bg-[#060913]">
        <div className="aspect-[16/9] sm:aspect-[21/8] max-h-[460px] w-full relative">
          <ResilientImage
            src={game.bannerUrl}
            alt={`${game.name} banner artwork`}
            accentTone={game.accentTone}
            fallbackTitle={game.name}
            priority
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#05070E] via-[#05070E]/60 to-[#05070E]/30" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-28 sm:-mt-32 relative z-10 pb-10">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-5 text-xs text-slate-300/80 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="hover:text-cyan-300 transition-colors"
            >
              Home
            </button>
            <span className="text-slate-600">/</span>
            <button
              type="button"
              onClick={() => onNavigate(listRoute)}
              className="hover:text-cyan-300 transition-colors"
            >
              {game.type === 'app' ? 'Android Apps' : 'Games'}
            </button>
            <span className="text-slate-600">/</span>
            <span className="text-slate-200 truncate">{game.name}</span>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="flex items-start sm:items-end gap-5">
              <GameIcon
                name={game.name}
                category={game.categoryName}
                type={game.type}
                iconUrl={game.iconUrl}
                accentTone={game.accentTone}
                size="xl"
              />
              <div className="space-y-2 min-w-0">
                <p className="text-xs font-mono tabular-nums text-cyan-300">
                  {game.categoryName}
                  <span className="mx-2 text-slate-600">·</span>
                  <span>{game.developer}</span>
                  {!game.published && (
                    <>
                      <span className="mx-2 text-slate-600">·</span>
                      <span className="text-amber-300">Draft (Unpublished)</span>
                    </>
                  )}
                </p>
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-wide text-white uppercase leading-[0.98]">
                  {game.name}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 font-mono tabular-nums">
                  v{game.version} · {game.fileSizeLabel} · {formatDownloadCount(game.downloadCount)} downloads · {game.rating.toFixed(1)} / 5.0
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={downloading}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl rsg-btn-primary text-sm font-bold tracking-[0.06em] uppercase whitespace-nowrap disabled:opacity-70"
              >
                <Download className="w-4 h-4" />
                {downloading ? 'Preparing APK...' : `Download APK (${game.fileSizeLabel})`}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
          {/* Left 2 Columns: Gallery, Description, Features */}
          <div className="lg:col-span-2 space-y-12">
            {/* Screenshots Gallery */}
            {gallery.length > 0 && (
              <section aria-labelledby="screenshots-heading" className="space-y-4">
                <h2
                  id="screenshots-heading"
                  className="text-2xl sm:text-3xl font-bold tracking-wide text-white uppercase"
                >
                  Screenshots Gallery
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {gallery.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="group relative aspect-[16/9] rounded-xl overflow-hidden border border-slate-800 hover:border-cyan-400/50 bg-[#0A1022] transition-colors"
                    >
                      <ResilientImage
                        src={src}
                        alt={`${game.name} screenshot ${idx + 1}`}
                        accentTone={game.accentTone}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Full Game Description */}
            <section aria-labelledby="description-heading" className="space-y-4">
              <h2
                id="description-heading"
                className="text-2xl sm:text-3xl font-bold tracking-wide text-white uppercase"
              >
                About {game.name}
              </h2>
              <div className="space-y-4 text-[15px] sm:text-base text-slate-300 leading-relaxed max-w-[70ch]">
                {game.fullDescription.split(/\n+/).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </section>

            {/* Key Features */}
            {game.features.length > 0 && (
              <section aria-labelledby="features-heading" className="space-y-4">
                <h2
                  id="features-heading"
                  className="text-2xl sm:text-3xl font-bold tracking-wide text-white uppercase"
                >
                  Key Features
                </h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {game.features.map((feat, i) => (
                    <li
                      key={i}
                      className="rsg-surface rounded-lg px-4 py-3.5 text-sm text-slate-200 flex items-start gap-3"
                    >
                      <span className="font-mono text-xs text-cyan-300 tabular-nums pt-0.5 shrink-0">
                        0{i + 1}
                      </span>
                      <span className="leading-snug">{feat}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* Right Column: Android Requirements & Version Details */}
          <aside className="rsg-surface rounded-xl p-6 space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold tracking-wide text-white uppercase">
                APK & Requirements
              </h2>
              <p className="text-xs text-slate-400">
                Package details and Android compatibility
              </p>
            </div>

            <dl className="divide-y divide-slate-800/80 text-sm">
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Version</dt>
                <dd className="font-mono tabular-nums text-white font-medium">v{game.version}</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-slate-400">APK File Size</dt>
                <dd className="font-mono tabular-nums text-white">{game.fileSizeLabel}</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Android Required</dt>
                <dd className="font-mono text-white">{game.androidRequirement}</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Architecture</dt>
                <dd className="font-mono text-slate-200 text-xs">{game.architecture}</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Release Date</dt>
                <dd className="font-mono tabular-nums text-slate-200">{game.releaseDate}</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Downloads</dt>
                <dd className="font-mono tabular-nums text-cyan-300 font-semibold">
                  {game.downloadCount.toLocaleString('en-US')}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Category</dt>
                <dd className="text-slate-200">{game.categoryName}</dd>
              </div>
              <div className="py-3 space-y-1">
                <dt className="text-slate-400 text-xs">Package Name</dt>
                <dd className="font-mono text-xs text-slate-300 break-all">{game.packageName}</dd>
              </div>
              {game.sha256 && (
                <div className="py-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400 text-xs">SHA-256 Checksum</dt>
                    <button
                      type="button"
                      onClick={() => void handleCopyHash()}
                      className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200"
                    >
                      {copiedHash ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedHash ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <dd className="font-mono text-[11px] text-slate-400 break-all leading-relaxed">
                    {game.sha256}
                  </dd>
                </div>
              )}
            </dl>

            <div className="pt-2 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  APK signature checked via ZIP archive validation prior to hosting. Served from protected storage.
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={downloading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg rsg-btn-primary text-xs font-bold tracking-wider uppercase"
              >
                <Download className="w-4 h-4" />
                {downloading ? 'Starting Download...' : 'Download APK Now'}
              </button>
            </div>
          </aside>
        </div>

        {/* Related Releases */}
        {related.length > 0 && (
          <section aria-labelledby="related-heading" className="pt-8 border-t border-slate-800/80 space-y-6">
            <h2
              id="related-heading"
              className="text-2xl sm:text-3xl font-bold tracking-wide text-white uppercase"
            >
              More Like This
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((item) => (
                <GameCard
                  key={item.id}
                  game={item}
                  onNavigate={onNavigate}
                  onDownload={(g) => void triggerApkDownload(g)}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Screenshots Lightbox */}
      {lightboxIdx !== null && gallery[lightboxIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Screenshot preview"
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            className="absolute top-5 right-5 w-11 h-11 rounded-lg bg-slate-900/90 border border-slate-700 text-white inline-flex items-center justify-center hover:border-cyan-400"
            aria-label="Close preview"
          >
            <X className="w-5 h-5" />
          </button>

          {gallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((lightboxIdx - 1 + gallery.length) % gallery.length);
                }}
                className="absolute left-4 sm:left-8 w-11 h-11 rounded-lg bg-slate-900/90 border border-slate-700 text-white inline-flex items-center justify-center hover:border-cyan-400"
                aria-label="Previous screenshot"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((lightboxIdx + 1) % gallery.length);
                }}
                className="absolute right-4 sm:right-8 w-11 h-11 rounded-lg bg-slate-900/90 border border-slate-700 text-white inline-flex items-center justify-center hover:border-cyan-400"
                aria-label="Next screenshot"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div
            className="max-w-5xl w-full aspect-[16/9] rounded-xl overflow-hidden border border-slate-700/80 bg-[#05070E]"
            onClick={(e) => e.stopPropagation()}
          >
            <ResilientImage
              src={gallery[lightboxIdx]}
              alt={`${game.name} fullscreen screenshot ${lightboxIdx + 1}`}
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
