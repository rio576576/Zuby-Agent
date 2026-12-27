/**
 * `zuby://` scheme: the phone uses it for pairing links; on the Mac it surfaces the app, and Zuby Agent Cloud's browser
 * pages come back through it (plan §6.5, §6.6):
 *
 * - `zuby://cloud/signed-in?code=…&state=…` (or `?error=…`): the sign-in page is done; the code is swapped for a
 *   session with PKCE (`cloudAccount.finishSignIn`);
 * - `zuby://cloud/checkout-done`: Dodo's checkout returned; the account is read again (`cloudAccount.status
 *   {refresh}`);
 * - `zuby://cloud/invite?token=…`: a team invite's email opened in the app (Work plans, §6.11); the account is read
 *   again and Settings › Cloud shows the invite (addressed to the signed-in email) with Join / Decline: nothing is
 *   accepted by the link alone;
 * - `zuby://apps/signed-in?code=…&state=…` (or `?error=…`, protocol `APPS_SIGNED_IN_LINK`): the Composio sign-in the
 *   window ran for the cloud computer came back. The cloud holds the sign-in, so the window (whose second gateway client
 *   reaches it) hands it over with `apps.finishSignIn` (`zuby:appsSignedIn`); this Mac's own sign-in never comes
 *   here (it returns to the gateway's loopback page);
 * - `zuby://imessage/signed-in?code=…&state=…` (protocol `IMESSAGE_SIGNED_IN_LINK`): Photon's sign-in for a bot's
 *   iMessage, started for the cloud computer; the window hands it to that computer with `messengers.finishSignIn`;
 * - `zuby://apps/open?app=<slug>`: Open in Zuby Agent on an app's page at zuby.bot. The slug is the app's in the apps
 *   directory (`gmail`, `microsoft_teams`); the window comes forward with Connect apps on that app alone, where nothing
 *   is connected until the person presses Add. Any other path or slug is dropped;
 * - `zuby://marketplace/add?bot=<slug>` or `?skill=<slug>` (protocol `marketplaceLink`; `zuby://directory/add?slug=`
 *   names a bot too): Add on a bot's or a skill's page at zuby.bot. The window comes forward on the Marketplace with
 *   that item open, where nothing is added until the person presses Add. Any other path or slug is dropped.
 *
 * The core finishes them (`cloudLinks.ts`, which keeps a link until the core is up) and the app comes forward on
 * Settings › Cloud. Only a link `parseCloudLink` reads goes on. macOS hands links to `open-url`; Windows and Linux
 * start a second instance with the link in its argv.
 *
 * Only the installed app answers `zuby://` (`schemePlan`). A dev build runs as Electron itself (`electron .`), and
 * taking the scheme there would hand the site's links to "Electron" instead of Zuby Agent, so it answers `zuby-dev://`
 * links instead (the same paths: `open zuby-dev://apps/open?app=gmail`) and gives `zuby://` back if an older
 * dev build took it.
 */
import { resolve } from 'node:path';
import { app } from 'electron';
import { marketplaceLink } from '@zuby/protocol';
import { handleCloudLink } from './cloudLinks';
import { mainWindow, showMainWindow } from './window';

export type CloudLink =
  | { kind: 'signed-in'; code: string; state: string }
  | { kind: 'signed-in'; error: string; state?: string }
  | { kind: 'checkout-done'; status?: string }
  | { kind: 'invite' };

/** What a Composio sign-in brought back to `zuby://apps/signed-in`, as the window hands it to `apps.finishSignIn`. */
export type AppsSignInReturn = { code: string; state: string } | { error: string; state?: string };

/**
 * An `zuby://apps/signed-in` link as what it carries; null for anything else. The state is ours (hex), the code
 * Composio's (URL-safe, base64 at most); anything that doesn't look like them is dropped, never passed on.
 */
export function parseAppsLink(url: string): AppsSignInReturn | null {
  return parseSignInLink(url, 'apps/signed-in');
}

