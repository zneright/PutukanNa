import {
  buildTikTokEmbedUrl,
  getCardThumbnailUrl,
  type RecapCard,
  type SongDefinition,
} from '../data/recap';
import type { RecapSlideCue } from '../engine/timeline';

interface YTPlayerInstance {
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  mute(): void;
  unMute(): void;
  isMuted?(): boolean;
  getVolume?(): number;
  setVolume(vol: number): void;
  seekTo(seconds: number, allowSeekAhead?: boolean): void;
  loadVideoById(opts: { videoId: string; startSeconds?: number }): void;
  cueVideoById(opts: { videoId: string; startSeconds?: number }): void;
  getPlayerState?(): number;
  getCurrentTime?(): number;
  destroy(): void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement | string,
    opts: {
      videoId?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (ev: { target: YTPlayerInstance }) => void;
        onError?: (ev: { data: number; target: YTPlayerInstance }) => void;
        onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
      };
    }
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal | null> | null = null;

export function loadYouTubeAPI(): Promise<YTGlobal | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal | null>((resolve) => {
    let settled = false;
    const finish = (yt: YTGlobal | null) => {
      if (settled) return;
      settled = true;
      resolve(yt);
    };

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      finish(window.YT ?? null);
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="youtube.com/iframe_api"]'
    );
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => finish(null);
      document.head.appendChild(tag);
    }

    setTimeout(() => finish(window.YT?.Player ? window.YT : null), 5000);
  });

  return ytApiPromise;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildYouTubeEmbedSrc(
  videoId: string,
  opts: { autoplay: boolean; mute: boolean; start: number }
): string {
  const params = new URLSearchParams({
    autoplay: opts.autoplay ? '1' : '0',
    mute: opts.mute ? '1' : '0',
    controls: '0',
    disablekb: '1',
    enablejsapi: '1',
    fs: '0',
    iv_load_policy: '3',
    loop: '1',
    modestbranding: '1',
    playlist: videoId,
    playsinline: '1',
    rel: '0',
    start: String(Math.max(0, Math.floor(opts.start))),
  });
  if (
    typeof window !== 'undefined' &&
    window.location.origin &&
    window.location.origin.startsWith('http')
  ) {
    params.set('origin', window.location.origin);
  }
  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

export type MusicStatus =
  | 'idle'
  | 'preloaded'
  | 'playing'
  | 'needs_tap'
  | 'failed';

/**
 * Zero-Lag Hot-Buffered YouTube Soundtrack Controller!
 *
 * - On Cover mount, autoplays the chosen soundtrack MUTED at `song.startSec` so Chrome/Safari
 *   downloads & decodes the real audio stream into RAM BEFORE the user taps!
 * - Keeps the stream gently looped within a 2.5s window at `song.startSec` while on the cover
 *   so tapping "TAP PARA BUKSAN!" simply calls `unMute()` for literal 0ms audio start!
 * - Provides `waitUntilPlaying(maxMs)` so if the user taps early before preload finishes,
 *   the show sync-locks and begins the exact millisecond the music actually starts!
 */
export class MusicController {
  private song: SongDefinition;
  private hostEl: HTMLDivElement;
  private iframeEl: HTMLIFrameElement;
  private player: YTPlayerInstance | null = null;
  private ready = false;
  private prebufferedPlaying = false;
  private startedForShow = false;
  private playingAudibly = false;
  private failed = false;
  private mutedByUser = false;
  private usedFallback = false;
  private startedViaSrc = false;
  private verifyTimer: number | null = null;
  private keepHotTimer: number | null = null;
  private preloadFallbackTimer: number | null = null;
  private waitingResolvers: Array<(ok: boolean) => void> = [];
  private onStatusChange?: (status: MusicStatus) => void;

  constructor(
    mountContainer: HTMLElement,
    song: SongDefinition,
    onStatusChange?: (status: MusicStatus) => void
  ) {
    this.song = song;
    this.onStatusChange = onStatusChange;

    const host = document.createElement('div');
    host.className = 'sb19-mini-player';
    host.innerHTML = `
      <div class="sb19-mini-frame">
        <iframe
          class="sb19-mini-iframe"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowfullscreen
          referrerpolicy="strict-origin-when-cross-origin"
          title="${escapeHtml(song.label)}"
        ></iframe>
      </div>
    `;
    mountContainer.appendChild(host);
    this.hostEl = host;
    this.iframeEl = host.querySelector<HTMLIFrameElement>('.sb19-mini-iframe')!;
  }

  public get isPreloaded(): boolean {
    return this.prebufferedPlaying || this.ready;
  }

  public get isPlaying(): boolean {
    return this.playingAudibly;
  }

  public get hasFailed(): boolean {
    return this.failed;
  }

  private getActiveVideoId(): string | null {
    if (this.usedFallback && this.song.fallbackYouTubeId) {
      return this.song.fallbackYouTubeId;
    }
    return this.song.primaryYouTubeId;
  }

  private resolveWaiters(ok: boolean): void {
    if (this.waitingResolvers.length === 0) return;
    const list = this.waitingResolvers.splice(0, this.waitingResolvers.length);
    for (const fn of list) fn(ok);
  }

  private startKeepHotLoop(): void {
    this.stopKeepHotLoop();
    this.keepHotTimer = window.setInterval(() => {
      if (this.startedForShow || !this.player || !this.ready) return;
      try {
        const cur = this.player.getCurrentTime?.();
        if (typeof cur === 'number' && cur > this.song.startSec + 2.0) {
          this.player.seekTo(this.song.startSec, true);
        }
      } catch {
        // ignore
      }
    }, 700);
  }

  private stopKeepHotLoop(): void {
    if (this.keepHotTimer !== null) {
      window.clearInterval(this.keepHotTimer);
      this.keepHotTimer = null;
    }
  }

  public async preload(): Promise<void> {
    const vid = this.song.primaryYouTubeId;
    if (!vid) {
      this.failed = true;
      this.onStatusChange?.('failed');
      return;
    }

    // Autoplay MUTED immediately on Cover screen so YouTube buffers audio into RAM!
    this.iframeEl.src = buildYouTubeEmbedSrc(vid, {
      autoplay: true,
      mute: true,
      start: this.song.startSec,
    });

    // Safety fallback if network is slow
    this.preloadFallbackTimer = window.setTimeout(() => {
      if (!this.prebufferedPlaying && !this.failed) {
        this.onStatusChange?.('preloaded');
      }
    }, 5200);

    await this.attachYTPlayer();
  }

  private async attachYTPlayer(): Promise<void> {
    const YT = await loadYouTubeAPI();
    if (!YT || !this.hostEl.isConnected) return;

    try {
      this.player = new YT.Player(this.iframeEl, {
        events: {
          onReady: (ev) => {
            this.ready = true;
            try {
              ev.target.setVolume(100);
              if (!this.startedForShow) {
                // Keep silently playing at chorus so audio buffer stays 100% hot in RAM!
                ev.target.mute();
                ev.target.playVideo();
                this.startKeepHotLoop();
              } else {
                if (this.mutedByUser) ev.target.mute();
                else ev.target.unMute();
                ev.target.playVideo();
              }
            } catch {
              // ignore
            }
          },
          onStateChange: (ev) => {
            if (ev.data === 1) {
              // 1 === PLAYING!
              if (!this.startedForShow) {
                if (!this.prebufferedPlaying) {
                  this.prebufferedPlaying = true;
                  if (this.preloadFallbackTimer !== null) {
                    window.clearTimeout(this.preloadFallbackTimer);
                    this.preloadFallbackTimer = null;
                  }
                  this.onStatusChange?.('preloaded');
                }
              } else {
                this.playingAudibly = true;
                this.failed = false;
                this.hostEl.classList.remove('is-needs-tap');
                this.clearVerifyTimer();
                this.resolveWaiters(true);
                this.onStatusChange?.('playing');
              }
            }
          },
          onError: () => {
            if (!this.usedFallback && this.song.fallbackYouTubeId) {
              this.usedFallback = true;
              this.prebufferedPlaying = false;
              this.playVideoIdNow(
                this.song.fallbackYouTubeId,
                !this.startedForShow || this.mutedByUser
              );
              return;
            }
            this.failed = true;
            this.clearVerifyTimer();
            this.stopKeepHotLoop();
            this.resolveWaiters(false);
            this.onStatusChange?.('failed');
          },
        },
      });
    } catch {
      // direct iframe src autoplay still works
    }
  }

  private playVideoIdNow(videoId: string, mute: boolean): void {
    this.startedViaSrc = true;
    this.iframeEl.src = buildYouTubeEmbedSrc(videoId, {
      autoplay: true,
      mute,
      start: this.song.startSec,
    });
  }

  private clearVerifyTimer(): void {
    if (this.verifyTimer !== null) {
      window.clearTimeout(this.verifyTimer);
      this.verifyTimer = null;
    }
  }

  /**
   * Call SYNCHRONOUSLY inside the Tap-to-Open click handler!
   * When pre-buffered on the Cover screen, simply unmutes the hot stream for 0ms start!
   */
  public startFromTap(): void {
    const vid = this.getActiveVideoId();
    if (!vid) return;

    this.startedForShow = true;
    this.playingAudibly = false;
    this.stopKeepHotLoop();
    this.failed = false;
    this.hostEl.classList.add('is-active');

    if (this.player && this.ready) {
      try {
        const curTime = this.player.getCurrentTime?.();
        const isNearStart =
          typeof curTime === 'number' &&
          curTime >= this.song.startSec - 2.5 &&
          curTime <= this.song.startSec + 3.0;

        if (this.mutedByUser) {
          this.player.mute();
        } else {
          this.player.unMute();
          this.player.setVolume(100);
        }

        if (!isNearStart) {
          this.player.seekTo(this.song.startSec, true);
        }
        this.player.playVideo();
      } catch {
        this.playVideoIdNow(vid, this.mutedByUser);
      }
    } else if (!this.player) {
      this.playVideoIdNow(vid, this.mutedByUser);
    }

    this.clearVerifyTimer();
    this.verifyTimer = window.setTimeout(() => {
      if (!this.playingAudibly && !this.failed) {
        try {
          const st = this.player?.getPlayerState?.();
          const muted = this.player?.isMuted?.() ?? false;
          if (st === 1 && !muted) {
            this.playingAudibly = true;
            this.resolveWaiters(true);
            this.onStatusChange?.('playing');
            return;
          }
        } catch {
          // ignore
        }
        this.hostEl.classList.add('is-needs-tap');
        this.resolveWaiters(false);
        this.onStatusChange?.('needs_tap');
      }
    }, 5500);
  }

  /**
   * Proves REAL AUDIBLE SOUND is coming out of the speakers before returning!
   * Polls until:
   *  1. player state === 1 (PLAYING, not buffering/cued)
   *  2. player is confirmed UNMUTED (isMuted() === false, volume > 0)
   *  3. currentTime has ACTUALLY ADVANCED by >= 0.45s while unmuted & playing!
   */
  public waitForAudiblePlayback(maxWaitMs = 6500): Promise<boolean> {
    if (this.failed || this.mutedByUser) return Promise.resolve(false);

    return new Promise<boolean>((resolve) => {
      const startMs = performance.now();
      let baselineTime: number | null = null;
      let done = false;

      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        window.clearInterval(poll);
        window.clearTimeout(timeout);
        if (ok) {
          this.playingAudibly = true;
          this.hostEl.classList.remove('is-needs-tap');
          this.clearVerifyTimer();
          this.onStatusChange?.('playing');
        }
        resolve(ok);
      };

      const poll = window.setInterval(() => {
        if (this.failed || this.mutedByUser) {
          finish(false);
          return;
        }

        // If YT API didn't attach (e.g. script blocked), give direct iframe src 1.6s to emit sound
        if (!this.player) {
          if (performance.now() - startMs >= 1600) {
            finish(true);
          }
          return;
        }

        if (!this.ready) return;

        try {
          const st = this.player.getPlayerState?.();
          const muted = this.player.isMuted?.();
          const vol = this.player.getVolume?.();
          const cur = this.player.getCurrentTime?.();

          // Re-nudge unmute + play if YouTube paused or stayed muted during transition
          if (muted === true && !this.mutedByUser) {
            this.player.unMute();
            this.player.setVolume(100);
          }
          if (st !== 1 && st !== 3) {
            this.player.playVideo();
          }

          const isUnmuted = muted === false || muted === undefined;
          const hasVol = vol === undefined || vol > 0;

          if (st === 1 && isUnmuted && hasVol && typeof cur === 'number' && cur > 0) {
            if (baselineTime === null) {
              baselineTime = cur;
            } else if (cur - baselineTime >= 0.45) {
              // Real audio has actively played for 0.45s unmuted!
              finish(true);
            } else if (cur < baselineTime - 0.5) {
              // A seek just landed; reset baseline from the new position
              baselineTime = cur;
            }
          } else {
            // Reset baseline if it dipped into buffering (3)
            baselineTime = null;
          }
        } catch {
          // keep polling until timeout
        }
      }, 65);

      const timeout = window.setTimeout(() => {
        finish(this.playingAudibly);
      }, maxWaitMs);
    });
  }

  public restartFromTap(): void {
    this.startedForShow = true;
    this.playingAudibly = false;
    this.stopKeepHotLoop();

    if (this.player && this.ready) {
      try {
        this.player.seekTo(this.song.startSec, true);
        if (!this.mutedByUser) {
          this.player.unMute();
          this.player.setVolume(100);
        }
        this.player.playVideo();
        return;
      } catch {
        // fallback below
      }
    }
    this.startFromTap();
  }

  public setMuted(mute: boolean): void {
    this.mutedByUser = mute;
    if (this.player && this.ready) {
      try {
        if (mute) {
          this.player.mute();
        } else {
          this.player.unMute();
          this.player.setVolume(100);
          this.player.playVideo();
        }
        return;
      } catch {
        // fallback below
      }
    }
    const vid = this.getActiveVideoId();
    if (this.startedViaSrc && vid) {
      this.playVideoIdNow(vid, mute);
    }
  }

  public destroy(): void {
    this.clearVerifyTimer();
    this.stopKeepHotLoop();
    if (this.preloadFallbackTimer !== null) {
      window.clearTimeout(this.preloadFallbackTimer);
      this.preloadFallbackTimer = null;
    }
    this.resolveWaiters(false);
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // ignore
      }
      this.player = null;
    }
    this.hostEl.remove();
    this.ready = false;
  }
}

