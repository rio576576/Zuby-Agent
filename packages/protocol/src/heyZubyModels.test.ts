import { describe, expect, it } from 'vitest';
import { ZUBY_AI_DEFAULT_MODEL, ZUBY_AI_PROVIDER_ID } from './cloud';
import { claudeApiModel, claudeSlow, heyZubyCompany, heyZubyPickSupport, openCodeModel } from './heyZubyModels';

describe("Hey Zuby's model table", () => {
  it('maps the ids the picker saves to API model ids', () => {
    expect(claudeApiModel(undefined)).toBe(ZUBY_AI_DEFAULT_MODEL);
    expect(claudeApiModel('haiku')).toBe('claude-haiku-5-5');
    expect(claudeApiModel('default')).toBe(ZUBY_AI_DEFAULT_MODEL);
    expect(claudeApiModel('claude-opus-5-5[1m]')).toBe('claude-opus-5-5');
    expect(claudeApiModel('us.anthropic.claude-haiku-5-5')).toBe('claude-haiku-5-5');
    expect(openCodeModel('openrouter/google/gemini-3.1-flash-lite')).toEqual({ provider: 'openrouter', model: 'google/gemini-3.1-flash-lite' });
    expect(openCodeModel('nothing')).toBeUndefined();
    expect(claudeSlow('claude-haiku-5-5')).toBe(false);
    expect(claudeSlow('claude-sonnet-5-5')).toBe(true);
  });

  it('greys out agents with no fast path and marks Slow ones', () => {
    expect(heyZubyPickSupport(ZUBY_AI_PROVIDER_ID)).toEqual({ planner: 'fast', fastCheck: true });
    expect(heyZubyPickSupport(ZUBY_AI_PROVIDER_ID, 'sonnet')).toEqual({ planner: 'slow', fastCheck: false });
    expect(heyZubyPickSupport('claude-code@work', 'haiku')).toEqual({ planner: 'fast', fastCheck: true });
    expect(heyZubyPickSupport('codex')).toEqual({ planner: 'slow', fastCheck: false });
    expect(heyZubyPickSupport('grok')).toEqual({ planner: 'fast', fastCheck: false });
    expect(heyZubyPickSupport('opencode', 'ollama/qwen3')).toEqual({ planner: 'slow', fastCheck: false });
    expect(heyZubyPickSupport('opencode', 'opencode/big-pickle')).toEqual({ planner: 'none', fastCheck: false });
    expect(heyZubyPickSupport('opencode')).toEqual({ planner: 'none', fastCheck: false });
    expect(heyZubyPickSupport('cursor')).toEqual({ planner: 'none', fastCheck: false });
  });

  it('names the company a pick sends the screen to, or none when it stays here', () => {
    expect(heyZubyCompany(undefined)).toBe('Anthropic');
    expect(heyZubyCompany(ZUBY_AI_PROVIDER_ID, 'sonnet')).toBe('Anthropic');
    expect(heyZubyCompany('claude-code@work', 'haiku')).toBe('Anthropic');
    expect(heyZubyCompany('codex', 'gpt-5.5')).toBe('OpenAI');
    expect(heyZubyCompany('grok')).toBe('xAI');
    expect(heyZubyCompany('opencode', 'openrouter/google/gemini-3.1-flash-lite')).toBe('OpenRouter');
    expect(heyZubyCompany('opencode', 'google/gemini-3.1-flash')).toBe('Google');
    expect(heyZubyCompany('opencode', 'ollama/qwen3')).toBeNull();
    expect(heyZubyCompany('opencode', 'myserver/m')).toBe('myserver');
    expect(heyZubyCompany('opencode', 'myserver/m', { localServer: true })).toBeNull();
    expect(heyZubyCompany('opencode', 'opencode/big-pickle')).toBeNull();
    expect(heyZubyCompany('cursor')).toBeNull();
  });
});
