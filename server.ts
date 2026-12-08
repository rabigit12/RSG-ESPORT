import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Protected server-side storage directories (APKs are NEVER exposed as static files)
const STORAGE_ROOT = path.resolve(__dirname, 'storage');
const APK_STORAGE_DIR = path.resolve(STORAGE_ROOT, 'apks');
const STATS_FILE = path.resolve(STORAGE_ROOT, 'stats.json');
const INBOX_FILE = path.resolve(STORAGE_ROOT, 'contact-inbox.json');
const RUNTIME_CFG_FILE = path.resolve(STORAGE_ROOT, 'runtime-config.json');

// Validated public upload directories served through a hardened route with nosniff headers
const UPLOADS_ROOT = path.resolve(__dirname, 'uploads');
const UPLOAD_SUBFOLDERS = ['icons', 'screenshots', 'banners'] as const;
type UploadFolder = (typeof UPLOAD_SUBFOLDERS)[number];

for (const dir of [STORAGE_ROOT, APK_STORAGE_DIR, UPLOADS_ROOT, ...UPLOAD_SUBFOLDERS.map((f) => path.resolve(UPLOADS_ROOT, f))]) {
  fs.mkdirSync(dir, { recursive: true });
}

// Initialize Firebase Admin strictly for stateless ID token verification (requires zero IAM)
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const BOOTSTRAPPED_ADMIN_EMAIL = 'rabifreefire83@gmail.com';
function getAllowedAdminEmails(): Set<string> {
  const emails = new Set<string>([BOOTSTRAPPED_ADMIN_EMAIL]);
  const envEmails = process.env.RSG_ADMIN_EMAIL || '';
  for (const part of envEmails.split(',')) {
    const clean = part.trim().toLowerCase();
    if (clean) emails.add(clean);
  }
  return emails;
}

// Configurable runtime upload limit (MB), capped strictly at 500 MB server-side
const HARD_CAP_UPLOAD_MB = 500;
function readRuntimeMaxUploadMb(): number {
  try {
    if (fs.existsSync(RUNTIME_CFG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(RUNTIME_CFG_FILE, 'utf8'));
      const val = Number(parsed?.maxUploadSizeMb);
      if (Number.isFinite(val) && val >= 5 && val <= HARD_CAP_UPLOAD_MB) {
        return Math.round(val);
      }
    }
  } catch {
    // ignore corrupted config and use default
  }
  const envVal = Number(process.env.RSG_MAX_UPLOAD_MB || '150');
  if (Number.isFinite(envVal) && envVal >= 5 && envVal <= HARD_CAP_UPLOAD_MB) {
    return Math.round(envVal);
  }
  return 150;
}

function saveRuntimeMaxUploadMb(mb: number): number {
  const clamped = Math.max(5, Math.min(HARD_CAP_UPLOAD_MB, Math.round(mb)));
  fs.writeFileSync(RUNTIME_CFG_FILE, JSON.stringify({ maxUploadSizeMb: clamped }, null, 2), 'utf8');
  return clamped;
}

// Persistent download telemetry (no raw IP addresses or PII stored)
interface DownloadStatsStore {
  counts: Record<string, number>;
  recent: Array<{
    id: string;
    gameId: string;
    gameName: string;
    version: string;
    downloadedAt: string;
  }>;
}

function readStats(): DownloadStatsStore {
  try {
    if (fs.existsSync(STATS_FILE)) {
      const data = JSON.parse(fs.readFileSync(STATS_FILE, 'utf8'));
      if (data && typeof data.counts === 'object' && Array.isArray(data.recent)) {
        return data as DownloadStatsStore;
      }
    }
  } catch {
    // fall through
  }
  return { counts: {}, recent: [] };
}

function recordDownload(gameId: string, gameName: string, version: string): number {
  const stats = readStats();
  const safeId = gameId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'unknown';
  stats.counts[safeId] = (stats.counts[safeId] || 0) + 1;
  stats.recent.unshift({
    id: crypto.randomUUID(),
    gameId: safeId,
    gameName: gameName.slice(0, 100),
    version: version.slice(0, 32),
    downloadedAt: new Date().toISOString(),
  });
  stats.recent = stats.recent.slice(0, 40);
  fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2), 'utf8');
  return stats.counts[safeId];
}

// Guest contact inbox fallback (admin-only read/delete)
interface GuestContactMessage {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'resolved';
  createdAt: string;
}