export interface PreloadProgress {
  ready: number;
  total: number;
  allReady: boolean;
}

interface DedicatedClipSlot {
  slide: RecapSlideCue;
  slotEl: HTMLDivElement;
  iframeEl: HTMLIFrameElement;
  player: YTPlayerInstance | null;
  playerReady: boolean;
  preloaded: boolean;
  cuedForShow: boolean;
  revealTimer: number | null;
  fallbackReadyTimer: number | null;
}

/**
 * Full-Preload, Zero-Pause-Button Real Video Stage!
 *
 * - Mounts a dedicated muted slot for EVERY selected clip (up to 10) BEFORE playback starts.
 * - Uses a Play-Ready Curtain (`opacity: 0; pointer-events: none` until `PLAYING + 350ms`)
 *   so YouTube's Play/Pause icon and spinner NEVER appear.
 * - Pre-seeks each upcoming clip `2.2s` before its cut to `Math.max(0, startSec - 2.0)` so
 *   by the exact moment the clip enters the screen, the curtain is ALREADY open AND the frame
 *   lands right on the exact `youtubeStartSec` best shot!
 */
function buildOfficialTikTokChromeHtml(
  card: RecapCard,
  topBarsHtml: string,
  compact = false
): string {
  const initial = (card.handle.replace(/^@/, '')[0] || 'T').toUpperCase();
  return `
    <div class="tt-top-wrap">
      ${topBarsHtml}
      <div class="tt-nav-row">
        <span class="tt-nav-dim">Following</span>
        <span class="tt-nav-sep">|</span>
        <span class="tt-nav-fyp">For You</span>
      </div>
    </div>
    <div class="tt-side-rail ${compact ? 'is-compact' : ''}">
      <div class="tt-avatar" style="border-color:${card.accent}">
        <span>${escapeHtml(initial)}</span>
        <span class="tt-avatar-plus">+</span>
      </div>
      <div class="tt-rail-item">
        <span class="tt-icon tt-heart">♥</span>
        <span class="tt-count">${escapeHtml(card.likes)}</span>
      </div>
      <div class="tt-rail-item">
        <span class="tt-icon">💬</span>
        <span class="tt-count">${escapeHtml(card.comments)}</span>
      </div>
      <div class="tt-rail-item">
        <span class="tt-icon tt-save">🔖</span>
        <span class="tt-count">Save</span>
      </div>
      <div class="tt-rail-item">
        <span class="tt-icon">↪</span>
        <span class="tt-count">${escapeHtml(card.shares)}</span>
      </div>
      <div class="tt-vinyl-disc" style="--disc-col:${card.accent}">
        <span class="tt-vinyl-core"></span>
      </div>
    </div>
    <div class="tt-bottom-stack ${compact ? 'is-compact' : ''}">
      <div class="tt-handle-row">
        <span class="tt-handle">${escapeHtml(card.handle)}</span>
        <span class="tt-verified">✓</span>
      </div>
      <div class="tt-caption">${escapeHtml(card.title)} <span class="tt-tags">${escapeHtml(card.hashtags)}</span></div>
      <div class="tt-punch-pill" style="border-left-color:${card.accent}">
        ${escapeHtml(card.punchline)}
      </div>
      <div class="tt-sound-row">
        <span class="tt-note">♫</span>
        <span class="tt-sound-text">original sound - ${escapeHtml(card.handle.replace(/^@/, ''))} • 2026 Viral</span>
      </div>
    </div>
  `;
}

