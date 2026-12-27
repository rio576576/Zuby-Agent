/** The account button's menu by sign-in: what a person signed out can do (Sign in, Create account) and signed in. */
import { describe, expect, it, vi } from 'vitest';
import type { MenuItem, MenuItems } from '../ui/Menu';
import { accountMenuItems, type AccountMenu } from './accountMenu';

const labels = (items: MenuItems) => items.map((i) => (i === 'separator' ? '—' : i.label));
const find = (items: MenuItems, label: string) => items.find((i): i is MenuItem => i !== 'separator' && i.label === label);
const on = () => Object.fromEntries(['signIn', 'createAccount', 'account', 'billing', 'upgrade', 'invite', 'phone', 'chat', 'email', 'settings', 'logOut'].map((k) => [k, vi.fn()])) as unknown as AccountMenu['on'];
const menu = (over: Partial<AccountMenu>): AccountMenu => ({
  signedIn: false, supported: true, signingIn: false, plan: { name: 'Free', upgrade: 'personal', inviteTeam: null }, on: on(), ...over,
});

describe('the account menu (local Zuby Agent)', () => {
  it('shows only local entries with no sign-in, upgrade, billing, or log-out rows', () => {
    expect(labels(accountMenuItems(menu({})))).toEqual(['Get Zuby Agent for mobile', 'Support', 'Settings']);
    expect(labels(accountMenuItems(menu({ signingIn: true })))).toEqual(['Get Zuby Agent for mobile', 'Support', 'Settings']);
    expect(labels(accountMenuItems(menu({ supported: false })))).toEqual(['Get Zuby Agent for mobile', 'Support', 'Settings']);
    const rows = accountMenuItems(menu({ signedIn: true, plan: { name: 'Pro', upgrade: 'personal', inviteTeam: 'team_1' }, who: { label: 'Sarthak' } }));
    expect(labels(rows)).toEqual(['Get Zuby Agent for mobile', 'Support', 'Settings']);
  });

  it('shows Settings’ shortcut and Support’s two ways in', () => {
    const rows = accountMenuItems(menu({ signedIn: true }));
    expect(find(rows, 'Settings')?.shortcut).toMatch(/,$/);
    expect(find(rows, 'Support')?.items?.map((i) => i.label)).toEqual(['Chat with us', 'Email us']);
  });

  it('marks Support while a reply waits in the support chat', () => {
    expect(find(accountMenuItems(menu({ signedIn: true })), 'Support')).not.toHaveProperty('hint');
    expect(find(accountMenuItems(menu({ signedIn: true, supportUnread: 'dot' })), 'Support')?.hint).toBe('dot');
  });
});
