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
  const hasPosters = clipCount > 0;
  const totalPreloadItems = (hasMusic ? 1 : 0) + clipCount + (hasPosters ? 1 : 0);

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

      <!-- Full-Preload Dedicated TikTok Video Stage (mounted in standby so ALL clips pre-buffer before start!) -->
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

      <!-- Tactile Manila Fiesta Golden Ticket Cover with Strict Full-Data & Audible-Music Gate -->
      <div class="cover-overlay" id="cover-overlay">
        ${
          isPreview && onBackToStudio
            ? `<button type="button" class="cover-back-btn" id="cover-back-btn">← Bumalik sa Studio</button>`
            : ''
        }
        <div class="fiesta-ticket">
          <div class="ticket-top-strip">
            <div class="ticket-stamp">🎁 2027 WRAPPED • HINDI ITO UTANG</div>
          </div>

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
                <span id="preload-label">⏳ Loading all data before playing...</span>
                <span id="preload-count">0/${totalPreloadItems}</span>
              </div>
              <div class="ticket-preload-track">
                <div class="ticket-preload-fill" id="preload-fill" style="width: 10%"></div>
              </div>
              <div class="ticket-preload-pills">
                ${hasMusic ? `<span class="preload-pill" id="pill-song">🎵 Song: Buffering...</span>` : ''}
                ${clipCount > 0 ? `<span class="preload-pill" id="pill-clips">📱 Clips: 0/${clipCount}</span>` : ''}
              </div>
            </div>
          `
              : ''
          }

          <button
            type="button"
            class="ticket-open-btn ${totalPreloadItems > 0 ? 'is-loading' : ''}"
            id="tap-open-btn"
            ${totalPreloadItems > 0 ? 'disabled' : ''}
          >
            ${totalPreloadItems > 0 ? '⏳ LOADING SONG & CLIPS...' : '🎆 TAP PARA BUKSAN!'}
          </button>

          <p class="ticket-hint" id="ticket-hint">
            🔊 I-on ang sound${hasMusic ? ` • ${songDef.emoji} ${escapeHtml(songDef.label)}` : ''} (~${Math.round(
              timeline.totalDuration
            )}s)
          </p>
          <button type="button" class="ticket-skip-music" id="tap-skip-music" hidden>
            Continue with Fireworks SFX instead →
          </button>
        </div>
      </div>

      <!-- Grand Finale Interactive Overlay with Messenger, IG & FB Story Share -->
      <div class="finale-overlay" id="finale-overlay" hidden>
        <div class="finale-card">
          ${
            clipLinksHtml
              ? `
            <div class="finale-memes-wrap">
              <span class="finale-memes-label">📱 Watch full 2026 TikTok memes:</span>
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
  const pillSong = container.querySelector<HTMLElement>('#pill-song');
  const pillClips = container.querySelector<HTMLElement>('#pill-clips');
  const ticketHint = container.querySelector<HTMLElement>('#ticket-hint')!;
  const skipMusicBtn = container.querySelector<HTMLButtonElement>('#tap-skip-music')!;
  const finaleEl = container.querySelector<HTMLElement>('#finale-overlay')!;
  const finaleToast = container.querySelector<HTMLElement>('#finale-toast')!;
  const videoStageEl = container.querySelector<HTMLElement>('#real-video-stage')!;

  let hasStartedOnce = false;
  let isStarting = false;
  let awaitingManualMusicTap = false;
  let isAllDataLoaded = totalPreloadItems === 0;
  let destroyed = false;
  let musicReadyFlag = !hasMusic;
  let postersReadyFlag = !hasPosters;
  let clipReadyCount = 0;
  let clipsPreloadTriggered = false;

  const triggerClipPreloadAfterSong = () => {
    if (clipsPreloadTriggered || destroyed) return;
    clipsPreloadTriggered = true;
    videoStage?.startPreloading();
  };

  const refreshUnifiedPreloadUI = (forceComplete = false) => {
    if (destroyed || isStarting) return;
    if (!preloadWrap || totalPreloadItems === 0) {
      isAllDataLoaded = true;
      tapOpenBtn.disabled = false;
      tapOpenBtn.classList.remove('is-loading');
      return;
    }

    const readyNow = forceComplete
      ? totalPreloadItems
      : Math.min(
          totalPreloadItems,
          (musicReadyFlag && hasMusic ? 1 : 0) +
            (postersReadyFlag && hasPosters ? 1 : 0) +
            clipReadyCount
        );
    const pct = Math.max(10, Math.min(100, Math.round((readyNow / totalPreloadItems) * 100)));

    if (preloadFill) preloadFill.style.width = `${pct}%`;
    if (preloadCount) preloadCount.textContent = `${readyNow}/${totalPreloadItems}`;

    if (pillSong) {
      const songDone = forceComplete || musicReadyFlag;
      pillSong.textContent = songDone ? '🎵 Song: Ready ✓' : '🎵 Song: Buffering...';
      pillSong.classList.toggle('is-done', songDone);
    }
    if (pillClips) {
      const clipsDone = forceComplete ? clipCount : clipReadyCount;
      pillClips.textContent =
        clipsDone >= clipCount
          ? `📱 Clips: ${clipCount}/${clipCount} ✓`
          : `📱 Clips: ${clipsDone}/${clipCount}`;
      pillClips.classList.toggle('is-done', clipsDone >= clipCount);
    }

    if (readyNow >= totalPreloadItems) {
      isAllDataLoaded = true;
      preloadWrap.classList.add('is-ready');
      if (preloadLabel) {
        preloadLabel.textContent = '✅ ALL DATA LOADED — READY TO PLAY!';
      }
      tapOpenBtn.disabled = false;
      tapOpenBtn.classList.remove('is-loading');
      tapOpenBtn.textContent = '🎆 ALL READY — TAP PARA BUKSAN!';
    } else {
      if (preloadLabel) {
        preloadLabel.textContent = `⏳ Loading all data (${readyNow}/${totalPreloadItems})...`;
      }
      tapOpenBtn.textContent = `⏳ LOADING (${pct}%)...`;
    }
  };

  if (hasPosters) {
    void preloadMemeImages(timeline.recapSlides.map((s) => s.card.imagePath)).then(() => {
      postersReadyFlag = true;
      refreshUnifiedPreloadUI();
    });
  }

  // Safety cap (9.5s) so even slow mobile data never locks the user out permanently
  const preloadGraceTimer =
    totalPreloadItems > 0
      ? window.setTimeout(() => {
          refreshUnifiedPreloadUI(true);
        }, 9500)
      : null;

  const music = hasMusic
    ? new MusicController(shellEl, songDef, (status) => {
        if (destroyed) return;
        if (status === 'preloaded') {
          musicReadyFlag = true;
          refreshUnifiedPreloadUI();
          // Song is now hot in RAM -> start staggering TikTok clip preloads!
          triggerClipPreloadAfterSong();
          return;
        }
        if (status === 'playing') {
          musicReadyFlag = true;
          if (songBtn) {
            songBtn.textContent = `${songDef.emoji} ${songDef.shortLabel}`;
            songBtn.classList.remove('is-needs-tap');
          }
          // If we were waiting for the user's manual tap on YouTube, launch immediately!
          if (awaitingManualMusicTap && mode === 'cover') {
            awaitingManualMusicTap = false;
            void launchShowNow(true);
          }
        } else if (status === 'needs_tap') {
          if (songBtn) {
            songBtn.textContent = `▶ Tap for ${songDef.shortLabel}`;
            songBtn.classList.add('is-needs-tap');
          }
        } else if (status === 'failed') {
          musicReadyFlag = true;
          refreshUnifiedPreloadUI();
          triggerClipPreloadAfterSong();
          if (songBtn) {
            songBtn.textContent = '🎵 Synth Audio Active';
            songBtn.classList.remove('is-needs-tap');
          }
          if (awaitingManualMusicTap && mode === 'cover') {
            awaitingManualMusicTap = false;
            void launchShowNow(false);
          } else if (mode === 'playing') {
            void audio.start(timeline, { sfxOnly: false });
          }
        }
      })
    : null;

  if (music) {
    void music.preload();
    // Max 2.2s head-start for song before starting clip stagger even on slow networks
    window.setTimeout(triggerClipPreloadAfterSong, 2200);
  } else {
    triggerClipPreloadAfterSong();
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

  const launchShowNow = async (useSfxOnly: boolean) => {
    if (destroyed) return;
    skipMusicBtn.hidden = true;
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

  const startPlayback = async () => {
    if (isStarting || destroyed) return;
    if (!isAllDataLoaded && mode === 'cover') return;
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

    // 2. SOUND-FIRST GATE: Prove audible sound is ACTUALLY playing before countdown begins!
    if (music && !music.hasFailed && !audio.isMuted) {
      if (mode === 'cover') {
        tapOpenBtn.disabled = true;
        tapOpenBtn.classList.add('is-syncing');
        tapOpenBtn.textContent = `🔊 Starting ${songDef.shortLabel}...`;
        ticketHint.textContent = '🎵 Waiting for sound to play before countdown starts...';
      }
      const soundConfirmed = await music.waitForAudiblePlayback(4500);
      if (destroyed) return;

      // If browser blocked unmuted autoplay on first tap, NEVER launch silently!
      // Pop the YouTube player cleanly so 1 tap starts the song and auto-launches the show!
      if (!soundConfirmed && mode === 'cover' && !music.hasFailed) {
        awaitingManualMusicTap = true;
        isStarting = false;
        music.setInteractivePrompt(true);
        tapOpenBtn.disabled = false;
        tapOpenBtn.classList.remove('is-syncing');
        tapOpenBtn.textContent = '▶ RETRY MUSIC & START!';
        ticketHint.textContent =
          '👆 Tap ▶ on the music box (top-right) — show starts automatically as soon as sound plays!';
        skipMusicBtn.hidden = false;
        return;
      }
    }

    if (destroyed) return;
    await launchShowNow(Boolean(music && !music.hasFailed));
  };

  skipMusicBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    awaitingManualMusicTap = false;
    isStarting = false;
    music?.setInteractivePrompt(false);
    music?.setMuted(true);
    void launchShowNow(false);
  });

  tapOpenBtn.addEventListener('click', () => {
    void startPlayback();
  });

  coverEl.addEventListener('click', (ev) => {
    if (
      ev.target instanceof HTMLElement &&
      (ev.target.closest('#cover-back-btn') || ev.target.closest('#tap-skip-music'))
    ) {
      return;
    }
    if (!isAllDataLoaded) return;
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
