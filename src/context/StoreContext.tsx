import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  DEFAULT_BANNERS,
  DEFAULT_CATEGORIES,
  DEFAULT_GAMES,
  DEFAULT_SETTINGS,
} from '../data/defaultCatalog';
import {
  buildApkDownloadUrl,
  deleteApkFile,
  fetchServerDownloadStats,
  updateServerUploadLimit,
} from '../lib/api';
import {
  BLUEPRINT_LIMITS,
  slugify,
  type BannerRecord,
  type CategoryRecord,
  type ContactMessageRecord,
  type DownloadEventRecord,
  type GameRecord,
  type MessageStatus,
  type WebsiteSettingsRecord,
} from '../types/catalog';

function timestampToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export interface ToastNotice {
  id: string;
  tone: 'info' | 'success' | 'error';
  title: string;
  detail?: string;
}

export type GameInput = Omit<GameRecord, 'id' | 'isDefaultSeed' | 'createdAt' | 'updatedAt'>;
export type CategoryInput = Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>;
export type BannerInput = Omit<BannerRecord, 'id'>;

interface StoreContextValue {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  loadingCatalog: boolean;
  isUsingCloudCatalog: boolean;
  games: GameRecord[];
  publishedGames: GameRecord[];
  categories: CategoryRecord[];
  banners: BannerRecord[];
  activeBanners: BannerRecord[];
  settings: WebsiteSettingsRecord;
  recentDownloads: DownloadEventRecord[];
  cloudMessages: ContactMessageRecord[];
  toast: ToastNotice | null;
  showToast: (tone: ToastNotice['tone'], title: string, detail?: string) => void;
  dismissToast: () => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  triggerApkDownload: (game: GameRecord) => Promise<void>;
  seedCatalogToCloud: () => Promise<void>;
  saveGame: (input: GameInput, existingId?: string) => Promise<string>;
  toggleGameFlag: (game: GameRecord, field: 'published' | 'featured' | 'trending') => Promise<void>;
  removeGame: (game: GameRecord) => Promise<void>;
  saveCategory: (input: CategoryInput, existingId?: string) => Promise<void>;
  removeCategory: (categoryId: string) => Promise<void>;
  saveBanner: (input: BannerInput, existingId?: string) => Promise<void>;
  removeBanner: (bannerId: string) => Promise<void>;
  saveSettings: (next: WebsiteSettingsRecord) => Promise<void>;
  submitCloudContactMessage: (payload: {
    senderName: string;
    senderEmail: string;
    subject: string;
    message: string;
  }) => Promise<void>;
  loadAdminMessagesAndDownloads: () => Promise<void>;
  updateCloudMessageStatus: (id: string, status: MessageStatus) => Promise<void>;
  deleteCloudMessage: (id: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [isUsingCloudCatalog, setIsUsingCloudCatalog] = useState(false);

  const [rawGames, setRawGames] = useState<GameRecord[]>(DEFAULT_GAMES);
  const [categories, setCategories] = useState<CategoryRecord[]>(DEFAULT_CATEGORIES);
  const [banners, setBanners] = useState<BannerRecord[]>(DEFAULT_BANNERS);
  const [settings, setSettings] = useState<WebsiteSettingsRecord>(DEFAULT_SETTINGS);
  const [serverCounts, setServerCounts] = useState<Record<string, number>>({});
  const [serverRecent, setServerRecent] = useState<DownloadEventRecord[]>([]);
  const [cloudDownloads, setCloudDownloads] = useState<DownloadEventRecord[]>([]);
  const [cloudMessages, setCloudMessages] = useState<ContactMessageRecord[]>([]);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const showToast = useCallback((tone: ToastNotice['tone'], title: string, detail?: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, tone, title, detail });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Auth state observer
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser || !nextUser.emailVerified) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }
      const email = (nextUser.email || '').toLowerCase();
      if (email === BOOTSTRAPPED_ADMIN_EMAIL) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdmin(snap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Load catalog (one-time bounded queries for high Firestore quota efficiency)
  const refreshCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [statsRes, settingsSnap, catSnap, gameSnap, bannerSnap] = await Promise.all([
        fetchServerDownloadStats(),
        getDoc(doc(db, 'website_settings', 'main')).catch(() => null),
        getDocs(query(collection(db, 'categories'), where('sortOrder', '>=', 0), limit(40))).catch(() => null),
        getDocs(
          isAdmin
            ? query(collection(db, 'games'), limit(100))
            : query(collection(db, 'games'), where('published', '==', true), limit(60)),
        ).catch(() => null),
        getDocs(
          isAdmin
            ? query(collection(db, 'banners'), limit(30))
            : query(collection(db, 'banners'), where('active', '==', true), limit(15)),
        ).catch(() => null),
      ]);

      setServerCounts(statsRes.counts);
      setServerRecent(statsRes.recent);

      if (settingsSnap && settingsSnap.exists()) {
        const d = settingsSnap.data();
        setSettings({
          siteName: String(d.siteName || DEFAULT_SETTINGS.siteName),
          tagline: String(d.tagline || DEFAULT_SETTINGS.tagline),
          heroTitle: String(d.heroTitle || DEFAULT_SETTINGS.heroTitle),
          heroSubtitle: String(d.heroSubtitle || DEFAULT_SETTINGS.heroSubtitle),
          contactEmail: String(d.contactEmail || DEFAULT_SETTINGS.contactEmail),
          maxUploadSizeMb: Number(d.maxUploadSizeMb || DEFAULT_SETTINGS.maxUploadSizeMb),
          announcement: String(d.announcement || ''),
          maintenanceMode: Boolean(d.maintenanceMode),
          footerText: String(d.footerText || DEFAULT_SETTINGS.footerText),
        });
      } else {
        setSettings(DEFAULT_SETTINGS);
      }

      if (catSnap && !catSnap.empty) {
        const loadedCats: CategoryRecord[] = catSnap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              name: String(d.name || ''),
              slug: String(d.slug || docSnap.id),
              description: String(d.description || ''),
              type: (d.type === 'app' || d.type === 'both' ? d.type : 'game') as CategoryRecord['type'],
              sortOrder: Number(d.sortOrder || 0),
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setCategories(loadedCats);
      } else {
        setCategories(DEFAULT_CATEGORIES);
      }

      if (gameSnap && !gameSnap.empty) {
        const loadedGames: GameRecord[] = gameSnap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            slug: String(d.slug || docSnap.id),
            name: String(d.name || ''),
            type: d.type === 'app' ? 'app' : 'game',
            shortDescription: String(d.shortDescription || ''),
            fullDescription: String(d.fullDescription || ''),
            features: Array.isArray(d.features) ? d.features.map(String) : [],
            categoryId: String(d.categoryId || ''),
            categoryName: String(d.categoryName || ''),
            developer: String(d.developer || 'RSG Partner'),
            version: String(d.version || '1.0.0'),
            fileSizeLabel: String(d.fileSizeLabel || '0 MB'),
            fileSizeBytes: Number(d.fileSizeBytes || 0),
            androidRequirement: String(d.androidRequirement || 'Android 9.0+'),
            architecture: String(d.architecture || 'arm64-v8a'),
            packageName: String(d.packageName || 'gg.rsgesport.app'),
            apkFileId: String(d.apkFileId || ''),
            sha256: String(d.sha256 || ''),
            iconUrl: String(d.iconUrl || ''),
            bannerUrl: String(d.bannerUrl || ''),
            screenshots: Array.isArray(d.screenshots) ? d.screenshots.map(String) : [],
            accentTone: d.accentTone === 'violet' || d.accentTone === 'blue' ? d.accentTone : 'cyan',
            rating: Number(d.rating || 4.6),
            downloadCount: Number(d.downloadCount || 0),
            releaseDate: String(d.releaseDate || '2026-12-01'),
            published: Boolean(d.published),
            featured: Boolean(d.featured),
            trending: Boolean(d.trending),
            isDefaultSeed: false,
            createdAt: timestampToIso(d.createdAt),
            updatedAt: timestampToIso(d.updatedAt),
          };
        });
        setRawGames(loadedGames);
        setIsUsingCloudCatalog(true);
      } else {
        setRawGames(DEFAULT_GAMES);
        setIsUsingCloudCatalog(false);
      }

      if (bannerSnap && !bannerSnap.empty) {
        const loadedBanners: BannerRecord[] = bannerSnap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              title: String(d.title || ''),
              subtitle: String(d.subtitle || ''),
              ctaLabel: String(d.ctaLabel || 'View Game'),
              gameId: String(d.gameId || ''),
              gameSlug: String(d.gameSlug || ''),
              imageUrl: String(d.imageUrl || ''),
              active: Boolean(d.active),
              sortOrder: Number(d.sortOrder || 0),
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setBanners(loadedBanners);
      } else {
        setBanners(DEFAULT_BANNERS);
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady) return;
    void refreshCatalog();
  }, [authReady, refreshCatalog]);

  // Merge base catalog download counts with persistent live server download counters
  const games = useMemo(() => {
    return rawGames.map((g) => ({
      ...g,
      downloadCount: g.downloadCount + (serverCounts[g.id] || 0),
    }));
  }, [rawGames, serverCounts]);

  const publishedGames = useMemo(() => games.filter((g) => g.published), [games]);
  const activeBanners = useMemo(() => banners.filter((b) => b.active), [banners]);

  const recentDownloads = useMemo(() => {
    const merged = [...serverRecent, ...cloudDownloads];
    merged.sort((a, b) => new Date(b.downloadedAt).getTime() - new Date(a.downloadedAt).getTime());
    return merged.slice(0, 25);
  }, [serverRecent, cloudDownloads]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
      showToast('success', 'Signed in', 'Your Google account is now connected.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      showToast('error', 'Sign-in failed', msg);
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setCloudDownloads([]);
    setCloudMessages([]);
    showToast('info', 'Signed out', 'Admin session ended.');
  }, [showToast]);

  const triggerApkDownload = useCallback(
    async (game: GameRecord) => {
      if (!game.apkFileId) {
        showToast('error', 'APK unavailable', 'No package file is linked to this release yet.');
        return;
      }

      const url = buildApkDownloadUrl(game.apkFileId, game.id, game.name, game.version);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', '');
      document.body.appendChild(link);
      link.click();
      link.remove();

      setServerCounts((prev) => ({
        ...prev,
        [game.id]: (prev[game.id] || 0) + 1,
      }));
      setServerRecent((prev) => [
        {
          id: `local-${Date.now()}`,
          gameId: game.id,
          gameName: game.name,
          version: game.version,
          downloadedAt: new Date().toISOString(),
          source: 'server',
        },
        ...prev.slice(0, 20),
      ]);

      showToast(
        'success',
        `Downloading ${game.name} v${game.version}`,
        `${game.fileSizeLabel} · Package verified by RSG ESPORT`,
      );

      // Atomic Firestore audit write when authenticated & catalog is persisted in Firestore
      if (!game.isDefaultSeed && user && user.emailVerified) {
        const gameRef = doc(db, 'games', game.id);
        const dlId = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const dlRef = doc(db, 'downloads', dlId);
        try {
          const currentSnap = await getDoc(gameRef);
          if (currentSnap.exists()) {
            const currentCount = Number(currentSnap.data().downloadCount || 0);
            const batch = writeBatch(db);
            batch.update(gameRef, { downloadCount: currentCount + 1 });
            batch.set(dlRef, {
              gameId: game.id,
              gameName: game.name.slice(0, 100),
              version: game.version.slice(0, 32),
              userId: user.uid,
              downloadedAt: serverTimestamp(),
            });
            await batch.commit();
          }
        } catch {
          // Non-blocking: file download already succeeded and server stats recorded it
        }
      }
    },
    [showToast, user],
  );

  // Explicit admin action to seed the starter catalog into Firestore (never auto-runs on mount)
  const seedCatalogToCloud = useCallback(async () => {
    if (!isAdmin || !user) throw new Error('Verified administrator sign-in required.');

    try {
      // 1. Seed categories & settings first
      const batch1 = writeBatch(db);
      for (const cat of DEFAULT_CATEGORIES) {
        batch1.set(doc(db, 'categories', cat.id), {
          name: cat.name.slice(0, BLUEPRINT_LIMITS.category.nameMax),
          slug: cat.slug.slice(0, BLUEPRINT_LIMITS.category.slugMax),
          description: cat.description.slice(0, BLUEPRINT_LIMITS.category.descriptionMax),
          type: cat.type,
          sortOrder: cat.sortOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch1.set(doc(db, 'website_settings', 'main'), {
        ...DEFAULT_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      await batch1.commit();

      // 2. Seed games (<= 10 docs)
      const batch2 = writeBatch(db);
      for (const g of DEFAULT_GAMES) {
        batch2.set(doc(db, 'games', g.id), {
          slug: g.slug,
          name: g.name,
          type: g.type,
          shortDescription: g.shortDescription,
          fullDescription: g.fullDescription,
          features: g.features.slice(0, BLUEPRINT_LIMITS.game.maxFeatures),
          categoryId: g.categoryId,
          categoryName: g.categoryName,
          developer: g.developer,
          version: g.version,
          fileSizeLabel: g.fileSizeLabel,
          fileSizeBytes: g.fileSizeBytes,
          androidRequirement: g.androidRequirement,
          architecture: g.architecture,
          packageName: g.packageName,
          apkFileId: g.apkFileId,
          sha256: g.sha256,
          iconUrl: g.iconUrl,
          bannerUrl: g.bannerUrl,
          screenshots: g.screenshots.slice(0, BLUEPRINT_LIMITS.game.maxScreenshots),
          accentTone: g.accentTone,
          rating: g.rating,
          downloadCount: g.downloadCount,
          releaseDate: g.releaseDate,
          published: g.published,
          featured: g.featured,
          trending: g.trending,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch2.commit();

      // 3. Seed banners (games now exist for relational exists() rule check)
      const batch3 = writeBatch(db);
      for (const b of DEFAULT_BANNERS) {
        batch3.set(doc(db, 'banners', b.id), {
          title: b.title,
          subtitle: b.subtitle,
          ctaLabel: b.ctaLabel,
          gameId: b.gameId,
          gameSlug: b.gameSlug,
          imageUrl: b.imageUrl,
          active: b.active,
          sortOrder: b.sortOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch3.commit();

      await refreshCatalog();
      showToast('success', 'Catalog synced to Firestore', '10 games & apps, 7 categories, and 3 banners saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'games/categories/banners');
    }
  }, [isAdmin, refreshCatalog, showToast, user]);

  const saveGame = useCallback(
    async (input: GameInput, existingId?: string): Promise<string> => {
      if (!isAdmin || !user) throw new Error('Administrator authorization required.');

      const cleanSlug = slugify(input.slug || input.name, BLUEPRINT_LIMITS.game.slugMax);
      if (cleanSlug.length < 2) throw new Error('Please enter a valid game title or slug.');

      const docId = existingId || `${input.type}-${cleanSlug.slice(0, 48)}-${Date.now().toString(36)}`;
      const payload = {
        slug: cleanSlug,
        name: input.name.trim().slice(0, BLUEPRINT_LIMITS.game.nameMax),
        type: input.type,
        shortDescription: input.shortDescription.trim().slice(0, BLUEPRINT_LIMITS.game.shortDescMax),
        fullDescription: input.fullDescription.trim().slice(0, BLUEPRINT_LIMITS.game.fullDescMax),
        features: input.features
          .map((f) => f.trim().slice(0, 200))
          .filter(Boolean)
          .slice(0, BLUEPRINT_LIMITS.game.maxFeatures),
        categoryId: input.categoryId.trim().slice(0, 64),
        categoryName: input.categoryName.trim().slice(0, 60),
        developer: input.developer.trim().slice(0, BLUEPRINT_LIMITS.game.developerMax),
        version: input.version.trim().slice(0, BLUEPRINT_LIMITS.game.versionMax),
        fileSizeLabel: input.fileSizeLabel.trim().slice(0, BLUEPRINT_LIMITS.game.fileSizeLabelMax),
        fileSizeBytes: Math.max(0, Math.min(BLUEPRINT_LIMITS.game.maxFileSizeBytes, Number(input.fileSizeBytes) || 0)),
        androidRequirement: input.androidRequirement.trim().slice(0, BLUEPRINT_LIMITS.game.androidReqMax),
        architecture: input.architecture.trim().slice(0, BLUEPRINT_LIMITS.game.archMax),
        packageName: input.packageName.trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, BLUEPRINT_LIMITS.game.packageNameMax) || 'gg.rsgesport.app',
        apkFileId: input.apkFileId.trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, BLUEPRINT_LIMITS.game.apkFileIdMax),
        sha256: input.sha256.trim().slice(0, BLUEPRINT_LIMITS.game.sha256Max),
        iconUrl: input.iconUrl.trim().slice(0, BLUEPRINT_LIMITS.game.urlMax),
        bannerUrl: input.bannerUrl.trim().slice(0, BLUEPRINT_LIMITS.game.urlMax),
        screenshots: input.screenshots
          .map((s) => s.trim().slice(0, BLUEPRINT_LIMITS.game.urlMax))
          .filter(Boolean)
          .slice(0, BLUEPRINT_LIMITS.game.maxScreenshots),
        accentTone: input.accentTone,
        rating: Math.max(0, Math.min(5, Number(input.rating) || 4.5)),
        downloadCount: Math.max(0, Math.min(1_000_000_000, Math.round(Number(input.downloadCount) || 0))),
        releaseDate: BLUEPRINT_LIMITS.datePattern.test(input.releaseDate)
          ? input.releaseDate
          : new Date().toISOString().slice(0, 10),
        published: Boolean(input.published),
        featured: Boolean(input.featured),
        trending: Boolean(input.trending),
      };

      const targetRef = doc(db, 'games', docId);
      try {
        const existsSnap = existingId ? await getDoc(targetRef) : null;
        if (existsSnap && existsSnap.exists()) {
          await updateDoc(targetRef, {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(targetRef, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await refreshCatalog();
        showToast('success', existingId ? 'Release updated' : 'Release published', payload.name);
        return docId;
      } catch (error) {
        handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `games/${docId}`);
      }
    },
    [isAdmin, refreshCatalog, showToast, user],
  );

  const toggleGameFlag = useCallback(
    async (game: GameRecord, field: 'published' | 'featured' | 'trending') => {
      if (!isAdmin || !user) throw new Error('Administrator authorization required.');
      const targetRef = doc(db, 'games', game.id);
      try {
        const snap = await getDoc(targetRef);
        if (!snap.exists()) {
          // Persist starter catalog item on first toggle
          const { id: _id, isDefaultSeed: _seed, createdAt: _c, updatedAt: _u, ...rest } = game;
          await saveGame({ ...rest, downloadCount: Math.max(0, game.downloadCount - (serverCounts[game.id] || 0)), [field]: !game[field] }, game.id);
          return;
        }
        await updateDoc(targetRef, {
          [field]: !game[field],
          updatedAt: serverTimestamp(),
        });
        await refreshCatalog();
        showToast('success', 'Catalog updated', `${game.name} ${field} set to ${!game[field] ? 'On' : 'Off'}.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `games/${game.id}`);
      }
    },
    [isAdmin, refreshCatalog, saveGame, serverCounts, showToast, user],
  );

  const removeGame = useCallback(
    async (game: GameRecord) => {
      if (!isAdmin || !user) throw new Error('Administrator authorization required.');
      try {
        if (!game.isDefaultSeed) {
          await deleteDoc(doc(db, 'games', game.id));
        }
        if (game.apkFileId) {
          await deleteApkFile(user, game.apkFileId).catch(() => null);
        }
        await refreshCatalog();
        showToast('info', 'Entry deleted', `${game.name} removed from catalog.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `games/${game.id}`);
      }
    },
    [isAdmin, refreshCatalog, showToast, user],
  );

  const saveCategory = useCallback(
    async (input: CategoryInput, existingId?: string) => {
      if (!isAdmin || !user) throw new Error('Administrator authorization required.');
      const cleanSlug = slugify(input.slug || input.name, BLUEPRINT_LIMITS.category.slugMax);
      const docId = existingId || `cat-${cleanSlug}`;
      const ref = doc(db, 'categories', docId);
      const data = {
        name: input.name.trim().slice(0, BLUEPRINT_LIMITS.category.nameMax),
        slug: cleanSlug,
        description: input.description.trim().slice(0, BLUEPRINT_LIMITS.category.descriptionMax),
        type: input.type,
        sortOrder: Math.max(0, Math.min(999, Math.round(Number(input.sortOrder) || 0))),
      };
      try {
        const snap = existingId ? await getDoc(ref) : null;
        if (snap && snap.exists()) {
          await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
        } else {
          await setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        }
        await refreshCatalog();
        showToast('success', 'Category saved', data.name);
      } catch (error) {
        handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `categories/${docId}`);
      }
    },
    [isAdmin, refreshCatalog, showToast, user],
  );

  const removeCategory = useCallback(
    async (categoryId: string) => {
      if (!isAdmin || !user) throw new Error('Administrator authorization required.');
      try {
        await deleteDoc(doc(db, 'categories', categoryId));
        await refreshCatalog();
        showToast('info', 'Category deleted');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
      }
    },
    [isAdmin, refreshCatalog, showToast, user],
  );

  const saveBanner = useCallback(
    async (input: BannerInput, existingId?: string) => {
      if (!isAdmin || !user) throw new Error('Administrator authorization required.');
      const docId = existingId || `banner-${slugify(input.title, 40)}-${Date.now().toString(36)}`;
      const ref = doc(db, 'banners', docId);
      const data = {
        title: input.title.trim().slice(0, BLUEPRINT_LIMITS.banner.titleMax),
        subtitle: input.subtitle.trim().slice(0, BLUEPRINT_LIMITS.banner.subtitleMax),
        ctaLabel: input.ctaLabel.trim().slice(0, BLUEPRINT_LIMITS.banner.ctaMax),
        gameId: input.gameId.trim(),
        gameSlug: slugify(input.gameSlug, 96),
        imageUrl: input.imageUrl.trim().slice(0, 500),
        active: Boolean(input.active),
        sortOrder: Math.max(0, Math.min(99, Math.round(Number(input.sortOrder) || 0))),
      };
      try {
        const snap = existingId ? await getDoc(ref) : null;
        if (snap && snap.exists()) {
          await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
        } else {
          // Ensure linked game exists in Firestore for relational integrity check
          const gameRef = doc(db, 'games', data.gameId);
          const gameSnap = await getDoc(gameRef);
          if (!gameSnap.exists()) {
            const localGame = rawGames.find((g) => g.id === data.gameId);
            if (!localGame) throw new Error('Linked game must be saved to Firestore first.');
            const { id: _id, isDefaultSeed: _s, createdAt: _c, updatedAt: _u, ...rest } = localGame;
            await setDoc(gameRef, { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          }
          await setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        }
        await refreshCatalog();
        showToast('success', 'Banner saved', data.title);
      } catch (error) {
        handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `banners/${docId}`);
      }
    },
    [isAdmin, rawGames, refreshCatalog, showToast, user],
  );

  const removeBanner = useCallback(
    async (bannerId: string) => {
      if (!isAdmin || !user) throw new Error('Administrator authorization required.');
      try {
        await deleteDoc(doc(db, 'banners', bannerId));
        await refreshCatalog();
        showToast('info', 'Banner deleted');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `banners/${bannerId}`);
      }
    },
    [isAdmin, refreshCatalog, showToast, user],
  );

  const saveSettings = useCallback(
    async (next: WebsiteSettingsRecord) => {
      if (!isAdmin || !user) throw new Error('Administrator authorization required.');
      const clean: WebsiteSettingsRecord = {
        siteName: next.siteName.trim().slice(0, BLUEPRINT_LIMITS.settings.siteNameMax) || 'RSG ESPORT',
        tagline: next.tagline.trim().slice(0, BLUEPRINT_LIMITS.settings.taglineMax),
        heroTitle: next.heroTitle.trim().slice(0, BLUEPRINT_LIMITS.settings.heroTitleMax),
        heroSubtitle: next.heroSubtitle.trim().slice(0, BLUEPRINT_LIMITS.settings.heroSubtitleMax),
        contactEmail: next.contactEmail.trim().slice(0, BLUEPRINT_LIMITS.settings.contactEmailMax),
        maxUploadSizeMb: Math.max(
          BLUEPRINT_LIMITS.settings.minUploadMb,
          Math.min(BLUEPRINT_LIMITS.settings.maxUploadMb, Math.round(Number(next.maxUploadSizeMb) || 150)),
        ),
        announcement: next.announcement.trim().slice(0, BLUEPRINT_LIMITS.settings.announcementMax),
        maintenanceMode: Boolean(next.maintenanceMode),
        footerText: next.footerText.trim().slice(0, BLUEPRINT_LIMITS.settings.footerTextMax),
      };
      try {
        await setDoc(doc(db, 'website_settings', 'main'), {
          ...clean,
          updatedAt: serverTimestamp(),
        });
        await updateServerUploadLimit(user, clean.maxUploadSizeMb).catch(() => null);
        setSettings(clean);
        showToast('success', 'Settings saved', 'Storefront and upload limits updated.');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'website_settings/main');
      }
    },
    [isAdmin, showToast, user],
  );

  const submitCloudContactMessage = useCallback(
    async (payload: { senderName: string; senderEmail: string; subject: string; message: string }) => {
      if (!user || !user.emailVerified) {
        throw new Error('Verified sign-in required for cloud inbox submission.');
      }
      const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      try {
        await setDoc(doc(db, 'contact_messages', msgId), {
          senderName: payload.senderName.trim().slice(0, BLUEPRINT_LIMITS.contact.nameMax),
          senderEmail: payload.senderEmail.trim().slice(0, BLUEPRINT_LIMITS.contact.emailMax),
          subject: payload.subject.trim().slice(0, BLUEPRINT_LIMITS.contact.subjectMax),
          message: payload.message.trim().slice(0, BLUEPRINT_LIMITS.contact.messageMax),
          userId: user.uid,
          status: 'new',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `contact_messages/${msgId}`);
      }
    },
    [user],
  );

  const loadAdminMessagesAndDownloads = useCallback(async () => {
    if (!isAdmin || !user) return;
    try {
      const [msgSnap, dlSnap] = await Promise.all([
        getDocs(query(collection(db, 'contact_messages'), limit(50))),
        getDocs(query(collection(db, 'downloads'), limit(50))),
      ]);
      setCloudMessages(
        msgSnap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            senderName: String(v.senderName || ''),
            senderEmail: String(v.senderEmail || ''),
            subject: String(v.subject || ''),
            message: String(v.message || ''),
            status: (v.status === 'read' || v.status === 'resolved' ? v.status : 'new') as MessageStatus,
            createdAt: timestampToIso(v.createdAt),
            source: 'cloud',
          };
        }),
      );
      setCloudDownloads(
        dlSnap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            gameId: String(v.gameId || ''),
            gameName: String(v.gameName || ''),
            version: String(v.version || ''),
            downloadedAt: timestampToIso(v.downloadedAt),
            source: 'cloud',
          };
        }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'contact_messages/downloads');
    }
  }, [isAdmin, user]);

  const updateCloudMessageStatus = useCallback(
    async (id: string, status: MessageStatus) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'contact_messages', id), {
          status,
          updatedAt: serverTimestamp(),
        });
        setCloudMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `contact_messages/${id}`);
      }
    },
    [isAdmin],
  );

  const deleteCloudMessage = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'contact_messages', id));
        setCloudMessages((prev) => prev.filter((m) => m.id !== id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `contact_messages/${id}`);
      }
    },
    [isAdmin],
  );

  const value: StoreContextValue = {
    authReady,
    user,
    isAdmin,
    loadingCatalog,
    isUsingCloudCatalog,
    games,
    publishedGames,
    categories,
    banners,
    activeBanners,
    settings,
    recentDownloads,
    cloudMessages,
    toast,
    showToast,
    dismissToast,
    signInWithGoogle,
    logout,
    refreshCatalog,
    triggerApkDownload,
    seedCatalogToCloud,
    saveGame,
    toggleGameFlag,
    removeGame,
    saveCategory,
    removeCategory,
    saveBanner,
    removeBanner,
    saveSettings,
    submitCloudContactMessage,
    loadAdminMessagesAndDownloads,
    updateCloudMessageStatus,
    deleteCloudMessage,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
