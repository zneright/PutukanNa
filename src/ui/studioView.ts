import {
  buildShareUrl,
  FIELD_LIMITS,
  sanitizeGreetingConfig,
  type GreetingConfig,
} from '../core/state';
import {
  CLIP_CATALOG,
  CLIP_CATEGORIES,
  getCardThumbnailUrl,
  getPresetClipIndices,
  MAX_SELECTED_CLIPS,
  pickRandomClipIndices,
  SONG_ORDER,
  SONGS,
  type ClipCategory,
  type ClipPresetId,
  type SongId,
} from '../data/recap';
import {
  PALETTE_ORDER,
  PALETTES,
  pickRandomHirit,
  VERSION_ORDER,
  VERSIONS,
  type PaletteId,
  type VersionId,
} from '../data/versions';
import { createInteractiveShellCue } from '../engine/fireworks';
import { preloadMemeImages } from '../engine/memeLoader';
import { renderShowFrame } from '../engine/renderer';
import {
  buildShowTimeline,
  type FireworkCue,
  type ShowTimeline,
} from '../engine/timeline';
import {
  buildMessengerInviteText,
  copyForInstagram,
  copyTextReliable,
  shareToFacebookLink,
  shareToMessenger,
} from '../export/socialShare';
import { openExportModal } from './exportModal';

export interface StudioViewOptions {
  initialConfig: GreetingConfig;
  onPreview: (config: GreetingConfig) => void;
  onChange?: (config: GreetingConfig) => void;
}

type StageMode = 'sky' | 'pyro' | 'hirit';

const VERSION_POSTER_THEMES: Record<
  VersionId,
  { bg: string; ink: string; shadow: string }
> = {
  general: { bg: '#FFE14D', ink: '#161326', shadow: '#FF543E' },
  pamilya: { bg: '#FF543E', ink: '#FFFFFF', shadow: '#FFE14D' },
  barkada: { bg: '#2D4BFF', ink: '#FFFFFF', shadow: '#C8F947' },
  jowa: { bg: '#FF3E9D', ink: '#FFFFFF', shadow: '#FFE14D' },
  single: { bg: '#C8F947', ink: '#161326', shadow: '#2D4BFF' },
  katrabaho: { bg: '#FFA62B', ink: '#161326', shadow: '#2EE6A6' },
  ofw: { bg: '#2EE6A6', ink: '#161326', shadow: '#2D4BFF' },
};