/** An `zuby://imessage/signed-in` link (Photon's sign-in for a bot's iMessage) as what it carries; null for anything else. */
export function parseImessageLink(url: string): AppsSignInReturn | null {
  return parseSignInLink(url, 'imessage/signed-in');
}

function parseSignInLink(url: string, at: string): AppsSignInReturn | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'zuby:') return null;
  const path = `${u.host}${u.pathname}`.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (path !== at) return null;
  const q = u.searchParams;
  const state = q.get('state');
  const okState = state && /^[\w-]{8,200}$/.test(state) ? state : null;
  const code = q.get('code');
  if (code && okState) return code.length <= 2000 && /^[\w.~+/=-]+$/.test(code) ? { code, state: okState } : null;
  const error = q.get('error');
  if (error) return { error: error.replace(/[^\w .,:;'()-]/g, '').slice(0, 200) || 'refused', ...(okState ? { state: okState } : {}) };
  return null;
}

/** An `zuby://apps/open?app=<slug>` link as the app's slug; null for anything else (`apps/signed-in` too). */
export function parseAppOpenLink(url: string): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'zuby:') return null;
  const path = `${u.host}${u.pathname}`.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (path !== 'apps/open') return null;
  const slug = u.searchParams.get('app');
  return slug && /^[a-z0-9_]{1,64}$/.test(slug) ? slug : null;
}

/** An `zuby://cloud/…` link as what it asks for; null for anything else (a pairing link, a typo, a forged path). */
export function parseCloudLink(url: string): CloudLink | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'zuby:') return null;
  // `zuby://cloud/signed-in`: host `cloud`, path `/signed-in` (some platforms fold the host into the path)
  const path = `${u.host}${u.pathname}`.replace(/^\/+|\/+$/g, '').toLowerCase();
  const q = u.searchParams;
  const short = (v: string | null, max: number): string | null => (v && v.length <= max && /^[\w.~-]+$/.test(v) ? v : null);
  if (path === 'cloud/signed-in') {
    const state = short(q.get('state'), 200);
    const code = short(q.get('code'), 200);
    if (code && state) return { kind: 'signed-in', code, state };
    const error = q.get('error');
    if (error) return { kind: 'signed-in', error: error.slice(0, 200), ...(state ? { state } : {}) };
    return null;
  }
  if (path === 'cloud/invite') return { kind: 'invite' };
  if (path === 'cloud/checkout-done') {
    const status = short(q.get('status'), 40);
    return { kind: 'checkout-done', ...(status ? { status } : {}) };
  }
  return null;
}

/** Sends the main window a message once it is there and its page has loaded. */
function sendToWindow(channel: string, payload: unknown, log: (msg: string) => void): void {
  const send = (): void => {
    const w = mainWindow();
    if (!w) return void setTimeout(send, 500);
    const go = () => w.webContents.send(channel, payload);
    // the page's listener mounts with the app: give a page still loading time to get there
    if (w.webContents.isLoading()) w.webContents.once('did-finish-load', () => setTimeout(go, 1500));
    else go();
  };
  try { send(); } catch (e) { log(`deep link: couldn't reach the window: ${String(e)}`); }
}

/** The app forward on Settings › Cloud (once its page has loaded), where the account shows how the link went. */
function showCloudSettings(log: (msg: string) => void): void {
  sendToWindow('zuby:navigate', { to: 'settings', id: 'cloud' }, log);
}

