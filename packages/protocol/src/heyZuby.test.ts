import { describe, expect, it } from 'vitest';
import { SettingsSchema } from './entities';
import { Events, Methods } from './wire';
import {
  HEY_ZUBY_ACTING_VERBS, HEY_ZUBY_ELEMENT_VERBS, HEY_ZUBY_GUIDE_VERBS, HEY_ZUBY_QUESTIONS, HEY_ZUBY_SETTINGS_DEFAULTS, HeyZubyDrawingSchema, HeyZubyLineSchema, HeyZubyPlanEventSchema,
  HEY_ZUBY_LIVE_EVENT_CHARS, HeyZubyQuestionName, HeyZubySettingsSchema, HeyZubyStateSchema, heyZubyActs, heyZubyGuideAllows, heyZubyIdle, type HeyZubyLine, type HeyZubyVerb,
} from './heyZuby';

/** one line of every verb */
const LINES: HeyZubyLine[] = [
  { verb: 'move', x: 1, y: 2 },
  { verb: 'click', x: 10, y: 20, button: 'left', count: 1 },
  { verb: 'double', x: 10, y: 20 },
  { verb: 'drag', from: { x: 1, y: 1 }, to: { x: 40, y: 40 } },
  { verb: 'scroll', x: 640, y: 400, dx: 0, dy: 3 },
  { verb: 'type', text: 'flights to goa' },
  { verb: 'press', keys: ['cmd', 'l'] },
  { verb: 'hold', key: 'shift' },
  { verb: 'hold', key: 'mouse', button: 'left' },
  { verb: 'release', key: 'all' },
  { verb: 'wait', ms: 500 },
  { verb: 'inspect', rect: { x: 0, y: 0, w: 200, h: 100 } },
  { verb: 'copy', rect: { x: 0, y: 0, w: 200, h: 100 } },
  { verb: 'say', text: 'The total is ₹4,250.' },
  { verb: 'done', text: '' },
  { verb: 'note', text: 'the search field is #3' },
  { verb: 'task', op: 'add', text: 'archive the newsletter' },
  { verb: 'task', op: 'done', id: 7 },
  { verb: 'open', target: 'https://zuby.bot' },
  { verb: 'elPress', el: 3 },
  { verb: 'elType', el: 3, text: 'Goa' },
  { verb: 'elFocus', el: 3 },
  { verb: 'point', x: 400, y: 300, label: 'Settings' },
  { verb: 'elPoint', el: 4 },
  { verb: 'draw', drawing: { shape: 'box', at: { el: 4 }, label: 'Send', options: { color: 'red', keep: true } } },
  { verb: 'handoff', to: 'Claude', text: 'research flights to Goa next week' },
];

describe('Hey Zuby lines', () => {
  it('reads every verb, and writes it back the same', () => {
    for (const line of LINES) expect(HeyZubyLineSchema.parse(JSON.parse(JSON.stringify(line)))).toEqual(line);
    const verbs = new Set(LINES.map((l) => l.verb));
    expect(verbs.size).toBe(HeyZubyLineSchema.options.length);
  });

  it('refuses lines out of their limits', () => {
    expect(HeyZubyLineSchema.safeParse({ verb: 'wait', ms: 10_001 }).success).toBe(false);
    expect(HeyZubyLineSchema.safeParse({ verb: 'click', x: 1, y: 1, button: 'left', count: 4 }).success).toBe(false);
    expect(HeyZubyLineSchema.safeParse({ verb: 'type', text: '' }).success).toBe(false);
    expect(HeyZubyLineSchema.safeParse({ verb: 'type', text: 'x'.repeat(2_001) }).success).toBe(false);
    expect(HeyZubyLineSchema.safeParse({ verb: 'elPress', el: 0 }).success).toBe(false);
    expect(HeyZubyLineSchema.safeParse({ verb: 'launch', target: 'x' }).success).toBe(false);
  });

  it('lets Guide show and answer but never act', () => {
    for (const verb of HEY_ZUBY_GUIDE_VERBS) expect(HEY_ZUBY_ACTING_VERBS.has(verb)).toBe(false);
    for (const line of LINES) expect(heyZubyGuideAllows(line) && heyZubyActs(line)).toBe(false);
    expect(heyZubyGuideAllows({ verb: 'move', x: 1, y: 1 })).toBe(false);
    expect(heyZubyGuideAllows({ verb: 'open', target: 'Safari' })).toBe(false);
    for (const verb of HEY_ZUBY_ELEMENT_VERBS) expect((HeyZubyLineSchema.options.map((o) => o.shape.verb.value) as HeyZubyVerb[]).includes(verb)).toBe(true);
  });

  it('draws on a place or an element', () => {
    expect(HeyZubyDrawingSchema.parse({ shape: 'circle', at: { x: 10, y: 10, r: 5 } }).shape).toBe('circle');
    expect(HeyZubyDrawingSchema.parse({ shape: 'step', n: 2, at: { el: 9 }, label: 'Then this' }).shape).toBe('step');
    expect(HeyZubyDrawingSchema.safeParse({ shape: 'step', n: 100, at: { el: 9 } }).success).toBe(false);
    expect(HeyZubyDrawingSchema.safeParse({ shape: 'box', at: { x: 1, y: 1, w: 2, h: 2 }, options: { id: 'has space' } }).success).toBe(false);
  });
});

