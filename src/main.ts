import './styles.css';
import { loadYouTubeAPI } from './audio/youtubeManager';
import {
  createDefaultConfig,
  parseGreetingFromLocation,
  type GreetingConfig,
} from './core/state';
import { mountPlayerView } from './ui/playerView';
import { mountStudioView } from './ui/studioView';

// Pre-warm YouTube IFrame API immediately so SB19 & real clips are ready before first tap!
void loadYouTubeAPI();

const appRoot = document.getElementById('app')!;
let cleanupView: (() => void) | null = null;
let studioDraft: GreetingConfig = createDefaultConfig('general');

function clearView() {
  if (cleanupView) {
    cleanupView();
    cleanupView = null;
  }
}

function showStudio(prefill?: GreetingConfig) {
  clearView();
  if (prefill) {
    studioDraft = { ...prefill };
  }
  // Clear greeting query parameter when entering creator studio
  if (window.location.search || window.location.hash) {
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    window.history.pushState({}, '', cleanUrl);
  }
  document.title = '🎆 Putukan Na! — Gumawa ng 2027 Greeting Link';
  cleanupView = mountStudioView(appRoot, {
    initialConfig: studioDraft,
    onChange: (updated) => {
      studioDraft = updated;
    },
    onPreview: (previewConfig) => {
      studioDraft = { ...previewConfig };
      showPlayer(previewConfig, true);
    },
  });
}

function showPlayer(config: GreetingConfig, isPreview = false) {
  clearView();
  document.title = `🎆 Putukan Na! 2027 — Para kay ${config.to}`;
  cleanupView = mountPlayerView(appRoot, {
    config,
    isPreview,
    onOpenStudio: () => {
      studioDraft = createDefaultConfig('general');
      showStudio(studioDraft);
    },
    onBackToStudio: isPreview
      ? () => {
          showStudio(studioDraft);
        }
      : undefined,
  });
}

function routeFromLocation() {
  const fromUrl = parseGreetingFromLocation(
    window.location.search,
    window.location.hash
  );
  if (fromUrl) {
    showPlayer(fromUrl, false);
  } else {
    showStudio(studioDraft);
  }
}

window.addEventListener('popstate', routeFromLocation);
routeFromLocation();
