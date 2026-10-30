/**
 * Browser-side storage service for custom customer artworks.
 * Uses IndexedDB for full image blobs and canvas for lightweight cart thumbnails.
 * Keeps customer artwork private within the browser session.
 */

const DB_NAME = 'sawah_custom_studio';
const DB_VERSION = 1;
const STORE_NAME = 'artworks';

// In-memory fallback if IndexedDB is blocked in private browsing or iframe
const memoryFallback = new Map<string, Blob>();

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function storeArtworkBlob(id: string, blob: Blob): Promise<void> {
  memoryFallback.set(id, blob);

  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const putReq = store.put({ id, blob, createdAt: Date.now() });

      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
  } catch {
    // Graceful fallback to memory
  }
}

export async function getArtworkBlob(id: string): Promise<Blob | null> {
  if (memoryFallback.has(id)) {
    return memoryFallback.get(id) || null;
  }

  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const getReq = store.get(id);

      getReq.onsuccess = () => {
        if (getReq.result && getReq.result.blob) {
          memoryFallback.set(id, getReq.result.blob);
          resolve(getReq.result.blob);
        } else {
          resolve(null);
        }
      };

      getReq.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

/**
 * Generate a compact framed thumbnail Data URL (~15KB) for cart & checkout display.
 */
export async function generateFramedThumbnail(
  imgElement: HTMLImageElement,
  frameFinish: 'black' | 'white',
  orientation: 'portrait' | 'landscape',
  crop: { x: number; y: number; zoom: number; fitMode: 'fill' | 'fit' }
): Promise<string> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const isPortrait = orientation === 'portrait';
  // A4 proportions: 210 x 297
  const width = isPortrait ? 180 : 254;
  const height = isPortrait ? 254 : 180;

  canvas.width = width;
  canvas.height = height;

  const frameThickness = Math.round(width * 0.08); // 8% frame border
  const innerWidth = width - frameThickness * 2;
  const innerHeight = height - frameThickness * 2;

  // 1. Draw frame moulding background
  ctx.fillStyle = frameFinish === 'black' ? '#171615' : '#FAF9F6';
  ctx.fillRect(0, 0, width, height);

  // Frame bevel border
  ctx.strokeStyle = frameFinish === 'black' ? '#2A2725' : '#E8E4DD';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  // 2. Inner aperture
  ctx.save();
  ctx.beginPath();
  ctx.rect(frameThickness, frameThickness, innerWidth, innerHeight);
  ctx.clip();

  // Artwork background
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(frameThickness, frameThickness, innerWidth, innerHeight);

  // 3. Draw image inside aperture with crop and positioning
  const naturalW = imgElement.naturalWidth || imgElement.width || 1;
  const naturalH = imgElement.naturalHeight || imgElement.height || 1;
  const imgAspect = naturalW / naturalH;
  const targetAspect = innerWidth / innerHeight;

  let drawW = innerWidth;
  let drawH = innerHeight;

  if (crop.fitMode === 'fit') {
    if (imgAspect > targetAspect) {
      drawW = innerWidth;
      drawH = innerWidth / imgAspect;
    } else {
      drawH = innerHeight;
      drawW = innerHeight * imgAspect;
    }
  } else {
    // Fill mode
    if (imgAspect > targetAspect) {
      drawH = innerHeight * crop.zoom;
      drawW = drawH * imgAspect;
    } else {
      drawW = innerWidth * crop.zoom;
      drawH = drawW / imgAspect;
    }
  }

  // Calculate pan offsets based on percentage (-50% to +50%)
  const maxPanX = Math.max(0, (drawW - innerWidth) / 2);
  const maxPanY = Math.max(0, (drawH - innerHeight) / 2);

  const offsetX = (crop.x / 50) * maxPanX;
  const offsetY = (crop.y / 50) * maxPanY;

  const drawX = frameThickness + (innerWidth - drawW) / 2 + offsetX;
  const drawY = frameThickness + (innerHeight - drawH) / 2 + offsetY;

  try {
    ctx.drawImage(imgElement, drawX, drawY, drawW, drawH);
  } catch {
    // If cross-origin or decoding fails
  }

  // Subtle inner shadow overlay
  ctx.restore();
  ctx.strokeStyle = frameFinish === 'black' ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.1)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(frameThickness, frameThickness, innerWidth, innerHeight);

  return canvas.toDataURL('image/jpeg', 0.82);
}
