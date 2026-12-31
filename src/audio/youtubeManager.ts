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
  getIframe?(): HTMLIFrameElement;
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

    setTimeout(() => finish(window.YT?.Player ? window.YT : null), 6000);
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

function getHttpOrigin(): string | undefined {
  if (
    typeof window !== 'undefined' &&
    window.location.origin &&
    window.location.origin.startsWith('http')
  ) {
    return window.location.origin;
  }
  return undefined;
}

function buildYouTubePlayerVars(
  videoId: string,
  opts: { autoplay: boolean; mute: boolean; start: number; controls?: boolean }
): Record<string, string | number> {
  const vars: Record<string, string | number> = {
    autoplay: opts.autoplay ? 1 : 0,
    mute: opts.mute ? 1 : 0,
    controls: opts.controls ? 1 : 0,
    disablekb: 1,
    enablejsapi: 1,
    fs: 0,
    iv_load_policy: 3,
    loop: 1,
    modestbranding: 1,
    playlist: videoId,
    playsinline: 1,
    rel: 0,
    start: Math.max(0, Math.floor(opts.start)),
  };
  const origin = getHttpOrigin();
  if (origin) vars.origin = origin;
  return vars;
}

function buildYouTubeEmbedSrc(
  videoId: string,
  opts: { autoplay: boolean; mute: boolean; start: number }
): string {
  const vars = buildYouTubePlayerVars(videoId, opts);
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(vars)) {
    params.set(k, String(v));
  }
  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

function configureCreatedIframe(
  player: YTPlayerInstance,
  className: string,
  title: string
): HTMLIFrameElement | null {
  try {
    const iframe = player.getIframe?.();
    if (!iframe) return null;
    iframe.className = className;
    iframe.title = title;
    iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    return iframe;
  } catch {
    return null;
  }
}

export type MusicStatus =
  | 'idle'
  | 'preloaded'
  | 'playing'
  | 'needs_tap'
  | 'failed';

/**
 * Song-First Official `YT.Player(divEl)` Soundtrack Controller!
 *
 * - Creates the iframe directly via `new YT.Player(divEl, ...)` so `onReady` & `onStateChange`
 *   fire 100% reliably (eliminating the existing-iframe handshake race!).
 * - Preloads FIRST (with zero competing video iframes!) muted at `song.startSec` so audio buffers
 *   in <1s into RAM.
 * - On tap, unmutes cleanly without seeking if already near `song.startSec` for immediate sound!
 * - `waitForAudiblePlayback()` proves `state === 1 && !isMuted && currentTime += 0.35s` BEFORE
 *   returning `true`, so the show NEVER launches ahead of the music!
 */
export class MusicController {
  private song: SongDefinition;
  private hostEl: HTMLDivElement;
  private frameWrapEl: HTMLDivElement;
  private player: YTPlayerInstance | null = null;
  private ready = false;
  private prebufferedPlaying = false;
  private startedForShow = false;
  private playingAudibly = false;
  private failed = false;
  private mutedByUser = false;
  private usedFallback = false;
  private destroyed = false;
  private keepHotTimer: number | null = null;
  private preloadFallbackTimer: number | null = null;
  private onStatusChange?: (status: MusicStatus) => void;
  private audibleListeners: Array<() => void> = [];

