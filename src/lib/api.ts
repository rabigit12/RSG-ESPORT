import type { User } from 'firebase/auth';
import type { ContactMessageRecord, DownloadEventRecord, MessageStatus } from '../types/catalog';

const CSRF_HEADER = { 'X-Requested-With': 'RSG-Esport' };

async function getAdminHeaders(user: User, json = false): Promise<HeadersInit> {
  const token = await user.getIdToken();
  return {
    ...CSRF_HEADER,
    Authorization: `Bearer ${token}`,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  };
}

export interface ServerStatsResponse {
  counts: Record<string, number>;
  recent: DownloadEventRecord[];
}

export async function fetchServerDownloadStats(): Promise<ServerStatsResponse> {
  try {
    const res = await fetch('/api/stats/downloads', { cache: 'no-store' });
    if (!res.ok) return { counts: {}, recent: [] };
    const data = await res.json();
    return {
      counts: data?.counts && typeof data.counts === 'object' ? data.counts : {},
      recent: Array.isArray(data?.recent)
        ? data.recent.map((r: DownloadEventRecord) => ({ ...r, source: 'server' as const }))
        : [],
    };
  } catch {
    return { counts: {}, recent: [] };
  }
}

export function buildApkDownloadUrl(apkFileId: string, gameId: string, name: string, version: string): string {
  const params = new URLSearchParams({ gameId, name, version });
  return `/api/download/${encodeURIComponent(apkFileId)}?${params.toString()}`;
}

export async function submitGuestContact(payload: {
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): Promise<void> {
  const res = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...CSRF_HEADER },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Could not send message. Please try again.');
  }
}

export interface UploadedApkMeta {
  apkFileId: string;
  fileSizeBytes: number;
  fileSizeLabel: string;
  sha256: string;
  hasAndroidManifest: boolean;
}

export function uploadApkWithProgress(
  user: User,
  file: File,
  onProgress: (percent: number) => void,
): Promise<UploadedApkMeta> {
  return new Promise((resolve, reject) => {
    user
      .getIdToken()
      .then((token) => {
        const xhr = new XMLHttpRequest();
        const formData = new FormData();
        formData.append('apk', file);

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            onProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };

        xhr.onload = () => {
          let parsed: Record<string, unknown> = {};
          try {
            parsed = JSON.parse(xhr.responseText || '{}');
          } catch {
            // ignore
          }
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed as unknown as UploadedApkMeta);
          } else {
            reject(new Error(String(parsed.error || 'APK upload rejected by server.')));
          }
        };

        xhr.onerror = () => reject(new Error('Network error while uploading APK.'));
        xhr.open('POST', '/api/admin/upload-apk');
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.setRequestHeader('X-Requested-With', 'RSG-Esport');
        xhr.send(formData);
      })
      .catch(reject);
  });
}

export async function uploadImageAsset(
  user: User,
  file: File,
  folder: 'icons' | 'screenshots' | 'banners',
): Promise<string> {
  const token = await user.getIdToken();
  const formData = new FormData();
  formData.append('folder', folder);
  formData.append('image', file);

  const res = await fetch('/api/admin/upload-image', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      ...CSRF_HEADER,
    },
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'Image upload failed.');
  }
  return String(data.url);
}

export async function deleteApkFile(user: User, apkFileId: string): Promise<void> {
  const headers = await getAdminHeaders(user);
  await fetch(`/api/admin/apk/${encodeURIComponent(apkFileId)}`, {
    method: 'DELETE',
    headers,
  });
}

export interface StorageSummary {
  apkCount: number;
  totalBytes: number;
  totalSizeLabel: string;
  maxUploadSizeMb: number;
  hardCapMb: number;
}

export async function fetchStorageSummary(user: User): Promise<StorageSummary | null> {
  try {
    const headers = await getAdminHeaders(user);
    const res = await fetch('/api/admin/storage-summary', { headers });
    if (!res.ok) return null;
    return (await res.json()) as StorageSummary;
  } catch {
    return null;
  }
}

export async function updateServerUploadLimit(user: User, maxUploadSizeMb: number): Promise<number> {
  const headers = await getAdminHeaders(user, true);
  const res = await fetch('/api/admin/config/upload-limit', {
    method: 'POST',
    headers,
    body: JSON.stringify({ maxUploadSizeMb }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to update upload limit.');
  }
  return Number(data.maxUploadSizeMb);
}

export async function fetchGuestInbox(user: User): Promise<ContactMessageRecord[]> {
  try {
    const headers = await getAdminHeaders(user);
    const res = await fetch('/api/admin/messages', { headers });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data?.messages)) return [];
    return data.messages.map((m: ContactMessageRecord) => ({ ...m, source: 'guest' as const }));
  } catch {
    return [];
  }
}

export async function updateGuestMessageStatus(user: User, id: string, status: MessageStatus): Promise<void> {
  const headers = await getAdminHeaders(user, true);
  const res = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error('Failed to update message status.');
}

export async function deleteGuestMessage(user: User, id: string): Promise<void> {
  const headers = await getAdminHeaders(user);
  const res = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) throw new Error('Failed to delete message.');
}

export async function downloadReferenceSqlSchema(user: User): Promise<void> {
  const headers = await getAdminHeaders(user);
  const res = await fetch('/api/admin/export-sql', { headers });
  if (!res.ok) throw new Error('Failed to export SQL schema.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'rsg-esport-database.sql';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
