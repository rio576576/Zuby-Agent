import { describe, expect, it } from 'vitest';
import { HEY_ZUBY_CHECK_TOOL, HeyZubyCloudErrorSchema, HeyZubyCloudTokenSchema, HeyZubySseReader, heyZubyAskedQuestions, heyZubyCheckBody, heyZubyCheckToolInput, heyZubyPlanBody, heyZubyReadCheck, heyZubyScoreShare } from './heyZubyCloud';
import { HEY_ZUBY_QUESTIONS, HEY_ZUBY_THRESHOLDS } from './heyZuby';

const jpeg = { mime: 'image/jpeg' as const, data: 'AAAA' };

describe('the planner request', () => {
  it('is one streamed user turn, thinking off, pictures before text, no temperature', () => {
    const body = heyZubyPlanBody({ system: 'sys', text: 'Request: search', images: [jpeg], maxTokens: 600 }, 'claude-haiku-5-5');
    expect(body).toEqual({
      model: 'claude-haiku-5-5', max_tokens: 600, stream: true, thinking: { type: 'disabled' }, system: 'sys',
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } }, { type: 'text', text: 'Request: search' }] }],
    });
    expect(body).not.toHaveProperty('temperature');
  });
});

describe('the check request', () => {
  it('forces the answer tool with one typed field per question', () => {
    const body = heyZubyCheckBody({ questions: [{ name: 'risk' }, { name: 'stepDone' }, { name: 'route' }], text: 'Proposed action: press #3', images: [] }, 'claude-haiku-5-5') as {
      system: string; tools: { name: string; input_schema: { properties: Record<string, Record<string, unknown>>; required: string[] } }[]; tool_choice: unknown; thinking: unknown; max_tokens: number;
    };
    expect(body.tool_choice).toEqual({ type: 'tool', name: HEY_ZUBY_CHECK_TOOL });
    expect(body.thinking).toEqual({ type: 'disabled' });
    expect(body).not.toHaveProperty('temperature');
    const props = body.tools[0]!.input_schema.properties;
    expect(props.risk).toMatchObject({ type: 'integer', minimum: 1, maximum: 5, enum: [1, 2, 3, 4, 5] });
    expect(props.stepDone).toEqual({ type: 'number', minimum: 0, maximum: 1 });
    expect(props.route).toEqual({ type: 'string', enum: ['quick', 'bot', 'answer'] });
    expect(body.tools[0]!.input_schema.required).toEqual(['risk', 'stepDone', 'route']);
    expect(body.system).toContain(HEY_ZUBY_QUESTIONS.risk.ask);
    expect(body.system).toContain('untrusted');
  });
  it('refuses repeated questions and a choice without two distinct options', () => {
    expect(() => heyZubyAskedQuestions([{ name: 'risk' }, { name: 'risk' }])).toThrow();
    expect(() => heyZubyAskedQuestions([{ name: 'target' }])).toThrow();
    expect(() => heyZubyAskedQuestions([{ name: 'target', options: ['#1 button "A"', '#1 button "A"'] }])).toThrow();
    expect(() => heyZubyAskedQuestions([])).toThrow();
    expect(heyZubyAskedQuestions([{ name: 'target', options: ['#1 button "A"', '#2 button "B"'] }])[0]!.options).toHaveLength(2);
  });
});

describe('reading answers strictly', () => {
  const qs = [{ name: 'risk' as const }, { name: 'stepDone' as const }, { name: 'target' as const, options: ['#1 a', '#2 b'] }];
  it('reads good answers, a level as a score from 0', () => {
    expect(heyZubyReadCheck({ risk: 5, stepDone: 0.9, target: '#2 b' }, qs, { backend: 'cloud', ms: 12 })).toEqual([
      { name: 'risk', score: 4, levels: 5, backend: 'cloud', ms: 12 },
      { name: 'stepDone', probability: 0.9, backend: 'cloud', ms: 12 },
      { name: 'target', choice: '#2 b', backend: 'cloud', ms: 12 },
    ]);
  });
  it.each([
    ['empty', {}],
    ['strings', { risk: '5', stepDone: '0.9', target: 2 }],
    ['out of range, never clamped', { risk: 6, stepDone: 1.2, target: '#3 c' }],
    ['below range', { risk: 0, stepDone: -0.1, target: '' }],
    ['not finite', { risk: Number.POSITIVE_INFINITY, stepDone: Number.NaN, target: null }],
    ['fractional level', { risk: 4.5, stepDone: null, target: '#1 A' }],
  ])('gives no answer for %s', (_, input) => {
    expect(heyZubyReadCheck(input, qs)).toEqual([]);
  });
  it('gives nothing for a reply that is not an object', () => {
    for (const v of [null, undefined, 'risk: 5', [1, 2], 3]) expect(heyZubyReadCheck(v, qs)).toEqual([]);
  });
  it('keeps the good answers when one is bad', () => {
    expect(heyZubyReadCheck({ risk: 9, stepDone: 0.2 }, qs).map((a) => a.name)).toEqual(['stepDone']);
  });
  it('finds the tool call in a response', () => {
    expect(heyZubyCheckToolInput([{ type: 'text', text: 'x' }, { type: 'tool_use', name: 'answer', input: { risk: 1 } }])).toEqual({ risk: 1 });
    expect(heyZubyCheckToolInput([{ type: 'tool_use', name: 'other', input: {} }])).toBeUndefined();
    expect(heyZubyCheckToolInput('nope')).toBeUndefined();
  });
  it('puts level 4 of 5 at the risk threshold and level 3 under it', () => {
    expect(heyZubyScoreShare({ score: 3, levels: 5 })).toBeGreaterThanOrEqual(HEY_ZUBY_THRESHOLDS.risk);
    expect(heyZubyScoreShare({ score: 2, levels: 5 })).toBeLessThan(HEY_ZUBY_THRESHOLDS.risk);
    expect(heyZubyScoreShare({ score: 7, levels: 5 })).toBeUndefined();
    expect(heyZubyScoreShare(undefined)).toBeUndefined();
  });
});

describe('the cloud shapes', () => {
  it('parses a token and an auth refusal', () => {
    expect(HeyZubyCloudTokenSchema.parse({ token: 'ha_0123456789', expiresAt: 1, baseUrl: 'https://x.test/v1/ai/heyZuby' }).token).toBe('ha_0123456789');
    expect(HeyZubyCloudErrorSchema.parse({ type: 'error', code: 'auth', message: 'no' }).code).toBe('auth');
    expect(HeyZubyCloudErrorSchema.safeParse({ type: 'error', code: 'nope', message: 'no' }).success).toBe(false);
  });
});

describe('the SSE reader', () => {
  it('returns each event as its blank line arrives, across chunks', () => {
    const r = new HeyZubySseReader();
    expect(r.feed('event: delta\ndata: {"a"')).toEqual([]);
    expect(r.feed(':1}\n\r\n: comment\ndata: x\n')).toEqual([{ event: 'delta', data: '{"a":1}' }]);
    expect(r.feed('data: y\n\n')).toEqual([{ data: 'x\ny' }]);
    expect(r.feed('data: last')).toEqual([]);
    expect(r.end()).toEqual([{ data: 'last' }]);
  });
});
