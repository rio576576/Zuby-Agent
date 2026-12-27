/** Dev-only: shared ids and constants for the mock gateway. */
import type { SessionMode, SessionModel, SlashCommand } from '@zuby/protocol';

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
/** Fixed "now" for seed data so relative times are stable during a session. */
export const T0 = Date.now();
export const ago = (ms: number): number => T0 - ms;

export const IDS = {
  zuby: 'bot_zuby',
  ledger: 'bot_ledger',
  /** zuby's current thread: the morning digest, the rich invoice turn and the pending approval at the end */
  main: 'th_zuby',
  /** zuby's older threads: weeks of everyday errands (hundreds of messages), a Goa trip, a Desktop clean-up */
  zubyDaily: 'th_zuby_daily',
  zubyGoa: 'th_zuby_goa',
  zubyScreens: 'th_zuby_screens',
  /** `?thread=media`: images, a page, voice notes, a diagram, reactions, a failed turn and very long text */
  zubyMedia: 'th_zuby_media',
  /** `?thread=routines`: an Asana check every 10 minutes, mostly "✓" (folded), a run with news, one that failed, one running */
  zubyRoutines: 'th_zuby_routines',
  routineAsana: 'rt_asana',
  /** `?thread=work` (with `&work=1`): a long working turn for the work trail, then one still running */
  zubyWork: 'th_zuby_work',
  zubyFailed: 'th_zuby_failed',
  zubyBackup: 'th_zuby_backup',
  /** `?thread=docs`: a dashboard from a sales file, then a PDF report, a deck and a workbook with their previews */
  zubyDocs: 'th_zuby_docs',
  /** `?thread=note|question|waits`: a job in hand with the bot's notes on the way, a question asked mid-job and answered, a message waiting for the job to end */
  zubyMidJob: 'th_zuby_midjob',
  /** `?thread=handoff`: tasks handed to Ledger with @Ledger in a chat with zuby (by the user, then by zuby), Ledger's answers in its name */
  zubyHandoff: 'th_zuby_handoff',
  /** `?thread=report`: a finished expense report, then a clean-up waiting for your OK (the README's picture) */
  zubyReport: 'th_zuby_report',
  /** Ledger's one thread */
  ledgerChat: 'th_ledger',
  /** a Telegram chat with Ledger (stays a conversation of its own) */
  expenses: 'th_expenses',
  permission: 'perm_build',
  permissionToolCall: 'tc_build',
  question: 'q_send_invoice',
  /** frame referenced by the main thread's computer tool_call */
  computerFrame: 'frame_a3',
  liveFrame: 'frame_live',
  routineInbox: 'rt_inbox',
  routineInvoices: 'rt_invoices',
} as const;

export const zuby_WS = '/Users/sarthak/Zuby Agent/zuby';
export const LEDGER_WS = '/Users/sarthak/Zuby Agent/ledger';
export const HOST_NAME = "Sarthak's MacBook Pro";
export const TS_IP = '100.91.133.6';
export const TS_DNS = 'sarthaks-mbp.tail1234.ts.net';
export const LAN_IP = '192.168.1.24';
export const PORT = 7890;

/** Claude Code's modes as the Mac sends them (agent-runtime `providerModes`: the four levels, with Zuby Agent's wording) */
export const MODES: SessionMode[] = [
  { id: 'default', name: 'Ask', description: 'Asks before it changes anything' },
  { id: 'acceptEdits', name: 'Edits', description: 'Edits files, asks before the rest' },
  { id: 'auto', name: 'Auto', description: 'Asks only when unsure' },
  { id: 'bypassPermissions', name: 'Full access', description: 'Never asks' },
];
export const MODELS: SessionModel[] = [{ id: 'sonnet', name: 'Sonnet' }, { id: 'opus', name: 'Opus' }];
export const EFFORTS: SessionModel[] = [{ id: 'low', name: 'Low' }, { id: 'medium', name: 'Medium' }, { id: 'high', name: 'High' }, { id: 'xhigh', name: 'Xhigh' }, { id: 'max', name: 'Max' }];
export const COMMANDS: SlashCommand[] = [
  { name: 'review', description: 'Review changes' },
  { name: 'init', description: 'Create CLAUDE.md' },
  { name: 'compact', description: 'Compact the conversation' },
];

/** `?groups=film`: the launch film's three extra members, and Pixel's own chat (Echo's direct message to it) */
export const FILM_IDS = { scout: 'bot_scout', pixel: 'bot_pixel', echo: 'bot_echo' } as const;
export const FILM_PIXEL_CHAT = 'th_pixel';
