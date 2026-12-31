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
  setVolume(vol: number): void;
  seekTo(seconds: number, allowSeekAhead?: boolean): void;
  loadVideoById(opts: { videoId: string; startSeconds?: number }): void;
  cueVideoById(opts: { videoId: string; startSeconds?: number }): void;
  getPlayerState?(): number;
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

export type MusicStatus = 'idle' | 'ready' | 'playing' | 'needs_tap' | 'failed';

/**
 * Plays ANY of the 8 selectable YouTube soundtracks (SB19 Memories, Shooting for the Stars,
 * MAPA, ULTI AGAD, Hev Abi, O Side Mafia, Budots 2026, Cup of Joe) cleanly inside
 * Chrome, Safari & Meta WebViews via a real >=200×112 visible mini-player iframe.
 */
export class MusicController {
  private song: SongDefinition;
  private hostEl: HTMLDivElement;
  private iframeEl: HTMLIFrameElement;
  private player: YTPlayerInstance | null = null;
  private ready = false;
  private playing = false;
  private failed = false;
  private muted = false;
  private usedFallback = false;
  private startedViaSrc = false;
  private verifyTimer: number | null = null;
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

  public get isReady(): boolean {
    return this.ready;
  }

  public get isPlaying(): boolean {
    return this.playing;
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

  public async preload(): Promise<void> {
    const vid = this.song.primaryYouTubeId;
    if (!vid) {
      this.failed = true;
      this.onStatusChange?.('failed');
      return;
    }
    this.iframeEl.src = buildYouTubeEmbedSrc(vid, {
      autoplay: false,
      mute: false,
      start: this.song.startSec,
    });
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
            this.onStatusChange?.('ready');
            try {
              ev.target.setVolume(90);
              if (this.startedViaSrc && !this.muted) {
                ev.target.unMute();
                ev.target.playVideo();
              }
            } catch {
              // ignore
            }
          },
          onStateChange: (ev) => {
            if (ev.data === 1) {
              this.playing = true;
              this.failed = false;
              this.hostEl.classList.remove('is-needs-tap');
              this.clearVerifyTimer();
              this.onStatusChange?.('playing');
            }
          },
          onError: () => {
            if (!this.usedFallback && this.song.fallbackYouTubeId) {
              this.usedFallback = true;
              this.playVideoIdNow(this.song.fallbackYouTubeId);
              return;
            }
            this.failed = true;
            this.clearVerifyTimer();
            this.onStatusChange?.('failed');
          },
        },
      });
    } catch {
      // direct iframe src autoplay still works
    }
  }

  private playVideoIdNow(videoId: string): void {
    this.startedViaSrc = true;
    this.iframeEl.src = buildYouTubeEmbedSrc(videoId, {
      autoplay: true,
      mute: this.muted,
      start: this.song.startSec,
    });
  }

  private clearVerifyTimer(): void {
    if (this.verifyTimer !== null) {
      window.clearTimeout(this.verifyTimer);
      this.verifyTimer = null;
    }
  }

  public startFromTap(): void {
    const vid = this.getActiveVideoId();
    if (!vid) return;

    this.playing = false;
    this.failed = false;
    this.hostEl.classList.add('is-active');

    if (this.player && this.ready) {
      try {
        if (this.muted) {
          this.player.mute();
        } else {
          this.player.unMute();
          this.player.setVolume(90);
        }
        this.player.playVideo();
      } catch {
        this.playVideoIdNow(vid);
      }
    } else {
      this.playVideoIdNow(vid);
    }

    this.clearVerifyTimer();
    this.verifyTimer = window.setTimeout(() => {
      if (!this.playing && !this.failed) {
        try {
          const st = this.player?.getPlayerState?.();
          if (st === 1) {
            this.playing = true;
            this.onStatusChange?.('playing');
            return;
          }
        } catch {
          // ignore
        }
        this.hostEl.classList.add('is-needs-tap');
        this.onStatusChange?.('needs_tap');
      }
    }, 2600);
  }

  public restartFromTap(): void {
    if (this.player && this.ready) {
      try {
        this.player.seekTo(this.song.startSec, true);
        if (!this.muted) {
          this.player.unMute();
          this.player.setVolume(90);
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
    this.muted = mute;
    if (this.player && this.ready) {
      try {
        if (mute) {
          this.player.mute();
        } else {
          this.player.unMute();
          this.player.setVolume(90);
          this.player.playVideo();
        }
        return;
      } catch {
        // fallback below
      }
    }
    const vid = this.getActiveVideoId();
    if (this.startedViaSrc && vid) {
      this.playVideoIdNow(vid);
    }
  }

  public destroy(): void {
    this.clearVerifyTimer();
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
 * - Mounts a dedicated muted slot for EVERY selected clip (up to 10) BEFORE playback starts
 *   so there is zero mid-show recycling lag!
 * - Reports live preload progress to the Cover Ticket (`onPreloadProgress`).
 * - Uses a Play-Ready Curtain: crisp zoomed HD poster underlay stays on top while the iframe
 *   remains at `opacity: 0; pointer-events: none` until `onStateChange === 1 (PLAYING) + 350ms`,
 *   eliminating YouTube's Play/Pause icon & spinner completely!
 * - Re-seeks each upcoming clip cleanly to its exact best-shot timestamp (`youtubeStartSec`)
 *   2.2 seconds BEFORE its slide enters the screen.
 */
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

      // Play-Ready Curtain Underlay: always shows crisp zoomed HD poster immediately!
      const posterEl = document.createElement('img');
      posterEl.className = 'rv-poster';
      posterEl.src = getCardThumbnailUrl(slide.card);
      posterEl.alt = '';
      posterEl.decoding = 'async';
      slotEl.appendChild(posterEl);

      const iframeEl = document.createElement('iframe');
      iframeEl.className = 'real-video-yt-mount';
      iframeEl.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
      iframeEl.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      iframeEl.title = slide.card.title;
      iframeEl.src = buildYouTubeEmbedSrc(slide.card.youtubeVideoId!, {
        autoplay: true,
        mute: true,
        start: slide.card.youtubeStartSec ?? 6,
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

      // Safety fallback: never let a single slow/blocked clip hang the Cover preload bar!
      slot.fallbackReadyTimer = window.setTimeout(() => {
        if (!this.destroyed) {
          this.markSlotPreloaded(slot);
        }
      }, 4500);

      iframeEl.addEventListener(
        'load',
        () => {
          // If YT IFrame API failed to load, still allow smooth reveal after load settles
          window.setTimeout(() => {
            if (!this.destroyed && !slot.player) {
              this.markSlotPreloaded(slot);
              this.scheduleIframeReveal(slot, 600);
            }
          }, 1200);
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
              // Even if autoplay is paused until user tap, player is initialized & buffered
              window.setTimeout(() => {
                if (!this.destroyed) this.markSlotPreloaded(slot);
              }, 900);
            },
            onStateChange: (ev) => {
              if (this.destroyed) return;
              // 1 === PLAYING: reveal smoothly 350ms later so YouTube's play/pause icon is 100% gone!
              if (ev.data === 1) {
                this.markSlotPreloaded(slot);
                this.scheduleIframeReveal(slot, 350);
              } else {
                // Buffering, paused, cued or ended -> keep crisp HD poster curtain over iframe!
                this.hideIframeBehindCurtain(slot);
              }
            },
            onError: () => {
              if (this.destroyed) return;
              // Keep poster curtain permanently visible on error — zero YouTube error box!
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

    this.chromeEl.innerHTML = `
      <div class="rv-top-bars">${segs}</div>
      <div class="rv-bottom">
        <div class="rv-title">${escapeHtml(slide.card.title)}</div>
        <div class="rv-punchline" style="border-color:${slide.card.accent}">
          ${escapeHtml(slide.card.punchline)}
        </div>
      </div>
    `;
  }

  /**
   * 2.2 seconds before each clip enters the screen, silently re-seek it to its
   * exact best-shot timestamp (`youtubeStartSec`) while it is still hidden!
   */
  private preSeekUpcomingClips(t: number): void {
    for (const slot of this.ytSlots) {
      if (slot.cuedForShow || !slot.player || !slot.playerReady) continue;
      const timeUntilStart = slot.slide.start - t;
      if (timeUntilStart <= 2.2 && timeUntilStart > -0.2) {
        slot.cuedForShow = true;
        try {
          slot.player.mute();
          slot.player.seekTo(slot.slide.card.youtubeStartSec ?? 6, true);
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
        <div class="studio-clip-caption">
          <strong>${escapeHtml(card.title)}</strong>
          <span>${escapeHtml(card.punchline)}</span>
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
        // Pull curtain closed immediately so zero pause/spinner shows during switch!
        this.hideIframeBehindCurtain();
        this.posterEl.src = posterSrc;
        this.captionEl.innerHTML = `<strong>${escapeHtml(card.title)}</strong><span>${escapeHtml(card.punchline)}</span>`;
        this.player.mute();
        this.player.loadVideoById({
          videoId: card.youtubeVideoId,
          startSeconds: card.youtubeStartSec ?? 6,
        });
        return;
      } catch {
        this.destroyPlayerOnly();
      }
    }

    const src = buildYouTubeEmbedSrc(card.youtubeVideoId, {
      autoplay: true,
      mute: true,
      start: card.youtubeStartSec ?? 6,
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
      <div class="studio-clip-caption">
        <strong>${escapeHtml(card.title)}</strong>
        <span>${escapeHtml(card.punchline)}</span>
      </div>
    `;
    this.posterEl = this.hostEl.querySelector<HTMLImageElement>('.rv-poster');
    this.iframeEl = this.hostEl.querySelector<HTMLIFrameElement>('.studio-yt-mount');
    this.captionEl = this.hostEl.querySelector<HTMLDivElement>('.studio-clip-caption');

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
