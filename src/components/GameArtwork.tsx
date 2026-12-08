import React, { useState } from 'react';
import {
  Crosshair,
  Cpu,
  Flame,
  Gamepad2,
  Gauge,
  Radio,
  Shield,
  Swords,
  Video,
} from 'lucide-react';
import { isSafeDisplayUrl, type AccentTone, type CatalogItemType } from '../types/catalog';

const TONE_MAP: Record<AccentTone, { bg: string; stroke: string; text: string }> = {
  cyan: {
    bg: 'from-cyan-500/25 via-sky-900/60 to-[#091024]',
    stroke: 'border-cyan-400/25',
    text: 'text-cyan-300',
  },
  blue: {
    bg: 'from-blue-500/28 via-indigo-950/70 to-[#091024]',
    stroke: 'border-blue-400/25',
    text: 'text-blue-300',
  },
  violet: {
    bg: 'from-violet-500/28 via-purple-950/70 to-[#091024]',
    stroke: 'border-violet-400/25',
    text: 'text-violet-300',
  },
};

function pickEmblem(name: string, category: string, type: CatalogItemType) {
  const key = `${name} ${category}`.toLowerCase();
  if (key.includes('sniper') || key.includes('recon') || key.includes('aim') || key.includes('crosshair')) return Crosshair;
  if (key.includes('fps') || key.includes('vanguard')) return Flame;
  if (key.includes('drift') || key.includes('rac')) return Gauge;
  if (key.includes('rpg') || key.includes('aether') || key.includes('blade')) return Swords;
  if (key.includes('ping') || key.includes('guard') || key.includes('route')) return Radio;
  if (key.includes('clip') || key.includes('record') || key.includes('stream')) return Video;
  if (key.includes('boost') || key.includes('frame') || type === 'app') return Cpu;
  if (key.includes('nexus') || key.includes('moba') || key.includes('battle')) return Shield;
  return Gamepad2;
}

interface GameIconProps {
  name: string;
  category: string;
  type: CatalogItemType;
  iconUrl?: string;
  accentTone?: AccentTone;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const GameIcon: React.FC<GameIconProps> = ({
  name,
  category,
  type,
  iconUrl,
  accentTone = 'cyan',
  size = 'md',
}) => {
  const [failed, setFailed] = useState(false);
  const validSrc = iconUrl && isSafeDisplayUrl(iconUrl) && !failed ? iconUrl : '';
  const isSquircleAsset = validSrc.includes('icon_tactical_helmet');
  const tone = TONE_MAP[accentTone] || TONE_MAP.cyan;
  const IconComp = pickEmblem(name, category, type);

  const dims =
    size === 'sm'
      ? 'w-11 h-11 rounded-lg'
      : size === 'lg'
        ? 'w-20 h-20 rounded-xl'
        : size === 'xl'
          ? 'w-24 h-24 md:w-28 md:h-28 rounded-2xl'
          : 'w-14 h-14 rounded-xl';

  const iconDims =
    size === 'sm'
      ? 'w-5 h-5'
      : size === 'lg'
        ? 'w-9 h-9'
        : size === 'xl'
          ? 'w-11 h-11'
          : 'w-6 h-6';

  if (validSrc) {
    return (
      <div className={`${dims} shrink-0 overflow-hidden border ${tone.stroke} bg-[#080D1B] relative`}>
        <img
          src={validSrc}
          alt={`${name} icon`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${isSquircleAsset ? 'scale-[1.16]' : 'scale-100'}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`${dims} shrink-0 border ${tone.stroke} bg-gradient-to-br ${tone.bg} flex items-center justify-center relative overflow-hidden`}
      aria-label={`${name} emblem`}
    >
      <div
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(circle at 25% 20%, rgba(255,255,255,0.22), transparent 55%)',
        }}
      />
      <IconComp className={`${iconDims} ${tone.text} relative z-10`} strokeWidth={1.75} />
    </div>
  );
};

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  accentTone?: AccentTone;
  fallbackTitle?: string;
  priority?: boolean;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  accentTone = 'blue',
  fallbackTitle,
  priority = false,
}) => {
  const [failed, setFailed] = useState(false);
  const valid = isSafeDisplayUrl(src) && !failed;
  const tone = TONE_MAP[accentTone] || TONE_MAP.blue;

  if (!valid) {
    return (
      <div
        className={`bg-gradient-to-br ${tone.bg} flex flex-col items-center justify-center text-center p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Gamepad2 className={`w-10 h-10 ${tone.text} opacity-60 mb-2`} />
        {fallbackTitle && (
          <span className="font-display-face text-xl font-bold tracking-wide text-slate-200/80 uppercase">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
