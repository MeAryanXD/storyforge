/* ==========================================================================
   Storyforge — profile photo pipeline
   --------------------------------------------------------------------------
   Two jobs, kept out of app.js so the storage decision is easy to change:

   1. prepareProfilePhoto(file) turns a camera roll photo into a small square
      JPEG data URL (and keeps the JPEG blob around).
   2. storeProfilePhoto({ uid, dataUrl, blob }) saves it. Today the free Spark
      plan stores the data URL inside the profile document. Set
      `storageEnabled = true` in firebase-config.js (and enable Storage on a
      Blaze plan) and the same call uploads to Firebase Storage instead, then
      saves only the public download URL. If an upload fails, it quietly falls
      back to the inline photo so a writer never loses their profile.

   The result is intentionally small: a 160px square at roughly 20–30 KB is
   plenty for every avatar size on the site and keeps the free Firestore quota
   happy. Uploading a new photo is the only time a writer spends storage.
   ========================================================================== */

import { firebaseConfig, storageEnabled } from './firebase-config.js';

const SDK_VERSION = '10.12.5';
const SDK_BASE = 'https://www.gstatic.com/firebasejs/' + SDK_VERSION;
export const PHOTO_LIMIT = 32000;

function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.onload = () => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('That file is not a readable image.'));
      image.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
  });
}

/**
 * @param {File} file
 * @returns {Promise<{ dataUrl: string, blob: Blob|null, width: number, height: number }>}
 */
export async function prepareProfilePhoto(file) {
  if (!file) throw new Error('Choose an image first.');
  if (!/^image\//.test(file.type || '')) {
    throw new Error('Choose a JPG, PNG, WebP or GIF image.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('That image is larger than 8 MB. Please choose a smaller one.');
  }

  const image = await loadImageFile(file);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const side = Math.min(width, height);
  if (!side) throw new Error('That image could not be read.');

  for (const size of [192, 160, 128]) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0c0e1b';
    ctx.fillRect(0, 0, size, size);
    const sx = (width - side) / 2;
    const sy = (height - side) / 2;
    ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);

    for (const quality of [0.8, 0.7, 0.6]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= PHOTO_LIMIT) {
        return {
          dataUrl,
          blob: await canvasToBlob(canvas, quality),
          width: size,
          height: size,
        };
      }
    }
  }

  throw new Error('That picture is too detailed to shrink. Try a simpler or smaller image.');
}

let storagePromise = null;

async function getStorageModule() {
  if (!storageEnabled || !firebaseConfig.storageBucket) return null;
  if (!storagePromise) {
    storagePromise = (async () => {
      const [appSdk, storageSdk] = await Promise.all([
        import(SDK_BASE + '/firebase-app.js'),
        import(SDK_BASE + '/firebase-storage.js'),
      ]);
      const app = appSdk.getApps().length
        ? appSdk.getApp()
        : appSdk.initializeApp(firebaseConfig);
      return {
        storage: storageSdk.getStorage(app),
        ref: storageSdk.ref,
        uploadBytes: storageSdk.uploadBytes,
        getDownloadURL: storageSdk.getDownloadURL,
      };
    })().catch(() => null);
  }
  return storagePromise;
}

/**
 * Save a prepared photo. Returns { url, kind } where kind is "storage" or
 * "inline". Never throws for a storage outage: the inline data URL is used.
 *
 * @param {{ uid: string, dataUrl: string, blob: Blob|null }} input
 */
export async function storeProfilePhoto(input) {
  const uid = String((input && input.uid) || '');
  const dataUrl = String((input && input.dataUrl) || '');
  if (!dataUrl) return { url: '', kind: 'none' };
  if (dataUrl.length > PHOTO_LIMIT) {
    throw new Error('That profile photo is too large. Please choose a smaller image.');
  }

  const module = await getStorageModule();
  if (!module || !uid || !input.blob) {
    return { url: dataUrl, kind: 'inline' };
  }

  try {
    const path = 'profiles/' + uid + '/avatar.jpg';
    const objectRef = module.ref(module.storage, path);
    await module.uploadBytes(objectRef, input.blob, {
      contentType: 'image/jpeg',
      cacheControl: 'public, max-age=31536000, immutable',
    });
    const url = await module.getDownloadURL(objectRef);
    return { url, kind: 'storage' };
  } catch (error) {
    return { url: dataUrl, kind: 'inline', warning: 'Storage is not available, so the photo was saved inline.' };
  }
}

export function isStorageEnabled() {
  return Boolean(storageEnabled && firebaseConfig.storageBucket);
}
