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
  const totalPreloadItems = (hasMusic ? 1 : 0) + clipCount;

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

  const initialPreloadText =
    hasMusic && clipCount > 0
      ? `⏳ Loading song & ${clipCount} clips...`
      : hasMusic
        ? `⏳ Loading ${songDef.shortLabel}...`
        : `⏳ Loading ${clipCount} clips...`;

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

      <!-- Tactile Manila Fiesta Golden Ticket Cover with Unified Song + Clips Preload Gate -->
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
            totalPreloadItems > 0
              ? `
            <div class="ticket-preload" id="preload-wrap">
              <div class="ticket-preload-top">
                <span id="preload-label">${escapeHtml(initialPreloadText)}</span>
                <span id="preload-count">0/${totalPreloadItems}</span>
              </div>
              <div class="ticket-preload-track">
                <div class="ticket-preload-fill" id="preload-fill" style="width: 12%"></div>
              </div>
            </div>
          `
              : ''
          }

          <button type="button" class="ticket-open-btn" id="tap-open-btn">
            ${totalPreloadItems > 0 ? '⏳ PREPARING — TAP ANYTIME!' : '🎆 TAP PARA BUKSAN!'}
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
  let isStarting = false;
  let destroyed = false;
  let musicReadyFlag = !hasMusic;
  let clipReadyCount = 0;

  const refreshUnifiedPreloadUI = (forceComplete = false) => {
    if (!preloadWrap || totalPreloadItems === 0 || isStarting) return;
    const readyNow = forceComplete
      ? totalPreloadItems
      : Math.min(totalPreloadItems, (musicReadyFlag && hasMusic ? 1 : 0) + clipReadyCount);
    const pct = Math.max(12, Math.min(100, Math.round((readyNow / totalPreloadItems) * 100)));

    if (preloadFill) preloadFill.style.width = `${pct}%`;
    if (preloadCount) preloadCount.textContent = `${readyNow}/${totalPreloadItems}`;

    if (readyNow >= totalPreloadItems) {
      preloadWrap.classList.add('is-ready');
      if (preloadLabel) {
        preloadLabel.textContent =
          hasMusic && clipCount > 0
            ? '✅ SONG & ALL CLIPS READY!'
            : hasMusic
              ? '✅ SONG READY!'
              : '✅ ALL CLIPS READY!';
      }
      tapOpenBtn.textContent = '🎆 ALL READY — TAP PARA BUKSAN!';
    } else if (preloadLabel) {
      if (hasMusic && !musicReadyFlag) {
        preloadLabel.textContent = `⏳ Buffering song & clips (${readyNow}/${totalPreloadItems})...`;
      } else {
        preloadLabel.textContent = `⏳ Song ready! Loading clips (${readyNow}/${totalPreloadItems})...`;
      }
    }
  };

  // Max 7.5s grace timeout so slow mobile connections never stall the cover screen
  const preloadGraceTimer =
    totalPreloadItems > 0
      ? window.setTimeout(() => {
          refreshUnifiedPreloadUI(true);
        }, 7500)
      : null;

  const music = hasMusic
    ? new MusicController(shellEl, songDef, (status) => {
        if (destroyed) return;
        if (status === 'preloaded') {
          musicReadyFlag = true;
          refreshUnifiedPreloadUI();
          return;
        }
        if (!songBtn) return;
        if (status === 'playing') {
          musicReadyFlag = true;
          songBtn.textContent = `${songDef.emoji} ${songDef.shortLabel}`;
          songBtn.classList.remove('is-needs-tap');
        } else if (status === 'needs_tap') {
          songBtn.textContent = `▶ Tap for ${songDef.shortLabel}`;
          songBtn.classList.add('is-needs-tap');
        } else if (status === 'failed') {
          musicReadyFlag = true;
          refreshUnifiedPreloadUI();
          songBtn.textContent = '🎵 Synth Audio Active';
          songBtn.classList.remove('is-needs-tap');
          if (mode === 'playing') {
            void audio.start(timeline, { sfxOnly: false });
          }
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
      ? new RealVideoStageController(
          videoStageEl,
          timeline.recapSlides,
          (prog: PreloadProgress) => {
            clipReadyCount = prog.ready;
            refreshUnifiedPreloadUI();
          }
        )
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
    if (isStarting || destroyed) return;
    isStarting = true;

    // 1. Unlock Web Audio, YouTube Music & Video Clips SYNCHRONOUSLY inside tap gesture!
    audio.unlockFromTap();

    if (hasStartedOnce) {
      videoStage?.resetForReplay();
    }
    videoStage?.warmUpOnTap();

    if (music) {
      if (hasStartedOnce) music.restartFromTap();
      else music.startFromTap();
    }
    hasStartedOnce = true;

    // 2. Sync-Lock: if song wasn't hot yet, wait up to 2.4s until YouTube confirms PLAYING
    //    so countdown + fireworks launch on the EXACT millisecond the music starts (0ms if hot!).
    if (music && !music.isPlaying && !music.hasFailed && !audio.isMuted) {
      if (mode === 'cover') {
        tapOpenBtn.textContent = `🎵 Starting ${songDef.shortLabel}...`;
      }
      await music.waitUntilPlaying(2400);
    }

    if (destroyed) return;

    // 3. Launch show & SFX on the exact beat the music begins!
    const useSfxOnly = Boolean(music && !music.hasFailed);
    await audio.start(timeline, { sfxOnly: useSfxOnly });
    if (destroyed) return;

    mode = 'playing';
    finaleShown = false;
    coverEl.hidden = true;
    finaleEl.hidden = true;
    finaleEl.classList.remove('is-visible');
    hudEl.hidden = false;
    startPerfMs = performance.now();
    isStarting = false;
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
    destroyed = true;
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
