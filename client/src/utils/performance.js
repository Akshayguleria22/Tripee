/**
 * Performance utilities — image preloading and caching helpers
 */

const preloadedUrls = new Set();

/**
 * Preload a single image using an in-memory Image object.
 * Silently ignores failures (broken URLs, CORS, etc.)
 * @param {string} url
 */
export function preloadImage(url) {
  if (!url || typeof url !== 'string' || preloadedUrls.has(url)) return;
  preloadedUrls.add(url);
  const img = new Image();
  img.src = url;
}

/**
 * Preload images for a batch of items.
 * @param {Array} items — array of objects
 * @param {Function} getUrl — fn(item) → image URL string
 */
export function preloadBatch(items, getUrl) {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    const url = getUrl(item);
    if (url) preloadImage(url);
  }
}

/**
 * Prefetch the next page of data by making a HEAD-like GET request.
 * Uses AbortController so it can be canceled.
 * @param {Function} apiFn — the API function to call (returns a promise)
 * @param {Object} params — query params to pass
 * @returns {{ cancel: Function }}
 */
export function prefetchNextPage(apiFn, params) {
  const controller = new AbortController();
  apiFn({ ...params, signal: controller.signal }).catch(() => {});
  return { cancel: () => controller.abort() };
}