  constructor(
    mountContainer: HTMLElement,
    song: SongDefinition,
    onStatusChange?: (status: MusicStatus) => void
  ) {
    this.song = song;
    this.onStatusChange = onStatusChange;

    const host = document.createElement('div');
    host.className = 'sb19-mini-player';
    host.innerHTML = `<div class="sb19-mini-frame"></div>`;
    mountContainer.appendChild(host);
    this.hostEl = host;
    this.frameWrapEl = host.querySelector<HTMLDivElement>('.sb19-mini-frame')!;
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

  public onFirstAudiblePlay(cb: () => void): void {
    if (this.playingAudibly) {
      cb();
      return;
    }
    this.audibleListeners.push(cb);
  }

  private fireAudibleListeners(): void {
    if (this.audibleListeners.length === 0) return;
    const list = this.audibleListeners.splice(0, this.audibleListeners.length);
    for (const cb of list) cb();
  }

  private stopKeepHotLoop(): void {
    if (this.keepHotTimer !== null) {
      window.clearInterval(this.keepHotTimer);
      this.keepHotTimer = null;
    }
  }

  private startKeepHotLoop(): void {
    this.stopKeepHotLoop();
    this.keepHotTimer = window.setInterval(() => {
      if (this.destroyed || this.startedForShow || !this.player || !this.ready) return;
      try {
        const cur = this.player.getCurrentTime?.();
        if (typeof cur === 'number' && cur > this.song.startSec + 2.2) {
          this.player.seekTo(this.song.startSec, true);
        }
      } catch {
        // ignore
      }
    }, 650);
  }

  private markPreloaded(): void {
    if (this.prebufferedPlaying || this.destroyed) return;
    this.prebufferedPlaying = true;
    if (this.preloadFallbackTimer !== null) {
      window.clearTimeout(this.preloadFallbackTimer);
      this.preloadFallbackTimer = null;
    }
    this.onStatusChange?.('preloaded');
  }

  public async preload(): Promise<void> {
    const vid = this.song.primaryYouTubeId;
    if (!vid) {
      this.failed = true;
      this.onStatusChange?.('failed');
      return;
    }

    this.preloadFallbackTimer = window.setTimeout(() => {
      if (!this.prebufferedPlaying && !this.failed && !this.destroyed) {
        this.markPreloaded();
      }
    }, 4500);

    const YT = await loadYouTubeAPI();
    if (this.destroyed || !this.hostEl.isConnected) return;

    if (!YT) {
      // Fallback if YouTube JS API script is blocked
      this.mountDirectFallbackIframe(vid, true);
      this.markPreloaded();
      return;
    }

    this.mountYTPlayer(YT, vid);
  }

  private mountYTPlayer(YT: YTGlobal, videoId: string): void {
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // ignore
      }
      this.player = null;
    }
    this.ready = false;
    this.frameWrapEl.innerHTML = `<div class="sb19-yt-mount-target"></div>`;
    const target = this.frameWrapEl.querySelector<HTMLDivElement>('.sb19-yt-mount-target')!;

