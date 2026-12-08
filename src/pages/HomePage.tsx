import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
} from 'lucide-react';
import { GENERATED_ASSETS } from '../data/defaultCatalog';
import { useStore } from '../context/StoreContext';
import { formatDownloadCount, type GameRecord } from '../types/catalog';
import { GameCard } from '../components/GameCard';
import { GameIcon, ResilientImage } from '../components/GameArtwork';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const {
    publishedGames,
    categories,
    activeBanners,
    settings,
    loadingCatalog,
    triggerApkDownload,
  } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [bannerIndex, setBannerIndex] = useState(0);

  // Auto-advance featured banner gently when multiple active banners exist
  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % activeBanners.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [activeBanners.length]);

  const currentBanner = activeBanners[bannerIndex % Math.max(1, activeBanners.length)];
  const currentBannerGame = useMemo(
    () =>
      publishedGames.find(
        (g) => g.id === currentBanner?.gameId || g.slug === currentBanner?.gameSlug,
      ),
    [currentBanner, publishedGames],
  );

  const quickMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return publishedGames
      .filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          g.categoryName.toLowerCase().includes(q) ||
          g.shortDescription.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [publishedGames, searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchFocused(false);
    onNavigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
  };

  const gamesOnly = useMemo(
    () => publishedGames.filter((g) => g.type === 'game'),
    [publishedGames],
  );
  const appsOnly = useMemo(
    () => publishedGames.filter((g) => g.type === 'app'),
    [publishedGames],
  );

  const totalDownloads = useMemo(
    () => publishedGames.reduce((sum, g) => sum + g.downloadCount, 0),
    [publishedGames],
  );

  const popularGames = useMemo(
    () =>
      [...gamesOnly]
        .sort((a, b) => Number(b.trending) - Number(a.trending) || b.downloadCount - a.downloadCount)
        .slice(0, 4),
    [gamesOnly],
  );

  const latestUploads = useMemo(
    () =>
      [...publishedGames]
        .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
        .slice(0, 6),
    [publishedGames],
  );

  const mostDownloaded = useMemo(
    () => [...publishedGames].sort((a, b) => b.downloadCount - a.downloadCount).slice(0, 5),
    [publishedGames],
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const g of publishedGames) {
      map[g.categoryId] = (map[g.categoryId] || 0) + 1;
    }
    return map;
  }, [publishedGames]);

  const handleBannerDownload = (game?: GameRecord) => {
    if (game) void triggerApkDownload(game);
  };

  return (
    <div className="relative z-10">
      {/* Announcement strip (only renders if admin sets one) */}
      {settings.announcement && (
        <div className="bg-cyan-500/10 border-b border-cyan-500/20 px-4 py-2 text-center text-xs text-cyan-200">
          {settings.announcement}
        </div>
      )}

      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-800/80">
        <div className="absolute inset-0 z-0">
          <ResilientImage
            src={GENERATED_ASSETS.heroArena}
            alt="RSG ESPORT futuristic gaming arena stage"
            priority
            className="w-full h-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#05070E] via-[#05070E]/82 to-[#05070E]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#05070E] via-transparent to-[#05070E]/40" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16 lg:pt-28 lg:pb-24">
          <div className="max-w-3xl space-y-6">
            <p className="text-xs sm:text-sm font-mono tracking-[0.22em] text-cyan-300 uppercase">
              {settings.tagline || 'YOUR GAMES. YOUR WORLD.'}
            </p>

            <h1 className="text-5xl sm:text-6xl lg:text-[4.5rem] font-extrabold tracking-tight leading-[0.96] uppercase text-white">
              <span className="rsg-gradient-text">
                {settings.heroTitle || 'ENTER THE WORLD OF GAMING'}
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
              {settings.heroSubtitle ||
                'Discover, Download and Play Your Favourite Android Games.'}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/games')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg rsg-btn-primary text-sm font-bold tracking-[0.06em] uppercase whitespace-nowrap"
              >
                Explore Games
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/latest')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-slate-600/80 bg-[#0A1022]/80 hover:border-cyan-400/60 hover:text-white text-slate-100 text-sm font-semibold tracking-[0.06em] uppercase backdrop-blur-md transition-colors whitespace-nowrap"
              >
                Latest Releases
              </button>
            </div>

            {/* Integrated Command Search Bar */}
            <div className="pt-4 max-w-xl relative">
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center rsg-glass rounded-xl p-1.5 focus-within:border-cyan-400/60 transition-colors"
              >
                <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  placeholder="Search Android games, apps, or categories..."
                  aria-label="Search Android games and apps"
                  className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none min-w-0"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-cyan-500/20 hover:text-cyan-200 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Search
                </button>
              </form>

              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 mt-2 rounded-xl bg-[#0B1124] border border-slate-700/80 shadow-2xl overflow-hidden z-30">
                  {quickMatches.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-slate-400">
                      No matching games found for &ldquo;{searchQuery}&rdquo;.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-800/80">
                      {quickMatches.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onMouseDown={() => onNavigate(`/game/${item.slug}`)}
                            className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-800/60 transition-colors"
                          >
                            <GameIcon
                              name={item.name}
                              category={item.categoryName}
                              type={item.type}
                              iconUrl={item.iconUrl}
                              accentTone={item.accentTone}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-white truncate">{item.name}</p>
                              <p className="text-xs text-slate-400 font-mono tabular-nums truncate">
                                {item.categoryName} · v{item.version} · {item.fileSizeLabel}
                              </p>
                            </div>
                            <ArrowUpRight className="w-4 h-4 text-cyan-400 shrink-0" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 4-column quantified catalog strip below hero focal block */}
          <div className="mt-14 pt-8 border-t border-slate-800/80 grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-white">
                {gamesOnly.length}
              </p>
              <p className="text-xs text-slate-400 mt-1">Android Games</p>
            </div>
            <div>
              <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-white">
                {appsOnly.length}
              </p>
              <p className="text-xs text-slate-400 mt-1">Gaming Apps & Tools</p>
            </div>
            <div>
              <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-cyan-300">
                {formatDownloadCount(totalDownloads)}
              </p>
              <p className="text-xs text-slate-400 mt-1">Total APK Downloads</p>
            </div>
            <div>
              <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-white">
                {categories.length}
              </p>
              <p className="text-xs text-slate-400 mt-1">Curated Categories</p>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-24 pt-16">
        {/* FEATURED GAME BANNER */}
        {currentBanner && (
          <section aria-labelledby="featured-heading">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-medium text-cyan-300">Spotlight Release</p>
                <h2
                  id="featured-heading"
                  className="text-3xl sm:text-4xl font-bold tracking-wide text-white uppercase mt-1"
                >
                  Featured Banner
                </h2>
              </div>
              {activeBanners.length > 1 && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setBannerIndex((i) => (i - 1 + activeBanners.length) % activeBanners.length)
                    }
                    className="w-10 h-10 rounded-lg border border-slate-700/80 bg-[#0B1124] hover:border-cyan-400/50 text-slate-200 inline-flex items-center justify-center transition-colors"
                    aria-label="Previous featured banner"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono tabular-nums text-slate-400 px-1">
                    {(bannerIndex % activeBanners.length) + 1} / {activeBanners.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBannerIndex((i) => (i + 1) % activeBanners.length)}
                    className="w-10 h-10 rounded-lg border border-slate-700/80 bg-[#0B1124] hover:border-cyan-400/50 text-slate-200 inline-flex items-center justify-center transition-colors"
                    aria-label="Next featured banner"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#0A1022] aspect-[16/9] md:aspect-[21/9]">
              <ResilientImage
                src={currentBanner.imageUrl}
                alt={currentBanner.title}
                fallbackTitle={currentBanner.title}
                className="w-full h-full object-cover object-center transition-opacity duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#05070E] via-[#05070E]/55 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#05070E]/90 via-[#05070E]/45 to-transparent" />

              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="max-w-2xl space-y-2.5">
                  {currentBannerGame && (
                    <p className="text-xs font-mono tabular-nums text-cyan-300">
                      {currentBannerGame.categoryName} · v{currentBannerGame.version} ·{' '}
                      {currentBannerGame.fileSizeLabel} ·{' '}
                      {formatDownloadCount(currentBannerGame.downloadCount)} downloads
                    </p>
                  )}
                  <h3 className="text-3xl sm:text-5xl font-extrabold tracking-wide text-white uppercase leading-none">
                    {currentBanner.title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-xl">
                    {currentBanner.subtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {currentBannerGame && (
                    <button
                      type="button"
                      onClick={() => handleBannerDownload(currentBannerGame)}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg rsg-btn-primary text-xs font-bold tracking-wider uppercase whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" />
                      Download APK
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate(`/game/${currentBanner.gameSlug}`)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-500/60 bg-[#05070E]/75 hover:border-cyan-300 text-white text-xs font-semibold tracking-wider uppercase backdrop-blur-md transition-colors whitespace-nowrap"
                  >
                    {currentBanner.ctaLabel || 'View Details'}
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* POPULAR GAMES */}
        <section aria-labelledby="popular-heading">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-violet-300">Competitive Favorites</p>
              <h2
                id="popular-heading"
                className="text-3xl sm:text-4xl font-bold tracking-wide text-white uppercase mt-1"
              >
                Popular Games
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/trending')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0"
            >
              View Trending
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {loadingCatalog ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="h-96 rounded-xl bg-slate-900/70 border border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {popularGames.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  variant="featured"
                  onNavigate={onNavigate}
                  onDownload={(g) => void triggerApkDownload(g)}
                />
              ))}
            </div>
          )}
        </section>

        {/* LATEST UPLOADS */}
        <section aria-labelledby="latest-heading">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-cyan-300">Freshly Verified Builds</p>
              <h2
                id="latest-heading"
                className="text-3xl sm:text-4xl font-bold tracking-wide text-white uppercase mt-1"
              >
                Latest Uploads
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/latest')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0"
            >
              All Releases
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {latestUploads.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                onNavigate={onNavigate}
                onDownload={(g) => void triggerApkDownload(g)}
              />
            ))}
          </div>
        </section>

        {/* MOST DOWNLOADED GAMES (Esports Ranked List) */}
        <section aria-labelledby="most-downloaded-heading">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-blue-300">Top Community Picks</p>
              <h2
                id="most-downloaded-heading"
                className="text-3xl sm:text-4xl font-bold tracking-wide text-white uppercase mt-1"
              >
                Most Downloaded Games
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/games?sort=downloads')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0"
            >
              Full Leaderboard
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="rsg-surface rounded-xl overflow-hidden divide-y divide-slate-800/80">
            {mostDownloaded.map((game, index) => (
              <div
                key={game.id}
                className="p-4 sm:px-6 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-800/35 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span
                    className={`w-8 text-2xl font-display-face font-extrabold tabular-nums shrink-0 ${
                      index === 0
                        ? 'text-cyan-300'
                        : index === 1
                          ? 'text-blue-300'
                          : index === 2
                            ? 'text-violet-300'
                            : 'text-slate-500'
                    }`}
                  >
                    0{index + 1}
                  </span>
                  <GameIcon
                    name={game.name}
                    category={game.categoryName}
                    type={game.type}
                    iconUrl={game.iconUrl}
                    accentTone={game.accentTone}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/game/${game.slug}`)}
                      className="text-base font-bold text-white hover:text-cyan-300 transition-colors truncate block max-w-full text-left"
                    >
                      {game.name}
                    </button>
                    <p className="text-xs text-slate-400 font-mono tabular-nums truncate mt-0.5">
                      {game.categoryName} · v{game.version} · {game.fileSizeLabel} · {game.releaseDate}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5 pl-12 sm:pl-0 shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="text-sm font-mono font-semibold tabular-nums text-white">
                      {game.downloadCount.toLocaleString('en-US')}
                    </p>
                    <p className="text-[11px] text-slate-500">downloads</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void triggerApkDownload(game)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg rsg-btn-primary text-xs font-semibold whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/game/${game.slug}`)}
                      className="px-3 py-2 rounded-lg border border-slate-700/80 hover:border-cyan-400/50 text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap"
                    >
                      Details
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* GAME CATEGORIES */}
        <section aria-labelledby="categories-heading">
          <div className="mb-8">
            <p className="text-xs font-medium text-cyan-300">Browse by Genre</p>
            <h2
              id="categories-heading"
              className="text-3xl sm:text-4xl font-bold tracking-wide text-white uppercase mt-1"
            >
              Game Categories
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat, idx) => {
              const targetBase = cat.type === 'app' ? '/apps' : '/games';
              const count = categoryCounts[cat.id] || 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onNavigate(`${targetBase}?category=${encodeURIComponent(cat.slug)}`)}
                  className="rsg-surface rsg-surface-interactive rounded-xl p-5 text-left flex flex-col justify-between gap-4 group"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 mb-3">
                      <span>0{idx + 1}</span>
                      <span className="text-cyan-300/90">
                        {count} {count === 1 ? 'release' : 'releases'}
                      </span>
                    </div>
                    <h3 className="text-2xl font-bold tracking-wide text-white group-hover:text-cyan-200 transition-colors uppercase">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed mt-1.5 line-clamp-2">
                      {cat.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 group-hover:text-cyan-300 transition-colors">
                    Browse {cat.type === 'app' ? 'apps' : 'games'}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
