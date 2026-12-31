import type { GreetingConfig } from '../core/state';
import { SONGS } from '../data/recap';

export function buildMessengerInviteText(
  config: GreetingConfig,
  url: string
): string {
  const fromPart = config.from ? ` (mula kay ${config.from})` : '';
  const songDef = SONGS[config.song];
  const songLine =
    config.song !== 'none' ? `\n🔊 Turn volume up — may ${songDef.label}!` : '';
  return `🎆 May nagpadala sa'yo${fromPart}. Hindi ito utang!${songLine}\nBuksan mo 'to para sa 2027 PyroMusical greeting para kay ${config.to}:\n${url}`;
}

/**
 * Bulletproof clipboard copy that works even inside Messenger / Instagram in-app WebViews.
 */
export async function copyTextReliable(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to legacy textarea fallback
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
}

export function canShareVideoFiles(): boolean {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }
  try {
    const probe = new File([new Uint8Array(4)], 'probe.mp4', {
      type: 'video/mp4',
    });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/**
 * Shares a generated 9:16 MP4 straight to the phone's native share sheet
 * (Instagram Stories, Facebook Stories, Messenger, TikTok) via Web Share Level 2!
 */
export async function shareVideoFileToStories(
  blob: Blob,
  filename: string,
  config: GreetingConfig
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canShareVideoFiles()) return 'unsupported';
  try {
    const file = new File([blob], filename, { type: blob.type || 'video/mp4' });
    await navigator.share({
      files: [file],
      title: `🎆 Putukan Na! 2027 — ${config.to}`,
      text: "May nagpadala sa'yo. Hindi ito utang! 🎆 #PutukanNa2027",
    });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

/**
 * Ready-to-send Messenger share:
 * - On mobile: copies text+link and opens OS Share Sheet (with Messenger) or Messenger deep-link.
 * - On desktop: copies ready Messenger invite text+link and opens messenger.com so user can paste into any GC!
 */
export async function shareToMessenger(
  config: GreetingConfig,
  url: string
): Promise<string> {
  const inviteText = buildMessengerInviteText(config, url);
  await copyTextReliable(inviteText);

  if (isMobileDevice()) {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `🎆 Putukan Na! 2027 para kay ${config.to}`,
          text: `May nagpadala sa'yo. Hindi ito utang! Buksan mo 'to para sa 2027 surprise 🎆`,
          url,
        });
        return 'Na-share na! Pwede ring i-paste sa ibang Messenger GC 💬';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'Message + link copied! I-paste na lang sa Messenger 💬';
        }
      }
    }
    // Mobile fallback: Messenger app share scheme
    window.location.href = `fb-messenger://share/?link=${encodeURIComponent(url)}`;
    return 'Binubuksan ang Messenger... (copied na rin ang message + link!)';
  }

  window.open('https://www.messenger.com/', '_blank', 'noopener,noreferrer');
  return 'Na-copy ang Messenger message + link! I-paste na sa kahit anong chat o GC 💬';
}

export function shareToFacebookLink(url: string): void {
  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  window.open(fbUrl, '_blank', 'noopener,noreferrer,width=640,height=540');
}

export async function copyForInstagram(
  config: GreetingConfig,
  url: string
): Promise<string> {
  const inviteText = buildMessengerInviteText(config, url);
  await copyTextReliable(inviteText);
  return 'Copied! I-paste sa IG DM o ilagay bilang Link Sticker sa IG Story 📷✨';
}