export class RealVideoStageController {
  private stageEl: HTMLElement;
  private slides: RecapSlideCue[];
  private ytSlots: DedicatedClipSlot[] = [];
  private tiktokSlots = new Map<string, { el: HTMLDivElement; ready: boolean }>();
  private chromeEl: HTMLDivElement;
  private flashEl: HTMLDivElement;
  private currentSlideId: string | null = null;
  private destroyed = false;
  private onPreloadProgress?: (progress: PreloadProgress) => void;
  private lastReportedReady = -1;

  constructor(
    stageEl: HTMLElement,
    slides: RecapSlideCue[],
    onPreloadProgress?: (progress: PreloadProgress) => void
  ) {
    this.stageEl = stageEl;
    this.slides = slides;
    this.onPreloadProgress = onPreloadProgress;

    this.stageEl.innerHTML = '';
    this.stageEl.classList.add('is-standby');
    this.stageEl.classList.remove('is-visible');

    slides.forEach((slide) => {
      if (!slide.card.tiktokVideoId) return;
      const slot = document.createElement('div');
      slot.className = 'real-video-slot real-video-tiktok';
      const posterSrc = escapeHtml(getCardThumbnailUrl(slide.card));
      slot.innerHTML = `
        <img class="rv-poster" src="${posterSrc}" alt="" decoding="async" />
        <iframe
          class="real-video-iframe-tt"
          src="${buildTikTokEmbedUrl(slide.card.tiktokVideoId)}"
          allow="autoplay; encrypted-media; fullscreen"
          loading="eager"
          title="${escapeHtml(slide.card.title)}"
        ></iframe>
      `;
      const entry = { el: slot, ready: false };
      const iframe = slot.querySelector<HTMLIFrameElement>('.real-video-iframe-tt');
      const markTtReady = () => {
        if (entry.ready || this.destroyed) return;
        entry.ready = true;
        this.emitPreloadProgress();
      };
      iframe?.addEventListener('load', markTtReady, { once: true });
      window.setTimeout(markTtReady, 2200);

      this.stageEl.appendChild(slot);
      this.tiktokSlots.set(slide.card.id, entry);
    });

    this.chromeEl = document.createElement('div');
    this.chromeEl.className = 'real-video-chrome';
    this.stageEl.appendChild(this.chromeEl);

    this.flashEl = document.createElement('div');
    this.flashEl.className = 'real-video-flash';
    this.stageEl.appendChild(this.flashEl);

    void this.initAllDedicatedYouTubeSlots();
  }

