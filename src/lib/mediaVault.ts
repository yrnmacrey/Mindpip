// Hybrid Cloud + Local Cache Media Vault:
// - Stores binary screenshots & voice recordings locally in IndexedDB for instant playback.
// - Automatically mirrors them into Firebase Firestore (chunked under 1MB per doc)
//   so your data is safely backed up in the cloud and restores on any device/browser.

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
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const DB_NAME = 'mindpip_media_vault_v1';
const STORE_NAME = 'blobs';
const DB_VERSION = 1;

// ~450KB base64 per chunk keeps every Firestore doc safely well under 1MB
const CHUNK_SIZE = 450_000;
const MAX_CHUNKS = 40; // ~13MB binary cap per file

function sanitizeKey(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'media_item';
}

function openVault(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(STORE_NAME)) {
        idb.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putLocalBlob(key: string, blob: Blob): Promise<void> {
  try {
    const idb = await openVault();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal if browser blocks IndexedDB (private browsing); cloud still persists.
  }
}

async function getLocalBlob(key: string): Promise<Blob | null> {
  try {
    const idb = await openVault();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function deleteLocalBlob(key: string): Promise<void> {
  try {
    const idb = await openVault();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore local delete errors
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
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

// Gently compress large chart screenshots so cloud sync is fast and stays crisp
export async function compressImageIfNeeded(blob: Blob): Promise<Blob> {
  if (!blob.type.startsWith('image/') || blob.type === 'image/svg+xml' || blob.type === 'image/gif') {
    return blob;
  }
  if (blob.size <= 320_000) return blob;
  return new Promise<Blob>((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(blob);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (out) => {
          resolve(out && out.size < blob.size ? out : blob);
        },
        'image/jpeg',
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(blob);
    };
    img.src = url;
  });
}

async function uploadMediaToCloud(rawKey: string, blob: Blob): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const mediaKey = sanitizeKey(rawKey);
  const base64 = await blobToBase64(blob);
  const totalChunks = Math.max(1, Math.ceil(base64.length / CHUNK_SIZE));
  if (totalChunks > MAX_CHUNKS) {
    throw new Error('File is too large for cloud backup (maximum ~13 MB per file).');
  }

  const metaRef = doc(db, 'users', uid, 'media', mediaKey);
  try {
    // Write parent metadata first so chunk rules can verify parent existence.
    // Preserve createdAt if the key already exists to satisfy immutable field rules.
    const existingMeta = await getDoc(metaRef);
    const metaExists = existingMeta.exists();
    const metaPayload: Record<string, unknown> = {
      ownerId: uid,
      mimeType: (blob.type || 'application/octet-stream').slice(0, 80),
      sizeBytes: blob.size,
      chunkCount: totalChunks,
      updatedAt: serverTimestamp(),
    };
    if (!metaExists) {
      metaPayload.createdAt = serverTimestamp();
      await setDoc(metaRef, metaPayload);
    } else {
      await setDoc(
        metaRef,
        {
          ...metaPayload,
          createdAt: existingMeta.data().createdAt ?? serverTimestamp(),
        }
      );
    }

    // Write chunks in safe sub-batches (8 x 450KB ≈ 3.6MB per commit, well under 10MB limit)
    const BATCH_MAX = 8;
    for (let start = 0; start < totalChunks; start += BATCH_MAX) {
      const end = Math.min(start + BATCH_MAX, totalChunks);
      const batch = writeBatch(db);
      for (let i = start; i < end; i++) {
        const slice = base64.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        const chunkRef = doc(db, 'users', uid, 'media', mediaKey, 'chunks', `c_${i}`);
        if (metaExists) {
          const existingChunk = await getDoc(chunkRef);
          if (existingChunk.exists()) {
            batch.update(chunkRef, { index: i, data: slice });
            continue;
          }
        }
        batch.set(chunkRef, {
          ownerId: uid,
          index: i,
          data: slice,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/media/${mediaKey}`);
  }
}

async function fetchMediaFromCloud(rawKey: string): Promise<Blob | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  const mediaKey = sanitizeKey(rawKey);
  const metaRef = doc(db, 'users', uid, 'media', mediaKey);
  try {
    const metaSnap = await getDoc(metaRef);
    if (!metaSnap.exists()) return null;
    const meta = metaSnap.data() as { mimeType?: string; chunkCount?: number };
    const chunkCount = Math.max(0, Number(meta.chunkCount || 0));
    if (chunkCount === 0) return null;

    const chunksSnap = await getDocs(collection(db, 'users', uid, 'media', mediaKey, 'chunks'));
    const parts = chunksSnap.docs
      .map((d) => d.data() as { index?: number; data?: string })
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

    if (parts.length < chunkCount) return null;
    const joined = parts.map((p) => p.data || '').join('');
    if (!joined) return null;
    return base64ToBlob(joined, meta.mimeType || 'application/octet-stream');
  } catch (err) {
    console.warn('Cloud media fetch failed:', err);
    return null;
  }
}

async function deleteMediaFromCloud(rawKey: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const mediaKey = sanitizeKey(rawKey);
  try {
    const chunksSnap = await getDocs(collection(db, 'users', uid, 'media', mediaKey, 'chunks'));
    if (!chunksSnap.empty) {
      const batch = writeBatch(db);
      chunksSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'users', uid, 'media', mediaKey));
  } catch (err) {
    console.warn('Cloud media delete skipped:', err);
  }
}

export async function saveMediaBlob(key: string, rawBlob: Blob): Promise<void> {
  const blob = await compressImageIfNeeded(rawBlob);
  await putLocalBlob(key, blob);
  try {
    await uploadMediaToCloud(key, blob);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err ?? '');
    if (msg.toLowerCase().includes('maximum ~13 mb')) {
      throw err;
    }
    console.warn('Media saved locally — cloud backup deferred:', key, msg);
  }
}

export async function getMediaBlob(key: string): Promise<Blob | null> {
  const local = await getLocalBlob(key);
  if (local) return local;
  const remote = await fetchMediaFromCloud(key);
  if (remote) {
    await putLocalBlob(key, remote);
    return remote;
  }
  return null;
}

export async function deleteMediaBlob(key: string): Promise<void> {
  await deleteLocalBlob(key);
  await deleteMediaFromCloud(key);
}
