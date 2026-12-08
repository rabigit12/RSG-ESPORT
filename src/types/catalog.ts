/**
 * RSG ESPORT Data Types & Blueprint Validation Constants
 * Synchronized verbatim with /firebase-blueprint.json and /firestore.rules
 */

export type CatalogItemType = 'game' | 'app';
export type CategoryScopeType = 'game' | 'app' | 'both';
export type AccentTone = 'cyan' | 'violet' | 'blue';
export type MessageStatus = 'new' | 'read' | 'resolved';

export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  slugPattern: /^[a-z0-9-]+$/,
  packagePattern: /^[a-zA-Z0-9._-]+$/,
  datePattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  category: {
    nameMin: 2,
    nameMax: 60,
    slugMin: 2,
    slugMax: 64,
    descriptionMax: 240,
  },
  game: {
    slugMin: 2,
    slugMax: 96,
    nameMin: 2,
    nameMax: 100,
    shortDescMin: 10,
    shortDescMax: 220,
    fullDescMin: 20,
    fullDescMax: 4000,
    maxFeatures: 12,
    maxScreenshots: 8,
    developerMax: 80,
    versionMax: 32,
    fileSizeLabelMax: 32,
    maxFileSizeBytes: 5368709120,
    androidReqMax: 40,
    archMax: 40,
    packageNameMax: 120,
    apkFileIdMax: 128,
    sha256Max: 64,
    urlMax: 500,
  },
  banner: {
    titleMin: 2,
    titleMax: 100,
    subtitleMin: 4,
    subtitleMax: 200,
    ctaMin: 2,
    ctaMax: 40,
  },
  settings: {
    siteNameMin: 2,
    siteNameMax: 60,
    taglineMax: 120,
    heroTitleMax: 120,
    heroSubtitleMax: 220,
    contactEmailMax: 160,
    minUploadMb: 5,
    maxUploadMb: 500,
    announcementMax: 200,
    footerTextMax: 200,
  },
  contact: {
    nameMin: 2,
    nameMax: 80,
    emailMax: 160,
    subjectMin: 3,
    subjectMax: 120,
    messageMin: 10,
    messageMax: 2000,
  },
} as const;

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  type: CategoryScopeType;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface GameRecord {
  id: string;
  slug: string;
  name: string;
  type: CatalogItemType;
  shortDescription: string;
  fullDescription: string;
  features: string[];
  categoryId: string;
  categoryName: string;
  developer: string;
  version: string;
  fileSizeLabel: string;
  fileSizeBytes: number;
  androidRequirement: string;
  architecture: string;
  packageName: string;
  apkFileId: string;
  sha256: string;
  iconUrl: string;
  bannerUrl: string;
  screenshots: string[];
  accentTone: AccentTone;
  rating: number;
  downloadCount: number;
  releaseDate: string;
  published: boolean;
  featured: boolean;
  trending: boolean;
  isDefaultSeed?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BannerRecord {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  gameId: string;
  gameSlug: string;
  imageUrl: string;
  active: boolean;
  sortOrder: number;
}

export interface WebsiteSettingsRecord {
  siteName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  contactEmail: string;
  maxUploadSizeMb: number;
  announcement: string;
  maintenanceMode: boolean;
  footerText: string;
}

export interface DownloadEventRecord {
  id: string;
  gameId: string;
  gameName: string;
  version: string;
  downloadedAt: string;
  source?: 'cloud' | 'server';
}

export interface ContactMessageRecord {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  status: MessageStatus;
  createdAt: string;
  source: 'cloud' | 'guest';
}

export function slugify(raw: string, maxLen = 96): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
}

export function isSafeDisplayUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) {
    return /^\/[a-zA-Z0-9_./-]+$/.test(trimmed) && !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatDownloadCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toLocaleString('en-US');
}
