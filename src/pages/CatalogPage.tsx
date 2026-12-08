import React, { useMemo, useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GameCard } from '../components/GameCard';

export type CatalogMode = 'games' | 'apps' | 'trending' | 'latest' | 'search';
type SortOption = 'newest' | 'downloads' | 'rating' | 'name' | 'size';

interface CatalogPageProps {
  mode: CatalogMode;
  initialQuery: string;
  initialCategory: string;
  initialSort: string;
  onNavigate: (path: string) => void;
}

const MODE_COPY: Record<CatalogMode, { kicker: string; title: string; subtitle: string }> = {
  games: {
    kicker: 'Android Library',
    title: 'Android Games',
    subtitle: 'Verified competitive shooters, battle royale, action RPG, MOBA, and racing APKs.',
  },
  apps: {
    kicker: 'Gaming Tools',
    title: 'Android Apps',
    subtitle: 'Frame-rate stabilizers, ping optimizers, screen recorders, and esports HUD utilities.',
  },
  trending: {
    kicker: 'High Momentum',
    title: 'Trending Now',
    subtitle: 'Most active Android games and utilities downloaded by the RSG ESPORT community.',
  },
  latest: {
    kicker: 'Fresh Builds',
    title: 'Latest Releases',
    subtitle: 'Newest APK version updates sorted chronologically by release date.',
  },
  search: {
    kicker: 'Catalog Explorer',
    title: 'Search APKs',
    subtitle: 'Search across games, Android apps, developers, versions, and categories.',
  },
};

