import { describe, expect, it } from 'vitest';
import { botNames } from './botNames';

const bot = (id: string, name: string, job = '', title?: string) => ({ id, name, job, ...(title ? { title } : {}) });

describe("the Library's bot names", () => {
  it('leaves a name alone when no other bot has it', () => {
    expect(botNames([bot('a', 'zuby'), bot('b', 'Ledger')])).toEqual(new Map([['a', 'zuby'], ['b', 'Ledger']]));
  });

  it('tells same-named bots apart by title, else the start of the job', () => {
    const n = botNames([bot('a', 'zuby', 'General assistant on this computer, for anything'), bot('b', 'zuby', 'Sales', 'Team lead')]);
    expect(n.get('a')).toBe('zuby · General assistant on this…');
    expect(n.get('b')).toBe('zuby · Team lead');
  });

  it('numbers a bot whose detail is missing or shared, in list order', () => {
    const n = botNames([bot('a', 'zuby'), bot('b', 'zuby', 'Notes'), bot('c', 'zuby'), bot('d', 'zuby', 'Mail'), bot('e', 'zuby', 'Mail')]);
    expect([...n.values()]).toEqual(['zuby', 'zuby · Notes', 'zuby 3', 'zuby 4', 'zuby 5']);
  });
});
