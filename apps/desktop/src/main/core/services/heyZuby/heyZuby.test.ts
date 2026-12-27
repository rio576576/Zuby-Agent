import { describe, expect, it } from 'vitest';
import { Methods, SettingsSchema, heyZubyIdle, type MethodName } from '@zuby/protocol';
import type { CoreCtx } from '../../context';
import { buildHandlers, checkRole } from '../../handlers';

const METHODS = Object.keys(Methods).filter((m) => m.startsWith('heyZuby.')) as MethodName[];

function handlersWith(heyZuby: object, session?: object) {
  const settings = SettingsSchema.parse({ heyZuby });
  return buildHandlers({ s: { settings: { get: () => settings }, heyZuby: session } } as unknown as CoreCtx);
}

describe('Hey Zuby on the gateway', () => {
  it('is for this computer\'s own windows: a paired device or a bot is refused', () => {
    expect(METHODS.length).toBeGreaterThan(5);
    for (const method of METHODS) {
      expect(() => checkRole(method, {}, { role: 'owner', deviceId: 'desktop' })).not.toThrow();
      expect(() => checkRole(method, {}, { role: 'full', deviceId: 'phone' })).toThrow();
      expect(() => checkRole(method, {}, { role: 'limited', deviceId: 'phone' })).toThrow();
      expect(() => checkRole(method, {}, { role: 'agent', deviceId: 'a', agent: { threadId: 't', botId: 'b' } })).toThrow();
    }
  });

  it('rests, and refuses to act, until its session runs', async () => {
    const off = handlersWith({});
    expect(await off['heyZuby.get']({}, { role: 'owner', deviceId: 'desktop' })).toEqual(heyZubyIdle(false));
    expect(() => off['heyZuby.start']({ text: 'scroll down', origin: 'typed' }, { role: 'owner', deviceId: 'desktop' })).toThrow(/off/);
    const on = handlersWith({ enabled: true, mode: 'guide' });
    expect(await on['heyZuby.get']({}, { role: 'owner', deviceId: 'desktop' })).toMatchObject({ enabled: true, mode: 'guide', status: 'idle' });
  });

  it('goes to the session once it runs and Hey Zuby is on', async () => {
    const calls: unknown[][] = [];
    const session = {
      get: () => ({ ...heyZubyIdle(true), status: 'working' }),
      start: (...a: unknown[]) => { calls.push(['start', ...a]); return { status: 'started', runId: 'r1' }; },
      stop: (...a: unknown[]) => { calls.push(['stop', ...a]); },
    };
    const cx = { role: 'owner' as const, deviceId: 'desktop' };
    const on = handlersWith({ enabled: true }, session);
    expect(await on['heyZuby.get']({}, cx)).toMatchObject({ status: 'working' });
    expect(await on['heyZuby.start']({ text: 'scroll down', origin: 'typed' }, cx)).toEqual({ status: 'started', runId: 'r1' });
    expect(await on['heyZuby.stop']({ all: true }, cx)).toEqual({ ok: true });
    expect(calls).toEqual([['start', 'scroll down', 'typed', undefined], ['stop', true]]);
    const off = handlersWith({ enabled: false }, session);
    expect(() => off['heyZuby.start']({ text: 'scroll down', origin: 'typed' }, cx)).toThrow(/off/);
    expect(await off['heyZuby.get']({}, cx)).toEqual(heyZubyIdle(false));
  });
});
