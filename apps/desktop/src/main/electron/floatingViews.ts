/**
 * What Zuby Agent puts on the screen outside its window, as Settings › General › On your screen says (`settings.floating›):
 * push to talk (`talkPanel.ts›), the bots at the top of the screen (`glance.ts›) and the dock (`dock.ts›), all on
 * `floating.ts›'s windows, and Hey Zuby's drawings while it is on (`drawLayer.ts›, `settings.heyZuby.enabled›).
 * Settings are applied at start and whenever they change. Their pages open a bot in the main window
 * (`zuby:openInApp›) and Settings asks which push-to-talk and Hey Zuby shortcuts are in use (`zuby:talkStatus›,
 * `zuby:heyZubyKeys›).
 */
import { ipcMain } from 'electron';
import { heyZubyOn, type Settings } from '@zuby/protocol';
import type { Core } from '../core/app';
import type { Logger } from '../core/util';
import { applyDock } from './dock';
import { applyDrawLayer } from './drawLayer';
import { registerFloatingIpc } from './floating';
import { applyGlance } from './glance';
import { applyHeyZubyKeys, heyZubyKeysStatus, releaseHeyZubyKeys } from './heyZubyKeys';
import { applyTalk, registerTalkIpc, stopTalk, talkStatus } from './talkPanel';
import { isHeadless, mainWindow, showMainWindow } from './window';

function apply(f: Settings['floating'], h: Settings['heyZuby'] | undefined, log: Logger): void {
  // push to talk may take the shortcut Hey Zuby's open had: that one is let go first, and taken again after
  releaseHeyZubyKeys();
  applyTalk(f, log);
  applyHeyZubyKeys(f, h, log);
  applyGlance(f.glance, f.glanceScreens, { enabled: heyZubyOn(h), seezuby: !!h?.seezuby });
  applyDock(f.dock, f.dockSide);
}

/** Opens a bot or a group's room in the main window, in front of the app in use. */
function openInApp(to: { to: 'bot'; id: string } | { to: 'group'; groupId: string; id?: string } | { to: 'newBot' } | { to: 'chat'; id: string; computer: 'cloud' }): void {
  const w = showMainWindow();
  const send = () => mainWindow()?.webContents.send('zuby:navigate', to);
  if (w.webContents.isLoading()) w.webContents.once('did-finish-load', send); else send();
}

export function startFloating(core: Core, log: Logger): () => void {
  registerFloatingIpc();
  registerTalkIpc();
  ipcMain.on('zuby:openInApp', (_e, to: { botId?: unknown; groupId?: unknown; chatId?: unknown; newBot?: unknown; computer?: unknown }) => {
    if (typeof to?.botId === 'string' && to.botId) openInApp({ to: 'bot', id: to.botId });
    // a chat on the account's brain (Hey Zuby handed it a job): the cloud comes on screen, then the chat
    else if (to?.computer === 'cloud' && typeof to.chatId === 'string' && to.chatId && typeof to.groupId !== 'string') openInApp({ to: 'chat', id: to.chatId, computer: 'cloud' });
    else if (typeof to?.groupId === 'string' && to.groupId) openInApp({ to: 'group', groupId: to.groupId, ...(typeof to.chatId === 'string' && to.chatId ? { id: to.chatId } : {}) });
    else if (to?.newBot === true) openInApp({ to: 'newBot' });
  });
  ipcMain.handle('zuby:talkStatus', () => talkStatus());
  ipcMain.handle('zuby:heyZubyKeys', () => heyZubyKeysStatus());
  // the dev harness's invisible app puts nothing on the screen
  if (isHeadless()) return () => undefined;
  let last = '';
  const check = (): void => {
    const all = core.services.settings.get();
    applyDrawLayer(heyZubyOn(all.heyZuby));
    const f = all.floating;
    const h = all.heyZuby;
    const key = JSON.stringify([f, h?.enabled, h?.seezuby, h?.talkShortcut, h?.openShortcut]);
    if (key === last) return;
    last = key;
    apply(f, all.heyZuby, log);
  };
  check();
  const off = core.ctx.bus.on(({ event }) => { if (event === 'settings.updated') check(); });
  return () => { off(); stopTalk(); releaseHeyZubyKeys(); applyDrawLayer(false); };
}
