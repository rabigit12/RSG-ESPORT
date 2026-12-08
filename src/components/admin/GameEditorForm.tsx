import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ImagePlus,
  PackageCheck,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore, type GameInput } from '../../context/StoreContext';
import { uploadApkWithProgress, uploadImageAsset } from '../../lib/api';
import { GENERATED_ASSETS } from '../../data/defaultCatalog';
import {
  BLUEPRINT_LIMITS,
  slugify,
  type AccentTone,
  type CatalogItemType,
  type GameRecord,
} from '../../types/catalog';
import { GameIcon, ResilientImage } from '../GameArtwork';

interface GameEditorFormProps {
  initialGame?: GameRecord | null;
  onSaved: () => void;
  onCancel: () => void;
}

const PRESET_BANNERS = [
  { label: 'Cyber Vanguard', url: GENERATED_ASSETS.cyberVanguard },
  { label: 'Nitro Drift', url: GENERATED_ASSETS.nitroDrift },
  { label: 'Aether Chronicles', url: GENERATED_ASSETS.aetherChronicles },
  { label: 'Orbital Strike', url: GENERATED_ASSETS.orbitalStrike },
  { label: 'Esports Arena', url: GENERATED_ASSETS.heroArena },
];

export const GameEditorForm: React.FC<GameEditorFormProps> = ({
  initialGame,
  onSaved,
  onCancel,
}) => {
  const { user, categories, settings, saveGame, showToast } = useStore();
  const isEditing = Boolean(initialGame);

  const apkInputRef = useRef<HTMLInputElement | null>(null);
  const iconInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const shotInputRef = useRef<HTMLInputElement | null>(null);

  const [type, setType] = useState<CatalogItemType>(initialGame?.type || 'game');
  const [name, setName] = useState(initialGame?.name || '');
  const [slug, setSlug] = useState(initialGame?.slug || '');
  const [slugTouched, setSlugTouched] = useState(Boolean(initialGame));
  const [categoryId, setCategoryId] = useState(
    initialGame?.categoryId || categories[0]?.id || 'cat-tactical-fps',
  );
  const [developer, setDeveloper] = useState(initialGame?.developer || '');
  const [version, setVersion] = useState(initialGame?.version || '1.0.0');
  const [fileSizeLabel, setFileSizeLabel] = useState(initialGame?.fileSizeLabel || '45.0 MB');
  const [fileSizeBytes, setFileSizeBytes] = useState(initialGame?.fileSizeBytes || 0);
  const [androidRequirement, setAndroidRequirement] = useState(
    initialGame?.androidRequirement || 'Android 9.0+',
  );
  const [architecture, setArchitecture] = useState(initialGame?.architecture || 'arm64-v8a');
  const [packageName, setPackageName] = useState(initialGame?.packageName || 'gg.rsgesport.');
  const [releaseDate, setReleaseDate] = useState(
    initialGame?.releaseDate || new Date().toISOString().slice(0, 10),
  );
  const [rating, setRating] = useState(String(initialGame?.rating ?? 4.7));
  const [accentTone, setAccentTone] = useState<AccentTone>(initialGame?.accentTone || 'cyan');
  const [shortDescription, setShortDescription] = useState(initialGame?.shortDescription || '');
  const [fullDescription, setFullDescription] = useState(initialGame?.fullDescription || '');
  const [featuresText, setFeaturesText] = useState((initialGame?.features || []).join('\n'));
  const [apkFileId, setApkFileId] = useState(
    initialGame?.apkFileId || 'rsg_cyber_vanguard_4_2_0.apk',
  );
  const [sha256, setSha256] = useState(initialGame?.sha256 || '');
  const [iconUrl, setIconUrl] = useState(initialGame?.iconUrl || '');
  const [bannerUrl, setBannerUrl] = useState(
    initialGame?.bannerUrl || GENERATED_ASSETS.heroArena,
  );
  const [screenshots, setScreenshots] = useState<string[]>(initialGame?.screenshots || []);
  const [published, setPublished] = useState(initialGame?.published ?? true);
  const [featured, setFeatured] = useState(initialGame?.featured ?? false);
  const [trending, setTrending] = useState(initialGame?.trending ?? false);

  const [apkProgress, setApkProgress] = useState<number | null>(null);
  const [apkNotice, setApkNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const selectedCategoryName = useMemo(
    () => categories.find((c) => c.id === categoryId)?.name || 'Action',
    [categories, categoryId],
  );

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugTouched) {
      const generated = slugify(val, BLUEPRINT_LIMITS.game.slugMax);
      setSlug(generated);
      if (!isEditing && packageName.startsWith('gg.rsgesport.')) {
        setPackageName(`gg.rsgesport.${generated.replace(/-/g, '').slice(0, 32) || 'app'}`);
      }
    }
  };

  const handleApkFile = async (file: File | undefined) => {
    if (!file || !user) return;
    setApkNotice(null);

    if (!file.name.toLowerCase().endsWith('.apk')) {
      setApkNotice({ ok: false, text: 'Rejected: Please choose a file ending in .apk.' });
      return;
    }
    const maxBytes = settings.maxUploadSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setApkNotice({
        ok: false,
        text: `File exceeds configured limit (${settings.maxUploadSizeMb} MB).`,
      });
      return;
    }

    setApkProgress(0);
    try {
      const meta = await uploadApkWithProgress(user, file, (pct) => setApkProgress(pct));
      setApkFileId(meta.apkFileId);
      setFileSizeBytes(meta.fileSizeBytes);
      setFileSizeLabel(meta.fileSizeLabel);
      setSha256(meta.sha256);
      setApkNotice({
        ok: true,
        text: `Verified APK stored (${meta.fileSizeLabel})${meta.hasAndroidManifest ? ' · AndroidManifest.xml detected' : ' · Valid ZIP container'}.`,
      });
      showToast('success', 'APK uploaded & verified', `${meta.fileSizeLabel} stored securely.`);
    } catch (err) {
      setApkNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'APK upload rejected.',
      });
    } finally {
      setApkProgress(null);
      if (apkInputRef.current) apkInputRef.current.value = '';
    }
  };

  const handleImageUpload = async (
    file: File | undefined,
    folder: 'icons' | 'banners' | 'screenshots',
  ) => {
    if (!file || !user) return;
    setUploadingMedia(true);
    setFormError('');
    try {
      const url = await uploadImageAsset(user, file, folder);
      if (folder === 'icons') setIconUrl(url);
      if (folder === 'banners') setBannerUrl(url);
      if (folder === 'screenshots') {
        setScreenshots((prev) => [...prev, url].slice(0, BLUEPRINT_LIMITS.game.maxScreenshots));
      }
      showToast('success', 'Image uploaded', `Saved to ${folder}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (name.trim().length < BLUEPRINT_LIMITS.game.nameMin) {
      setFormError('Game name must be at least 2 characters.');
      return;
    }
    if (shortDescription.trim().length < BLUEPRINT_LIMITS.game.shortDescMin) {
      setFormError('Short description must be at least 10 characters.');
      return;
    }
    if (fullDescription.trim().length < BLUEPRINT_LIMITS.game.fullDescMin) {
      setFormError('Full description must be at least 20 characters.');
      return;
    }
    if (!apkFileId.trim()) {
      setFormError('Please upload an APK file before publishing.');
      return;
    }

    const input: GameInput = {
      slug: slugify(slug || name, BLUEPRINT_LIMITS.game.slugMax),
      name: name.trim(),
      type,
      shortDescription: shortDescription.trim(),
      fullDescription: fullDescription.trim(),
      features: featuresText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, BLUEPRINT_LIMITS.game.maxFeatures),
      categoryId,
      categoryName: selectedCategoryName,
      developer: developer.trim() || 'RSG Partner',
      version: version.trim() || '1.0.0',
      fileSizeLabel: fileSizeLabel.trim() || '0 MB',
      fileSizeBytes,
      androidRequirement: androidRequirement.trim() || 'Android 9.0+',
      architecture: architecture.trim() || 'arm64-v8a',
      packageName: packageName.trim() || 'gg.rsgesport.app',
      apkFileId: apkFileId.trim(),
      sha256: sha256.trim(),
      iconUrl: iconUrl.trim(),
      bannerUrl: bannerUrl.trim(),
      screenshots: screenshots.slice(0, BLUEPRINT_LIMITS.game.maxScreenshots),
      accentTone,
      rating: Math.max(0, Math.min(5, Number(rating) || 4.5)),
      downloadCount: initialGame?.downloadCount ?? 0,
      releaseDate,
      published,
      featured,
      trending,
    };

    setSaving(true);
    try {
      await saveGame(input, initialGame?.id);
      onSaved();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save release.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-8 max-w-4xl">
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white uppercase">
            {isEditing ? `Edit: ${initialGame?.name}` : 'Upload New APK Release'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Files are validated by magic-byte inspection and stored outside public static directories.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 whitespace-nowrap"
        >
          Cancel
        </button>
      </div>

      {/* Step 1: Secure APK File Upload */}
      <section className="rsg-surface rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-white uppercase">01. Android APK Package</h3>
            <p className="text-xs text-slate-400">
              Only .apk ZIP archives accepted (executables/scripts blocked). Max limit:{' '}
              <span className="font-mono text-cyan-300">{settings.maxUploadSizeMb} MB</span>.
            </p>
          </div>
          {apkFileId && (
            <span className="text-xs font-mono text-cyan-300 inline-flex items-center gap-1.5">
              <PackageCheck className="w-4 h-4" />
              {apkFileId}
            </span>
          )}
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleApkFile(e.dataTransfer.files?.[0]);
          }}
          className="border border-dashed border-slate-700 hover:border-cyan-400/60 rounded-xl p-6 text-center bg-[#070B18]/80 transition-colors space-y-3"
        >
          <Upload className="w-7 h-7 text-cyan-300 mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-white">
              Drag & drop your .apk build here, or browse from device
            </p>
            <p className="text-xs text-slate-500">
              SHA-256 hash and file size populate automatically on upload.
            </p>
          </div>
          <input
            ref={apkInputRef}
            type="file"
            accept=".apk,application/vnd.android.package-archive"
            onChange={(e) => void handleApkFile(e.target.files?.[0])}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => apkInputRef.current?.click()}
            disabled={apkProgress !== null}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-cyan-500/20 hover:text-cyan-200 text-xs font-semibold text-white transition-colors"
          >
            Select .APK File
          </button>

          {apkProgress !== null && (
            <div className="max-w-sm mx-auto pt-2 space-y-1">
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-150"
                  style={{ width: `${apkProgress}%` }}
                />
              </div>
              <p className="text-xs font-mono tabular-nums text-cyan-300">
                Uploading & verifying... {apkProgress}%
              </p>
            </div>
          )}
        </div>

        {apkNotice && (
          <div
            className={`flex items-start gap-2 text-xs rounded-lg px-3.5 py-2.5 border ${
              apkNotice.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {apkNotice.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{apkNotice.text}</span>
          </div>
        )}

        {sha256 && (
          <p className="text-[11px] font-mono text-slate-400 break-all">
            SHA-256: <span className="text-slate-300">{sha256}</span>
          </p>
        )}
      </section>

      {/* Step 2: Core Release Details */}
      <section className="rsg-surface rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-white uppercase">02. Release Metadata</h3>
          <div className="inline-flex p-1 rounded-lg bg-[#070B18] border border-slate-800">
            {(['game', 'app'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  type === t ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t === 'game' ? 'Android Game' : 'Android App'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Title *</label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.game.nameMax}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Cyber Vanguard Mobile"
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">SEO URL Slug *</label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.game.slugMax}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value, BLUEPRINT_LIMITS.game.slugMax));
              }}
              placeholder="cyber-vanguard-mobile"
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm font-mono text-cyan-200 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Category *</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id} className="bg-[#0B1124]">
                  {cat.name} ({cat.type})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Developer / Studio *</label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.game.developerMax}
              value={developer}
              onChange={(e) => setDeveloper(e.target.value)}
              placeholder="Vanguard Interactive"
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">APK Version *</label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.game.versionMax}
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="4.2.0"
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">APK File Size Label *</label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.game.fileSizeLabelMax}
              value={fileSizeLabel}
              onChange={(e) => setFileSizeLabel(e.target.value)}
              placeholder="1.48 GB"
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Android Requirement</label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.game.androidReqMax}
              value={androidRequirement}
              onChange={(e) => setAndroidRequirement(e.target.value)}
              placeholder="Android 10.0+"
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">CPU Architecture</label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.game.archMax}
              value={architecture}
              onChange={(e) => setArchitecture(e.target.value)}
              placeholder="arm64-v8a"
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Package Name</label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.game.packageNameMax}
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              placeholder="gg.rsgesport.game"
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Release Date</label>
              <input
                type="date"
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3 py-2.5 text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Rating (0–5)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3 py-2.5 text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-300">
            Short Description * (shown on cards, 10–220 chars)
          </label>
          <input
            type="text"
            required
            maxLength={BLUEPRINT_LIMITS.game.shortDescMax}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            placeholder="Concise one-line overview of gameplay or utility purpose."
            className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-300">
            Full Description * (min 20 chars)
          </label>
          <textarea
            required
            rows={4}
            maxLength={BLUEPRINT_LIMITS.game.fullDescMax}
            value={fullDescription}
            onChange={(e) => setFullDescription(e.target.value)}
            placeholder="Detailed release notes, gameplay mechanics, performance optimization..."
            className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none resize-y"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-300">
            Key Features (one per line, max {BLUEPRINT_LIMITS.game.maxFeatures})
          </label>
          <textarea
            rows={3}
            value={featuresText}
            onChange={(e) => setFeaturesText(e.target.value)}
            placeholder={'Native 120 FPS Vulkan renderer\nZero-latency controller mapping\nOffline campaign mode'}
            className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none resize-y"
          />
        </div>
      </section>

      {/* Step 3: Icon, Banner & Screenshots */}
      <section className="rsg-surface rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-white uppercase">03. Artwork & Screenshots</h3>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Accent:</span>
            {(['cyan', 'blue', 'violet'] as const).map((tone) => (
              <button
                key={tone}
                type="button"
                onClick={() => setAccentTone(tone)}
                className={`px-2.5 py-1 rounded border capitalize transition-colors ${
                  accentTone === tone
                    ? 'border-cyan-400 bg-cyan-500/15 text-white'
                    : 'border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {tone}
              </button>
            ))}
          </div>
        </div>

        {/* Icon Upload */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-800/80">
          <GameIcon
            name={name || 'New Release'}
            category={selectedCategoryName}
            type={type}
            iconUrl={iconUrl}
            accentTone={accentTone}
            size="lg"
          />
          <div className="flex-1 space-y-2">
            <p className="text-sm font-medium text-white">Game Icon (1:1 PNG/JPG/WebP)</p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={iconInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleImageUpload(e.target.files?.[0], 'icons')}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingMedia}
                onClick={() => iconInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                Upload Icon
              </button>
              <button
                type="button"
                onClick={() => setIconUrl(GENERATED_ASSETS.tacticalHelmetIcon)}
                className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-cyan-400/50 text-xs text-slate-300"
              >
                Use Tactical Helmet
              </button>
              {iconUrl && (
                <button
                  type="button"
                  onClick={() => setIconUrl('')}
                  className="px-2.5 py-1.5 text-xs text-slate-400 hover:text-rose-400"
                >
                  Use Emblem
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Banner Upload */}
        <div className="space-y-3 pb-5 border-b border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-white">Hero Banner (16:9)</p>
            <input
              ref={bannerInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleImageUpload(e.target.files?.[0], 'banners')}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingMedia}
              onClick={() => bannerInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              Upload Custom Banner
            </button>
          </div>
          <div className="aspect-[21/7] rounded-lg overflow-hidden border border-slate-800 bg-[#070B18]">
            <ResilientImage src={bannerUrl} alt="Banner preview" className="w-full h-full object-cover" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {PRESET_BANNERS.map((p) => (
              <button
                key={p.url}
                type="button"
                onClick={() => setBannerUrl(p.url)}
                className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                  bannerUrl === p.url
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Screenshots Upload */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-white">
              Screenshots ({screenshots.length} / {BLUEPRINT_LIMITS.game.maxScreenshots})
            </p>
            <input
              ref={shotInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleImageUpload(e.target.files?.[0], 'screenshots')}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingMedia || screenshots.length >= BLUEPRINT_LIMITS.game.maxScreenshots}
              onClick={() => shotInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Screenshot
            </button>
          </div>
          {screenshots.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {screenshots.map((s, idx) => (
                <div
                  key={`${s}-${idx}`}
                  className="relative aspect-[16/9] rounded-lg overflow-hidden border border-slate-800 group"
                >
                  <ResilientImage src={s} alt={`Screenshot ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setScreenshots((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded bg-black/80 text-rose-400 inline-flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    aria-label={`Remove screenshot ${idx + 1}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Step 4: Visibility Toggles & Submit */}
      <section className="rsg-surface rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="w-4 h-4 accent-cyan-400 rounded"
            />
            Published
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="w-4 h-4 accent-cyan-400 rounded"
            />
            Featured
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200">
            <input
              type="checkbox"
              checked={trending}
              onChange={(e) => setTrending(e.target.checked)}
              className="w-4 h-4 accent-cyan-400 rounded"
            />
            Trending
          </label>
        </div>

        <button
          type="submit"
          disabled={saving || apkProgress !== null || uploadingMedia}
          className="px-7 py-3 rounded-lg rsg-btn-primary text-xs font-bold tracking-wider uppercase whitespace-nowrap disabled:opacity-60"
        >
          {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Release'}
        </button>
      </section>

      {formError && (
        <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-4 py-3">
          {formError}
        </p>
      )}
    </form>
  );
};
