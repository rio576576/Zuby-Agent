import { describe, expect, it } from 'vitest';
import { renderIntroPrompt } from './bots';
import { actsInAccounts, bridgeTool, isOwnTool, isSetupTool, pickAllowOnce } from './policy';
import { BotSchema } from '@zuby/protocol';

describe('a new bot setting itself up', () => {
  it('may use only Zuby Agent’s own setup tools without an approval', () => {
    expect(bridgeTool('mcp__zuby__ask_user')).toBe('ask_user');
    expect(isSetupTool('ask_user')).toBe(true);
    expect(isSetupTool('Ask you')).toBe(false);
    for (const t of ['mcp__zuby__ask_user', 'mcp__zuby__remember', 'mcp__zuby__update_bot', 'zuby.save_skill']) expect(isSetupTool(t)).toBe(true);
    for (const t of ['mcp__zuby__computer_click', 'mcp__zuby__send_file', 'Bash', 'mcp__other__ask_user', 'Edit file']) expect(isSetupTool(t)).toBe(false);
    expect(pickAllowOnce([{ optionId: 'no', name: 'Reject', kind: 'reject_once' }, { optionId: 'yes', name: 'Allow', kind: 'allow_once' }])).toBe('yes');
  });

  it('sets itself up in a short chat: what it’s for, a follow-up, its name while it has none, and rules', () => {
    const bot = BotSchema.parse({ id: 'b', slug: 'new-bot', name: 'New Bot', providerId: 'claude-code', workspace: '/w', createdAt: 1, updatedAt: 1 });
    const p = renderIntroPrompt(bot);
    expect(p).toContain("What they'd like you for");
    expect(p).toContain('One follow-up that fits their answer');
    expect(p).toContain('What to call you');
    expect(p).toContain('always or never do');
    expect(p).toContain('one at a time with the `ask_user` tool');
    expect(p).toContain('update_bot` with the name they picked, and your job (one short line), and your instructions');
  });

  it('asks a named bot nothing about its name, and fits a template’s job to the person', () => {
    const base = { id: 'b', slug: 'ada', providerId: 'claude-code', workspace: '/w', createdAt: 1, updatedAt: 1 };
    const named = renderIntroPrompt(BotSchema.parse({ ...base, name: 'Pip' }));
    expect(named).toContain("What they'd like you for");
    expect(named).not.toContain('What to call you');
    const template = renderIntroPrompt(BotSchema.parse({ ...base, name: 'Ledger', job: 'Bookkeeping', instructions: '- Ask first' }));
    expect(template).toContain('mentioning your job (Bookkeeping)');
    expect(template).toContain('fit your job (Bookkeeping) to them');
    expect(template).not.toContain("What they'd like you for");
    expect(template).not.toContain('What to call you');
    expect(template).toContain('keep the lines already there');
    expect(template).not.toContain('your job (one short line)');
  });
});

describe("OpenCode's names for Zuby Agent's tools", () => {
  it('reads "zuby_ask_user" as ask_user, one of its own tools', () => {
    expect(bridgeTool('zuby_ask_user')).toBe('ask_user');
    expect(isOwnTool('zuby_ask_user')).toBe(true);
    expect(isOwnTool('zuby_computer_click')).toBe(false);
    expect(actsInAccounts('zuby_apps_execute')).toBe(true);
  });

  it('reads the dotted "mcp.zuby.get_workflow" as its own tool too', () => {
    expect(bridgeTool('mcp.zuby.get_workflow')).toBe('get_workflow');
    expect(isOwnTool('mcp.zuby.edit_workflow')).toBe(true);
    expect(isOwnTool('mcp.zuby.computer_click')).toBe(false);
  });

  it('leaves asking about the user’s own devices to the cloud, which names the device', () => {
    for (const name of ['mcp__zuby__use_device', 'mcp.zuby.list_devices', 'zuby-use_device: use_device']) expect(isOwnTool(name)).toBe(true);
  });
});

describe("Cursor's names for Zuby Agent's tools", () => {
  it('reads "zuby-ask_user: ask_user" as ask_user, one of its own tools', () => {
    expect(bridgeTool('zuby-ask_user: ask_user')).toBe('ask_user');
    expect(isOwnTool('zuby-ask_user: ask_user')).toBe(true);
    expect(bridgeTool('zuby-computer_click: computer_click')).toBe('computer_click');
    expect(isOwnTool('zuby-computer_click: computer_click')).toBe(false);
  });

  it('finds app tools and reads their inputs without asking, but running them acts in the user\'s accounts', () => {
    for (const t of ['mcp__zuby__apps_search', 'zuby-apps_tool_schemas: apps_tool_schemas']) expect(isOwnTool(t)).toBe(true);
    expect(isOwnTool('mcp__zuby__apps_execute')).toBe(false);
    expect(actsInAccounts('mcp__zuby__apps_execute')).toBe(true);
    expect(actsInAccounts('apps_execute')).toBe(true);
    expect(actsInAccounts('mcp__zuby__apps_search')).toBe(false);
  });

  it('takes the voice tools as its own (no approval to hear a file or send a voice message)', () => {
    for (const t of ['mcp__zuby__transcribe_audio', 'mcp__zuby__send_voice', 'zuby-send_voice: send_voice']) expect(isOwnTool(t)).toBe(true);
  });

  it('takes the goal tools as its own', () => {
    for (const t of ['mcp__zuby__start_goal', 'zuby-finish_goal: finish_goal']) expect(isOwnTool(t)).toBe(true);
  });

  it('takes the Dashboard tools as its own: a card\'s refresh waits for the user\'s Allow on the card instead', () => {
    for (const t of ['mcp__zuby__dashboard_set_card', 'mcp__zuby__dashboard_remove_card', 'zuby_dashboard_list_cards']) expect(isOwnTool(t)).toBe(true);
    expect(actsInAccounts('mcp__zuby__dashboard_set_card')).toBe(false);
  });
});
