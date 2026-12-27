import { describe, expect, it } from 'vitest';
import type { CloudAccountView, CloudCatalog } from '@appubot/protocol';
import { gateState } from './signInFirst';

const catalog = (requireSignIn?: boolean): CloudCatalog => ({ plans: [], asOf: 0, ...(requireSignIn === undefined ? {} : { requireSignIn }) });
const out = (c?: CloudCatalog): CloudAccountView => ({ signedIn: false, paired: false, ...(c ? { catalog: c } : {}) });
const base = { asks: true, supported: true, view: null, remembered: false, onboarded: true, waited: false };

describe('the sign-in gate', () => {
  it('always stays open in local-only Zuby Agent', () => {
    expect(gateState({ ...base, view: out(catalog(true)) })).toBe('open');
    expect(gateState({ ...base, view: out(catalog(false)) })).toBe('open');
    expect(gateState({ ...base, view: out(catalog()) })).toBe('open');
    expect(gateState({ ...base, remembered: true, view: out(catalog()) })).toBe('open');
    expect(gateState({ ...base, remembered: true, view: { signedIn: true, paired: false, catalog: catalog(true) } })).toBe('open');
    expect(gateState({ ...base, view: out(), remembered: true })).toBe('open');
    expect(gateState({ ...base, onboarded: false })).toBe('open');
    expect(gateState({ ...base, remembered: true })).toBe('open');
    expect(gateState({ ...base, asks: false, view: out(catalog(true)) })).toBe('open');
    expect(gateState({ ...base, supported: false, onboarded: false })).toBe('open');
  });
});
