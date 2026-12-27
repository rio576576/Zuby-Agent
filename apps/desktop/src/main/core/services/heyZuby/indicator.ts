/**
 * Where the screen goes, for the menu bar (electron/tray.ts): while a Hey Zuby run is under way and its frames go to
 * a company's model, the status names the company. Listening alone sends no frame; nor does a run at rest.
 */
import type { HeyZubyState } from '@zuby/protocol';

export function screenGoesTo(s: HeyZubyState | null): string | null {
  return s?.enabled && s.screenTo && s.status !== 'idle' && s.status !== 'listening' ? s.screenTo : null;
}
