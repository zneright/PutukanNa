import type { GreetingConfig } from '../core/state';
import { SONGS } from '../data/recap';
import {
  exportGreetingVideo,
  triggerBlobDownload,
  type ExportResult,
} from '../export/mp4Exporter';
import {
  canShareVideoFiles,
  shareVideoFileToStories,
} from '../export/socialShare';

export function openExportModal(config: GreetingConfig): void {
  const existing = document.getElementById('export-modal-root');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'export-modal-root';
  overlay.className = 'modal-backdrop';
  overlay.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="export-modal-title">
      <div class="modal-badge">📲 9:16 IG STORY / FB STORY / TIKTOK</div>
      <h2 id="export-modal-title" class="modal-title">Ginagawa ang 9:16 Video</h2>
      <p class="modal-sub" id="export-status-text">Inihahanda ang fireworks at audio...</p>
      <div class="progress-track">
        <div class="progress-fill" id="export-progress-fill" style="width: 2%"></div>
      </div>
      <div class="progress-meta">
        <span id="export-pct-label">2%</span>
        <span>720×1280 • 30fps MP4</span>
      </div>
      <div class="modal-actions" id="export-modal-actions">
        <button type="button" class="btn btn-ghost" id="export-cancel-btn">Kanselahin</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const statusEl = overlay.querySelector<HTMLElement>('#export-status-text')!;
  const fillEl = overlay.querySelector<HTMLElement>('#export-progress-fill')!;
  const pctEl = overlay.querySelector<HTMLElement>('#export-pct-label')!;
  const titleEl = overlay.querySelector<HTMLElement>('#export-modal-title')!;
  const actionsEl = overlay.querySelector<HTMLElement>('#export-modal-actions')!;
  const cancelBtn = overlay.querySelector<HTMLButtonElement>('#export-cancel-btn')!;

  const controller = new AbortController();
  let lastResult: ExportResult | null = null;

  const close = () => {
    controller.abort();
    overlay.remove();
  };

  cancelBtn.addEventListener('click', close);

  void (async () => {
    try {
      const result = await exportGreetingVideo(
        config,
        (prog) => {
          fillEl.style.width = `${prog.percent}%`;
          pctEl.textContent = `${prog.percent}%`;
          statusEl.textContent = prog.message;
        },
        controller.signal
      );

      lastResult = result;
      const supportsNativeStoryShare = canShareVideoFiles();

      // Auto-download on desktop; on mobile offer 1-tap Share to IG/FB Story right away!
      if (!supportsNativeStoryShare) {
        triggerBlobDownload(result.blob, result.filename);
      }

      const mb = (result.blob.size / (1024 * 1024)).toFixed(2);
      const songDef = SONGS[config.song];
      const songTip =
        config.song !== 'none'
          ? `Tip: Sa IG Story / FB Story / TikTok, pwede mong i-add ang official "${songDef.label}" sound bago i-post! 🎵`
          : 'Ready nang i-upload sa IG Story, FB Story, o TikTok! 🎆';
      titleEl.textContent = 'Ready na para sa Story! 🎉';
      fillEl.style.width = '100%';
      pctEl.textContent = '100%';
      statusEl.textContent = `${result.filename} (${mb} MB). ${songTip}`;

      actionsEl.innerHTML = supportsNativeStoryShare
        ? `
          <button type="button" class="btn btn-primary" id="export-story-share-btn">📲 Share to IG / FB Story</button>
          <button type="button" class="btn btn-ghost" id="export-redownload-btn">⬇ Save MP4</button>
          <button type="button" class="btn btn-ghost" id="export-close-btn">Isara</button>
        `
        : `
          <button type="button" class="btn btn-primary" id="export-redownload-btn">⬇ I-download Ulit</button>
          <button type="button" class="btn btn-ghost" id="export-close-btn">Isara</button>
        `;

      actionsEl
        .querySelector<HTMLButtonElement>('#export-story-share-btn')
        ?.addEventListener('click', async () => {
          if (!lastResult) return;
          const outcome = await shareVideoFileToStories(
            lastResult.blob,
            lastResult.filename,
            config
          );
          if (outcome === 'unsupported') {
            triggerBlobDownload(lastResult.blob, lastResult.filename);
            statusEl.textContent =
              'Na-save ang MP4! Buksan ang Instagram o Facebook Story para i-upload 📲';
          }
        });

      actionsEl
        .querySelector<HTMLButtonElement>('#export-redownload-btn')
        ?.addEventListener('click', () => {
          if (lastResult) {
            triggerBlobDownload(lastResult.blob, lastResult.filename);
          }
        });

      actionsEl
        .querySelector<HTMLButtonElement>('#export-close-btn')
        ?.addEventListener('click', () => overlay.remove());
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      titleEl.textContent = 'Hindi natuloy ang export';
      statusEl.textContent =
        err instanceof Error
          ? err.message
          : 'Subukan ulit gamit ang Chrome o Safari.';
      actionsEl.innerHTML = `
        <button type="button" class="btn btn-ghost" id="export-close-btn">Isara</button>
      `;
      actionsEl
        .querySelector<HTMLButtonElement>('#export-close-btn')
        ?.addEventListener('click', () => overlay.remove());
    }
  })();
}
