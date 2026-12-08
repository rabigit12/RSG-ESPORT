import React from 'react';
import { ArrowUpRight, Download } from 'lucide-react';
import { formatDownloadCount, type GameRecord } from '../types/catalog';
import { GameIcon, ResilientImage } from './GameArtwork';

interface GameCardProps {
  game: GameRecord;
  onNavigate: (path: string) => void;
  onDownload: (game: GameRecord) => void;
  variant?: 'default' | 'featured';
}

export const GameCard: React.FC<GameCardProps> = ({
  game,
  onNavigate,
  onDownload,
  variant = 'default',
}) => {
  const detailsPath = `/game/${game.slug}`;

  return (
    <article className="rsg-surface rsg-surface-interactive rounded-xl overflow-hidden flex flex-col group">
      {variant === 'featured' && (
        <button
          type="button"
          onClick={() => onNavigate(detailsPath)}
          className="relative aspect-[16/9] w-full overflow-hidden text-left block bg-[#080D1B]"
        >
          <ResilientImage
            src={game.bannerUrl}
            alt={`${game.name} cover artwork`}
            accentTone={game.accentTone}
            fallbackTitle={game.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1326] via-[#0D1326]/30 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-slate-200/90 font-mono tabular-nums">
            <span>{game.categoryName}</span>
            <span>{game.rating.toFixed(1)} / 5.0</span>
          </div>
        </button>
      )}

      <div className="p-5 flex-1 flex flex-col gap-4">
        <div className="flex items-start gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate(detailsPath)}
            className="shrink-0 focus-visible:outline-cyan-400"
            aria-label={`Open ${game.name} details`}
          >
            <GameIcon
              name={game.name}
              category={game.categoryName}
              type={game.type}
              iconUrl={game.iconUrl}
              accentTone={game.accentTone}
              size="md"
            />
          </button>

          <div className="min-w-0 flex-1">
            <p className="text-xs text-cyan-300/90 font-medium truncate">
              {game.categoryName}
              <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400 font-mono tabular-nums">v{game.version}</span>
            </p>
            <h3 className="mt-0.5 text-xl font-bold tracking-wide text-white leading-tight truncate group-hover:text-cyan-200 transition-colors">
              <button
                type="button"
                onClick={() => onNavigate(detailsPath)}
                className="text-left hover:underline decoration-cyan-400/60 underline-offset-4 truncate max-w-full"
              >
                {game.name}
              </button>
            </h3>
            <p className="text-xs text-slate-500 truncate mt-0.5">{game.developer}</p>
          </div>
        </div>

        <p className="text-sm text-slate-300/85 leading-relaxed line-clamp-2 flex-1">
          {game.shortDescription}
        </p>

        {/* Clean unboxed typographic metadata (zero-pill discipline) */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 font-mono tabular-nums">
          <span>{game.fileSizeLabel}</span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span>{formatDownloadCount(game.downloadCount)} downloads</span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span>{game.releaseDate}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onDownload(game)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg rsg-btn-primary text-xs font-semibold tracking-wide whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            Download APK
          </button>
          <button
            type="button"
            onClick={() => onNavigate(detailsPath)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-700/80 bg-slate-900/60 text-slate-200 hover:border-cyan-400/50 hover:text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            Details
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </article>
  );
};