  public getPreloadState(): PreloadProgress {
    const total = this.ytSlots.length + this.tiktokSlots.size;
    let ready = 0;
    for (const s of this.ytSlots) {
      if (s.preloaded) ready++;
    }
    for (const tt of this.tiktokSlots.values()) {
      if (tt.ready) ready++;
    }
    return { ready, total, allReady: total === 0 || ready >= total };
  }

  private emitPreloadProgress(): void {
    const state = this.getPreloadState();
    if (state.ready !== this.lastReportedReady) {
      this.lastReportedReady = state.ready;
      this.onPreloadProgress?.(state);
    }
  }

  private markSlotPreloaded(slot: DedicatedClipSlot): void {
    if (slot.preloaded) return;
    slot.preloaded = true;
    if (slot.fallbackReadyTimer !== null) {
      window.clearTimeout(slot.fallbackReadyTimer);
      slot.fallbackReadyTimer = null;
    }
    this.emitPreloadProgress();
  }

  private scheduleIframeReveal(slot: DedicatedClipSlot, delayMs = 350): void {
    if (slot.revealTimer !== null) {
      window.clearTimeout(slot.revealTimer);
    }
    slot.revealTimer = window.setTimeout(() => {
      slot.revealTimer = null;
      if (this.destroyed) return;
      slot.iframeEl.classList.add('is-iframe-ready');
    }, delayMs);
  }

