import React, { useEffect, useState } from 'react';
import {
  Database,
  Download,
  ImagePlus,
  Mail,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  deleteGuestMessage,
  downloadReferenceSqlSchema,
  fetchGuestInbox,
  updateGuestMessageStatus,
  uploadImageAsset,
} from '../../lib/api';
import { GENERATED_ASSETS } from '../../data/defaultCatalog';
import {
  slugify,
  type CategoryScopeType,
  type ContactMessageRecord,
  type MessageStatus,
  type WebsiteSettingsRecord,
} from '../../types/catalog';
import { ResilientImage } from '../GameArtwork';

// --- Categories Manager ---
export const CategoriesManager: React.FC = () => {
  const { categories, saveCategory, removeCategory } = useStore();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<CategoryScopeType>('game');
  const [sortOrder, setSortOrder] = useState(String(categories.length + 1));
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    setSaving(true);
    try {
      await saveCategory({
        name: name.trim(),
        slug: slugify(name, 64),
        description: description.trim(),
        type,
        sortOrder: Number(sortOrder) || 0,
      });
      setName('');
      setDescription('');
      setSortOrder(String(categories.length + 2));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-white uppercase">Categories</h2>
        <p className="text-xs text-slate-400 mt-1">
          Organize Android games and apps into browsable catalog genres.
        </p>
      </div>

      <form onSubmit={(e) => void handleAdd(e)} className="rsg-surface rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white">Add New Category</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category name"
            className="sm:col-span-2 rounded-lg bg-[#070B18] border border-slate-700/80 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as CategoryScopeType)}
            className="rounded-lg bg-[#070B18] border border-slate-700/80 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="game">Games</option>
            <option value="app">Apps</option>
            <option value="both">Both</option>
          </select>
          <input
            type="number"
            min="0"
            max="999"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            placeholder="Order"
            className="rounded-lg bg-[#070B18] border border-slate-700/80 px-3 py-2 text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            maxLength={240}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short genre description shown on the homepage grid"
            className="flex-1 rounded-lg bg-[#070B18] border border-slate-700/80 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg rsg-btn-primary text-xs font-bold uppercase tracking-wider whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Adding...' : 'Add Category'}
          </button>
        </div>
      </form>

      <div className="rsg-surface rounded-xl overflow-hidden divide-y divide-slate-800/80">
        {categories.map((cat) => (
          <div key={cat.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">
                {cat.name}
                <span className="mx-2 text-slate-600">·</span>
                <span className="text-xs font-mono text-cyan-300">{cat.slug}</span>
                <span className="mx-2 text-slate-600">·</span>
                <span className="text-xs text-slate-400 capitalize">{cat.type}</span>
              </p>
              <p className="text-xs text-slate-400 truncate mt-0.5">{cat.description}</p>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <span className="text-xs font-mono tabular-nums text-slate-500">#{cat.sortOrder}</span>
              <button
                type="button"
                onClick={() => void removeCategory(cat.id)}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                aria-label={`Delete ${cat.name}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- Banners Manager ---
export const BannersManager: React.FC = () => {
  const { user, games, banners, saveBanner, removeBanner, showToast } = useStore();
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Download APK');
  const [gameId, setGameId] = useState(games[0]?.id || '');
  const [imageUrl, setImageUrl] = useState<string>(GENERATED_ASSETS.cyberVanguard);
  const [saving, setSaving] = useState(false);

  const handleUpload = async (file: File | undefined) => {
    if (!file || !user) return;
    try {
      const url = await uploadImageAsset(user, file, 'banners');
      setImageUrl(url);
      showToast('success', 'Banner artwork uploaded');
    } catch (err) {
      showToast('error', 'Upload failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = games.find((g) => g.id === gameId);
    if (!target || title.trim().length < 2) return;
    setSaving(true);
    try {
      await saveBanner({
        title: title.trim(),
        subtitle: subtitle.trim() || target.shortDescription,
        ctaLabel: ctaLabel.trim() || 'View Game',
        gameId: target.id,
        gameSlug: target.slug,
        imageUrl: imageUrl || target.bannerUrl || GENERATED_ASSETS.heroArena,
        active: true,
        sortOrder: banners.length + 1,
      });
      setTitle('');
      setSubtitle('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-white uppercase">Homepage Banners</h2>
        <p className="text-xs text-slate-400 mt-1">
          Curate spotlight releases displayed in the featured homepage banner carousel.
        </p>
      </div>

      <form onSubmit={(e) => void handleCreate(e)} className="rsg-surface rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white">Create Featured Banner</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Banner headline"
            className="rounded-lg bg-[#070B18] border border-slate-700/80 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
          <select
            value={gameId}
            onChange={(e) => {
              const id = e.target.value;
              setGameId(id);
              const found = games.find((g) => g.id === id);
              if (found?.bannerUrl) setImageUrl(found.bannerUrl);
            }}
            className="rounded-lg bg-[#070B18] border border-slate-700/80 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          >
            {games.map((g) => (
              <option key={g.id} value={g.id} className="bg-[#0B1124]">
                Link to: {g.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            maxLength={200}
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Short promotional subtitle"
            className="sm:col-span-2 rounded-lg bg-[#070B18] border border-slate-700/80 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
          <input
            type="text"
            maxLength={40}
            value={ctaLabel}
            onChange={(e) => setCtaLabel(e.target.value)}
            placeholder="CTA Label"
            className="rounded-lg bg-[#070B18] border border-slate-700/80 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer">
            <ImagePlus className="w-3.5 h-3.5" />
            Upload Custom Image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleUpload(e.target.files?.[0])}
              className="hidden"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg rsg-btn-primary text-xs font-bold uppercase tracking-wider"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Add Banner'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-4">
        {banners.map((b) => (
          <div
            key={b.id}
            className="rsg-surface rounded-xl overflow-hidden flex flex-col sm:flex-row sm:items-center gap-4 p-4"
          >
            <div className="w-full sm:w-44 aspect-[16/9] rounded-lg overflow-hidden bg-[#070B18] shrink-0">
              <ResilientImage src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-base font-bold text-white truncate">{b.title}</p>
              <p className="text-xs text-slate-400 line-clamp-2">{b.subtitle}</p>
              <p className="text-[11px] font-mono text-slate-500">
                /game/{b.gameSlug} · {b.active ? 'Active' : 'Hidden'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void saveBanner({ ...b, active: !b.active }, b.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  b.active
                    ? 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10'
                    : 'border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {b.active ? 'Active' : 'Hidden'}
              </button>
              <button
                type="button"
                onClick={() => void removeBanner(b.id)}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                aria-label={`Delete banner ${b.title}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- Contact Messages Inbox ---
export const MessagesInbox: React.FC = () => {
  const {
    user,
    cloudMessages,
    loadAdminMessagesAndDownloads,
    updateCloudMessageStatus,
    deleteCloudMessage,
  } = useStore();
  const [guestMessages, setGuestMessages] = useState<ContactMessageRecord[]>([]);

  useEffect(() => {
    void loadAdminMessagesAndDownloads();
    if (user) {
      void fetchGuestInbox(user).then(setGuestMessages);
    }
  }, [loadAdminMessagesAndDownloads, user]);

  const allMessages = [...cloudMessages, ...guestMessages].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const handleStatus = async (msg: ContactMessageRecord, status: MessageStatus) => {
    if (msg.source === 'cloud') {
      await updateCloudMessageStatus(msg.id, status);
    } else if (user) {
      await updateGuestMessageStatus(user, msg.id, status);
      setGuestMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, status } : m)));
    }
  };

  const handleDelete = async (msg: ContactMessageRecord) => {
    if (msg.source === 'cloud') {
      await deleteCloudMessage(msg.id);
    } else if (user) {
      await deleteGuestMessage(user, msg.id);
      setGuestMessages((prev) => prev.filter((m) => m.id !== msg.id));
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-white uppercase">Contact Inbox</h2>
        <p className="text-xs text-slate-400 mt-1">
          Support requests, game submissions, and DMCA notices sent via /contact.
        </p>
      </div>

      {allMessages.length === 0 ? (
        <div className="rsg-surface rounded-xl py-16 text-center space-y-2">
          <Mail className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm text-slate-300 font-medium">Inbox is empty</p>
          <p className="text-xs text-slate-500">
            Messages sent through the public Contact page will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {allMessages.map((msg) => (
            <div key={`${msg.source}-${msg.id}`} className="rsg-surface rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">{msg.subject}</h3>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    {msg.senderName} ({msg.senderEmail}) · {msg.createdAt.slice(0, 10)} ·{' '}
                    <span className="capitalize text-cyan-300">{msg.status}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={msg.status}
                    onChange={(e) => void handleStatus(msg, e.target.value as MessageStatus)}
                    className="rounded-lg bg-[#070B18] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="new">New</option>
                    <option value="read">Read</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleDelete(msg)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                    aria-label="Delete message"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                {msg.message}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// --- Website Settings ---
export const SettingsManager: React.FC = () => {
  const { user, settings, saveSettings, seedCatalogToCloud, isUsingCloudCatalog, showToast } =
    useStore();
  const [form, setForm] = useState<WebsiteSettingsRecord>(settings);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings(form);
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedCatalogToCloud();
    } finally {
      setSeeding(false);
    }
  };

  const handleExportSql = async () => {
    if (!user) return;
    try {
      await downloadReferenceSqlSchema(user);
      showToast('success', 'SQL schema exported', 'rsg-esport-database.sql downloaded.');
    } catch (err) {
      showToast('error', 'Export failed', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-white uppercase">Website Settings</h2>
        <p className="text-xs text-slate-400 mt-1">
          Configure RSG ESPORT branding, homepage hero copy, upload size caps, and database tools.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="rsg-surface rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Platform Brand Name</label>
            <input
              type="text"
              required
              maxLength={60}
              value={form.siteName}
              onChange={(e) => setForm({ ...form, siteName: e.target.value })}
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Tagline</label>
            <input
              type="text"
              maxLength={120}
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-300">Hero Heading</label>
          <input
            type="text"
            maxLength={120}
            value={form.heroTitle}
            onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
            className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-300">Hero Subtitle</label>
          <input
            type="text"
            maxLength={220}
            value={form.heroSubtitle}
            onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
            className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Support / DMCA Email</label>
            <input
              type="email"
              required
              maxLength={160}
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm font-mono text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              Max APK Upload Limit (5–500 MB)
            </label>
            <input
              type="number"
              min={5}
              max={500}
              value={form.maxUploadSizeMb}
              onChange={(e) => setForm({ ...form, maxUploadSizeMb: Number(e.target.value) })}
              className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm font-mono tabular-nums text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-300">
            Top Announcement Bar (optional)
          </label>
          <input
            type="text"
            maxLength={200}
            value={form.announcement}
            onChange={(e) => setForm({ ...form, announcement: e.target.value })}
            placeholder="Leave empty to hide"
            className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-300">Footer Description</label>
          <input
            type="text"
            maxLength={200}
            value={form.footerText}
            onChange={(e) => setForm({ ...form, footerText: e.target.value })}
            className="w-full rounded-lg bg-[#070B18] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-800/80">
          <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.maintenanceMode}
              onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
              className="w-4 h-4 accent-cyan-400"
            />
            Enable maintenance notice for visitors
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg rsg-btn-primary text-xs font-bold uppercase tracking-wider"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Database & Reference SQL Export */}
      <div className="rsg-surface rounded-xl p-6 space-y-4">
        <h3 className="text-lg font-bold text-white uppercase">Catalog & Schema Tools</h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => void handleSeed()}
            disabled={seeding}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-200 transition-colors"
          >
            <Database className="w-4 h-4" />
            {seeding
              ? 'Syncing Catalog...'
              : isUsingCloudCatalog
                ? 'Re-Sync Starter Catalog to Firestore'
                : 'Seed Starter Catalog to Firestore'}
          </button>
          <button
            type="button"
            onClick={() => void handleExportSql()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download MySQL database.sql
          </button>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Seeding writes the 10 curated games & apps, 7 categories, 3 featured banners, and default settings into your live Firestore database once. You can also export the standalone MySQL 8+ schema (`database.sql`) for external XAMPP or cPanel hosting.
        </p>
      </div>
    </div>
  );
};
