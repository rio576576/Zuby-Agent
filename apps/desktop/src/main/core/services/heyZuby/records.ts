/**
 * What Hey Zuby keeps between runs, on this computer: Memory (memory.ts), notes per app (appNotes.ts, in Settings),
 * routines (routines.ts) and the history (history.ts); and the outside agents' side of the session (outside.ts). This
 * hub gives the session its hooks (`lead`, `context`, `onLine`, `onRun`) and the gateway and the API their stores. Its
 * files live in the data folder, 0600, and stay while Hey Zuby is turned off (Settings can clear them).
 */
import { join } from 'node:path';
import { HEY_ZUBY_SETTINGS_DEFAULTS, heyZubyOn, type HeyZubyMemory, type HeyZubyModelPick, type HeyZubyRoutine, type HeyZubyRunRecord, type HeyZubySettings } from '@zuby/protocol';
import type { CoreCtx } from '../../context';
import { JsonFile } from '../../store';
import { RpcError } from '../../util';
import { notesContext } from './appNotes';
import type { CreateLineParser, ElementStore, ModelResolver } from './contracts';
import { HeyZubyHistory, readHistory } from './history';
import { emptyMemory, HeyZubyMemoryStore, readMemory } from './memory';
import { HeyZubyOutside } from './outside';
import type { RunningApp } from './private';
import { readRoutines, replayLead, RoutineStore } from './routines';
import type { HeyZubySession, SessionParts } from './session';

export interface RecordFiles {
  memory: { get(): HeyZubyMemory; set(v: HeyZubyMemory): void };
  routines: { get(): HeyZubyRoutine[]; set(v: HeyZubyRoutine[]): void };
  history: { get(): HeyZubyRunRecord[]; set(v: HeyZubyRunRecord[]): void };
}

export interface RecordsDeps {
  files: RecordFiles;
  settings(): HeyZubySettings;
  clock?: { now(): number };
}

type Hooks = Required<Pick<SessionParts, 'lead' | 'context' | 'onLine' | 'onRun'>>;

export class HeyZubyRecords {
  readonly memory: HeyZubyMemoryStore;
  readonly routines: RoutineStore;
  readonly history: HeyZubyHistory;
  private waiters = new Map<string, Set<(r: HeyZubyRunRecord | undefined) => void>>();
  /** the apps open now (the Mac helper's, set while a session runs) */
  runningApps?: () => Promise<RunningApp[]>;
  private readonly now: () => number;

  constructor(private readonly deps: RecordsDeps) {
    this.now = () => (deps.clock ?? Date).now();
    this.memory = new HeyZubyMemoryStore(deps.files.memory, () => deps.settings().memory);
    this.routines = new RoutineStore(deps.files.routines);
    this.history = new HeyZubyHistory(deps.files.history, { now: this.now });
  }

  /** The session's hooks. */
  hooks(): Hooks {
    return {
      lead: (req) => {
        if (req.origin !== 'voice' && req.origin !== 'typed') return undefined;
        const routine = this.routines.match(req.text);
        if (!routine) return undefined;
        const replay = replayLead(routine);
        return (io) => { this.history.replayed(io.runId, routine.name); return replay(io); };
      },
      context: (c) => [...this.memory.context(c.mode, this.now()), ...notesContext(this.deps.settings().appNotes, c.app)],
      onLine: (e) => this.history.line(e),
      onRun: (e) => {
        const record = this.history.ended(e);
        this.memory.ended({ request: e.request.text, origin: e.request.origin, mode: e.mode, status: e.result.status, ...(e.result.answer ?? e.result.message ? { summary: e.result.answer ?? e.result.message } : {}), at: e.endedAt });
        const waiting = this.waiters.get(e.runId);
        this.waiters.delete(e.runId);
        for (const w of waiting ?? []) w(record);
      },
    };
  }

  /** Resolves with the run's record once it ends; undefined when `ms` pass first or `signal` aborts. */
  ended(runId: string, ms: number, signal?: AbortSignal): Promise<HeyZubyRunRecord | undefined> {
    const have = this.history.get(runId);
    if (have) return Promise.resolve(have);
    return new Promise((resolve) => {
      const set = this.waiters.get(runId) ?? new Set();
      const done = (r: HeyZubyRunRecord | undefined): void => { clearTimeout(timer); signal?.removeEventListener('abort', abort); set.delete(done); resolve(r); };
      const abort = (): void => done(undefined);
      const timer = setTimeout(abort, ms);
      signal?.addEventListener('abort', abort, { once: true });
      set.add(done);
      this.waiters.set(runId, set);
    });
  }

  /** Save a run as a routine, by name: only one the history marked saveable. */
  saveRoutine(runId: string, name: string): HeyZubyRoutine {
    const run = this.history.get(runId);
    if (!run?.routine?.length) throw new RpcError('invalid_params', "This run can't be saved as a routine.");
    try { return this.routines.save(name, run.request.text, run.routine, run.app, this.now()); } catch (e) { throw new RpcError('invalid_params', e instanceof Error ? e.message : String(e)); }
  }
}

const records = new WeakMap<CoreCtx, HeyZubyRecords>();
const outsides = new WeakMap<CoreCtx, HeyZubyOutside>();

const file = <T>(ctx: CoreCtx, name: string, empty: () => T, read: (raw: unknown) => T) => new JsonFile<T>(join(ctx.paths.dataDir, name), empty, 300, ctx.log, read, 0o600);

/** This app's records (one per core, made the first time they're asked for). */
export function heyZubyRecordsFor(ctx: CoreCtx): HeyZubyRecords {
  let r = records.get(ctx);
  if (!r) {
    r = new HeyZubyRecords({
      files: {
        memory: file(ctx, 'hey-zuby-memory.json', emptyMemory, readMemory),
        routines: file(ctx, 'hey-zuby-routines.json', () => [], readRoutines),
        history: file(ctx, 'hey-zuby-history.json', () => [], readHistory),
      },
      settings: () => ctx.s.settings.get().heyZuby ?? HEY_ZUBY_SETTINGS_DEFAULTS,
    });
    records.set(ctx, r);
  }
  return r;
}

export interface OutsideParts {
  createParser: CreateLineParser;
  elements: ElementStore;
  models(planner?: HeyZubyModelPick): ModelResolver;
  local(pick: HeyZubyModelPick): Promise<boolean>;
}

/** The running session, or the reason there isn't one. */
export function liveSession(ctx: CoreCtx): HeyZubySession {
  const h = ctx.s.settings.get().heyZuby ?? HEY_ZUBY_SETTINGS_DEFAULTS;
  if (!heyZubyOn(h)) throw new RpcError('unavailable', 'Hey Zuby is off');
  if (!ctx.s.heyZuby) throw new RpcError('unavailable', "Hey Zuby isn't running on this computer");
  return ctx.s.heyZuby;
}

/** The outside agents' side, once its parts exist (index.ts makes it again with each session). */
export function heyZubyOutsideFor(ctx: CoreCtx, rec?: HeyZubyRecords, parts?: OutsideParts): HeyZubyOutside | undefined {
  if (rec && parts) {
    outsides.set(ctx, new HeyZubyOutside({
      session: () => liveSession(ctx),
      platform: process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux',
      createParser: parts.createParser,
      elements: parts.elements,
      record: (id) => rec.history.get(id),
      ended: (id, ms, signal) => rec.ended(id, ms, signal),
      models: parts.models,
      picked: () => (ctx.s.settings.get().heyZuby ?? HEY_ZUBY_SETTINGS_DEFAULTS).planner,
      local: parts.local,
    }));
  }
  return outsides.get(ctx);
}