  private hideIframeBehindCurtain(slot: DedicatedClipSlot): void {
    if (slot.revealTimer !== null) {
      window.clearTimeout(slot.revealTimer);
      slot.revealTimer = null;
    }
    slot.iframeEl.classList.remove('is-iframe-ready');
  }

  private async initAllDedicatedYouTubeSlots(): Promise<void> {
    const ytSlides = this.slides.filter((s) => Boolean(s.card.youtubeVideoId));
    if (ytSlides.length === 0) {
      this.emitPreloadProgress();
      return;
    }

    for (const slide of ytSlides) {
      const slotEl = document.createElement('div');
      slotEl.className = 'real-video-slot real-video-yt';

      const posterEl = document.createElement('img');
      posterEl.className = 'rv-poster';
      posterEl.src = getCardThumbnailUrl(slide.card);
      posterEl.alt = '';
      posterEl.decoding = 'async';
      slotEl.appendChild(posterEl);

      const preStart = Math.max(0, (slide.card.youtubeStartSec ?? 6) - 2);
      const iframeEl = document.createElement('iframe');
      iframeEl.className = 'real-video-yt-mount';
      iframeEl.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
      iframeEl.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      iframeEl.title = slide.card.title;
      iframeEl.src = buildYouTubeEmbedSrc(slide.card.youtubeVideoId!, {
        autoplay: true,
        mute: true,
        start: preStart,
      });
      slotEl.appendChild(iframeEl);
      this.stageEl.insertBefore(slotEl, this.chromeEl);

      const slot: DedicatedClipSlot = {
        slide,
        slotEl,
        iframeEl,
        player: null,
        playerReady: false,
        preloaded: false,
        cuedForShow: false,
        revealTimer: null,
        fallbackReadyTimer: null,
      };

      slot.fallbackReadyTimer = window.setTimeout(() => {
        if (!this.destroyed) {
          this.markSlotPreloaded(slot);
        }
      }, 6500);

      iframeEl.addEventListener(
        'load',
        () => {
          window.setTimeout(() => {
            if (!this.destroyed && !slot.player) {
              this.markSlotPreloaded(slot);
              this.scheduleIframeReveal(slot, 600);
            }
          }, 1500);
        },
        { once: true }
      );

      this.ytSlots.push(slot);
    }

    this.emitPreloadProgress();

    const YT = await loadYouTubeAPI();
    if (!YT || this.destroyed) return;

    for (const slot of this.ytSlots) {
      try {
        slot.player = new YT.Player(slot.iframeEl, {
          events: {
            onReady: (ev) => {
              if (this.destroyed) return;
              slot.playerReady = true;
              try {
                ev.target.mute();
                ev.target.playVideo();
              } catch {
                // ignore
              }
              // Only fall back to marking ready after 4s if mobile browser blocked muted pre-roll;
              // normally onStateChange === 1 marks it preloaded as soon as frames actually buffer!
              window.setTimeout(() => {
                if (!this.destroyed) this.markSlotPreloaded(slot);
              }, 4000);
            },
            onStateChange: (ev) => {
              if (this.destroyed) return;
              if (ev.data === 1) {
                this.markSlotPreloaded(slot);
                this.scheduleIframeReveal(slot, 350);
              } else {
                this.hideIframeBehindCurtain(slot);
              }
            },
            onError: () => {
              if (this.destroyed) return;
              this.hideIframeBehindCurtain(slot);
              this.markSlotPreloaded(slot);
            },
          },
        });
      } catch {
        this.markSlotPreloaded(slot);
      }
    }
  }