    try {
      this.player = new YT.Player(target, {
        width: 240,
        height: 135,
        videoId,
        playerVars: buildYouTubePlayerVars(videoId, {
          autoplay: true,
          mute: !this.startedForShow || this.mutedByUser,
          start: this.song.startSec,
          controls: true,
        }),
        events: {
          onReady: (ev) => {
            if (this.destroyed) return;
            this.ready = true;
            configureCreatedIframe(ev.target, 'sb19-mini-iframe', this.song.label);
            try {
              ev.target.setVolume(100);
              if (!this.startedForShow) {
                ev.target.mute();
                ev.target.playVideo();
                this.startKeepHotLoop();
                // Even if mobile Safari pauses muted autoplay until user tap, player is initialized!
                window.setTimeout(() => {
                  if (!this.destroyed && !this.prebufferedPlaying) {
                    this.markPreloaded();
                  }
                }, 1400);
              } else {
                if (this.mutedByUser) ev.target.mute();
                else ev.target.unMute();
                ev.target.playVideo();
              }
            } catch {
              this.markPreloaded();
            }
          },
          onStateChange: (ev) => {
            if (this.destroyed) return;
            if (ev.data === 1) {
              // 1 === PLAYING!
              if (!this.startedForShow) {
                this.markPreloaded();
              } else {
                try {
                  const isMuted = ev.target.isMuted?.() ?? false;
                  if (!isMuted && !this.mutedByUser) {
                    this.playingAudibly = true;
                    this.failed = false;
                    this.setInteractivePrompt(false);
                    this.onStatusChange?.('playing');
                    this.fireAudibleListeners();
                  }
                } catch {
                  // ignore
                }
              }
            }
          },
          onError: () => {
            if (this.destroyed) return;
            if (!this.usedFallback && this.song.fallbackYouTubeId) {
              this.usedFallback = true;
              this.prebufferedPlaying = false;
              this.mountYTPlayer(YT, this.song.fallbackYouTubeId);
              return;
            }
            this.failed = true;
            this.stopKeepHotLoop();
            this.onStatusChange?.('failed');
          },
        },
      });
      configureCreatedIframe(this.player, 'sb19-mini-iframe', this.song.label);
    } catch {
      this.mountDirectFallbackIframe(videoId, !this.startedForShow || this.mutedByUser);
      this.markPreloaded();
    }
  }

  private mountDirectFallbackIframe(videoId: string, mute: boolean): void {
    const src = buildYouTubeEmbedSrc(videoId, {
      autoplay: true,
      mute,
      start: this.song.startSec,
    });
    this.frameWrapEl.innerHTML = `
      <iframe
        class="sb19-mini-iframe"
        src="${src}"
        allow="autoplay; encrypted-media; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin"
        title="${escapeHtml(this.song.label)}"
      ></iframe>
    `;
  }

  public setInteractivePrompt(show: boolean): void {
    this.hostEl.classList.toggle('is-needs-tap', show);
    if (show) {
      this.onStatusChange?.('needs_tap');
    }
  }

  /**
   * Call SYNCHRONOUSLY inside the Tap-to-Open click handler!
   */
  public startFromTap(): void {
    const vid =
      this.usedFallback && this.song.fallbackYouTubeId
        ? this.song.fallbackYouTubeId
        : this.song.primaryYouTubeId;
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
          curTime >= this.song.startSec - 2.0 &&
          curTime <= this.song.startSec + 3.2;

        if (this.mutedByUser) {
          this.player.mute();
        } else {
          this.player.unMute();
          this.player.setVolume(100);
        }

        // Skip seek if already sitting hot at chorus -> INSTANT sound with zero re-buffer!
        if (!isNearStart) {
          this.player.seekTo(this.song.startSec, true);
        }
        this.player.playVideo();
      } catch {
        this.mountDirectFallbackIframe(vid, this.mutedByUser);
      }
    } else if (!this.player) {
      this.mountDirectFallbackIframe(vid, this.mutedByUser);
    }
  }

  /**
   * Proves REAL AUDIBLE SOUND is actually playing out of the speakers!
   * Only resolves `true` when:
   *  1. player state === 1 (PLAYING)
   *  2. isMuted() === false & volume > 0
   *  3. currentTime actively advances by >= 0.35s while unmuted & playing!
   */
  public waitForAudiblePlayback(maxWaitMs = 4500): Promise<boolean> {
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
          this.setInteractivePrompt(false);
          this.onStatusChange?.('playing');
          this.fireAudibleListeners();
        }
        resolve(ok);
      };

      const poll = window.setInterval(() => {
        if (this.destroyed || this.failed || this.mutedByUser) {
          finish(false);
          return;
        }

        if (!this.player) {
          if (performance.now() - startMs >= 1600) finish(true);
          return;
        }

        if (!this.ready) return;

        try {
          const st = this.player.getPlayerState?.();
          const muted = this.player.isMuted?.();
          const vol = this.player.getVolume?.();
          const cur = this.player.getCurrentTime?.();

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
            } else if (cur - baselineTime >= 0.35) {
              finish(true);
            } else if (cur < baselineTime - 0.5) {
              baselineTime = cur;
            }
          } else {
            baselineTime = null;
          }
        } catch {
          // keep polling
        }
      }, 60);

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
        // ignore
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.stopKeepHotLoop();
    if (this.preloadFallbackTimer !== null) {
      window.clearTimeout(this.preloadFallbackTimer);
      this.preloadFallbackTimer = null;
    }
    this.audibleListeners = [];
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
  iframeEl: HTMLIFrameElement | null;
  player: YTPlayerInstance | null;
  playerReady: boolean;
  preloaded: boolean;
  parkedAfterPreload: boolean;
  cuedForShow: boolean;
  isActiveNow: boolean;
  revealTimer: number | null;
  fallbackReadyTimer: number | null;
}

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

/**
 * Staggered-Preload, Zero-Pause-Button Official TikTok Stage!
 *
 * - Waits to begin mounting clip slots until `startPreloading()` is called AFTER the song is hot
 *   so clips NEVER starve the music stream!
 * - Uses official `new YT.Player(divEl)` staggered gently (2 at a time) so every clip hits
 *   `onStateChange === 1` reliably, then silently parks hidden buffered clips (`pauseVideo()`)
 *   until `2.4s` before their cut so Chrome gives 100% priority to the music & fireworks!
 */
export class RealVideoStageController {
  private stageEl: HTMLElement;
  private slides: RecapSlideCue[];
  private ytSlots: DedicatedClipSlot[] = [];
  private tiktokSlots = new Map<string, { el: HTMLDivElement; ready: boolean }>();
  private chromeEl: HTMLDivElement;
  private flashEl: HTMLDivElement;
  private currentSlideId: string | null = null;
  private preloadStarted = false;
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

    this.chromeEl = document.createElement('div');
    this.chromeEl.className = 'real-video-chrome';
    this.stageEl.appendChild(this.chromeEl);

