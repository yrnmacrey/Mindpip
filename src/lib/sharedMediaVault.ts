import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, makeId } from './firebase';
import { blobToBase64, compressImageIfNeeded } from './mediaVault';
import type { CommunityMediaItem } from '../types/community';

const CHUNK_SIZE = 450_000;
const MAX_CHUNKS = 24; // ~8MB cap for shared media

const memoryBlobCache = new Map<string, Blob>();
const memoryUrlCache = new Map<string, string>();

function sanitizeKey(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'shared_media';
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

export async function uploadSharedMedia(
  rawBlob: Blob,
  name: string,
  kind: 'image' | 'audio' | 'video' | 'file',
  scope: 'public' | 'restricted',
  allowedIds: string[],
  extras?: { durationSec?: number; caption?: string }
): Promise<CommunityMediaItem> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to upload media.');

  const blob = kind === 'image' ? await compressImageIfNeeded(rawBlob) : rawBlob;
  const base64 = await blobToBase64(blob);
  const chunkCount = Math.max(1, Math.ceil(base64.length / CHUNK_SIZE));
  if (chunkCount > MAX_CHUNKS || blob.size > 9_500_000) {
    throw new Error('File is too large for shared upload (max ~8 MB).');
  }

  const mediaKey = sanitizeKey(makeId('sm'));
  const cleanAllowed = Array.from(new Set([uid, ...allowedIds])).slice(0, 50);

  await setDoc(doc(db, 'sharedMedia', mediaKey), {
    ownerId: uid,
    mimeType: (blob.type || 'application/octet-stream').slice(0, 80),
    sizeBytes: blob.size,
    chunkCount,
    scope,
    allowedIds: scope === 'public' ? [] : cleanAllowed,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const BATCH_MAX = 8;
  for (let start = 0; start < chunkCount; start += BATCH_MAX) {
    const end = Math.min(start + BATCH_MAX, chunkCount);
    const batch = writeBatch(db);
    for (let i = start; i < end; i++) {
      const slice = base64.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      batch.set(doc(db, 'sharedMedia', mediaKey, 'chunks', `c_${i}`), {
        ownerId: uid,
        index: i,
        data: slice,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }

  memoryBlobCache.set(mediaKey, blob);
  memoryUrlCache.set(mediaKey, URL.createObjectURL(blob));

  const item: CommunityMediaItem = {
    id: makeId('m'),
    mediaKey,
    name: name.slice(0, 120) || `${kind}_attachment`,
    mimeType: (blob.type || 'application/octet-stream').slice(0, 80),
    sizeBytes: blob.size,
    kind,
  };
  if (extras?.durationSec !== undefined) item.durationSec = Math.round(extras.durationSec);
  if (extras?.caption) item.caption = extras.caption.slice(0, 240);
  return item;
}

export async function getSharedMediaUrl(rawKey: string): Promise<string | null> {
  const mediaKey = sanitizeKey(rawKey);
  const cachedUrl = memoryUrlCache.get(mediaKey);
  if (cachedUrl) return cachedUrl;

  const cachedBlob = memoryBlobCache.get(mediaKey);
  if (cachedBlob) {
    const u = URL.createObjectURL(cachedBlob);
    memoryUrlCache.set(mediaKey, u);
    return u;
  }

  try {
    const metaSnap = await getDoc(doc(db, 'sharedMedia', mediaKey));
    if (!metaSnap.exists()) return null;
    const meta = metaSnap.data() as { mimeType?: string; chunkCount?: number };
    const chunkCount = Math.max(0, Number(meta.chunkCount || 0));
    if (chunkCount === 0) return null;

    const chunksSnap = await getDocs(collection(db, 'sharedMedia', mediaKey, 'chunks'));
    const parts = chunksSnap.docs
      .map((d) => d.data() as { index?: number; data?: string })
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    if (parts.length < chunkCount) return null;

    const joined = parts.map((p) => p.data || '').join('');
    if (!joined) return null;
    const blob = base64ToBlob(joined, meta.mimeType || 'application/octet-stream');
    memoryBlobCache.set(mediaKey, blob);
    const url = URL.createObjectURL(blob);
    memoryUrlCache.set(mediaKey, url);
    return url;
  } catch (err) {
    console.warn('Could not load shared media:', err);
    return null;
  }
}

export async function deleteSharedMedia(rawKey: string): Promise<void> {
  const mediaKey = sanitizeKey(rawKey);
  try {
    const chunksSnap = await getDocs(collection(db, 'sharedMedia', mediaKey, 'chunks'));
    if (!chunksSnap.empty) {
      const batch = writeBatch(db);
      chunksSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'sharedMedia', mediaKey));
  } catch (err) {
    console.warn('Shared media delete skipped:', err);
  }
}

/** Compresses a profile avatar image directly into a compact data URL (<= ~40KB). */
export async function avatarFileToDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<string>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Could not process image.'));
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Invalid image file.'));
      };
      img.src = url;
    });
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}