export const CatalogPage: React.FC<CatalogPageProps> = ({
  mode,
  initialQuery,
  initialCategory,
  initialSort,
  onNavigate,
}) => {
  const { publishedGames, categories, loadingCatalog, triggerApkDownload } = useStore();

  const [queryText, setQueryText] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'game' | 'app'>(
    mode === 'games' ? 'game' : mode === 'apps' ? 'app' : 'all',
  );
  const [sortBy, setSortBy] = useState<SortOption>(() => {
    if (['newest', 'downloads', 'rating', 'name', 'size'].includes(initialSort)) {
      return initialSort as SortOption;
    }
    return mode === 'trending' ? 'downloads' : 'newest';
  });

  // Reset filters smoothly when user switches top-level nav mode
  React.useEffect(() => {
    setQueryText(initialQuery);
    setSelectedCategory(initialCategory || 'all');
    setTypeFilter(mode === 'games' ? 'game' : mode === 'apps' ? 'app' : 'all');
    if (['newest', 'downloads', 'rating', 'name', 'size'].includes(initialSort)) {
      setSortBy(initialSort as SortOption);
    } else {
      setSortBy(mode === 'trending' ? 'downloads' : 'newest');
    }
  }, [mode, initialQuery, initialCategory, initialSort]);

  const visibleCategories = useMemo(() => {
    if (mode === 'games') return categories.filter((c) => c.type === 'game' || c.type === 'both');
    if (mode === 'apps') return categories.filter((c) => c.type === 'app' || c.type === 'both');
    return categories;
  }, [categories, mode]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const list = publishedGames.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (mode === 'trending' && !item.trending && item.downloadCount < 150000) return false;

      if (selectedCategory !== 'all') {
        const matchedCat = categories.find(
          (c) => c.slug === selectedCategory || c.id === selectedCategory,
        );
        if (matchedCat && item.categoryId !== matchedCat.id) return false;
      }

      if (q) {
        const haystack = [
          item.name,
          item.shortDescription,
          item.categoryName,
          item.developer,
          item.version,
          item.packageName,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'downloads':
          return b.downloadCount - a.downloadCount;
        case 'rating':
          return b.rating - a.rating || b.downloadCount - a.downloadCount;
        case 'name':
          return a.name.localeCompare(b.name);
        case 'size':
          return a.fileSizeBytes - b.fileSizeBytes;
        case 'newest':
        default:
          return b.releaseDate.localeCompare(a.releaseDate);
      }
    });

    return list;
  }, [categories, mode, publishedGames, queryText, selectedCategory, sortBy, typeFilter]);

  const copy = MODE_COPY[mode];
  const hasActiveFilters =
    queryText.trim().length > 0 ||
    selectedCategory !== 'all' ||
    ((mode === 'search' || mode === 'trending' || mode === 'latest') && typeFilter !== 'all');

  const resetFilters = () => {
    setQueryText('');
    setSelectedCategory('all');
    if (mode !== 'games' && mode !== 'apps') setTypeFilter('all');
    setSortBy(mode === 'trending' ? 'downloads' : 'newest');
  };

  return (
    <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 space-y-8">
      {/* Page Header */}
      <div className="space-y-2 border-b border-slate-800/80 pb-8">
        <p className="text-xs font-medium text-cyan-300">{copy.kicker}</p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-wide text-white uppercase">
              {copy.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-400 mt-2 max-w-2xl">{copy.subtitle}</p>
          </div>
          <p className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
            Showing {filtered.length} {filtered.length === 1 ? 'package' : 'packages'}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          {/* Live Search Input */}
          <div className="flex-1 flex items-center bg-[#0B1124] border border-slate-700/80 focus-within:border-cyan-400/60 rounded-lg px-3.5 transition-colors">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={`Filter ${mode === 'apps' ? 'Android apps' : 'games & APKs'} by name, developer, or version...`}
              aria-label="Filter catalog"
              className="flex-1 bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none min-w-0"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                className="text-slate-400 hover:text-white p-1"
                aria-label="Clear search query"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Type Segmented Control (for combined routes) */}
          {(mode === 'search' || mode === 'trending' || mode === 'latest') && (
            <div className="inline-flex items-center p-1 rounded-lg bg-[#0B1124] border border-slate-700/80 shrink-0">
              {(['all', 'game', 'app'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === t
                      ? 'bg-cyan-500/20 text-cyan-200'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'game' ? 'Games' : 'Apps'}
                </button>
              ))}
            </div>
          )}

          {/* Sort Select */}
          <div className="inline-flex items-center gap-2 bg-[#0B1124] border border-slate-700/80 rounded-lg px-3.5 py-2 shrink-0">
            <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
            <label htmlFor="catalog-sort" className="text-xs text-slate-400 whitespace-nowrap">
              Sort
            </label>
            <select
              id="catalog-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="bg-transparent text-xs font-medium text-white focus:outline-none pr-2 cursor-pointer"
            >
              <option value="newest" className="bg-[#0B1124]">Newest First</option>
              <option value="downloads" className="bg-[#0B1124]">Most Downloaded</option>
              <option value="rating" className="bg-[#0B1124]">Highest Rated</option>
              <option value="name" className="bg-[#0B1124]">Name A–Z</option>
              <option value="size" className="bg-[#0B1124]">Smallest APK</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs (interactive buttons) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
              selectedCategory === 'all'
                ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                : 'bg-[#0B1124]/80 border-slate-800 text-slate-400 hover:text-white hover:border-slate-600'
            }`}
          >
            All Categories
          </button>
          {visibleCategories.map((cat) => {
            const active = selectedCategory === cat.slug || selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                    : 'bg-[#0B1124]/80 border-slate-800 text-slate-400 hover:text-white hover:border-slate-600'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 text-xs text-slate-400 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {loadingCatalog ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-64 rounded-xl bg-slate-900/70 border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rsg-surface rounded-xl py-16 px-6 text-center space-y-4">
          <h2 className="text-2xl font-bold text-white uppercase">No Matching Releases</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Try clearing your search terms or selecting a different category to browse all verified Android APKs.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg rsg-btn-primary text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              onNavigate={onNavigate}
              onDownload={(g) => void triggerApkDownload(g)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
