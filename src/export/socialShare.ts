import type { GreetingConfig } from '../core/state';
import { SONGS } from '../data/recap';

export function buildGreetingMessage(config: GreetingConfig): string {
  const fromPart = config.from ? ` (mula kay ${config.from})` : '';
  const songDef = SONGS[config.song];
  const songLine =
    config.song !== 'none' ? `\n🔊 Turn volume up — may ${songDef.label}!` : '';
  return `🎆 May nagpadala sa'yo${fromPart}. Hindi ito utang!${songLine}\nBuksan mo 'to para sa 2027 fireworks greeting para kay ${config.to}:`;
}

export function buildPersonalInviteText(message: string, url: string): string {
  const trimmedMessage = message.trim();
  return trimmedMessage ? `${trimmedMessage}\n${url}` : url;
}

export function buildInviteText(config: GreetingConfig, url: string): string {
  return buildPersonalInviteText(buildGreetingMessage(config), url);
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