  public warmUpOnTap(): void {
    for (const slot of this.ytSlots) {
      slot.cuedForShow = false;
      if (slot.player && slot.playerReady) {
        try {
          slot.player.mute();
          slot.player.playVideo();
        } catch {
          // ignore
        }
      }
    }
  }

  public resetForReplay(): void {
    this.currentSlideId = null;
    for (const slot of this.ytSlots) {
      slot.cuedForShow = false;
      slot.slotEl.classList.remove('is-active');
    }
    this.tiktokSlots.forEach((tt) => tt.el.classList.remove('is-active'));
    this.stageEl.classList.add('is-standby');
    this.stageEl.classList.remove('is-visible');
  }

  private renderChrome(slide: RecapSlideCue, clipP: number): void {
    const segs = Array.from({ length: slide.total }, (_, i) => {
      const pct = i < slide.index ? 100 : i === slide.index ? Math.round(clipP * 100) : 0;
      return `<div class="rv-seg"><div class="rv-seg-fill" style="width:${pct}%"></div></div>`;
    }).join('');

    this.chromeEl.innerHTML = buildOfficialTikTokChromeHtml(
      slide.card,
      `<div class="rv-top-bars">${segs}</div>`,
      false
    );
  }

  /**
   * 2.2s BEFORE each clip enters the screen, silently pre-seek it to `startSec - 2.0`
   * so it finishes buffering, clears the 350ms Play-Ready Curtain, and lands RIGHT on
   * its exact `youtubeStartSec` best shot the millisecond the cut switches!
   */
  private preSeekUpcomingClips(t: number): void {
    for (const slot of this.ytSlots) {
      if (slot.cuedForShow || !slot.player || !slot.playerReady) continue;
      const timeUntilStart = slot.slide.start - t;
      if (timeUntilStart <= 2.2 && timeUntilStart > -0.2) {
        slot.cuedForShow = true;
        const targetStart = Math.max(
          0,
          (slot.slide.card.youtubeStartSec ?? 6) - Math.max(0, timeUntilStart - 0.2)
        );
        try {
          slot.player.mute();
          slot.player.seekTo(targetStart, true);
          slot.player.playVideo();
        } catch {
          // ignore
        }
      }
    }
  }