function escapeAttr(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function mountStudioView(
  container: HTMLElement,
  opts: StudioViewOptions
): () => void {
  let state: GreetingConfig = {
    ...opts.initialConfig,
    clips: [...(opts.initialConfig.clips ?? [])],
    tiktokIds: [...(opts.initialConfig.tiktokIds ?? [])],
  };
  let activeCategory: ClipCategory | 'all' = 'all';
  let messageIdeaIndex = 0;
  let stageMode: StageMode = 'sky';
  let stageCycleStart = performance.now();
  let pinnedMemePreviewIndex: number | null = null;
  let interactiveBursts: FireworkCue[] = [];
  let burstCounter = 1;

  void preloadMemeImages(CLIP_CATALOG.map((c) => c.imagePath));

  const isDefaultMessageOfAnyVersion = (msg: string): boolean => {
    const trimmed = msg.trim();
    return VERSION_ORDER.some((vid) =>
      VERSIONS[vid].messageIdeas.some((idea) => idea.trim() === trimmed)
    );
  };

  const versionPostersHtml = VERSION_ORDER.map((vid) => {
    const v = VERSIONS[vid];
    const theme = VERSION_POSTER_THEMES[vid];
    const active = state.version === vid ? 'is-active' : '';
    return `
      <button
        type="button"
        class="vibe-poster ${active}"
        data-version="${vid}"
        style="--vp-bg:${theme.bg}; --vp-ink:${theme.ink}; --vp-shadow:${theme.shadow};"
      >
        <span class="vibe-emoji">${v.emoji}</span>
        <strong class="vibe-title">${v.label}</strong>
        <span class="vibe-hook">${v.hook}</span>
      </button>
    `;
  }).join('');

  const songPillsHtml = SONG_ORDER.map((sid) => {
    const s = SONGS[sid];
    const active = state.song === sid ? 'is-active' : '';
    return `
      <button type="button" class="song-pill ${active}" data-song="${sid}">
        <span class="song-pill-top">
          <span class="song-pill-head">
            <span class="song-pill-emoji">${s.emoji}</span>
            <strong>${escapeAttr(s.shortLabel)}</strong>
          </span>
          <span class="song-eq" aria-hidden="true"><i></i><i></i><i></i></span>
        </span>
        <span class="song-pill-vibe">${escapeAttr(s.vibe)}</span>
      </button>
    `;
  }).join('');

  const paletteOrbsHtml = PALETTE_ORDER.map((pid) => {
    const p = PALETTES[pid];
    const active = state.palette === pid ? 'is-active' : '';
    const orbBg = `conic-gradient(from 45deg, ${p.swatches[0]}, ${p.swatches[1]}, ${p.swatches[2]}, ${p.swatches[3]}, ${p.swatches[0]})`;
    return `
      <button type="button" class="orb-chip ${active}" data-palette="${pid}">
        <span class="orb-sphere" style="background:${orbBg}"></span>
        <span class="orb-name">${p.label}</span>
      </button>
    `;
  }).join('');

  const categoryTabsHtml = CLIP_CATEGORIES.map(
    (cat) => `
      <button
        type="button"
        class="clip-cat-tab ${cat.id === 'all' ? 'is-active' : ''}"
        data-cat="${cat.id}"
      >${cat.label}</button>
    `
  ).join('');

  const banderitasHtml = Array.from({ length: 18 }, (_, i) => {
    const colors = ['#FFE14D', '#FF543E', '#C8F947', '#2D4BFF', '#FF3E9D', '#2EE6A6'];
    return `<span class="flag-tri" style="--f-col:${colors[i % colors.length]}; --f-delay:${(i * 0.14).toFixed(2)}s"></span>`;
  }).join('');

  container.innerHTML = `
    <div class="fiesta-page">
      <div class="banderitas-bar" aria-hidden="true">${banderitasHtml}</div>

      <div class="fiesta-shell">
        <header class="fiesta-hero">
          <div class="wrapped-badges-row">
            <span class="wrapped-pill wp-lime">🎆 MANILA PYROMUSICAL</span>
            <span class="wrapped-pill wp-pink">🎵 ZERO-LAG MUSIC</span>
            <span class="wrapped-pill wp-cobalt">🎉 2027 WRAPPED GIFT</span>
          </div>
          <h1 class="hero-title">
            <span class="hero-title-main">PUTUKAN NA!</span>
            <span class="hero-title-year">'27</span>
          </h1>
          <p class="hero-sub">
            Gumawa ng <strong>PyroMusical New Year Wrapped</strong> — may BPM-synced MOA fireworks, sariling soundtrack, at pangalan nila sa langit!
          </p>
        </header>

        <div class="studio-workspace">
          <!-- LEFT: SLEEK 9:16 60FPS INTERACTIVE CREATOR PHONE -->
          <aside class="phone-column">
            <div class="phone-bezel">
              <div class="phone-notch" aria-hidden="true"></div>
              <div class="phone-screen" id="live-stage-frame">
                <canvas id="studio-preview-canvas" class="phone-canvas"></canvas>
                <div class="phone-top-hud">
                  <span class="live-pill"><span class="live-dot"></span> 60FPS LIVE</span>
                  <span class="tap-sky-pill">✨ Tap sky!</span>
                </div>
                <div class="phone-mode-bar" id="stage-mode-tabs">
                  <button type="button" class="stage-tab is-active" data-mode="sky">🎆 Name</button>
                  <button type="button" class="stage-tab" data-mode="pyro" id="tab-mid-mode">${
                    state.recap ? '📱 Memes' : '🎇 PyroShow'
                  }</button>
                  <button type="button" class="stage-tab" data-mode="hirit">💬 Hirit</button>
                </div>
              </div>
              <button type="button" class="phone-play-cta" id="btn-top-preview">
                ▶ PLAY PYROMUSICAL + ${escapeAttr(SONGS[state.song].shortLabel)} 🔊
              </button>
            </div>
          </aside>

          <!-- RIGHT: JOLLY WRAPPED STORY CARDS -->
          <form class="deck-column" id="studio-form" novalidate>
            <!-- CARD 1: WHO & VIBE -->
            <section class="wrapped-card wrapped-card-who">
              <div class="wrapped-card-head">
                <div class="wrapped-card-title-group">
                  <span class="wrapped-tag">✨ PART 1</span>
                  <h2 class="wrapped-heading">Sino ang bida sa 2027?</h2>
                </div>
              </div>

              <div class="ticket-inputs">
                <label class="ink-field">
                  <span>Para kanino? (lalabas sa fireworks!) *</span>
                  <input
                    id="input-to"
                    type="text"
                    maxlength="${FIELD_LIMITS.to}"
                    placeholder="Ate Maria, Mama, Crush..."
                    value="${escapeAttr(state.to)}"
                    required
                  />
                </label>
                <label class="ink-field">
                  <span>Mula kanino? (optional)</span>
                  <input
                    id="input-from"
                    type="text"
                    maxlength="${FIELD_LIMITS.from}"
                    placeholder="Renz"
                    value="${escapeAttr(state.from)}"
                  />
                </label>
              </div>

              <div class="vibe-header">
                <span class="vibe-label">Pick your New Year mood</span>
                <span class="vibe-active-desc" id="version-desc">${VERSIONS[state.version].description}</span>
              </div>

              <div class="vibe-strip" id="version-grid">
                ${versionPostersHtml}
              </div>
            </section>

            <!-- CARD 2: SOUNDTRACK, HIRIT, MESSAGE & FIREWORKS COLORS -->
            <section class="wrapped-card wrapped-card-sound">
              <div class="wrapped-card-head">
                <div class="wrapped-card-title-group">
                  <span class="wrapped-tag wrapped-tag-cobalt">🎵 PART 2</span>
                  <h2 class="wrapped-heading">PyroMusical Soundtrack &amp; Mensahe</h2>
                </div>
                <button type="button" class="sticker-btn" id="surprise-btn">🎲 Surprise Hirit</button>
              </div>

              <div class="song-picker-section">
                <div class="night-label-row">
                  <span>Your 2027 Soundtrack (BPM-Synced)</span>
                  <span class="song-active-tag" id="song-active-label">${escapeAttr(SONGS[state.song].label)}</span>
                </div>
                <div class="song-picker-grid" id="song-grid">
                  ${songPillsHtml}
                </div>
              </div>

              <label class="night-field">
                <span>Pamatay na Hirit</span>
                <textarea
                  id="input-hirit"
                  rows="2"
                  maxlength="${FIELD_LIMITS.hirit}"
                  placeholder="Ilagay ang hirit mo..."
                >${escapeAttr(state.hirit)}</textarea>
                <div class="night-meta">
                  <span>Pindutin ang Surprise Hirit para sa random banat</span>
                  <span id="hirit-count">${state.hirit.length}/${FIELD_LIMITS.hirit}</span>
                </div>
              </label>

              <div class="night-field">
                <div class="night-label-row">
                  <span>Mensahe mo para sa 2027 💌</span>
                  <button type="button" class="mini-pill-btn" id="msg-idea-btn">💡 Next Idea</button>
                </div>
                <textarea
                  id="input-message"
                  rows="3"
                  maxlength="${FIELD_LIMITS.message}"
                  placeholder="Happy New Year 2027..."
                >${escapeAttr(state.message)}</textarea>
                <div class="night-meta">
                  <span>Lalabas kasabay ng golden curtain waterfall</span>
                  <span id="msg-count">${state.message.length}/${FIELD_LIMITS.message}</span>
                </div>
              </div>

              <div class="orb-section">
                <span class="night-sub-label">Kulay ng Fireworks</span>
                <div class="orb-grid" id="palette-grid">
                  ${paletteOrbsHtml}
                </div>
              </div>
            </section>

            <!-- CARD 3: SHOW STYLE (PURE PYROMUSICAL vs + 60FPS WRAPPED MEME CARDS) -->
            <section class="wrapped-card wrapped-card-memes">
              <div class="wrapped-card-head">
                <div class="wrapped-card-title-group">
                  <span class="wrapped-tag wrapped-tag-berry">🎇 PART 3</span>
                  <h2 class="wrapped-heading">Choose your Show Style</h2>
                </div>
                <button type="button" class="mini-pill-btn mini-cyan" id="btn-peek-reels">▶ Preview Show</button>
              </div>

              <div class="show-mode-grid" id="show-mode-grid">
                <button
                  type="button"
                  class="show-mode-btn ${!state.recap ? 'is-active' : ''}"
                  data-recap-mode="pyro"
                >
                  <span class="show-mode-emoji">🎆</span>
                  <strong>Pure PyroMusical</strong>
                  <span>100% Manila Bay concert fireworks, searchlights &amp; zero-lag song!</span>
                </button>
                <button
                  type="button"
                  class="show-mode-btn ${state.recap ? 'is-active' : ''}"
                  data-recap-mode="memes"
                >
                  <span class="show-mode-emoji">📱</span>
                  <strong>+ 2026 Meme Cards</strong>
                  <span>60fps TikTok Wrapped meme flashcards (still 100% lag-free music!)</span>
                </button>
              </div>

              <div class="clip-picker-body" id="clip-picker-body" ${state.recap ? '' : 'hidden'}>
                <div class="clip-actions-bar">
                  <button type="button" class="clip-action-btn clip-action-hot" id="btn-rand-8">🎲 Shuffle 8</button>
                  <button type="button" class="clip-action-btn clip-action-hot" id="btn-rand-10">🎲 Shuffle 10</button>
                  <button type="button" class="clip-action-btn" data-preset="pinoy">🇵🇭 Pinoy Viral</button>
                  <button type="button" class="clip-action-btn" data-preset="comedy">😂 Comedy</button>
                  <button type="button" class="clip-action-btn" data-preset="relatable">🍲 Relatable</button>
                  <button type="button" class="clip-action-btn" data-preset="global">🌍 Global</button>
                </div>

                <div class="clip-cat-tabs" id="clip-cat-tabs">
                  ${categoryTabsHtml}
                </div>

                <div class="clip-select-bar">
                  <span id="clip-selected-status">Selected: ${state.clips.length}/${MAX_SELECTED_CLIPS} memes</span>
                  <span class="clip-select-hint" id="clip-toast-msg">Tap card to pick • Tap ▶ to preview</span>
                </div>

                <div class="clip-catalog-grid" id="clip-catalog-grid"></div>
              </div>

              <div class="show-stats-strip">
                <span id="duration-pill"></span>
                <span>🔗 Private link only — no login needed</span>
              </div>
            </section>

            <!-- GENERATED MESSENGER, IG & FB STORY SHARE TICKET -->
            <section class="share-ticket" id="share-result" hidden>
              <div class="share-ticket-top">
                <strong>🎉 HANDA NA ANG 2027 LINK MO!</strong>
                <span class="share-ok-badge" id="share-status">READY ✓</span>
              </div>

              <div class="messenger-preview-box">
                <span class="msg-box-label">💬 READY-TO-SEND MESSENGER / IG DM MESSAGE:</span>
                <textarea readonly id="share-messenger-text" rows="3" class="share-msg-area"></textarea>
              </div>

              <div class="share-input-row">
                <input type="text" readonly id="share-url-input" class="share-url-box" />
                <button type="button" class="sticker-btn" id="btn-copy-again">COPY LINK</button>
              </div>

              <div class="social-share-grid">
                <button type="button" class="btn-poster btn-poster-messenger" id="btn-share-messenger">
                  💬 Send to Messenger
                </button>
                <button type="button" class="btn-poster btn-poster-dark" id="btn-copy-messenger">
                  📋 Copy Message + Link
                </button>
                <button type="button" class="btn-poster btn-poster-ig" id="btn-share-ig">
                  📷 IG DM / Story Link
                </button>
                <button type="button" class="btn-poster btn-poster-fb" id="btn-share-fb">
                  📘 Share on Facebook
                </button>
              </div>

              <div class="share-quick-btns">
                <button type="button" class="btn-poster btn-poster-cyan" id="btn-share-story-mp4">
                  📲 9:16 Video for IG / FB Story
                </button>
                <button type="button" class="btn-poster btn-poster-dark" id="btn-open-link">
                  👀 Buksan Link
                </button>
              </div>
            </section>
          </form>
        </div>

        <footer class="fiesta-footer">
          MANIGONG BAGONG TAON 2027 🎆 • PUTUKAN NA! MANILA
        </footer>
      </div>

      <!-- STICKY FLOATING BOTTOM ACTION DOCK -->
      <div class="floating-dock">
        <div class="floating-dock-inner">
          <button type="button" class="btn-poster btn-poster-dark dock-sm" id="btn-preview">▶ Play</button>
          <button type="button" class="btn-poster btn-poster-fire dock-main" id="btn-generate">💬 Share / Get Link</button>
          <button type="button" class="btn-poster btn-poster-cyan dock-sm" id="btn-export-mp4">📲 Story</button>
        </div>
      </div>
    </div>
  `;

  const stageCanvas = container.querySelector<HTMLCanvasElement>('#studio-preview-canvas')!;
  const stageCtx = stageCanvas.getContext('2d')!;
  const stageFrame = container.querySelector<HTMLElement>('#live-stage-frame')!;
  const topPreviewBtn = container.querySelector<HTMLButtonElement>('#btn-top-preview')!;
  const tabMidMode = container.querySelector<HTMLButtonElement>('#tab-mid-mode')!;
  const inputTo = container.querySelector<HTMLInputElement>('#input-to')!;
  const inputFrom = container.querySelector<HTMLInputElement>('#input-from')!;
  const inputHirit = container.querySelector<HTMLTextAreaElement>('#input-hirit')!;
  const inputMessage =
    container.querySelector<HTMLTextAreaElement>('#input-message')!;
  const hiritCount = container.querySelector<HTMLElement>('#hirit-count')!;
  const msgCount = container.querySelector<HTMLElement>('#msg-count')!;
  const versionDesc = container.querySelector<HTMLElement>('#version-desc')!;
  const songActiveLabel = container.querySelector<HTMLElement>('#song-active-label')!;
  const clipPickerBody = container.querySelector<HTMLElement>('#clip-picker-body')!;
  const clipCatalogGrid = container.querySelector<HTMLElement>('#clip-catalog-grid')!;
  const clipSelectedStatus = container.querySelector<HTMLElement>('#clip-selected-status')!;
  const clipToastMsg = container.querySelector<HTMLElement>('#clip-toast-msg')!;
  const durationPill = container.querySelector<HTMLElement>('#duration-pill')!;
  const shareResult = container.querySelector<HTMLElement>('#share-result')!;
  const shareUrlInput =
    container.querySelector<HTMLInputElement>('#share-url-input')!;
  const shareMessengerText =
    container.querySelector<HTMLTextAreaElement>('#share-messenger-text')!;
  const shareStatus = container.querySelector<HTMLElement>('#share-status')!;

  let cachedSafeConfig: GreetingConfig = sanitizeGreetingConfig(state);
  let cachedTimeline: ShowTimeline = buildShowTimeline(cachedSafeConfig);

  const flashClipToast = (msg: string) => {
    clipToastMsg.textContent = msg;
    window.setTimeout(() => {
      if (clipToastMsg.textContent === msg) {
        clipToastMsg.textContent = 'Tap card to pick • Tap ▶ to preview';
      }
    }, 2600);
  };

  const renderClipCatalog = () => {
    const visibleCards =
      activeCategory === 'all'
        ? CLIP_CATALOG
        : CLIP_CATALOG.filter((c) => c.category === activeCategory);

    clipSelectedStatus.textContent = `Selected: ${state.clips.length}/${MAX_SELECTED_CLIPS} memes`;

    clipCatalogGrid.innerHTML = visibleCards
      .map((card) => {
        const orderPos = state.clips.indexOf(card.index);
        const isSelected = orderPos !== -1;
        return `
          <article
            class="clip-pick-card ${isSelected ? 'is-selected' : ''}"
            data-clip-index="${card.index}"
            style="--clip-accent:${card.accent}"
          >
            <img src="${escapeAttr(getCardThumbnailUrl(card))}" alt="${escapeAttr(card.title)}" loading="lazy" />
            <div class="clip-pick-overlay">
              <div class="clip-pick-top">
                <span class="clip-order-badge ${isSelected ? 'is-on' : ''}">
                  ${isSelected ? `#${orderPos + 1}` : '+'}
                </span>
                <button
                  type="button"
                  class="clip-preview-btn"
                  data-preview-clip="${card.index}"
                  title="Preview card in phone"
                  aria-label="Preview ${escapeAttr(card.title)}"
                >▶</button>
              </div>
              <div class="clip-pick-bottom">
                <span class="clip-pick-handle">${escapeAttr(card.handle)}</span>
                <strong>${escapeAttr(card.title)}</strong>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  };

  renderClipCatalog();

  const spawnInteractiveBurst = (nx: number, ny: number) => {
    const palette = PALETTES[cachedSafeConfig.palette];
    const nowSec = performance.now() / 1000;
    interactiveBursts.push(
      createInteractiveShellCue(nx, ny, nowSec, palette, burstCounter++)
    );
    if (interactiveBursts.length > 14) {
      interactiveBursts = interactiveBursts.slice(-14);
    }
  };

  const triggerCelebrationPair = () => {
    spawnInteractiveBurst(0.24, 0.26);
    setTimeout(() => spawnInteractiveBurst(0.76, 0.24), 130);
  };

  const setStageMode = (mode: StageMode, pinnedCardIdx: number | null = null) => {
    stageMode = mode;
    pinnedMemePreviewIndex = pinnedCardIdx;
    stageCycleStart = performance.now();
    container.querySelectorAll<HTMLButtonElement>('.stage-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === mode);
    });
  };

  const syncPreviewModel = () => {
    cachedSafeConfig = sanitizeGreetingConfig({
      ...state,
      to: state.to.trim() || 'Ate Maria',
    });
    cachedTimeline = buildShowTimeline(cachedSafeConfig);

    const secs = Math.round(cachedTimeline.totalDuration);
    const songDef = SONGS[state.song];
    tabMidMode.textContent = state.recap ? '📱 Memes' : '🎇 PyroShow';
    durationPill.textContent = !state.recap
      ? `⏱ ~${secs}s • Pure PyroMusical (${songDef.bpm} BPM)`
      : `⏱ ~${secs}s • PyroMusical + ${cachedTimeline.recapSlides.length} Meme Cards`;
    topPreviewBtn.textContent =
      state.song === 'none'
        ? '▶ PLAY PYROMUSICAL (SFX ONLY) 🔊'
        : `▶ PLAY PYROMUSICAL + ${songDef.shortLabel} 🔊`;
  };

  const emitChange = () => {
    opts.onChange?.({
      ...state,
      clips: [...state.clips],
      tiktokIds: [...state.tiktokIds],
    });
    syncPreviewModel();
  };

  syncPreviewModel();

  let stageW = 300;
  let stageH = 440;
  const resizeStage = () => {
    const rect = stageFrame.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    stageW = Math.max(240, Math.round(rect.width));
    stageH = Math.max(300, Math.round(rect.height));
    stageCanvas.width = Math.floor(stageW * dpr);
    stageCanvas.height = Math.floor(stageH * dpr);
    stageCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resizeStage();
  window.addEventListener('resize', resizeStage);

  stageCanvas.addEventListener('pointerdown', (ev) => {
    const rect = stageCanvas.getBoundingClientRect();
    const nx = Math.max(0.08, Math.min(0.92, (ev.clientX - rect.left) / rect.width));
    const ny = Math.max(0.12, Math.min(0.62, (ev.clientY - rect.top) / rect.height));
    spawnInteractiveBurst(nx, ny);
  });

  container.querySelector('#stage-mode-tabs')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('.stage-tab');
    if (!btn?.dataset.mode) return;
    setStageMode(btn.dataset.mode as StageMode, null);
    if (btn.dataset.mode === 'sky' || btn.dataset.mode === 'pyro') {
      triggerCelebrationPair();
    }
  });

  let rafId = 0;
  const tickStage = (now: number) => {
    const elapsed = (now - stageCycleStart) / 1000;
    let previewT = cachedTimeline.acts.nameSky.start + 0.55 + (elapsed % 4.4);

    if (stageMode === 'hirit') {
      const hSpan = Math.max(
        2.0,
        cachedTimeline.acts.hirit.end - cachedTimeline.acts.hirit.start - 0.3
      );
      previewT = cachedTimeline.acts.hirit.start + 0.25 + (elapsed % hSpan);
    } else if (stageMode === 'pyro') {
      if (cachedTimeline.recapSlides.length > 0) {
        if (pinnedMemePreviewIndex !== null) {
          const slide = cachedTimeline.recapSlides.find(
            (s) => s.card.index === pinnedMemePreviewIndex
          );
          if (slide) {
            previewT = slide.start + 0.25 + (elapsed % 1.15);
          } else {
            const span = Math.max(1.5, cachedTimeline.acts.recap.end - cachedTimeline.acts.recap.start);
            previewT = cachedTimeline.acts.recap.start + (elapsed % span);
          }
        } else {
          const span = Math.max(1.5, cachedTimeline.acts.recap.end - cachedTimeline.acts.recap.start);
          previewT = cachedTimeline.acts.recap.start + (elapsed % span);
        }
      } else {
        const dropSpan = Math.max(
          4.0,
          cachedTimeline.acts.pyroDrop.end - cachedTimeline.acts.pyroDrop.start
        );
        previewT = cachedTimeline.acts.pyroDrop.start + (elapsed % dropSpan);
      }
    }

    // Offset interactive tap bursts smoothly onto previewT's timebase
    const nowSec = now / 1000;
    interactiveBursts = interactiveBursts.filter((fw) => nowSec - fw.burstTime < 3.2);
    const shiftedBursts = interactiveBursts.map((fw) => ({
      ...fw,
      launchTime: previewT - (nowSec - fw.launchTime),
      burstTime: previewT - (nowSec - fw.burstTime),
    }));

    renderShowFrame(
      stageCtx,
      stageW,
      stageH,
      cachedSafeConfig,
      cachedTimeline,
      previewT,
      shiftedBursts
    );

    rafId = requestAnimationFrame(tickStage);
  };
  rafId = requestAnimationFrame(tickStage);

  const updatePaletteUI = (pid: PaletteId) => {
    state.palette = pid;
    container.querySelectorAll<HTMLButtonElement>('.orb-chip').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.palette === pid);
    });
  };

  const selectSong = (sid: SongId) => {
    state.song = sid;
    songActiveLabel.textContent = SONGS[sid].label;
    container.querySelectorAll<HTMLButtonElement>('.song-pill').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.song === sid);
    });
    emitChange();
  };

  const selectVersion = (vid: VersionId) => {
    const def = VERSIONS[vid];
    state.version = vid;
    state.hirit = def.defaultHirit;
    inputHirit.value = state.hirit;
    hiritCount.textContent = `${state.hirit.length}/${FIELD_LIMITS.hirit}`;

    if (isDefaultMessageOfAnyVersion(state.message) || !state.message.trim()) {
      state.message = def.defaultMessage;
      inputMessage.value = state.message;
      msgCount.textContent = `${state.message.length}/${FIELD_LIMITS.message}`;
    }

    updatePaletteUI(def.defaultPalette);
    versionDesc.textContent = def.description;
    messageIdeaIndex = 0;

    container.querySelectorAll<HTMLButtonElement>('.vibe-poster').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.version === vid);
    });
    emitChange();
    triggerCelebrationPair();
  };

  inputTo.addEventListener('input', () => {
    state.to = inputTo.value;
    emitChange();
  });

  inputFrom.addEventListener('input', () => {
    state.from = inputFrom.value;
    emitChange();
  });

  inputHirit.addEventListener('input', () => {
    state.hirit = inputHirit.value;
    hiritCount.textContent = `${state.hirit.length}/${FIELD_LIMITS.hirit}`;
    emitChange();
  });

  inputMessage.addEventListener('input', () => {
    state.message = inputMessage.value;
    msgCount.textContent = `${state.message.length}/${FIELD_LIMITS.message}`;
    emitChange();
  });

  container.querySelector('#version-grid')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('.vibe-poster');
    if (!btn?.dataset.version) return;
    selectVersion(btn.dataset.version as VersionId);
  });

  container.querySelector('#song-grid')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('.song-pill');
    if (!btn?.dataset.song) return;
    selectSong(btn.dataset.song as SongId);
    triggerCelebrationPair();
  });

  container.querySelector('#palette-grid')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('.orb-chip');
    if (!btn?.dataset.palette) return;
    updatePaletteUI(btn.dataset.palette as PaletteId);
    emitChange();
    triggerCelebrationPair();
  });

  container.querySelector('#surprise-btn')?.addEventListener('click', () => {
    const next = pickRandomHirit(state.version, state.hirit);
    state.hirit = next;
    inputHirit.value = next;
    hiritCount.textContent = `${next.length}/${FIELD_LIMITS.hirit}`;
    inputHirit.classList.remove('pop-flash');
    void inputHirit.offsetWidth;
    inputHirit.classList.add('pop-flash');
    setStageMode('hirit');
    emitChange();
    triggerCelebrationPair();
  });

  container.querySelector('#btn-peek-reels')?.addEventListener('click', () => {
    setStageMode('pyro', null);
    stageFrame.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  container.querySelector('#msg-idea-btn')?.addEventListener('click', () => {
    const ideas = VERSIONS[state.version].messageIdeas;
    messageIdeaIndex = (messageIdeaIndex + 1) % ideas.length;
    state.message = ideas[messageIdeaIndex];
    inputMessage.value = state.message;
    msgCount.textContent = `${state.message.length}/${FIELD_LIMITS.message}`;
    emitChange();
  });

  // Show Mode Switcher: Pure PyroMusical vs + 2026 Meme Cards
  container.querySelector('#show-mode-grid')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('.show-mode-btn');
    if (!btn?.dataset.recapMode) return;
    state.recap = btn.dataset.recapMode === 'memes';
    clipPickerBody.hidden = !state.recap;
    container.querySelectorAll<HTMLButtonElement>('.show-mode-btn').forEach((b) => {
      b.classList.toggle('is-active', b === btn);
    });
    emitChange();
    setStageMode('pyro', null);
    triggerCelebrationPair();
  });

  const applyPickedClips = (indices: number[], toastLabel: string) => {
    state.clips = [...indices];
    renderClipCatalog();
    emitChange();
    flashClipToast(toastLabel);
    triggerCelebrationPair();
  };

  container.querySelector('#btn-rand-8')?.addEventListener('click', () => {
    applyPickedClips(pickRandomClipIndices(8), '🎲 Shuffled 8 random 2026 memes!');
  });

  container.querySelector('#btn-rand-10')?.addEventListener('click', () => {
    applyPickedClips(pickRandomClipIndices(10), '🎲 Shuffled 10 random 2026 memes!');
  });

  container.querySelector('.clip-actions-bar')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-preset]');
    if (!btn?.dataset.preset) return;
    const preset = btn.dataset.preset as ClipPresetId;
    applyPickedClips(
      getPresetClipIndices(preset),
      `✨ Loaded ${btn.textContent?.trim() ?? ''} mix!`
    );
  });

  container.querySelector('#clip-cat-tabs')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('.clip-cat-tab');
    if (!btn?.dataset.cat) return;
    activeCategory = btn.dataset.cat as ClipCategory | 'all';
    container.querySelectorAll<HTMLButtonElement>('.clip-cat-tab').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.cat === activeCategory);
    });
    renderClipCatalog();
  });

  clipCatalogGrid.addEventListener('click', (ev) => {
    const previewBtn = (ev.target as HTMLElement).closest<HTMLButtonElement>(
      '.clip-preview-btn'
    );
    if (previewBtn?.dataset.previewClip !== undefined) {
      ev.stopPropagation();
      const idx = Number(previewBtn.dataset.previewClip);
      if (!state.clips.includes(idx)) {
        if (state.clips.length >= MAX_SELECTED_CLIPS) {
          state.clips[state.clips.length - 1] = idx;
        } else {
          state.clips.push(idx);
        }
        renderClipCatalog();
        emitChange();
      }
      setStageMode('pyro', idx);
      stageFrame.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const cardEl = (ev.target as HTMLElement).closest<HTMLElement>('.clip-pick-card');
    if (!cardEl?.dataset.clipIndex) return;
    const clipIdx = Number(cardEl.dataset.clipIndex);
    const existingPos = state.clips.indexOf(clipIdx);

    if (existingPos !== -1) {
      if (state.clips.length <= 1) {
        flashClipToast('Keep at least 1 meme selected (or switch to Pure PyroMusical)');
        return;
      }
      state.clips.splice(existingPos, 1);
    } else {
      if (state.clips.length >= MAX_SELECTED_CLIPS) {
        flashClipToast(`Max ${MAX_SELECTED_CLIPS} memes! Unselect one first.`);
        return;
      }
      state.clips.push(clipIdx);
    }

    renderClipCatalog();
    emitChange();
  });

  const getSafeConfig = (): GreetingConfig => {
    const safe = sanitizeGreetingConfig(state);
    if (!inputTo.value.trim()) {
      inputTo.value = safe.to;
      state.to = safe.to;
    }
    return safe;
  };

  const launchPreview = () => {
    opts.onPreview(getSafeConfig());
  };

  container.querySelector('#btn-preview')?.addEventListener('click', launchPreview);
  container.querySelector('#btn-top-preview')?.addEventListener('click', launchPreview);

  const launchExport = () => {
    openExportModal(getSafeConfig());
  };
  container.querySelector('#btn-export-mp4')?.addEventListener('click', launchExport);
  container.querySelector('#btn-share-story-mp4')?.addEventListener('click', launchExport);

  const openShareTicket = async () => {
    const safe = getSafeConfig();
    const url = buildShareUrl(safe);
    const inviteText = buildMessengerInviteText(safe, url);
    shareUrlInput.value = url;
    shareMessengerText.value = inviteText;
    shareResult.hidden = false;
    shareResult.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const copied = await copyTextReliable(inviteText);
    shareStatus.textContent = copied ? 'MESSENGER TEXT COPIED ✓' : 'READY ✓';
  };

  container.querySelector('#btn-generate')?.addEventListener('click', () => {
    void openShareTicket();
  });

  container.querySelector('#studio-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    void openShareTicket();
  });

  container.querySelector('#btn-copy-again')?.addEventListener('click', async () => {
    const ok = await copyTextReliable(shareUrlInput.value);
    shareStatus.textContent = ok ? 'LINK COPIED ✓' : 'SELECT LINK';
  });

  container.querySelector('#btn-copy-messenger')?.addEventListener('click', async () => {
    const ok = await copyTextReliable(shareMessengerText.value);
    shareStatus.textContent = ok ? 'MESSAGE + LINK COPIED ✓' : 'SELECT TEXT';
  });

  container.querySelector('#btn-share-messenger')?.addEventListener('click', async () => {
    const safe = getSafeConfig();
    const msg = await shareToMessenger(safe, shareUrlInput.value || buildShareUrl(safe));
    shareStatus.textContent = msg.slice(0, 38);
  });

  container.querySelector('#btn-share-ig')?.addEventListener('click', async () => {
    const safe = getSafeConfig();
    const msg = await copyForInstagram(safe, shareUrlInput.value || buildShareUrl(safe));
    shareStatus.textContent = msg.slice(0, 38);
  });

  container.querySelector('#btn-share-fb')?.addEventListener('click', () => {
    shareToFacebookLink(shareUrlInput.value || buildShareUrl(getSafeConfig()));
    shareStatus.textContent = 'OPENING FACEBOOK ✓';
  });

  container.querySelector('#btn-open-link')?.addEventListener('click', () => {
    const safe = getSafeConfig();
    const url = buildShareUrl(safe);
    window.history.pushState({}, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resizeStage);
  };
}