export function handle(url: string, log: (msg: string) => void): void {
  log(`deep link: ${url.split('?')[0]}`);
  if (app.isReady()) showMainWindow();
  const item = marketplaceLink(url);
  if (item) {
    const open = () => sendToWindow('zuby:navigate', { to: 'marketplace', id: `${item.kind}:${item.slug}` }, log);
    if (app.isReady()) open();
    else void app.whenReady().then(open);
    return;
  }
  const slug = parseAppOpenLink(url);
  if (slug) {
    const open = () => sendToWindow('zuby:navigate', { to: 'apps', id: slug }, log);
    if (app.isReady()) open();
    else void app.whenReady().then(open);
    return;
  }
  const imessage = parseImessageLink(url);
  if (imessage) {
    if (app.isReady()) sendToWindow('zuby:imessageSignedIn', imessage, log);
    else void app.whenReady().then(() => sendToWindow('zuby:imessageSignedIn', imessage, log));
    return;
  }
  const apps = parseAppsLink(url);
  if (apps) {
    if (app.isReady()) sendToWindow('zuby:appsSignedIn', apps, log);
    else void app.whenReady().then(() => sendToWindow('zuby:appsSignedIn', apps, log));
    return;
  }
  // only a well-formed cloud link goes on to the core (cloudLinks.ts, which keeps it until the core is up)
  if (!parseCloudLink(url) || !handleCloudLink(url, log)) return;
  if (app.isReady()) showCloudSettings(log);
  else void app.whenReady().then(() => showCloudSettings(log));
}

export const APP_SCHEME = 'zuby';
export const DEV_SCHEME = 'zuby-dev';

/**
 * Which scheme this build answers, whether it makes itself the system's handler for it, and which scheme it gives
 * back. The installed app takes `zuby` (again at every launch it isn't the handler, so a Mac whose links went
 * elsewhere gets them back by opening Zuby Agent). A dev build answers `zuby-dev` and hands back an `zuby` it
 * holds. On Linux a dev build takes nothing: the handler there is the installed app's `zuby.desktop`, never the
 * dev build.
 */
export function schemePlan(packaged: boolean, platform: NodeJS.Platform): { scheme: string; claim: boolean; release?: string } {
  if (packaged) return { scheme: APP_SCHEME, claim: true };
  if (platform === 'linux') return { scheme: DEV_SCHEME, claim: false };
  return { scheme: DEV_SCHEME, claim: true, release: APP_SCHEME };
}

/** A link in this build's scheme as the `zuby://` link it stands for; null for a link in any other scheme. */
export function asAppLink(url: string, scheme: string): string | null {
  const prefix = `${scheme}:`;
  if (url.slice(0, prefix.length).toLowerCase() !== prefix) return null;
  return `${APP_SCHEME}:${url.slice(prefix.length)}`;
}

function linkInArgv(argv: string[], scheme: string): string | null {
  for (const a of argv) {
    const link = asAppLink(a, scheme);
    if (link) return link;
  }
  return null;
}

export function registerDeepLinks(log: (msg: string) => void): void {
  const plan = schemePlan(app.isPackaged, process.platform);
  // a dev build is Electron running the app's folder: Windows starts it with that folder and the link
  const dev = process.defaultApp && process.argv.length >= 2 ? { path: process.execPath, args: [resolve(process.argv[1]!)] } : null;
  const isHandler = (s: string) => (dev ? app.isDefaultProtocolClient(s, dev.path, dev.args) : app.isDefaultProtocolClient(s));
  if (plan.release && isHandler(plan.release)) {
    const done = dev ? app.removeAsDefaultProtocolClient(plan.release, dev.path, dev.args) : app.removeAsDefaultProtocolClient(plan.release);
    log(`deep links: ${plan.release}:// given back: ${done ? 'done' : 'failed'}`);
  }
  if (plan.claim && !isHandler(plan.scheme)) {
    const done = dev ? app.setAsDefaultProtocolClient(plan.scheme, dev.path, dev.args) : app.setAsDefaultProtocolClient(plan.scheme);
    log(`deep links: ${plan.scheme}:// taken: ${done ? 'done' : 'failed'}`);
  }
  app.on('open-url', (e, url) => {
    e.preventDefault();
    const link = asAppLink(url, plan.scheme);
    if (link) handle(link, log);
    else log(`deep link: not this build's scheme: ${url.split(':')[0]}`);
  });
  // Windows and Linux: the link starts a second instance, which hands its argv over and quits
  if (process.platform !== 'darwin') {
    app.on('second-instance', (_e, argv) => {
      const link = linkInArgv(argv, plan.scheme);
      if (link) handle(link, log);
    });
    const first = linkInArgv(process.argv, plan.scheme);
    if (first) handle(first, log);
  }
}
