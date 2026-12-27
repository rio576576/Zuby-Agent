import { describe, expect, it } from 'vitest';
import { ACCOUNT_URL, zuby_BOT_CONNECT_RELAY_URL, CLOUD_API_URL, CONNECT_RELAY_PREFERS_zuby_BOT, CONNECT_RELAY_URL, CONNECT_RELAY_URLS, LEGACY_ACCOUNT_URL, LEGACY_SITE_HOSTS, SITE_HOSTS, SITE_URL, siteUrl } from './index';

describe('Zuby Agent hosts', () => {
  it('lives at zuby.bot, the backend under /app', () => {
    expect(SITE_URL).toBe('https://zuby.bot');
    expect(ACCOUNT_URL).toBe('https://zuby.bot/app');
    expect(CLOUD_API_URL).toBe(ACCOUNT_URL);
    expect(LEGACY_ACCOUNT_URL).toBe('https://account.zuby.com');
  });

  it('keeps the relay where it is until the switch is on', () => {
    expect(CONNECT_RELAY_PREFERS_zuby_BOT).toBe(false);
    expect(CONNECT_RELAY_URLS).toEqual(['wss://connect.zuby.com']);
    expect(CONNECT_RELAY_URL).toBe('wss://connect.zuby.com');
    expect(zuby_BOT_CONNECT_RELAY_URL).toBe('wss://connect.zuby.bot');
  });

  it('accepts the new site hosts first and the old ones after', () => {
    expect(SITE_HOSTS).toEqual(['zuby.bot', 'www.zuby.bot', 'zuby.com', 'www.zuby.com']);
    for (const host of LEGACY_SITE_HOSTS) expect(SITE_HOSTS).toContain(host);
  });

  it('builds site page addresses', () => {
    expect(siteUrl()).toBe('https://zuby.bot');
    expect(siteUrl('/download#phone')).toBe('https://zuby.bot/download#phone');
    expect(siteUrl('terms')).toBe('https://zuby.bot/terms');
    expect(new URL(siteUrl('/releases')).hostname).toBe(SITE_HOSTS[0]);
  });
});