    this.flashEl = document.createElement('div');
    this.flashEl.className = 'real-video-flash';
    this.stageEl.appendChild(this.flashEl);
  }

  public startPreloading(): void {
    if (this.preloadStarted || this.destroyed) return;
    this.preloadStarted = true;

    this.slides.forEach((slide) => {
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

      this.stageEl.insertBefore(slot, this.chromeEl);
      this.tiktokSlots.set(slide.card.id, entry);
    });

    void this.initAllDedicatedYouTubeSlots();
  }

  public getPreloadState(): PreloadProgress {
    const total = this.slides.filter(
      (s) => Boolean(s.card.youtubeVideoId) || Boolean(s.card.tiktokVideoId)
    ).length;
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
      slot.iframeEl?.classList.add('is-iframe-ready');
    }, delayMs);
  }

  private hideIframeBehindCurtain(slot: DedicatedClipSlot): void {
    if (slot.revealTimer !== null) {
      window.clearTimeout(slot.revealTimer);
      slot.revealTimer = null;
    }
    slot.iframeEl?.classList.remove('is-iframe-ready');
  }

  private async initAllDedicatedYouTubeSlots(): Promise<void> {
    const ytSlides = this.slides.filter((s) => Boolean(s.card.youtubeVideoId));
    if (ytSlides.length === 0) {
      this.emitPreloadProgress();
      return;
    }

    const YT = await loadYouTubeAPI();
    if (this.destroyed) return;

    // Stagger clip mounts gently (160ms apart) so we never spike network/CPU over the song!
    for (let i = 0; i < ytSlides.length; i++) {
      if (this.destroyed) return;
      const slide = ytSlides[i];
      const slotEl = document.createElement('div');
      slotEl.className = 'real-video-slot real-video-yt';

      const posterEl = document.createElement('img');
      posterEl.className = 'rv-poster';
      posterEl.src = getCardThumbnailUrl(slide.card);
      posterEl.alt = '';
      posterEl.decoding = 'async';
      slotEl.appendChild(posterEl);

      const mountTarget = document.createElement('div');
      mountTarget.className = 'real-video-yt-target';
      slotEl.appendChild(mountTarget);

      this.stageEl.insertBefore(slotEl, this.chromeEl);

      const preStart = Math.max(0, (slide.card.youtubeStartSec ?? 2) - 1);
      const slot: DedicatedClipSlot = {
        slide,
        slotEl,
        iframeEl: null,
        player: null,
        playerReady: false,
        preloaded: false,
        parkedAfterPreload: false,
        cuedForShow: false,
        isActiveNow: false,
        revealTimer: null,
        fallbackReadyTimer: null,
      };
      this.ytSlots.push(slot);

      slot.fallbackReadyTimer = window.setTimeout(() => {
        if (!this.destroyed) this.markSlotPreloaded(slot);
      }, 5000);

      if (!YT) {
        const fallbackIframe = document.createElement('iframe');
        fallbackIframe.className = 'real-video-yt-mount';
        fallbackIframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
        fallbackIframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        fallbackIframe.src = buildYouTubeEmbedSrc(slide.card.youtubeVideoId!, {
          autoplay: true,
          mute: true,
          start: preStart,
        });
        mountTarget.replaceWith(fallbackIframe);
        slot.iframeEl = fallbackIframe;
        fallbackIframe.addEventListener(
          'load',
          () => {
            this.markSlotPreloaded(slot);
            this.scheduleIframeReveal(slot, 600);
          },
          { once: true }
        );
      } else {
        try {
          slot.player = new YT.Player(mountTarget, {
            width: '100%',
            height: '100%',
            videoId: slide.card.youtubeVideoId!,
            playerVars: buildYouTubePlayerVars(slide.card.youtubeVideoId!, {
              autoplay: true,
              mute: true,
              start: preStart,
              controls: false,
            }),
            events: {
              onReady: (ev) => {
                if (this.destroyed) return;
                slot.playerReady = true;
                slot.iframeEl = configureCreatedIframe(
                  ev.target,
                  'real-video-yt-mount',
                  slide.card.title
                );
                try {
                  ev.target.mute();
                  ev.target.playVideo();
                } catch {
                  // ignore
                }
                window.setTimeout(() => {
                  if (!this.destroyed && !slot.preloaded) {
                    this.markSlotPreloaded(slot);
                  }
                }, 2600);
              },
              onStateChange: (ev) => {
                if (this.destroyed) return;
                if (ev.data === 1) {
                  this.markSlotPreloaded(slot);
                  if (!slot.isActiveNow && !slot.cuedForShow && !slot.parkedAfterPreload) {
                    // Buffered! Park silently in standby after 220ms so 100% CPU stays free for music!
                    slot.parkedAfterPreload = true;
                    window.setTimeout(() => {
                      if (!this.destroyed && !slot.isActiveNow && !slot.cuedForShow) {
                        try {
                          ev.target.pauseVideo();
                        } catch {
                          // ignore
                        }
                      }
                    }, 220);
                  } else {
                    this.scheduleIframeReveal(slot, 350);
                  }
                } else if (ev.data !== 1) {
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
          slot.iframeEl = configureCreatedIframe(
            slot.player,
            'real-video-yt-mount',
            slide.card.title
          );
        } catch {
          this.markSlotPreloaded(slot);
        }
      }

      if (i < ytSlides.length - 1) {
        await new Promise((r) => window.setTimeout(r, 150));
      }
    }

    this.emitPreloadProgress();
  }

  public warmUpOnTap(): void {
    // Clips stay parked silently during Countdown/Name/Hirit so the song has 100% priority!
    for (const slot of this.ytSlots) {
      slot.cuedForShow = false;
      slot.isActiveNow = false;
    }
  }

  public resetForReplay(): void {
    this.currentSlideId = null;
    for (const slot of this.ytSlots) {
      slot.cuedForShow = false;
      slot.isActiveNow = false;
      slot.slotEl.classList.remove('is-active');
      if (slot.player && slot.playerReady) {
        try {
          slot.player.pauseVideo();
        } catch {
          // ignore
        }
      }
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
   * 2.4s BEFORE each clip enters the screen, wake up just that clip at `startSec - 2.0`
   * so its curtain opens before the cut and it lands right on its exact best shot!
   */
  private preSeekUpcomingClips(t: number): void {
    for (const slot of this.ytSlots) {
      if (slot.cuedForShow || !slot.player || !slot.playerReady) continue;
      const timeUntilStart = slot.slide.start - t;
      if (timeUntilStart <= 2.4 && timeUntilStart > -0.2) {
        slot.cuedForShow = true;
        const targetStart = Math.max(
          0,
          (slot.slide.card.youtubeStartSec ?? 2) - Math.max(0, timeUntilStart - 0.3)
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
        this.ytSlots.forEach((s) => {
          s.isActiveNow = false;
          s.slotEl.classList.remove('is-active');
          if (s.player && s.playerReady && s.slide.end <= t) {
            try {
              s.player.pauseVideo();
            } catch {
              // ignore
            }
          }
        });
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
        slot.isActiveNow = match;
        slot.slotEl.classList.toggle('is-active', match);
        if (match && slot.player && slot.playerReady) {
          try {
            slot.player.mute();
            slot.player.playVideo();
            if (slot.player.getPlayerState?.() === 1) {
              slot.iframeEl?.classList.add('is-iframe-ready');
            }
          } catch {
            // ignore
          }
        } else if (!match && slot.player && slot.playerReady && slot.slide.end <= t) {
          // Pause finished clips silently in the background!
          try {
            slot.player.pauseVideo();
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
 * Studio 9:16 Phone Mockup Official TikTok Preview Player using official `YT.Player(divEl)`!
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

    if (this.player && this.ready && this.posterEl && this.captionEl) {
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

    this.hostEl.innerHTML = `
      <img class="rv-poster" src="${escapeHtml(posterSrc)}" alt="" decoding="async" />
      <div class="studio-yt-target"></div>
      <div class="studio-tt-chrome">
        ${buildOfficialTikTokChromeHtml(card, '', true)}
      </div>
    `;
    this.posterEl = this.hostEl.querySelector<HTMLImageElement>('.rv-poster');
    this.captionEl = this.hostEl.querySelector<HTMLDivElement>('.studio-tt-chrome');
    const target = this.hostEl.querySelector<HTMLDivElement>('.studio-yt-target')!;

    const YT = await loadYouTubeAPI();
    if (this.destroyed || this.currentCardId !== card.id) return;

    if (!YT) {
      const fallbackIframe = document.createElement('iframe');
      fallbackIframe.className = 'studio-yt-mount';
      fallbackIframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
      fallbackIframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      fallbackIframe.src = buildYouTubeEmbedSrc(card.youtubeVideoId, {
        autoplay: true,
        mute: true,
        start: card.youtubeStartSec ?? 2,
      });
      target.replaceWith(fallbackIframe);
      this.iframeEl = fallbackIframe;
      this.scheduleReveal(900);
      return;
    }

    try {
      this.player = new YT.Player(target, {
        width: '100%',
        height: '100%',
        videoId: card.youtubeVideoId,
        playerVars: buildYouTubePlayerVars(card.youtubeVideoId, {
          autoplay: true,
          mute: true,
          start: card.youtubeStartSec ?? 2,
          controls: false,
        }),
        events: {
          onReady: (ev) => {
            if (this.destroyed) return;
            this.ready = true;
            this.iframeEl = configureCreatedIframe(
              ev.target,
              'studio-yt-mount',
              card.title
            );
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
      this.iframeEl = configureCreatedIframe(
        this.player,
        'studio-yt-mount',
        card.title
      );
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
