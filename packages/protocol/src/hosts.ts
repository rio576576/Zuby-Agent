/**
 * Zuby Agent's own addresses: the site (zuby.bot) and the account backend (API, sign-in, the web account page), which is
 * served under https://zuby.bot/app. They moved from zuby.com; the old hosts keep answering (the site redirects page
 * for page, account.zuby.com serves in full), so anything that checks a host accepts the old one as well as the new.
 * Not here: email stays on zuby.com, the Zuby Agent Connect relay has its own addresses (connect.ts
 * `CONNECT_RELAY_URLS`: connect.zuby.com, and connect.zuby.bot behind the move's switch), and the desktop app's
 * updates stay on GitHub Releases.
 */

/** the website */
export const SITE_URL = 'https://zuby.bot';
/** the account backend: the API (`/v1/...`), the browser sign-in and the web account page */
export const ACCOUNT_URL = 'https://zuby.bot/app';

/** the addresses before the move, still served */
export const LEGACY_SITE_HOSTS = ['zuby.com', 'www.zuby.com'] as const;
export const LEGACY_ACCOUNT_URL = 'https://account.zuby.com';

/** every host that is Zuby Agent's website, new first */
export const SITE_HOSTS: readonly string[] = [new URL(SITE_URL).hostname, `www.${new URL(SITE_URL).hostname}`, ...LEGACY_SITE_HOSTS];

/** A page on the website: `siteUrl('/download#phone')` is https://zuby.bot/download#phone. */
export function siteUrl(path = ''): string {
  return path ? `${SITE_URL}${path.startsWith('/') || path.startsWith('#') ? '' : '/'}${path}` : SITE_URL;
}