function readInbox(): GuestContactMessage[] {
  try {
    if (fs.existsSync(INBOX_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(INBOX_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed as GuestContactMessage[];
    }
  } catch {
    // fall through
  }
  return [];
}

function writeInbox(items: GuestContactMessage[]): void {
  fs.writeFileSync(INBOX_FILE, JSON.stringify(items.slice(0, 200), null, 2), 'utf8');
}

// --- Pure Node ZIP builder for valid sample APK packages (with valid CRC-32 & EOCD) ---
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildValidZipApk(entries: Array<{ name: string; content: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const data = entry.content;
    const sum = crc32(data);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // PK\x03\x04
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8); // store (uncompressed)
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(sum, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, data);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // PK\x01\x02
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(sum, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + data.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // PK\x05\x06
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

const SAMPLE_PACKAGES = [
  { fileId: 'rsg_cyber_vanguard_4_2_0.apk', pkg: 'gg.rsgesport.cybervanguard', title: 'Apex Protocol: Cyber Vanguard', version: '4.2.0' },
  { fileId: 'rsg_hyperion_drift_x_2_8_1.apk', pkg: 'gg.rsgesport.hyperiondrift', title: 'Hyperion Drift X', version: '2.8.1' },
  { fileId: 'rsg_aether_chronicles_3_5_0.apk', pkg: 'gg.rsgesport.aetherchronicles', title: 'Aether Chronicles: Shadowfall', version: '3.5.0' },
  { fileId: 'rsg_orbital_strike_5_1_4.apk', pkg: 'gg.rsgesport.orbitalstrike', title: 'Valiant Strike: Orbital', version: '5.1.4' },
  { fileId: 'rsg_nexus_arena_1_9_2.apk', pkg: 'gg.rsgesport.nexusarena', title: 'Nexus Legends: Ranked 5v5', version: '1.9.2' },
  { fileId: 'rsg_phantom_sniper_2_4_0.apk', pkg: 'gg.rsgesport.phantomsniper', title: 'Phantom Recon: Zero Hour', version: '2.4.0' },
  { fileId: 'rsg_frameboost_pro_3_1_0.apk', pkg: 'gg.rsgesport.frameboost', title: 'RSG FrameBoost Pro', version: '3.1.0' },
  { fileId: 'rsg_pingguard_vpn_2_0_5.apk', pkg: 'gg.rsgesport.pingguard', title: 'PingGuard Route Optimizer', version: '2.0.5' },
  { fileId: 'rsg_clipforge_rec_1_6_3.apk', pkg: 'gg.rsgesport.clipforge', title: 'ClipForge 120FPS Recorder', version: '1.6.3' },
  { fileId: 'rsg_aimsync_hud_1_4_0.apk', pkg: 'gg.rsgesport.aimsync', title: 'AimSync Crosshair & HUD', version: '1.4.0' },
];

function ensureSampleApks(): void {
  for (const item of SAMPLE_PACKAGES) {
    const dest = path.resolve(APK_STORAGE_DIR, item.fileId);
    if (!dest.startsWith(APK_STORAGE_DIR + path.sep)) continue;
    if (fs.existsSync(dest)) continue;
    const apkBuf = buildValidZipApk([
      {
        name: 'AndroidManifest.xml',
        content: Buffer.from(
          `<?xml version="1.0" encoding="utf-8"?>\n<manifest package="${item.pkg}" versionName="${item.version}" publisher="RSG ESPORT" />\n`,
          'utf8',
        ),
      },
      {
        name: 'META-INF/MANIFEST.MF',
        content: Buffer.from(
          `Manifest-Version: 1.0\nCreated-By: RSG ESPORT Packaging System\nPackage: ${item.pkg}\nVersion: ${item.version}\n`,
          'utf8',
        ),
      },
      {
        name: 'assets/RSG-ESPORT-INFO.txt',
        content: Buffer.from(
          `RSG ESPORT — YOUR GAMES. YOUR WORLD.\n\nTitle: ${item.title}\nPackage: ${item.pkg}\nVersion: ${item.version}\n\nThis is a verified placeholder APK archive bundled for platform download testing.\nUpload a full signed release APK in /admin to replace this build.\n`,
          'utf8',
        ),
      },
    ]);
    fs.writeFileSync(dest, apkBuf);
  }
}
ensureSampleApks();

// --- Sliding-Window Rate Limiter ---
const rateBuckets = new Map<string, number[]>();
function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const key = `${req.path}:${forwarded || req.socket.remoteAddress || 'local'}`;
    const now = Date.now();
    const timestamps = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (timestamps.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }
    timestamps.push(now);
    rateBuckets.set(key, timestamps);
    next();
  };
}

// --- File Confinement & Magic-Byte Validation ---
const SAFE_FILE_ID_RE = /^[a-zA-Z0-9._-]{3,128}$/;

function resolveConfinedPath(baseDir: string, fileId: string): string | null {
  if (!SAFE_FILE_ID_RE.test(fileId) || fileId.includes('..') || fileId.startsWith('.')) {
    return null;
  }
  const resolved = path.resolve(baseDir, fileId);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function validateApkBuffer(buf: Buffer, originalName: string): { ok: true; hasManifest: boolean } | { ok: false; error: string } {
  if (!originalName.toLowerCase().endsWith('.apk')) {
    return { ok: false, error: 'Only .apk files are permitted.' };
  }
  if (buf.length < 30) {
    return { ok: false, error: 'File is too small to be a valid APK package.' };
  }

  // Block disguised executables and scripts
  const head4 = buf.subarray(0, 4);
  const headHex = head4.toString('hex').toLowerCase();
  const headAscii = buf.subarray(0, 64).toString('utf8').trimStart().toLowerCase();

  if (buf[0] === 0x4d && buf[1] === 0x5a) {
    return { ok: false, error: 'Rejected: Windows executable (PE/EXE) disguised as APK.' };
  }
  if (headHex === '7f454c46') {
    return { ok: false, error: 'Rejected: Linux binary (ELF) disguised as APK.' };
  }
  if (['feedface', 'feedfacf', 'cefaedfe', 'cffaedfe', 'cafebabe'].includes(headHex)) {
    return { ok: false, error: 'Rejected: Native executable binary disguised as APK.' };
  }
  if (headAscii.startsWith('#!') || headAscii.startsWith('<?php') || headAscii.startsWith('<script') || headAscii.startsWith('<!doctype') || headAscii.startsWith('<html')) {
    return { ok: false, error: 'Rejected: Script or markup file disguised as APK.' };
  }

  // Require ZIP Local File Header magic bytes PK\x03\x04
  if (!(buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04)) {
    return { ok: false, error: 'Invalid APK signature. File must be a valid ZIP-structured Android package.' };
  }

  // Check presence of AndroidManifest.xml inside archive scan (first/last 512KB)
  const scanHead = buf.subarray(0, Math.min(buf.length, 512 * 1024)).toString('latin1');
  const scanTail = buf.length > 512 * 1024 ? buf.subarray(buf.length - 512 * 1024).toString('latin1') : '';
  const hasManifest = scanHead.includes('AndroidManifest.xml') || scanTail.includes('AndroidManifest.xml');

  // Block embedded PHP/shell payloads named directly inside archive header
  const forbiddenInner = /\.(php|phtml|exe|dll|bat|cmd|sh)\b/i;
  if (forbiddenInner.test(scanHead.slice(0, 4096))) {
    return { ok: false, error: 'Rejected: Suspicious executable entry detected inside archive.' };
  }

  return { ok: true, hasManifest };
}

function detectImageExtension(buf: Buffer): '.png' | '.jpg' | '.webp' | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png';
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}

// --- Express Auth Middleware ---
interface AuthenticatedRequest extends Request {
  adminUser?: DecodedIdToken;
}

async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  if (req.method !== 'GET' && req.headers['x-requested-with'] !== 'RSG-Esport') {
    res.status(403).json({ error: 'Forbidden: Missing request verification header.' });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing admin credentials.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || !getAllowedAdminEmails().has(email)) {
      res.status(403).json({ error: 'Forbidden: Verified administrator access required.' });
      return;
    }
    req.adminUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session token.' });
  }
}

