import type { GreetingConfig } from '../core/state';
import { SONGS } from '../data/recap';
import {
  exportGreetingVideo,
  triggerBlobDownload,
  type ExportAudioMode,
  type ExportResult,
} from '../export/mp4Exporter';
import {
  canShareVideoFiles,
  copyTextReliable,
  shareVideoFileToStories,
} from '../export/socialShare';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openExportModal(config: GreetingConfig): void {
  const existing = document.getElementById('export-modal-root');
  if (existing) existing.remove();

  const songDef = SONGS[config.song];
  const hasSelectedTrack = config.song !== 'none';
  let selectedMode: ExportAudioMode = 'concert';
  let customAudioFile: File | null = null;

  const overlay = document.createElement('div');
  overlay.id = 'export-modal-root';
  overlay.className = 'modal-backdrop';
  overlay.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="export-modal-title">
      <div class="modal-badge">📲 9:16 IG STORY / FB STORY / TIKTOK</div>
      <h2 id="export-modal-title" class="modal-title">Story Video + Music 🎵</h2>

      <div id="export-setup-view">
        <div class="export-song-banner">
          <span>${songDef.emoji} Soundtrack: <strong>${escapeHtml(songDef.label)}</strong></span>
          <span class="export-bpm-pill">${songDef.bpm} BPM</span>
        </div>

        <p class="export-setup-hint">
          Piliin ang audio para sa 9:16 Story MP4 mo:
        </p>

        <div class="export-audio-options" id="export-audio-options">
          <button type="button" class="export-audio-opt is-active" data-audio-mode="concert">
            <span class="export-opt-emoji">🎵</span>
            <span class="export-opt-text">
              <strong>Concert Music + Fireworks</strong>
              <span>Built-in ${songDef.bpm} BPM ${
                songDef.musicStyle === 'hype' ? 'hype festival beat' : 'stadium anthem'
              } + fireworks — ready i-post agad!</span>
            </span>
          </button>

          <button type="button" class="export-audio-opt" data-audio-mode="sfxOnly">
            <span class="export-opt-emoji">🎆</span>
            <span class="export-opt-text">
              <strong>Fireworks SFX Only (IG / FB Music Sticker)</strong>
              <span>Malinis na fireworks + torotot para ma-add ang official "${escapeHtml(
                songDef.storySearchQuery
              )}" sa IG/FB Story Music Sticker!</span>
            </span>
          </button>

          <button type="button" class="export-audio-opt" data-audio-mode="customFile">
            <span class="export-opt-emoji">📂</span>
            <span class="export-opt-text">
              <strong>Mix My Own MP3 / M4A Song</strong>
              <span>Pumili ng audio file sa device mo para i-bake kasama ng fireworks sa MP4!</span>
            </span>
          </button>
        </div>

        <div class="export-file-picker" id="export-file-picker" hidden>
          <label class="export-file-btn">
            📁 Pumili ng MP3 / M4A / WAV
            <input type="file" id="export-audio-file-input" accept="audio/*" />
          </label>
          <span class="export-file-name" id="export-file-name">Wala pang napiling file</span>
        </div>

        <p class="export-error-hint" id="export-setup-err" hidden></p>

        <div class="modal-actions">
          <button type="button" class="btn btn-primary" id="export-start-btn">
            🎬 Create 9:16 Video
          </button>
          <button type="button" class="btn btn-ghost" id="export-close-setup-btn">
            Isara
          </button>
        </div>
      </div>

      <div id="export-progress-view" hidden>
        <p class="modal-sub" id="export-status-text">Inihahanda ang fireworks at audio...</p>
        <div class="progress-track">
          <div class="progress-fill" id="export-progress-fill" style="width: 2%"></div>
        </div>
        <div class="progress-meta">
          <span id="export-pct-label">2%</span>
          <span>720×1280 • 30fps MP4</span>
        </div>
        <div id="export-sticker-box" hidden>
          <button type="button" class="export-copy-song-btn" id="export-copy-song-btn">
            📋 Copy "${escapeHtml(songDef.storySearchQuery)}" para sa IG / FB Music Sticker
          </button>
        </div>
        <div class="modal-actions" id="export-modal-actions">
          <button type="button" class="btn btn-ghost" id="export-cancel-btn">Kanselahin</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const titleEl = overlay.querySelector<HTMLElement>('#export-modal-title')!;
  const setupView = overlay.querySelector<HTMLElement>('#export-setup-view')!;
  const progressView = overlay.querySelector<HTMLElement>('#export-progress-view')!;
  const optionsEl = overlay.querySelector<HTMLElement>('#export-audio-options')!;
  const filePickerEl = overlay.querySelector<HTMLElement>('#export-file-picker')!;
  const fileInput = overlay.querySelector<HTMLInputElement>('#export-audio-file-input')!;
  const fileNameEl = overlay.querySelector<HTMLElement>('#export-file-name')!;
  const setupErrEl = overlay.querySelector<HTMLElement>('#export-setup-err')!;
  const startBtn = overlay.querySelector<HTMLButtonElement>('#export-start-btn')!;
  const closeSetupBtn = overlay.querySelector<HTMLButtonElement>('#export-close-setup-btn')!;

  const statusEl = overlay.querySelector<HTMLElement>('#export-status-text')!;
  const fillEl = overlay.querySelector<HTMLElement>('#export-progress-fill')!;
  const pctEl = overlay.querySelector<HTMLElement>('#export-pct-label')!;
  const stickerBox = overlay.querySelector<HTMLElement>('#export-sticker-box')!;
  const copySongBtn = overlay.querySelector<HTMLButtonElement>('#export-copy-song-btn')!;
  const actionsEl = overlay.querySelector<HTMLElement>('#export-modal-actions')!;
  const cancelBtn = overlay.querySelector<HTMLButtonElement>('#export-cancel-btn')!;

  const controller = new AbortController();
  let lastResult: ExportResult | null = null;
  let isRendering = false;

  const close = () => {
    controller.abort();
    overlay.remove();
  };

  overlay.addEventListener('click', (ev) => {
    if (ev.target === overlay && !isRendering) {
      close();
    }
  });

  closeSetupBtn.addEventListener('click', close);
  cancelBtn.addEventListener('click', close);

  optionsEl.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('.export-audio-opt');
    if (!btn?.dataset.audioMode) return;
    selectedMode = btn.dataset.audioMode as ExportAudioMode;
    optionsEl.querySelectorAll<HTMLButtonElement>('.export-audio-opt').forEach((b) => {
      b.classList.toggle('is-active', b === btn);
    });
    filePickerEl.hidden = selectedMode !== 'customFile';
    setupErrEl.hidden = true;
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0] ?? null;
    customAudioFile = file;
    fileNameEl.textContent = file
      ? `✅ ${file.name}`
      : 'Wala pang napiling file';
    setupErrEl.hidden = true;
  });

  copySongBtn.addEventListener('click', async () => {
    const ok = await copyTextReliable(songDef.storySearchQuery);
    copySongBtn.textContent = ok
      ? `✅ Copied "${songDef.storySearchQuery}" — paste sa IG/FB 🎵 Music Sticker!`
      : `Search "${songDef.storySearchQuery}" sa IG/FB Music Sticker`;
  });

  const runExport = async () => {
    if (selectedMode === 'customFile' && !customAudioFile) {
      setupErrEl.textContent = 'Pumili muna ng MP3, M4A, o WAV audio file sa taas.';
      setupErrEl.hidden = false;
      return;
    }

    isRendering = true;
    setupView.hidden = true;
    progressView.hidden = false;
    titleEl.textContent = 'Ginagawa ang 9:16 Video';

    try {
      const result = await exportGreetingVideo(
        config,
        (prog) => {
          fillEl.style.width = `${prog.percent}%`;
          pctEl.textContent = `${prog.percent}%`;
          statusEl.textContent = prog.message;
        },
        controller.signal,
        {
          audioMode: selectedMode,
          customAudioFile,
        }
      );

      isRendering = false;
      lastResult = result;
      const supportsNativeStoryShare = canShareVideoFiles();

      // Auto-download on desktop; on mobile offer 1-tap Share to IG/FB Story right away!
      if (!supportsNativeStoryShare) {
        triggerBlobDownload(result.blob, result.filename);
      }

      const mb = (result.blob.size / (1024 * 1024)).toFixed(2);
      const songTip =
        selectedMode === 'sfxOnly'
          ? `Malinis na fireworks SFX! I-tap ang Copy button sa ibaba at i-paste sa 🎵 Music Sticker ng IG / FB Story para sa official "${songDef.storySearchQuery}"!`
          : selectedMode === 'customFile'
            ? 'Naka-mix na ang napiling kanta + fireworks sa loob ng 9:16 MP4! Ready i-post sa IG / FB Story! 🎵🎆'
            : hasSelectedTrack
              ? `May built-in ${songDef.bpm} BPM concert music + fireworks na! Pwede ring i-add ang official "${songDef.storySearchQuery}" sa IG/FB Story Music Sticker 🎵`
              : 'Ready nang i-upload sa IG Story, FB Story, o TikTok! 🎆';

      titleEl.textContent = 'Ready na para sa Story! 🎉';
      fillEl.style.width = '100%';
      pctEl.textContent = '100%';
      statusEl.textContent = `${result.filename} (${mb} MB). ${songTip}`;

      if (hasSelectedTrack || selectedMode === 'sfxOnly') {
        stickerBox.hidden = false;
      }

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
      isRendering = false;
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
  };

  startBtn.addEventListener('click', () => {
    void runExport();
  });
}