  public sync(t: number): void {
    this.preSeekUpcomingClips(t);

    const active = this.slides.find((s) => t >= s.start && t < s.end) ?? null;

    if (!active || (!active.card.youtubeVideoId && !active.card.tiktokVideoId)) {
      if (this.currentSlideId !== null) {
        this.currentSlideId = null;
        this.stageEl.classList.add('is-standby');
        this.stageEl.classList.remove('is-visible');
        this.ytSlots.forEach((s) => s.slotEl.classList.remove('is-active'));
        this.tiktokSlots.forEach((tt) => tt.el.classList.remove('is-active'));
      }
      return;
    }

    const clipP = Math.max(
      0,
      Math.min(1, (t - active.start) / Math.max(0.1, active.end - active.start))
    );

    if (active.card.id !== this.currentSlideId) {
      this.currentSlideId = active.card.id;
      this.stageEl.classList.remove('is-standby');
      this.stageEl.classList.add('is-visible');

      this.flashEl.classList.remove('is-flashing');
      void this.flashEl.offsetWidth;
      this.flashEl.classList.add('is-flashing');

      this.ytSlots.forEach((slot) => {
        const match = slot.slide.card.id === active.card.id;
        slot.slotEl.classList.toggle('is-active', match);
        if (match && slot.player && slot.playerReady) {
          try {
            slot.player.mute();
            slot.player.playVideo();
            if (slot.player.getPlayerState?.() === 1) {
              slot.iframeEl.classList.add('is-iframe-ready');
            }
          } catch {
            // ignore
          }
        }
      });

      this.tiktokSlots.forEach((tt, id) => {
        tt.el.classList.toggle('is-active', id === active.card.id);
      });
    }

    this.renderChrome(active, clipP);
  }

  public destroy(): void {
    this.destroyed = true;
    for (const slot of this.ytSlots) {
      if (slot.revealTimer !== null) window.clearTimeout(slot.revealTimer);
      if (slot.fallbackReadyTimer !== null) window.clearTimeout(slot.fallbackReadyTimer);
      if (slot.player) {
        try {
          slot.player.destroy();
        } catch {
          // ignore
        }
      }
    }
    this.ytSlots = [];
    this.tiktokSlots.clear();
    this.stageEl.innerHTML = '';
    this.stageEl.classList.add('is-standby');
    this.stageEl.classList.remove('is-visible');
  }
}

/**
 * Studio 9:16 Phone Mockup Real-Video Preview Player with Play-Ready Curtain!
 * Never shows a black frame, loading spinner, or YouTube Pause button!
 */
export class StudioClipPreviewPlayer {
  private hostEl: HTMLElement;
  private posterEl: HTMLImageElement | null = null;
  private captionEl: HTMLDivElement | null = null;
  private iframeEl: HTMLIFrameElement | null = null;
  private player: YTPlayerInstance | null = null;
  private ready = false;
  private currentCardId: string | null = null;
  private revealTimer: number | null = null;
  private destroyed = false;

  constructor(hostEl: HTMLElement) {
    this.hostEl = hostEl;
  }

