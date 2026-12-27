import { describe, expect, it } from 'vitest';
import { quitHintLine } from './quit';

describe('the quit hint', () => {
  it('names one or two working bots, then the first two and others', () => {
    expect(quitHintLine(['zuby'])).toBe('zuby is working');
    expect(quitHintLine(['zuby', 'Ledger'])).toBe('zuby and Ledger are working');
    expect(quitHintLine(['zuby', 'Ledger', 'Scout', 'Echo'])).toBe('zuby, Ledger and others are working');
  });
});
