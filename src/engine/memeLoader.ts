const imageCache = new Map<string, HTMLImageElement>();
const loadedFlags = new Map<string, boolean>();

function configureImage(img: HTMLImageElement, path: string) {
  img.decoding = 'async';
  // Prevent canvas tainting if loading remote images
  if (/^https?:\/\//i.test(path)) {
    img.crossOrigin = 'anonymous';
  }
}

export function getMemeImage(path: string): HTMLImageElement | null {
  if (!path || typeof Image === 'undefined') return null;

  const existing = imageCache.get(path);
  if (existing) {
    return loadedFlags.get(path) && existing.naturalWidth > 0 ? existing : null;
  }

  const img = new Image();
  configureImage(img, path);
  img.onload = () => {
    loadedFlags.set(path, true);
  };
  img.onerror = () => {
    loadedFlags.set(path, false);
  };
  img.src = path;
  imageCache.set(path, img);
  return null;
}

export function preloadMemeImages(paths: string[]): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  const unique = [...new Set(paths.filter(Boolean))];
  return Promise.all(
    unique.map(
      (path) =>
        new Promise<void>((resolve) => {
          const existing = imageCache.get(path);
          if (existing && loadedFlags.get(path)) {
            resolve();
            return;
          }
          const img = existing ?? new Image();
          configureImage(img, path);
          const done = (ok: boolean) => {
            loadedFlags.set(path, ok);
            resolve();
          };
          img.onload = () => done(true);
          img.onerror = () => done(false);
          if (!existing) {
            img.src = path;
            imageCache.set(path, img);
          } else if (img.complete) {
            done(img.naturalWidth > 0);
          }
        })
    )
  ).then(() => undefined);
}
