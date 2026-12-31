import { LiveAudioController } from '../audio/synth';
import {
  MusicController,
  RealVideoStageController,
  type PreloadProgress,
} from '../audio/youtubeManager';
import { buildShareUrl, type GreetingConfig } from '../core/state';
import { SONGS } from '../data/recap';
import { preloadMemeImages } from '../engine/memeLoader';
import { getReelFrameRect } from '../engine/reelsRecap';
import { renderCoverFrame, renderShowFrame } from '../engine/renderer';
import { buildShowTimeline } from '../engine/timeline';
import {
  copyForInstagram,
  shareToFacebookLink,
  shareToMessenger,
} from '../export/socialShare';
import { openExportModal } from './exportModal';

export interface PlayerViewOptions {
  config: GreetingConfig;
  isPreview?: boolean;
  onOpenStudio: (prefill?: GreetingConfig) => void;
  onBackToStudio?: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function mountPlayerView(
  container: HTMLElement,
  opts: PlayerViewOptions
): () => void {
  const { config, isPreview = false, onOpenStudio, onBackToStudio } = opts;
  const timeline = buildShowTimeline(config);
  const audio = new LiveAudioController();
  const songDef = SONGS[config.song];
  const hasMusic = Boolean(songDef.primaryYouTubeId);
  const clipCount = timeline.recapSlides.length;

  // Preload fallback meme posters cleanly for zero-lag transition & offline resilience
  void preloadMemeImages(timeline.recapSlides.map((s) => s.card.imagePath));

  const clipLinksHtml = timeline.recapSlides
    .slice(0, 10)
    .map(
      (s) => `
      <a class="finale-meme-pill" href="${escapeHtml(s.card.watchUrl)}" target="_blank" rel="noopener noreferrer">
        ▶ ${escapeHtml(s.card.title)} ↗
      </a>
    `
    )
    .join('');

  container.innerHTML = `
    <div class="player-shell" id="player-shell">
      <canvas id="show-canvas" class="show-canvas"></canvas>

      <!-- Full-Preload Dedicated Real Video Stage (mounted in standby so ALL clips pre-buffer before start!) -->
      <div class="real-video-stage is-standby" id="real-video-stage"></div>

      <!-- Minimal HUD: ZERO version/Pamilya/Kilig banners! -->
      <div class="player-hud" id="player-hud" hidden>
        <div class="hud-progress">
          <div class="hud-progress-fill" id="hud-progress-fill"></div>
        </div>
        <div class="hud-row">
          <div class="hud-left">
            ${
              isPreview && onBackToStudio
                ? `<button type="button" class="hud-pill" id="hud-edit-btn">← I-edit</button>`
                : ''
            }
          </div>
          <div class="hud-right">
            ${
              hasMusic
                ? `<button type="button" class="hud-song-tag" id="hud-song-btn">${songDef.emoji} ${escapeHtml(songDef.shortLabel)}</button>`
                : ''
            }
            <button type="button" class="hud-pill" id="hud-mute-btn" aria-label="Toggle sound">🔊</button>
          </div>
        </div>
      </div>

      <!-- Tactile Manila Fiesta Golden Ticket Cover with Live Clip Preload Gate -->
      <div class="cover-overlay" id="cover-overlay">
        ${
          isPreview && onBackToStudio
            ? `<button type="button" class="cover-back-btn" id="cover-back-btn">← Bumalik sa Studio</button>`
            : ''
        }
        <div class="fiesta-ticket">
          <div class="ticket-notch ticket-notch-l" aria-hidden="true"></div>
          <div class="ticket-notch ticket-notch-r" aria-hidden="true"></div>

          <div class="ticket-top-strip">
            <span>MANILA NYE • 2027</span>
            <span>NO. 01-01-27</span>
          </div>

          <div class="ticket-stamp">✓ CERTIFIED HINDI UTANG</div>

          <h1 class="ticket-headline">May nagpadala sa'yo.<br />Hindi ito utang.</h1>

          <div class="ticket-recipient-box">
            <span class="ticket-to-label">PARA KAY</span>
            <strong class="ticket-to-name">${escapeHtml(config.to)}</strong>
            ${
              config.from
                ? `<span class="ticket-from-line">Mula kay ${escapeHtml(config.from)}</span>`
                : ''
            }
          </div>

          ${
            clipCount > 0
              ? `
            <div class="ticket-preload" id="preload-wrap">
              <div class="ticket-preload-top">
                <span id="preload-label">⏳ Loading ${clipCount} clips${hasMusic ? ' & song' : ''}...</span>
                <span id="preload-count">0/${clipCount}</span>
              </div>
              <div class="ticket-preload-track">
                <div class="ticket-preload-fill" id="preload-fill" style="width: 14%"></div>
              </div>
            </div>
          `
              : ''
          }

          <button type="button" class="ticket-open-btn" id="tap-open-btn">
            🎆 TAP PARA BUKSAN!
          </button>

          <p class="ticket-hint">
            🔊 I-on ang sound${hasMusic ? ` • ${songDef.emoji} ${escapeHtml(songDef.label)}` : ''} (~${Math.round(
              timeline.totalDuration
            )}s)
          </p>
        </div>
      </div>

      <!-- Grand Finale Interactive Overlay with Messenger, IG & FB Story Share -->
      <div class="finale-overlay" id="finale-overlay" hidden>
        <div class="finale-card">
          ${
            clipLinksHtml
              ? `
            <div class="finale-memes-wrap">
              <span class="finale-memes-label">🎬 Watch full 2026 clips:</span>
              <div class="finale-memes-row">${clipLinksHtml}</div>
            </div>
          `
              : ''
          }
          <button type="button" class="btn-poster btn-poster-fire finale-main-btn" id="finale-create-btn">
            ✨ Gawa ka rin ng sa'yo
          </button>
          <button type="button" class="btn-poster btn-poster-cyan" id="finale-mp4-btn">
            📲 Share 9:16 Video sa IG / FB Story
          </button>
          <div class="finale-social-row">
            <button type="button" class="btn-poster btn-poster-dark btn-sm" id="finale-msg-btn">💬 Messenger</button>
            <button type="button" class="btn-poster btn-poster-dark btn-sm" id="finale-ig-btn">📷 IG Link</button>
            <button type="button" class="btn-poster btn-poster-dark btn-sm" id="finale-fb-btn">📘 FB</button>
            <button type="button" class="btn-poster btn-poster-dark btn-sm" id="finale-replay-btn">🔁 Ulitin</button>
          </div>
          <p class="finale-toast" id="finale-toast" aria-live="polite"></p>
        </div>
      </div>
    </div>
  `;

  const shellEl = container.querySelector<HTMLElement>('#player-shell')!;
  const canvas = container.querySelector<HTMLCanvasElement>('#show-canvas')!;
  const ctx = canvas.getContext('2d')!;
  const coverEl = container.querySelector<HTMLElement>('#cover-overlay')!;
  const hudEl = container.querySelector<HTMLElement>('#player-hud')!;
  const hudFill = container.querySelector<HTMLElement>('#hud-progress-fill')!;
  const muteBtn = container.querySelector<HTMLButtonElement>('#hud-mute-btn')!;
  const songBtn = container.querySelector<HTMLButtonElement>('#hud-song-btn');
  const tapOpenBtn = container.querySelector<HTMLButtonElement>('#tap-open-btn')!;
  const preloadWrap = container.querySelector<HTMLElement>('#preload-wrap');
  const preloadLabel = container.querySelector<HTMLElement>('#preload-label');
  const preloadCount = container.querySelector<HTMLElement>('#preload-count');
  const preloadFill = container.querySelector<HTMLElement>('#preload-fill');
  const finaleEl = container.querySelector<HTMLElement>('#finale-overlay')!;
  const finaleToast = container.querySelector<HTMLElement>('#finale-toast')!;
  const videoStageEl = container.querySelector<HTMLElement>('#real-video-stage')!;

  let hasStartedOnce = false;

  const markPreloadComplete = (total: number) => {
    if (preloadWrap) preloadWrap.classList.add('is-ready');
    if (preloadLabel) {
      preloadLabel.textContent = hasMusic
        ? '✅ ALL CLIPS & SONG READY!'
        : '✅ ALL CLIPS READY!';
    }
    if (preloadCount) preloadCount.textContent = `${total}/${total}`;
    if (preloadFill) preloadFill.style.width = '100%';
    tapOpenBtn.textContent = '🎆 ALL READY — TAP PARA BUKSAN!';
  };

  const updatePreloadUI = (prog: PreloadProgress) => {
    if (!preloadWrap || prog.total === 0) return;
    const pct = Math.max(14, Math.min(100, Math.round((prog.ready / prog.total) * 100)));
    if (preloadFill) preloadFill.style.width = `${pct}%`;
    if (preloadCount) preloadCount.textContent = `${prog.ready}/${prog.total}`;
    if (prog.allReady) {
      markPreloadComplete(prog.total);
    } else if (preloadLabel) {
      preloadLabel.textContent = `⏳ Loading clips (${prog.ready}/${prog.total})...`;
    }
  };

  // Max 5.5s grace timeout so slow mobile data never keeps the cover looking stuck
  const preloadGraceTimer =
    clipCount > 0
      ? window.setTimeout(() => {
          markPreloadComplete(clipCount);
        }, 5500)
      : null;

  const music = hasMusic
    ? new MusicController(shellEl, songDef, (status) => {
        if (!songBtn) return;
        if (status === 'playing') {
          songBtn.textContent = `${songDef.emoji} ${songDef.shortLabel}`;
          songBtn.classList.remove('is-needs-tap');
        } else if (status === 'needs_tap') {
          songBtn.textContent = `▶ Tap for ${songDef.shortLabel}`;
          songBtn.classList.add('is-needs-tap');
        } else if (status === 'failed') {
          songBtn.textContent = '🎵 Synth Audio Active';
          songBtn.classList.remove('is-needs-tap');
          void audio.start(timeline, { sfxOnly: false });
        }
      })
    : null;

  if (music) {
    void music.preload();
  }

  songBtn?.addEventListener('click', () => {
    if (!music) return;
    music.setMuted(false);
    music.startFromTap();
    songBtn.textContent = `${songDef.emoji} ${songDef.shortLabel}`;
    songBtn.classList.remove('is-needs-tap');
  });

  const videoStage =
    clipCount > 0
      ? new RealVideoStageController(videoStageEl, timeline.recapSlides, updatePreloadUI)
      : null;

  let width = window.innerWidth;
  let height = window.innerHeight;

  const syncVideoStagePosition = () => {
    if (!videoStage) return;
    const rect = getReelFrameRect(width, height);
    videoStageEl.style.left = `${rect.x}px`;
    videoStageEl.style.top = `${rect.y}px`;
    videoStageEl.style.width = `${rect.width}px`;
    videoStageEl.style.height = `${rect.height}px`;
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    syncVideoStagePosition();
  };

  resize();
  window.addEventListener('resize', resize);

  let mode: 'cover' | 'playing' = 'cover';
  let startPerfMs = performance.now();
  let coverStartMs = performance.now();
  let finaleShown = false;
  let rafId = 0;

  const showToast = (msg: string) => {
    finaleToast.textContent = msg;
    setTimeout(() => {
      if (finaleToast.textContent === msg) finaleToast.textContent = '';
    }, 3600);
  };

  const startPlayback = async () => {
    mode = 'playing';
    finaleShown = false;
    coverEl.hidden = true;
    finaleEl.hidden = true;
    finaleEl.classList.remove('is-visible');
    hudEl.hidden = false;
    startPerfMs = performance.now();

    if (hasStartedOnce) {
      videoStage?.resetForReplay();
    }

    // Unlock selected song & dedicated preloaded video slots synchronously inside the tap gesture!
    if (music) {
      if (hasStartedOnce) music.restartFromTap();
      else music.startFromTap();
    }
    hasStartedOnce = true;
    videoStage?.warmUpOnTap();

    const useSfxOnly = Boolean(music && !music.hasFailed);
    await audio.start(timeline, { sfxOnly: useSfxOnly });
    startPerfMs = performance.now();
  };

  tapOpenBtn.addEventListener('click', () => {
    void startPlayback();
  });

  coverEl.addEventListener('click', (ev) => {
    if (ev.target instanceof HTMLElement && ev.target.closest('#cover-back-btn')) {
      return;
    }
    if (ev.target !== tapOpenBtn) {
      void startPlayback();
    }
  });

  muteBtn.addEventListener('click', () => {
    const muted = audio.toggleMute();
    music?.setMuted(muted);
    muteBtn.textContent = muted ? '🔇' : '🔊';
  });

  container.querySelector('#cover-back-btn')?.addEventListener('click', () => {
    onBackToStudio?.();
  });
  container.querySelector('#hud-edit-btn')?.addEventListener('click', () => {
    onBackToStudio?.();
  });

  container.querySelector('#finale-create-btn')?.addEventListener('click', () => {
    onOpenStudio();
  });

  container.querySelector('#finale-mp4-btn')?.addEventListener('click', () => {
    openExportModal(config);
  });

  container.querySelector('#finale-replay-btn')?.addEventListener('click', () => {
    void startPlayback();
  });

  container.querySelector('#finale-msg-btn')?.addEventListener('click', async () => {
    const msg = await shareToMessenger(config, buildShareUrl(config));
    showToast(msg);
  });

  container.querySelector('#finale-ig-btn')?.addEventListener('click', async () => {
    const msg = await copyForInstagram(config, buildShareUrl(config));
    showToast(msg);
  });

  container.querySelector('#finale-fb-btn')?.addEventListener('click', () => {
    shareToFacebookLink(buildShareUrl(config));
    showToast('Binubuksan ang Facebook share...');
  });

  const frame = (now: number) => {
    if (mode === 'cover') {
      const ambientT = (now - coverStartMs) / 1000;
      renderCoverFrame(ctx, width, height, config, timeline, ambientT);
    } else {
      const t = (now - startPerfMs) / 1000;
      renderShowFrame(ctx, width, height, config, timeline, t);
      videoStage?.sync(t);

      const pct = Math.min(100, (t / timeline.totalDuration) * 100);
      hudFill.style.width = `${pct.toFixed(2)}%`;

      if (!finaleShown && t >= timeline.totalDuration) {
        finaleShown = true;
        finaleEl.hidden = false;
        requestAnimationFrame(() => finaleEl.classList.add('is-visible'));
      }
    }
    rafId = requestAnimationFrame(frame);
  };

  rafId = requestAnimationFrame(frame);

  const debugApi = {
    seekTo(seconds: number) {
      if (mode !== 'playing') {
        mode = 'playing';
        coverEl.hidden = true;
        hudEl.hidden = false;
      }
      startPerfMs = performance.now() - seconds * 1000;
      videoStage?.sync(seconds);
      if (seconds >= timeline.totalDuration) {
        finaleShown = true;
        finaleEl.hidden = false;
        finaleEl.classList.add('is-visible');
      } else {
        finaleShown = false;
        finaleEl.hidden = true;
        finaleEl.classList.remove('is-visible');
      }
    },
    getDuration() {
      return timeline.totalDuration;
    },
  };
  (window as unknown as { __putukanPlayer?: typeof debugApi }).__putukanPlayer =
    debugApi;

  return () => {
    cancelAnimationFrame(rafId);
    if (preloadGraceTimer !== null) window.clearTimeout(preloadGraceTimer);
    window.removeEventListener('resize', resize);
    audio.stop();
    music?.destroy();
    videoStage?.destroy();
    delete (window as unknown as { __putukanPlayer?: typeof debugApi })
      .__putukanPlayer;
  };
}
