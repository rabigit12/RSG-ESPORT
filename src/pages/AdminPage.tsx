import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FolderKanban,
  Image as ImageIcon,
  Layers,
  Lock,
  LogOut,
  Mail,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import { fetchStorageSummary, type StorageSummary } from '../lib/api';
import { formatDownloadCount, type GameRecord } from '../types/catalog';
import { BrandMark } from '../components/BrandMark';
import { GameIcon } from '../components/GameArtwork';
import { GameEditorForm } from '../components/admin/GameEditorForm';
import {
  BannersManager,
  CategoriesManager,
  MessagesInbox,
  SettingsManager,
} from '../components/admin/AdminSubViews';

type AdminTab =
  | 'overview'
  | 'upload'
  | 'manage'
  | 'categories'
  | 'banners'
  | 'messages'
  | 'settings';

interface AdminPageProps {
  onNavigate: (path: string) => void;
}

const SIDEBAR_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'upload', label: 'Upload APK', icon: Upload },
  { id: 'manage', label: 'Manage Games', icon: FolderKanban },
  { id: 'categories', label: 'Categories', icon: Layers },
  { id: 'banners', label: 'Banners', icon: ImageIcon },
  { id: 'messages', label: 'Messages', icon: Mail },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AdminPage: React.FC<AdminPageProps> = ({ onNavigate }) => {
  const {
    authReady,
    user,
    isAdmin,
    isUsingCloudCatalog,
    games,
    categories,
    recentDownloads,
    signInWithGoogle,
    logout,
    seedCatalogToCloud,
    toggleGameFlag,
    removeGame,
    triggerApkDownload,
    loadAdminMessagesAndDownloads,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [editingGame, setEditingGame] = useState<GameRecord | null>(null);
  const [manageQuery, setManageQuery] = useState('');
  const [manageType, setManageType] = useState<'all' | 'game' | 'app'>('all');
  const [confirmDelete, setConfirmDelete] = useState<GameRecord | null>(null);
  const [storage, setStorage] = useState<StorageSummary | null>(null);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    if (!isAdmin || !user) return;
    void fetchStorageSummary(user).then(setStorage);
    void loadAdminMessagesAndDownloads();
  }, [isAdmin, loadAdminMessagesAndDownloads, user, games.length]);

  const totalGames = useMemo(() => games.filter((g) => g.type === 'game').length, [games]);
  const totalApps = useMemo(() => games.filter((g) => g.type === 'app').length, [games]);
  const totalDownloads = useMemo(
    () => games.reduce((sum, g) => sum + g.downloadCount, 0),
    [games],
  );
  const publishedCount = useMemo(() => games.filter((g) => g.published).length, [games]);

  const chartData = useMemo(
    () =>
      [...games]
        .sort((a, b) => b.downloadCount - a.downloadCount)
        .slice(0, 6)
        .map((g) => ({
          name: g.name.length > 18 ? `${g.name.slice(0, 17)}…` : g.name,
          downloads: g.downloadCount,
        })),
    [games],
  );

  const filteredManage = useMemo(() => {
    const q = manageQuery.trim().toLowerCase();
    return games
      .filter((g) => {
        if (manageType !== 'all' && g.type !== manageType) return false;
        if (!q) return true;
        return (
          g.name.toLowerCase().includes(q) ||
          g.categoryName.toLowerCase().includes(q) ||
          g.version.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }, [games, manageQuery, manageType]);

  // Loading auth state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#05070E] flex items-center justify-center text-sm text-slate-400">
        Verifying session...
      </div>
    );
  }

  // Secure Admin Login Screen
  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#05070E] relative z-10 flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full rsg-surface rounded-2xl p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2.5 text-xl font-extrabold font-display-face tracking-[0.08em] text-white">
              <BrandMark className="w-8 h-8" />
              <span>RSG ESPORT</span>
            </div>
            <span className="text-xs font-mono text-slate-500">/admin</span>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-center text-cyan-300 mb-3">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-3xl font-bold text-white uppercase">Admin Console Login</h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Sign in with your verified administrator Google account to upload APKs, manage releases, and edit homepage banners.
            </p>
          </div>

          {user && !isAdmin && (
            <div
              role="alert"
              className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-200 space-y-2"
            >
              <p className="font-semibold">Access Restricted</p>
              <p>
                Signed in as <span className="font-mono">{user.email}</span>, which is not an authorized administrator for RSG ESPORT.
              </p>
              <button
                type="button"
                onClick={() => void logout()}
                className="text-rose-300 underline hover:text-white"
              >
                Sign out and switch account
              </button>
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full py-3.5 px-5 rounded-lg rsg-btn-primary text-xs font-bold tracking-wider uppercase"
            >
              Continue with Google
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-700/80 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 inline-flex items-center justify-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeLabel = SIDEBAR_ITEMS.find((s) => s.id === tab)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-[#05070E] relative z-10 flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <aside className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-[#070B17] flex flex-col">
        <div className="h-16 px-5 border-b border-slate-800/80 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 text-lg font-extrabold font-display-face tracking-[0.08em] text-white whitespace-nowrap"
          >
            <BrandMark className="w-7 h-7" />
            <span>RSG ESPORT</span>
          </button>
          <span className="text-[11px] font-mono text-cyan-300">Admin</span>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:flex-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setEditingGame(null);
                  setTab(item.id);
                }}
                className={`inline-flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block p-4 border-t border-slate-800/80 space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">
              {user.displayName || 'Administrator'}
            </p>
            <p className="text-[11px] font-mono text-slate-500 truncate">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Store
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-rose-300 hover:border-rose-500/40 transition-colors"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-6 border-b border-slate-800/80 bg-[#060914]/90 backdrop-blur-md flex items-center justify-between gap-4 sticky top-0 z-20">
          <p className="text-xs text-slate-400 font-medium truncate">
            Admin <span className="mx-1.5 text-slate-600">/</span>{' '}
            <span className="text-white">{editingGame ? `Edit ${editingGame.name}` : activeLabel}</span>
          </p>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingGame(null);
                setTab('upload');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg rsg-btn-primary text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Upload APK
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="lg:hidden px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 whitespace-nowrap"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="p-6 lg:p-8 flex-1 space-y-8">
          {/* Prompt to seed cloud database once if viewing starter defaults */}
          {!isUsingCloudCatalog && tab === 'overview' && (
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/8 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-white">
                  Initialize Cloud Catalog in Firestore
                </p>
                <p className="text-xs text-slate-300">
                  Sync the 10 curated starter games & apps, 7 categories, and 3 banners into Firestore so edits persist across devices.
                </p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await seedCatalogToCloud();
                  } finally {
                    setSeeding(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg rsg-btn-primary text-xs font-bold uppercase tracking-wider whitespace-nowrap shrink-0"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? 'Syncing...' : 'Seed Starter Catalog'}
              </button>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-3xl font-bold text-white uppercase">Dashboard Overview</h1>
                <p className="text-xs text-slate-400 mt-1">
                  Live release metrics, storage usage, and download breakdown.
                </p>
              </div>

              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rsg-surface rounded-xl p-5 space-y-1">
                  <p className="text-xs text-slate-400">Total Games</p>
                  <p className="text-3xl font-mono font-bold tabular-nums text-white">{totalGames}</p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {publishedCount} / {games.length} published
                  </p>
                </div>
                <div className="rsg-surface rounded-xl p-5 space-y-1">
                  <p className="text-xs text-slate-400">Android Apps</p>
                  <p className="text-3xl font-mono font-bold tabular-nums text-white">{totalApps}</p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {categories.length} categories
                  </p>
                </div>
                <div className="rsg-surface rounded-xl p-5 space-y-1">
                  <p className="text-xs text-slate-400">Total Downloads</p>
                  <p className="text-3xl font-mono font-bold tabular-nums text-cyan-300">
                    {formatDownloadCount(totalDownloads)}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {totalDownloads.toLocaleString('en-US')} cumulative
                  </p>
                </div>
                <div className="rsg-surface rounded-xl p-5 space-y-1">
                  <p className="text-xs text-slate-400">Protected APK Vault</p>
                  <p className="text-3xl font-mono font-bold tabular-nums text-violet-300">
                    {storage ? storage.apkCount : '—'}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {storage ? `${storage.totalSizeLabel} · Cap ${storage.maxUploadSizeMb} MB` : 'Loading...'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
                {/* Bar Chart */}
                <div className="xl:col-span-3 rsg-surface rounded-xl p-6 space-y-4">
                  <h2 className="text-lg font-bold text-white uppercase">
                    Top Downloaded Releases
                  </h2>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 24 }}>
                        <XAxis
                          dataKey="name"
                          tick={{ fill: '#94A3B8', fontSize: 11 }}
                          axisLine={{ stroke: '#1E293B' }}
                          tickLine={false}
                          interval={0}
                          angle={-18}
                          textAnchor="end"
                        />
                        <YAxis
                          tick={{ fill: '#94A3B8', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => formatDownloadCount(Number(v))}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(34, 211, 238, 0.08)' }}
                          contentStyle={{
                            backgroundColor: '#0B1124',
                            border: '1px solid rgba(148, 163, 184, 0.25)',
                            borderRadius: '8px',
                            fontSize: '12px',
                            color: '#F1F5F9',
                          }}
                          formatter={(val: unknown) => [Number(val).toLocaleString('en-US'), 'Downloads']}
                        />
                        <Bar dataKey="downloads" fill="#22D3EE" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Recent Downloads Activity */}
                <div className="xl:col-span-2 rsg-surface rounded-xl p-6 space-y-4">
                  <h2 className="text-lg font-bold text-white uppercase">Recent Downloads</h2>
                  {recentDownloads.length === 0 ? (
                    <p className="text-xs text-slate-500 py-10 text-center">
                      Download any APK from the storefront to record live events here.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-800/80 text-xs max-h-72 overflow-y-auto pr-1">
                      {recentDownloads.slice(0, 10).map((evt) => (
                        <li key={evt.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-slate-200 font-medium truncate">{evt.gameName}</p>
                            <p className="text-slate-500 font-mono">v{evt.version}</p>
                          </div>
                          <span className="text-slate-500 font-mono tabular-nums shrink-0">
                            {new Date(evt.downloadedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* UPLOAD / EDIT TAB */}
          {tab === 'upload' && (
            <GameEditorForm
              initialGame={editingGame}
              onSaved={() => {
                setEditingGame(null);
                setTab('manage');
              }}
              onCancel={() => {
                setEditingGame(null);
                setTab('manage');
              }}
            />
          )}

          {/* MANAGE GAMES TAB */}
          {tab === 'manage' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white uppercase">
                    Manage Catalog
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Publish, feature, edit metadata, test APK downloads, or remove listings.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center bg-[#070B18] border border-slate-700/80 rounded-lg px-3">
                    <Search className="w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="search"
                      value={manageQuery}
                      onChange={(e) => setManageQuery(e.target.value)}
                      placeholder="Filter catalog..."
                      className="bg-transparent px-2.5 py-2 text-xs text-white focus:outline-none w-44"
                    />
                  </div>
                  <div className="inline-flex p-0.5 rounded-lg bg-[#070B18] border border-slate-700/80">
                    {(['all', 'game', 'app'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setManageType(t)}
                        className={`px-2.5 py-1.5 rounded text-xs capitalize transition-colors ${
                          manageType === t ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rsg-surface rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400 uppercase">
                      <th className="py-3 px-4">Release</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Version</th>
                      <th className="py-3 px-3 text-right">Size</th>
                      <th className="py-3 px-3 text-right">Downloads</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-xs">
                    {filteredManage.map((g) => (
                      <tr key={g.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <GameIcon
                              name={g.name}
                              category={g.categoryName}
                              type={g.type}
                              iconUrl={g.iconUrl}
                              accentTone={g.accentTone}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate max-w-[210px]">
                                {g.name}
                              </p>
                              <p className="text-[11px] text-slate-500 capitalize">
                                {g.type} · {g.releaseDate}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-300">{g.categoryName}</td>
                        <td className="py-3 px-3 font-mono tabular-nums text-slate-300">v{g.version}</td>
                        <td className="py-3 px-3 font-mono tabular-nums text-slate-300 text-right">
                          {g.fileSizeLabel}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-cyan-300 text-right">
                          {g.downloadCount.toLocaleString('en-US')}
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <span className={g.published ? 'text-emerald-400' : 'text-amber-300'}>
                            {g.published ? 'Published' : 'Draft'}
                          </span>
                          {g.featured && <span className="text-violet-300 ml-2">· Featured</span>}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => void toggleGameFlag(g, 'published')}
                              title={g.published ? 'Unpublish' : 'Publish'}
                              className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
                              aria-label={g.published ? `Unpublish ${g.name}` : `Publish ${g.name}`}
                            >
                              {g.published ? <Eye className="w-4 h-4 text-emerald-400" /> : <EyeOff className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleGameFlag(g, 'featured')}
                              title="Toggle featured"
                              className="p-1.5 rounded text-slate-400 hover:text-amber-300 hover:bg-slate-800"
                              aria-label={`Toggle featured for ${g.name}`}
                            >
                              <Star className={`w-4 h-4 ${g.featured ? 'fill-amber-300 text-amber-300' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void triggerApkDownload(g)}
                              title="Test APK download"
                              className="p-1.5 rounded text-slate-400 hover:text-cyan-300 hover:bg-slate-800"
                              aria-label={`Download ${g.name}`}
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingGame(g);
                                setTab('upload');
                              }}
                              title="Edit release"
                              className="p-1.5 rounded text-slate-400 hover:text-cyan-300 hover:bg-slate-800"
                              aria-label={`Edit ${g.name}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(g)}
                              title="Delete release"
                              className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                              aria-label={`Delete ${g.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'categories' && <CategoriesManager />}
          {tab === 'banners' && <BannersManager />}
          {tab === 'messages' && <MessagesInbox />}
          {tab === 'settings' && <SettingsManager />}
        </main>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full rsg-surface rounded-xl p-6 space-y-5">
            <div className="space-y-2">
              <h3 className="text-2xl font-bold text-white uppercase">Delete Release?</h3>
              <p className="text-sm text-slate-400">
                Permanently remove <span className="text-white font-semibold">{confirmDelete.name}</span> from the catalog? Custom uploaded APK files will also be removed from server storage.
              </p>
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = confirmDelete;
                  setConfirmDelete(null);
                  await removeGame(target);
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
