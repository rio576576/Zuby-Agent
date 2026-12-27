import { describe, expect, it, vi } from 'vitest';
import { countDirectoryAdd, fetchDirectoryBot, fetchDirectoryIndex, fetchSkillsIndex, siteText } from './directory';

const file = JSON.stringify({ format: 'zuby.bot/v1', name: 'News Brief', memory: 'never kept' });
const answer = (body: string, init: { status?: number; url?: string; headers?: Record<string, string> } = {}) => {
  const res = new Response(body, { status: init.status ?? 200, headers: init.headers });
  Object.defineProperty(res, 'url', { value: init.url ?? '' });
  return res;
};

describe('the directory', () => {
  it('fetches a bot by its slug from zuby.bot only, and checks it', async () => {
    const asked: string[] = [];
    const bot = await fetchDirectoryBot(async (url) => { asked.push(url); return answer(file, { url }); }, 'news-brief');
    expect(asked).toEqual(['https://zuby.bot/directory/news-brief.zuby']);
    expect(bot.name).toBe('News Brief');
    expect(bot).not.toHaveProperty('memory');
  });

  it('refuses a slug that isn\u2019t one before fetching anything', async () => {
    const f = vi.fn();
    await expect(fetchDirectoryBot(f, '../secrets')).rejects.toThrow();
    expect(f).not.toHaveBeenCalled();
  });

  it('refuses a redirect off zuby.bot, an error status, an oversized answer and a file that isn\u2019t a bot', async () => {
    await expect(fetchDirectoryBot(async () => answer(file, { url: 'https://evil.example/x.zuby' }), 'news-brief')).rejects.toThrow(/moved off/);
    await expect(fetchDirectoryBot(async () => answer('nope', { status: 404 }), 'news-brief')).rejects.toThrow(/404/);
    await expect(siteText(async () => answer('x'.repeat(2000)), 'https://zuby.bot/directory/a.zuby', 1000)).rejects.toThrow(/too large/);
    await expect(siteText(async () => answer('x', { headers: { 'content-length': '5000' } }), 'https://zuby.bot/directory/a.zuby', 1000)).rejects.toThrow(/too large/);
    await expect(fetchDirectoryBot(async () => answer('{"name":"x"}'), 'news-brief')).rejects.toThrow();
    await expect(siteText(async () => answer(''), 'https://evil.example/directory/a.zuby', 1000)).rejects.toThrow(/not the directory/);
  });

  it('reads an answer from a fetch without streamed bodies, still capped', async () => {
    const plain = (body: string) => ({ ok: true, status: 200, url: '', headers: new Headers(), body: null, text: async () => body }) as unknown as Response;
    expect((await fetchDirectoryBot(async () => plain(file), 'news-brief')).name).toBe('News Brief');
    await expect(siteText(async () => plain('x'.repeat(2000)), 'https://zuby.bot/directory/a.zuby', 1000)).rejects.toThrow(/too large/);
  });

  it('reads the list', async () => {
    const index = await fetchDirectoryIndex(async (url) => answer(JSON.stringify({ version: 1, bots: [{ slug: 'news-brief', name: 'News Brief' }] }), { url }));
    expect(index.bots.map((b) => b.slug)).toEqual(['news-brief']);
  });

  it('reads the list from /bots/index.json, and from /directory/index.json on a site without it', async () => {
    const list = JSON.stringify({ version: 1, bots: [{ slug: 'news-brief', name: 'News Brief' }] });
    const asked: string[] = [];
    const both = await fetchDirectoryIndex(async (url) => { asked.push(String(url)); return answer(list, { url: String(url) }); });
    expect(both.bots).toHaveLength(1);
    expect(asked).toEqual(['https://zuby.bot/bots/index.json']);
    asked.length = 0;
    const old = await fetchDirectoryIndex(async (url) => { asked.push(String(url)); return String(url).endsWith('/bots/index.json') ? answer('not found', { status: 404, url: String(url) }) : answer(list, { url: String(url) }); });
    expect(old.bots).toHaveLength(1);
    expect(asked).toEqual(['https://zuby.bot/bots/index.json', 'https://zuby.bot/directory/index.json']);
  });

  it('reads the skills list from zuby.bot', async () => {
    const asked: string[] = [];
    const list = JSON.stringify({ version: 1, skills: [{ slug: 'pdf', folder: 'pdf', name: 'PDF', repo: 'anthropics/skills', commit: 'c82f95bc9d46711013adb11f692bcd915f559ce0', path: 'skills/pdf' }] });
    const index = await fetchSkillsIndex(async (url) => { asked.push(url); return answer(list, { url }); });
    expect(asked).toEqual(['https://zuby.bot/skills/index.json']);
    expect(index.skills.map((s) => s.slug)).toEqual(['pdf']);
  });

  it('counts an add with an empty POST and nothing about the person, and never fails', async () => {
    const calls: [string, RequestInit | undefined][] = [];
    await countDirectoryAdd(async (url, init) => { calls.push([url, init]); throw new Error('offline'); }, 'news-brief');
    expect(calls[0]![0]).toBe('https://zuby.bot/app/api/directory/news-brief/add');
    expect(calls[0]![1]).toMatchObject({ method: 'POST' });
    expect(calls[0]![1]).not.toHaveProperty('body');
    await countDirectoryAdd(async (url) => { calls.push([url, undefined]); return answer(''); }, '../x');
    expect(calls).toHaveLength(1);
  });
});