describe('Settings › Hey Zuby', () => {
  it('is off, in Background, for new settings and for saved ones from before it existed', () => {
    expect(SettingsSchema.parse({}).heyZuby).toEqual(HEY_ZUBY_SETTINGS_DEFAULTS);
    expect(HEY_ZUBY_SETTINGS_DEFAULTS).toMatchObject({ enabled: false, mode: 'background', driveAllowed: false, confirmations: true, countdownS: 3, speak: false, memory: false });
    expect(SettingsSchema.parse({ theme: 'dark', computer: { background: false } }).heyZuby.enabled).toBe(false);
  });

  it('reads each unreadable field as its default and keeps the rest', () => {
    const h = SettingsSchema.parse({ heyZuby: { enabled: 'yes', mode: 'turbo', countdownS: 99, speak: true, planner: { modelId: 'no-agent' }, appNotes: 'x', consent: [{ company: 'Anthropic', at: 1 }] } }).heyZuby;
    expect(h).toMatchObject({ enabled: false, mode: 'background', countdownS: 3, speak: true, appNotes: [], consent: [{ company: 'Anthropic', at: 1 }] });
    expect(h.planner).toBeUndefined();
  });

  it('round-trips a saved choice', () => {
    const saved = HeyZubySettingsSchema.parse({
      enabled: true, mode: 'drive', driveAllowed: true, countdownS: 5, tolerance: 'assistive', planner: { providerId: 'zuby-ai', modelId: 'claude-haiku-5-5' },
      fastCheck: { providerId: 'claude-code', modelId: 'haiku' }, limits: { turns: 8 }, appNotes: [{ app: 'com.apple.mail', notes: ['Archive is ⌃⌘A'] }], defaultBot: 'bot_1',
    });
    const again = SettingsSchema.parse(JSON.parse(JSON.stringify(SettingsSchema.parse({ heyZuby: saved })))).heyZuby;
    expect(again).toEqual(saved);
  });

  it('changes only what an update names', () => {
    expect(Methods['settings.update'].params.parse({ heyZuby: { enabled: true } })).toEqual({ heyZuby: { enabled: true } });
    expect(Methods['settings.update'].params.parse({ heyZuby: { planner: { providerId: 'codex' } } })).toEqual({ heyZuby: { planner: { providerId: 'codex' } } });
  });
});

describe('Hey Zuby on the wire', () => {
  it('has its methods and events, and an idle state that parses', () => {
    for (const m of ['heyZuby.get', 'heyZuby.warm', 'heyZuby.listen', 'heyZuby.start', 'heyZuby.stop', 'heyZuby.confirm', 'heyZuby.consent', 'heyZuby.mode', 'heyZuby.insert', 'heyZuby.drawn']) expect(m in Methods).toBe(true);
    for (const e of ['heyZuby.state', 'heyZuby.safety', 'heyZuby.draw']) expect(e in Events).toBe(true);
    expect(HeyZubyStateSchema.parse(heyZubyIdle(false))).toEqual(heyZubyIdle(false));
    expect(Methods['heyZuby.start'].params.safeParse({ text: '', origin: 'typed' }).success).toBe(false);
  });

  it('carries Live mode\'s call: its events capped, its state optional', () => {
    for (const m of ['heyZuby.live.start', 'heyZuby.live.event', 'heyZuby.live.next', 'heyZuby.live.stop']) expect(m in Methods).toBe(true);
    const event = Methods['heyZuby.live.event'].params;
    expect(event.safeParse({ callId: 'c1', event: { type: 'response.done', response: { id: 'r1', status: 'completed' } } }).success).toBe(true);
    expect(event.safeParse({ callId: 'c1', event: { type: 'x', blob: 'a'.repeat(HEY_ZUBY_LIVE_EVENT_CHARS) } }).success).toBe(false);
    expect(event.safeParse({ callId: 'c1', event: ['not', 'an', 'object'] }).success).toBe(false);
    expect(HeyZubyStateSchema.parse({ ...heyZubyIdle(true), live: { callId: 'c1' } }).live).toEqual({ callId: 'c1' });
    expect(HeyZubyStateSchema.parse(heyZubyIdle(true)).live).toBeUndefined();
  });

  it('words every fast-check question once, for every backend', () => {
    expect(Object.keys(HEY_ZUBY_QUESTIONS).sort()).toEqual([...HeyZubyQuestionName.options].sort());
    expect(HEY_ZUBY_QUESTIONS.risk.levels).toBe(5);
  });

  it('reads the fast lane stream', () => {
    expect(HeyZubyPlanEventSchema.parse({ type: 'delta', text: 'click #3\n' }).type).toBe('delta');
    expect(HeyZubyPlanEventSchema.parse({ type: 'done', usage: { input: 8_000, output: 40 } }).type).toBe('done');
    expect(HeyZubyPlanEventSchema.safeParse({ type: 'error', code: 'teapot', message: '' }).success).toBe(false);
  });
});