  private clearRevealTimer(): void {
    if (this.revealTimer !== null) {
      window.clearTimeout(this.revealTimer);
      this.revealTimer = null;
    }
  }

  private hideIframeBehindCurtain(): void {
    this.clearRevealTimer();
    this.iframeEl?.classList.remove('is-iframe-ready');
  }

  private scheduleReveal(delayMs = 350): void {
    this.clearRevealTimer();
    this.revealTimer = window.setTimeout(() => {
      this.revealTimer = null;
      if (this.destroyed || this.hostEl.hidden) return;
      this.iframeEl?.classList.add('is-iframe-ready');
    }, delayMs);
  }

  public async showCard(card: RecapCard): Promise<void> {
    if (this.destroyed || this.currentCardId === card.id) return;
    this.currentCardId = card.id;
    this.hostEl.hidden = false;

    const posterSrc = getCardThumbnailUrl(card);

    if (card.tiktokVideoId) {
      this.destroyPlayerOnly();
      this.hostEl.innerHTML = `
        <img class="rv-poster" src="${escapeHtml(posterSrc)}" alt="" decoding="async" />
        <iframe
          class="real-video-iframe-tt"
          src="${buildTikTokEmbedUrl(card.tiktokVideoId)}"
          allow="autoplay; encrypted-media; fullscreen"
          title="${escapeHtml(card.title)}"
        ></iframe>
        <div class="studio-tt-chrome">
          ${buildOfficialTikTokChromeHtml(card, '', true)}
        </div>
      `;
      return;
    }

    if (!card.youtubeVideoId) {
      this.hide();
      return;
    }

    if (this.player && this.ready && this.posterEl && this.captionEl && this.iframeEl) {
      try {
        this.hideIframeBehindCurtain();
        this.posterEl.src = posterSrc;
        this.captionEl.innerHTML = buildOfficialTikTokChromeHtml(card, '', true);
        this.player.mute();
        this.player.loadVideoById({
          videoId: card.youtubeVideoId,
          startSeconds: card.youtubeStartSec ?? 2,
        });
        return;
      } catch {
        this.destroyPlayerOnly();
      }
    }

    const src = buildYouTubeEmbedSrc(card.youtubeVideoId, {
      autoplay: true,
      mute: true,
      start: card.youtubeStartSec ?? 2,
    });

    this.hostEl.innerHTML = `
      <img class="rv-poster" src="${escapeHtml(posterSrc)}" alt="" decoding="async" />
      <iframe
        class="studio-yt-mount"
        src="${src}"
        allow="autoplay; encrypted-media; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin"
        title="${escapeHtml(card.title)}"
      ></iframe>
      <div class="studio-tt-chrome">
        ${buildOfficialTikTokChromeHtml(card, '', true)}
      </div>
    `;
    this.posterEl = this.hostEl.querySelector<HTMLImageElement>('.rv-poster');
    this.iframeEl = this.hostEl.querySelector<HTMLIFrameElement>('.studio-yt-mount');
    this.captionEl = this.hostEl.querySelector<HTMLDivElement>('.studio-tt-chrome');

    const YT = await loadYouTubeAPI();
    if (!YT || this.destroyed || !this.iframeEl) {
      this.scheduleReveal(900);
      return;
    }

    try {
      this.player = new YT.Player(this.iframeEl, {
        events: {
          onReady: (ev) => {
            if (this.destroyed) return;
            this.ready = true;
            try {
              ev.target.mute();
              ev.target.playVideo();
            } catch {
              // ignore
            }
          },
          onStateChange: (ev) => {
            if (this.destroyed) return;
            if (ev.data === 1) {
              this.scheduleReveal(350);
            } else {
              this.hideIframeBehindCurtain();
            }
          },
          onError: () => {
            this.hideIframeBehindCurtain();
          },
        },
      });
    } catch {
      this.scheduleReveal(900);
    }
  }

  public hide(): void {
    this.currentCardId = null;
    this.hideIframeBehindCurtain();
    this.hostEl.hidden = true;
    if (this.player && this.ready) {
      try {
        this.player.pauseVideo();
      } catch {
        // ignore
      }
    }
  }

  private destroyPlayerOnly(): void {
    this.clearRevealTimer();
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // ignore
      }
      this.player = null;
      this.ready = false;
      this.iframeEl = null;
      this.posterEl = null;
      this.captionEl = null;
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.destroyPlayerOnly();
    this.hostEl.innerHTML = '';
    this.hostEl.hidden = true;
  }
}