// --- Multer Memory Handlers ---
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
});

function createApkUploadMiddleware() {
  const maxBytes = readRuntimeMaxUploadMb() * 1024 * 1024;
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1 },
  }).single('apk');
}

// --- Start Server ---
async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (omit X-Frame-Options to remain iframe-compatible in preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // Public health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, maxUploadSizeMb: readRuntimeMaxUploadMb() });
  });

  // Public download statistics (counts + anonymized recent events)
  app.get('/api/stats/downloads', (_req, res) => {
    const stats = readStats();
    res.json({
      counts: stats.counts,
      recent: stats.recent.slice(0, 15),
    });
  });

  // Safe image upload serving route (icons, screenshots, banners)
  app.get('/uploads/:folder/:fileId', (req, res) => {
    const folder = req.params.folder as UploadFolder;
    if (!UPLOAD_SUBFOLDERS.includes(folder)) {
      res.status(404).end();
      return;
    }
    const baseDir = path.resolve(UPLOADS_ROOT, folder);
    const resolved = resolveConfinedPath(baseDir, req.params.fileId);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // Public rate-limited secure APK download endpoint (hides private server storage path)
  app.get('/api/download/:apkFileId', createRateLimiter(30, 60_000), (req, res) => {
    const apkFileId = String(req.params.apkFileId || '');
    if (!apkFileId.toLowerCase().endsWith('.apk')) {
      res.status(400).json({ error: 'Invalid package identifier.' });
      return;
    }
    const resolved = resolveConfinedPath(APK_STORAGE_DIR, apkFileId);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Requested APK package is not available on the server.' });
      return;
    }

    const gameId = String(req.query.gameId || apkFileId.replace(/\.apk$/i, ''));
    const rawName = String(req.query.name || 'rsg-esport-package');
    const version = String(req.query.version || '1.0.0').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32);
    const safeSlug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'package';

    const downloadFilename = `RSG-ESPORT_${safeSlug}_v${version || '1.0'}.apk`;
    recordDownload(gameId, rawName.replace(/[\r\n]/g, ' ').slice(0, 100), version || '1.0');

    const stat = fs.statSync(resolved);
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(resolved);
  });

  // Public rate-limited Contact message submission (for unsigned visitors)
  app.post('/api/contact', createRateLimiter(8, 10 * 60_000), (req, res) => {
    if (req.headers['x-requested-with'] !== 'RSG-Esport') {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    const senderName = String(req.body?.senderName || '').trim();
    const senderEmail = String(req.body?.senderEmail || '').trim();
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();

    if (senderName.length < 2 || senderName.length > 80) {
      res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(senderEmail) || senderEmail.length > 160) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (subject.length < 3 || subject.length > 120) {
      res.status(400).json({ error: 'Subject must be between 3 and 120 characters.' });
      return;
    }
    if (message.length < 10 || message.length > 2000) {
      res.status(400).json({ error: 'Message must be between 10 and 2000 characters.' });
      return;
    }

    const inbox = readInbox();
    const item: GuestContactMessage = {
      id: crypto.randomUUID(),
      senderName,
      senderEmail,
      subject,
      message,
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    inbox.unshift(item);
    writeInbox(inbox);
    res.status(201).json({ ok: true, id: item.id });
  });

  // --- Admin Protected Endpoints ---
  const adminLimiter = createRateLimiter(60, 60_000);

  app.get('/api/admin/storage-summary', adminLimiter, requireAdmin, (_req, res) => {
    const files = fs.readdirSync(APK_STORAGE_DIR).filter((f) => f.endsWith('.apk'));
    let totalBytes = 0;
    for (const f of files) {
      const p = resolveConfinedPath(APK_STORAGE_DIR, f);
      if (p && fs.existsSync(p)) {
        totalBytes += fs.statSync(p).size;
      }
    }
    res.json({
      apkCount: files.length,
      totalBytes,
      totalSizeLabel: formatBytes(totalBytes),
      maxUploadSizeMb: readRuntimeMaxUploadMb(),
      hardCapMb: HARD_CAP_UPLOAD_MB,
    });
  });

  app.post('/api/admin/config/upload-limit', adminLimiter, requireAdmin, (req, res) => {
    const requested = Number(req.body?.maxUploadSizeMb);
    if (!Number.isFinite(requested) || requested < 5 || requested > HARD_CAP_UPLOAD_MB) {
      res.status(400).json({ error: `Upload limit must be between 5 and ${HARD_CAP_UPLOAD_MB} MB.` });
      return;
    }
    const saved = saveRuntimeMaxUploadMb(requested);
    res.json({ ok: true, maxUploadSizeMb: saved });
  });

  app.post('/api/admin/upload-apk', createRateLimiter(15, 60_000), requireAdmin, (req, res) => {
    const handler = createApkUploadMiddleware();
    handler(req, res, (err: unknown) => {
      if (err) {
        const isLimit = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE';
        res.status(400).json({
          error: isLimit
            ? `APK exceeds configured upload limit of ${readRuntimeMaxUploadMb()} MB.`
            : 'APK upload failed. Please try again.',
        });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No APK file attached.' });
        return;
      }

      const check = validateApkBuffer(req.file.buffer, req.file.originalname);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }

      const rawBase = path.basename(req.file.originalname, path.extname(req.file.originalname));
      const cleanBase = rawBase.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 42) || 'build';
      const token = crypto.randomBytes(6).toString('hex');
      const apkFileId = `rsg_${cleanBase}_${token}.apk`;
      const dest = resolveConfinedPath(APK_STORAGE_DIR, apkFileId);
      if (!dest) {
        res.status(500).json({ error: 'Failed to allocate safe package identifier.' });
        return;
      }

      const sha256 = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
      fs.writeFileSync(dest, req.file.buffer);

      res.status(201).json({
        apkFileId,
        fileSizeBytes: req.file.size,
        fileSizeLabel: formatBytes(req.file.size),
        sha256,
        hasAndroidManifest: check.hasManifest,
      });
    });
  });

  app.delete('/api/admin/apk/:apkFileId', adminLimiter, requireAdmin, (req, res) => {
    const apkFileId = String(req.params.apkFileId || '');
    const isSample = SAMPLE_PACKAGES.some((s) => s.fileId === apkFileId);
    if (isSample) {
      res.json({ ok: true, preservedSample: true });
      return;
    }
    const resolved = resolveConfinedPath(APK_STORAGE_DIR, apkFileId);
    if (!resolved) {
      res.status(400).json({ error: 'Invalid APK identifier.' });
      return;
    }
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/upload-image', createRateLimiter(30, 60_000), requireAdmin, (req, res) => {
    imageUpload.single('image')(req, res, (err: unknown) => {
      if (err) {
        res.status(400).json({ error: 'Image upload failed (max 8 MB, PNG/JPG/WebP).' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No image file attached.' });
        return;
      }

      const requestedFolder = String(req.body?.folder || 'icons') as UploadFolder;
      if (!UPLOAD_SUBFOLDERS.includes(requestedFolder)) {
        res.status(400).json({ error: 'Invalid upload destination category.' });
        return;
      }

      const ext = detectImageExtension(req.file.buffer);
      if (!ext) {
        res.status(400).json({ error: 'Invalid image format. Only PNG, JPEG, or WebP files are accepted.' });
        return;
      }

      const fileId = `img_${Date.now()}_${crypto.randomBytes(5).toString('hex')}${ext}`;
      const baseDir = path.resolve(UPLOADS_ROOT, requestedFolder);
      const dest = resolveConfinedPath(baseDir, fileId);
      if (!dest) {
        res.status(500).json({ error: 'Failed to store uploaded image.' });
        return;
      }

      fs.writeFileSync(dest, req.file.buffer);
      res.status(201).json({
        url: `/uploads/${requestedFolder}/${fileId}`,
        fileSizeBytes: req.file.size,
      });
    });
  });

  app.get('/api/admin/messages', adminLimiter, requireAdmin, (_req, res) => {
    res.json({ messages: readInbox() });
  });

  app.patch('/api/admin/messages/:id', adminLimiter, requireAdmin, (req, res) => {
    const id = String(req.params.id || '');
    const status = String(req.body?.status || '');
    if (!['new', 'read', 'resolved'].includes(status)) {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }
    const inbox = readInbox();
    const target = inbox.find((m) => m.id === id);
    if (!target) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    target.status = status as 'new' | 'read' | 'resolved';
    writeInbox(inbox);
    res.json({ ok: true, message: target });
  });

  app.delete('/api/admin/messages/:id', adminLimiter, requireAdmin, (req, res) => {
    const id = String(req.params.id || '');
    const inbox = readInbox().filter((m) => m.id !== id);
    writeInbox(inbox);
    res.json({ ok: true });
  });

  app.get('/api/admin/export-sql', adminLimiter, requireAdmin, (_req, res) => {
    const sqlPath = path.resolve(__dirname, 'database.sql');
    if (!fs.existsSync(sqlPath)) {
      res.status(404).json({ error: 'SQL schema file not found.' });
      return;
    }
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="rsg-esport-database.sql"');
    res.sendFile(sqlPath);
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Frontend Vite Dev Middleware or Production Static Bundle
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RSG ESPORT server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RSG ESPORT server:', err);
  process.exit(1);
});
