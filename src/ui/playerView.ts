import { LiveAudioController } from '../audio/synth';
import { MusicController } from '../audio/youtubeManager';
import { buildShareUrl, type GreetingConfig } from '../core/state';
import { SONGS } from '../data/recap';
import { PALETTES } from '../data/versions';
import { createInteractiveShellCue } from '../engine/fireworks';
import { renderCoverFrame, renderShowFrame } from '../engine/renderer';
import { buildShowTimeline, type FireworkCue } from '../engine/timeline';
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
  const palette = PALETTES[config.palette];
  const audio = new LiveAudioController();
  const songDef = SONGS[config.song];
  const hasMusic = Boolean(songDef.primaryYouTubeId);
  const totalPreloadItems = hasMusic ? 1 : 0;

  container.innerHTML = `
    <div class="player-shell" id="player-shell" data-made-by="zneright">
      <canvas id="show-canvas" class="show-canvas"></canvas>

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

      <!-- Jolly Wrapped Unwrap Card Cover (Single-Stream Fast Preload!) -->
      <div class="cover-overlay" id="cover-overlay">
        ${
          isPreview && onBackToStudio
            ? `<button type="button" class="cover-back-btn" id="cover-back-btn">← Bumalik sa Studio</button>`
            : ''
        }
        <div class="fiesta-ticket">
          <div class="ticket-top-strip">
            <div class="ticket-stamp">🎆 2027 SURPRISE • HINDI ITO UTANG</div>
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
                <span id="preload-label">⏳ Tuning soundtrack &amp; fireworks...</span>
                <span id="preload-count">0/1</span>
              </div>
              <div class="ticket-preload-track">
                <div class="ticket-preload-fill" id="preload-fill" style="width: 24%"></div>
              </div>
              <div class="ticket-preload-pills">
                <span class="preload-pill" id="pill-song">🎵 ${escapeHtml(songDef.shortLabel)}: Buffering...</span>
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
            ${totalPreloadItems > 0 ? '⏳ LOADING SOUNDTRACK...' : '🎆 TAP PARA BUKSAN!'}
          </button>

          <p class="ticket-hint" id="ticket-hint">
            🔊 I-on ang sound${hasMusic ? ` • ${songDef.emoji} ${escapeHtml(songDef.label)}` : ''} (~${Math.round(
              timeline.totalDuration
            )}s)
          </p>
          <button type="button" class="ticket-skip-music" id="tap-skip-music" hidden>
            Continue with Concert Synth Audio instead →
          </button>
        </div>
      </div>

      <!-- Grand Finale Interactive Overlay with Messenger, IG & FB Story Share -->
      <div class="finale-overlay" id="finale-overlay" hidden>
        <div class="finale-card">
          ${
            hasMusic
              ? `<div class="finale-song-pill">${songDef.emoji} Soundtrack: <strong>${escapeHtml(songDef.label)}</strong></div>`
              : ''
          }
          <button type="button" class="btn-poster btn-poster-fire finale-main-btn" id="finale-create-btn">
            ✨ Gawa ka rin ng sa'yo
          </button>
          <button type="button" class="btn-poster btn-poster-cyan" id="finale-mp4-btn">
            📲 Share 9:16 Video + Music sa IG / FB Story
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
  const ticketHint = container.querySelector<HTMLElement>('#ticket-hint')!;
  const skipMusicBtn = container.querySelector<HTMLButtonElement>('#tap-skip-music')!;
  const finaleEl = container.querySelector<HTMLElement>('#finale-overlay')!;
  const finaleToast = container.querySelector<HTMLElement>('#finale-toast')!;

  let hasStartedOnce = false;
  let isStarting = false;
  let awaitingManualMusicTap = false;
  let isAllDataLoaded = totalPreloadItems === 0;
  let destroyed = false;
  let musicReadyFlag = !hasMusic;
  let interactiveBursts: FireworkCue[] = [];
  let tapBurstCounter = 1;

  const refreshPreloadUI = (forceComplete = false) => {
    if (destroyed || isStarting) return;
    if (!preloadWrap || totalPreloadItems === 0) {
      isAllDataLoaded = true;
      tapOpenBtn.disabled = false;
      tapOpenBtn.classList.remove('is-loading');
      return;
    }

    const readyNow = forceComplete || musicReadyFlag ? 1 : 0;
    const pct = readyNow >= 1 ? 100 : 24;

    if (preloadFill) preloadFill.style.width = `${pct}%`;
    if (preloadCount) preloadCount.textContent = `${readyNow}/1`;

    if (pillSong) {
      const done = forceComplete || musicReadyFlag;
      pillSong.textContent = done
        ? `🎵 ${songDef.shortLabel}: Ready ✓`
        : `🎵 ${songDef.shortLabel}: Buffering...`;
      pillSong.classList.toggle('is-done', done);
    }

    if (readyNow >= 1) {
      isAllDataLoaded = true;
      preloadWrap.classList.add('is-ready');
      if (preloadLabel) preloadLabel.textContent = '✅ ALL READY TO PLAY!';
      tapOpenBtn.disabled = false;
      tapOpenBtn.classList.remove('is-loading');
      tapOpenBtn.textContent = '🎆 ALL READY — TAP PARA BUKSAN!';
    }
  };

  const preloadGraceTimer =
    totalPreloadItems > 0
      ? window.setTimeout(() => refreshPreloadUI(true), 4500)
      : null;

  const music = hasMusic
    ? new MusicController(shellEl, songDef, (status) => {
        if (destroyed) return;
        if (status === 'preloaded') {
          musicReadyFlag = true;
          refreshPreloadUI();
          return;
        }
        if (status === 'playing') {
          musicReadyFlag = true;
          if (songBtn) {
            songBtn.textContent = `${songDef.emoji} ${songDef.shortLabel}`;
            songBtn.classList.remove('is-needs-tap');
          }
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
          refreshPreloadUI();
          if (songBtn) {
            songBtn.textContent = '🎵 Concert Synth Active';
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
  }

  songBtn?.addEventListener('click', () => {
    if (!music) return;
    music.setMuted(false);
    music.startFromTap();
    songBtn.textContent = `${songDef.emoji} ${songDef.shortLabel}`;
    songBtn.classList.remove('is-needs-tap');
  });

  let width = window.innerWidth;
  let height = window.innerHeight;

  // Adaptive render quality: starts crisp, automatically steps down resolution
  // if the phone can't hold a smooth frame rate during heavy finales.
  const isMobileUA = /Android|iPhone|iPad|iPod|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
  let renderScale = Math.min(window.devicePixelRatio || 1, isMobileUA ? 1.6 : 2);
  let frameEma = 16.7;
  let lastFrameMs = 0;
  let slowFrames = 0;

  const resize = () => {
    const dpr = renderScale;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const trackFramePerformance = (now: number) => {
    if (lastFrameMs > 0) {
      const delta = now - lastFrameMs;
      // Ignore background-tab pauses
      if (delta > 0 && delta < 120) {
        frameEma = frameEma * 0.92 + delta * 0.08;
        if (frameEma > 25 && renderScale > 1) {
          slowFrames++;
          if (slowFrames > 45) {
            renderScale = Math.max(1, renderScale - 0.3);
            slowFrames = 0;
            frameEma = 16.7;
            resize();
          }
        } else {
          slowFrames = Math.max(0, slowFrames - 1);
        }
      }
    }
    lastFrameMs = now;
  };

  // Beat-synced haptic pulses (Android) on countdown, midnight, name reveal & championship shells
  const hapticCues: Array<{ time: number; pattern: number | number[] }> = [];
  for (const beat of timeline.countdownBeats) {
    hapticCues.push({ time: beat.time, pattern: 16 });
  }
  hapticCues.push({ time: timeline.midnightTime, pattern: [70, 40, 110] });
  for (const tfw of timeline.textFireworks) {
    hapticCues.push({ time: tfw.burstTime, pattern: [40, 30, 60] });
  }
  for (const fw of timeline.fireworks) {
    if (fw.style === 'tripleCrown' || fw.scale >= 1.45) {
      hapticCues.push({ time: fw.burstTime, pattern: 35 });
    }
  }
  hapticCues.sort((a, b) => a.time - b.time);
  const spacedHaptics = hapticCues.filter(
    (cue, i, arr) => i === 0 || cue.time - arr[i - 1].time >= 0.16
  );
  let nextHapticIdx = 0;
  const canVibrate = typeof navigator.vibrate === 'function';

  const runHaptics = (t: number) => {
    if (!canVibrate) return;
    while (nextHapticIdx < spacedHaptics.length && spacedHaptics[nextHapticIdx].time <= t) {
      const cue = spacedHaptics[nextHapticIdx];
      if (t - cue.time < 0.25 && !audio.isMuted) {
        try {
          navigator.vibrate(cue.pattern);
        } catch {
          // ignore
        }
      }
      nextHapticIdx++;
    }
  };

  resize();
  window.addEventListener('resize', resize);

  let mode: 'cover' | 'playing' = 'cover';
  let startPerfMs = performance.now();
  let coverStartMs = performance.now();
  let finaleShown = false;
  let rafId = 0;

  // Interactive Tap-to-Launch Fireworks + Stereo Boom SFX directly in the live PyroMusical sky!
  canvas.addEventListener('pointerdown', (ev) => {
    if (mode !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.08, Math.min(0.92, (ev.clientX - rect.left) / rect.width));
    const ny = Math.max(0.12, Math.min(0.68, (ev.clientY - rect.top) / rect.height));
    const currentT = (performance.now() - startPerfMs) / 1000;
    interactiveBursts.push(
      createInteractiveShellCue(nx, ny, currentT, palette, tapBurstCounter++)
    );
    audio.playInteractiveShell(nx);
    if (interactiveBursts.length > 14) {
      interactiveBursts = interactiveBursts.slice(-14);
    }
  });

  const showToast = (msg: string) => {
    finaleToast.textContent = msg;
    setTimeout(() => {
      if (finaleToast.textContent === msg) finaleToast.textContent = '';
    }, 3600);
  };

  const launchShowNow = async (useSfxOnly: boolean) => {
    if (destroyed) return;
    skipMusicBtn.hidden = true;
    interactiveBursts = [];
    await audio.start(timeline, { sfxOnly: useSfxOnly });
    if (destroyed) return;

    mode = 'playing';
    finaleShown = false;
    coverEl.hidden = true;
    finaleEl.hidden = true;
    finaleEl.classList.remove('is-visible');
    hudEl.hidden = false;
    startPerfMs = performance.now();
    nextHapticIdx = 0;
    isStarting = false;
  };

  const startPlayback = async () => {
    if (isStarting || destroyed) return;
    if (!isAllDataLoaded && mode === 'cover') return;
    isStarting = true;

    audio.unlockFromTap();

    if (music) {
      if (hasStartedOnce) music.restartFromTap();
      else music.startFromTap();
    }
    hasStartedOnce = true;

    if (music && !music.hasFailed && !audio.isMuted) {
      if (mode === 'cover') {
        tapOpenBtn.disabled = true;
        tapOpenBtn.classList.add('is-syncing');
        tapOpenBtn.textContent = `🔊 Starting ${songDef.shortLabel}...`;
        ticketHint.textContent = '🎵 Syncing music before countdown starts...';
      }
      const soundConfirmed = await music.waitForAudiblePlayback(4500);
      if (destroyed) return;

      if (!soundConfirmed && mode === 'cover' && !music.hasFailed) {
        awaitingManualMusicTap = true;
        isStarting = false;
        music.setInteractivePrompt(true);
        tapOpenBtn.disabled = false;
        tapOpenBtn.classList.remove('is-syncing');
        tapOpenBtn.textContent = '▶ RETRY MUSIC & START!';
        ticketHint.textContent =
          '👆 Tap ▶ on the music box (top-right) — show begins automatically once sound plays!';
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
    trackFramePerformance(now);
    if (mode === 'cover') {
      const ambientT = (now - coverStartMs) / 1000;
      renderCoverFrame(ctx, width, height, config, timeline, ambientT);
    } else {
      const t = (now - startPerfMs) / 1000;
      if (interactiveBursts.length > 0) {
        interactiveBursts = interactiveBursts.filter((fw) => t - fw.burstTime < 3.4);
      }
      renderShowFrame(ctx, width, height, config, timeline, t, interactiveBursts);
      runHaptics(t);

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
      nextHapticIdx = spacedHaptics.findIndex((c) => c.time > seconds);
      if (nextHapticIdx < 0) nextHapticIdx = spacedHaptics.length;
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
    delete (window as unknown as { __putukanPlayer?: typeof debugApi })
      .__putukanPlayer;
  };
}
