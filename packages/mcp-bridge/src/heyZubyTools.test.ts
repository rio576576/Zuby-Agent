import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerHeyZubyTools, type HeyZubyApi } from './heyZubyTools';

type Call = { path: string; method?: string; body?: unknown; headers?: Record<string, string> };

async function connect(answer: (c: Call) => unknown, session = 'caller-0123456789') {
  const server = new McpServer({ name: 'zuby', version: '0' });
  const calls: Call[] = [];
  const api: HeyZubyApi = async <T,>(path: string, init: Omit<Call, 'path'> = {}) => { const c = { path, ...init }; calls.push(c); return answer(c) as T; };
  registerHeyZubyTools(server, api, session);
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  const client = new Client({ name: 't', version: '0' });
  await client.connect(b);
  return { client, calls };
}
type Content = { type: string; text?: string; data?: string; mimeType?: string };
const contentOf = (r: unknown) => (r as { content: Content[] }).content;

describe("Hey Zuby's tools for outside agents", () => {
  it('send every call as this connection, and show the screen as text and a picture', async () => {
    const { client, calls } = await connect((c) => (c.path === '/heyZuby/observe'
      ? { jpeg: 'AAAA', frame: { seq: 4, width: 1280, height: 800 }, elements: '#4 button "Send"', status: 'idle', mode: 'background', tasks: [] }
      : { id: 'ha1', request: 'archive it', state: 'running' }));
    const seen = contentOf(await client.callTool({ name: 'heyZuby_observe', arguments: {} }));
    expect(seen[0]!.text).toContain('1280x800 px, frame 4');
    expect(seen[0]!.text).toContain('#4 button "Send"');
    expect(seen[1]).toMatchObject({ type: 'image', data: 'AAAA', mimeType: 'image/jpeg' });
    const ran = contentOf(await client.callTool({ name: 'heyZuby_run_task', arguments: { text: 'archive it', planner_provider: 'claude-code', planner_model: 'claude-haiku-5-5' } }));
    expect(ran[0]!.text).toBe('Task ha1 (archive it): running.');
    expect(calls.map((c) => [c.path, c.method ?? 'GET', c.headers?.['x-zuby-session']])).toEqual([
      ['/heyZuby/observe', 'GET', 'caller-0123456789'],
      ['/heyZuby/tasks', 'POST', 'caller-0123456789'],
    ]);
    expect(calls[1]!.body).toEqual({ text: 'archive it', planner: { providerId: 'claude-code', modelId: 'claude-haiku-5-5' } });
  });

  it('report each action line, and errors as errors', async () => {
    const { client } = await connect((c) => {
      if (c.path === '/heyZuby/act') return { id: 'ha2', results: ['ran', 'refused: the person said no'], status: 'denied', message: 'You said no.' };
      throw new Error('Another agent is using Hey Zuby. Try again in a minute.');
    });
    const acted = contentOf(await client.callTool({ name: 'heyZuby_act', arguments: { lines: ['click 20 30', 'press #4'] } }));
    expect(acted[0]!.text).toBe('click 20 30 → ran\npress #4 → refused: the person said no\nYou said no.');
    const stopped = await client.callTool({ name: 'heyZuby_stop', arguments: {} });
    expect((stopped as { isError?: boolean }).isError).toBe(true);
    expect(contentOf(stopped)[0]!.text).toContain('Another agent');
  });

  it('list the eight tools', async () => {
    const { client } = await connect(() => ({}));
    expect((await client.listTools()).tools.map((t) => t.name).sort()).toEqual(['heyZuby_act', 'heyZuby_decide', 'heyZuby_observe', 'heyZuby_run_task', 'heyZuby_set_mode', 'heyZuby_stop', 'heyZuby_task_status', 'heyZuby_tasks']);
  });
});
