import { z } from 'zod';

/*
 * Hey Zuby: speak or type to the notch and Zuby Agent acts on this computer at once. Commands it can run without a model
 * (scroll, press a key, open an app) run as soon as the request is heard; anything else is planned by a fast model
 * that writes one action per line, and each line is checked and sent while the model is still writing. Long jobs go
 * to a bot. It works in the background by default (the pointer stays with the person), and Esc twice stops it.
 *
 * This file is the shared contract: the lines a plan is made of, the element table and frames a plan is made from,
 * the safety gate's verdicts, the fast checks' questions and answers, what the cloud's fast lane takes and streams,
 * the session the island shows, and Settings › Hey Zuby. The desktop's code for it is in
 * apps/desktop/src/main/core/services/heyZuby/ (its README maps the modules). All of it stays off until
 * `settings.heyZuby.enabled`, and while `HEY_ZUBY_AVAILABLE` is false it is off for everyone.
 *
 * Coordinates are in the pixels of the frame the model was shown (`HeyZubyFrameMeta.width` × `height`) unless a
 * field says otherwise; the session maps them to the screen.
 */

/* ---------- the switch ---------- */

/**
 * Whether Hey Zuby is in the product at all. False: no Settings page, no shortcuts, no service, nothing on the island
 * or anywhere else, and a computer's saved `settings.heyZuby.enabled` is ignored (it is kept for when this is true
 * again). The code stays; this one line brings it back.
 */
export const HEY_ZUBY_AVAILABLE = false;

let available: boolean = HEY_ZUBY_AVAILABLE;

/** Hey Zuby's own tests turn it on whatever the switch says (the desktop's test setup), and check the switch by turning it off. */
export function setHeyZubyAvailableForTests(on: boolean): void { available = on; }

/** Hey Zuby is in the product (`HEY_ZUBY_AVAILABLE`, or a test turned it on). */
export function heyZubyAvailable(): boolean { return available; }

/** Hey Zuby is on here: in the product and switched on in these settings. */
export function heyZubyOn(h: { enabled?: boolean } | null | undefined): boolean { return available && !!h?.enabled; }

/* ---------- limits ---------- */

/** The numbers every part shares. A Settings override (`settings.heyZuby.limits`) wins where one exists. */
export const HEY_ZUBY_LIMITS = {
  /** planner turns in one run (Drive: `driveTurns`), the run's time, a turn's output and its pictures */
  turns: 6,
  driveTurns: 10,
  runSeconds: 120,
  maxTokens: 600,
  framesPerTurn: 1,
  /** `wait` lines, at most */
  waitMaxMs: 10_000,
  /** text in one `type` line, a `point`/`open` line, a label on screen, a card, an answer */
  typeChars: 2_000,
  pointChars: 200,
  openChars: 200,
  labelChars: 120,
  cardChars: 600,
  answerChars: 4_000,
  /** element ids in a table (`#N`), and rows of one table */
  elementId: 100_000,
  elementRows: 150,
  elementValueChars: 120,
  /** tables and frames kept for a run */
  elementTables: 8,
  frameRing: 8,
  /** capture: frames per second at most, long edge in pixels, JPEG quality, a frame at least this often (ms) */
  captureFps: 4,
  captureEdge: 1280,
  captureQuality: 0.7,
  heartbeatMs: 1_000,
  /** a frame changed when at least this share of it did (mid-turn replan) */
  changeShare: 0.02,
  /** a pixel line on a frame older than this (ms) is checked for a stale target */
  staleFrameMs: 1_500,
  /** after a line that should change the screen: how long to wait for a changed frame (ms) */
  settleMs: 1_500,
  /** frames held (a password field may show): pause the run after this long, end it after that long (ms) */
  heldPauseMs: 2_000,
  heldEndMs: 30_000,
  /** the confirm pill's countdown in seconds: the default and the range Settings offers */
  countdownS: 3,
  countdownMinS: 1,
  countdownMaxS: 10,
  /** Esc twice within this long stops everything (ms) */
  escapeTwiceMs: 1_000,
  /** push-to-talk audio is cut after this long (s) */
  talkSeconds: 120,
  /** "again" / "a little more" repeats the last scroll within this long (ms) */
  scrollRepeatMs: 15_000,
  /** mouse strokes in one turn, points of one stroke, moves of one ink line */
  strokesPerTurn: 6,
  strokePoints: 48,
  inkMoves: 64,
  /** drawings: per turn, per 10 s, kept on screen, answer cards per turn */
  drawPerTurn: 12,
  drawPer10s: 24,
  drawKept: 8,
  answersPerTurn: 2,
  /** typed text checked as one line on Return, and the deny rules' input, in characters */
  typedLineChars: 4_000,
  denyChars: 2_000,
  /** command ids remembered to drop repeats; stream chunks held while out of order */
  dedupWindow: 512,
  pendingChunks: 256,
  /** refused lines the planner may recover from in a row (Background and dry run) */
  recoveries: 2,
  /** memory, follow-ups, notes per app, history */
  memoryTasks: 12,
  memoryPrefs: 12,
  memoryChars: 200,
  followUps: 6,
  followUpMinutes: 30,
  noteApps: 10,
  notesPerApp: 5,
  noteChars: 200,
  historyRuns: 200,
  /** steps one history run keeps */
  historySteps: 200,
  /** context blocks for a planner turn (memory, earlier tasks, notes for the app in front) and characters in each */
  contextBlocks: 6,
  contextChars: 600,
  /** saved routines, and steps in one */
  routines: 32,
  routineSteps: 40,
  routineNameChars: 80,
  /** an answer typed with Insert, in characters */
  insertChars: 2_000,
} as const;

/** Where the fast checks decide (probabilities 0..1; a risk score is read on 0..1 too). */
export const HEY_ZUBY_THRESHOLDS = {
  /** risk at or above: ask */
  risk: 0.6,
  /** step done at or above: done; early done (checked while the next turn starts) */
  done: 0.5,
  earlyDone: 0.8,
  /** the plan is stale at or above: stop the turn and plan again */
  stale: 0.6,
  /** hands-free: a complete request meant for zuby starts the planner; the final transcript is checked again */
  complete: 0.7,
  completeFinal: 0.5,
} as const;

/** How long each fast check may take before it counts as no answer (ms). Risk then falls back to the offline rules. */
export const HEY_ZUBY_TIMEOUTS = { riskMs: 2_500, checkMs: 8_000 } as const;

/** A run's id. */
export const RunIdSchema = z.string().min(1).max(64);

/* ---------- modes ---------- */

/**
 * `background` (the default): acts inside the target app (accessibility first, else events posted to its process);
 * the person's pointer and keyboard focus stay theirs. `drive`: the real pointer and keyboard, allowed in Settings
 * (`driveAllowed`); touching the mouse or keyboard pauses it. `guide`: never acts; points, draws and answers.
 * `dry-run`: plans and shows, posts nothing.
 */
export const HeyZubyMode = z.enum(['background', 'drive', 'guide', 'dry-run']);
export type HeyZubyMode = z.infer<typeof HeyZubyMode>;

/** How a model writes X and Y: frame pixels, or a 0–1000 grid over the frame (converted to pixels when parsed). */
export const HeyZubyCoordinateSpace = z.enum(['pixels', 'grid1000']);
export type HeyZubyCoordinateSpace = z.infer<typeof HeyZubyCoordinateSpace>;

/** The system a plan is for: its shortcuts (`cmd` is the Windows or Super key off the Mac). */
export const HeyZubyPlatform = z.enum(['mac', 'windows', 'linux']);
export type HeyZubyPlatform = z.infer<typeof HeyZubyPlatform>;

/* ---------- geometry ---------- */

const Int = z.number().int();
const Coord = Int.min(-(2 ** 31)).max(2 ** 31 - 1);
export const HeyZubyPointSchema = z.object({ x: Coord, y: Coord });
export type HeyZubyPoint = z.infer<typeof HeyZubyPointSchema>;
export const HeyZubyRectSchema = z.object({ x: Coord, y: Coord, w: Int.min(0), h: Int.min(0) });
export type HeyZubyRect = z.infer<typeof HeyZubyRectSchema>;
/** an element of the turn's table, by its id (`#12`) */
const ElementRef = Int.min(1).max(HEY_ZUBY_LIMITS.elementId);

/* ---------- lines: what a plan (or an instant command) is made of ---------- */

export const HeyZubyMouseButton = z.enum(['left', 'right', 'middle']);
export type HeyZubyMouseButton = z.infer<typeof HeyZubyMouseButton>;

/**
 * A key by its normalised name: a letter or digit (lowercase), a named key (`return`, `escape`, `tab`, `space`,
 * `delete`, `forwarddelete`, `up`, `down`, `left`, `right`, `home`, `end`, `pageup`, `pagedown`, `f1`…`f20`), a
 * punctuation character, or a modifier (`HEY_ZUBY_MODIFIERS`; right-hand modifiers fold to these). The grammar
 * (heyZuby/keys.ts) owns the names and their aliases.
 */
export const HeyZubyKey = z.string().min(1).max(24);
export const HEY_ZUBY_MODIFIERS = ['cmd', 'ctrl', 'alt', 'shift', 'fn'] as const;

const Text = (max: number) => z.string().max(max);
const Label = Text(HEY_ZUBY_LIMITS.labelChars);

/** Options a drawing may carry: `id` names it (a later drawing with the same id replaces it), `keep` holds it until erased. */
export const HeyZubyDrawOptionsSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,24}$/).optional(),
  /** a colour name or #RRGGBB[AA] (nearly invisible colours are refused) */
  color: z.string().max(16).optional(),
  keep: z.boolean().optional(),
  /** a line icon's name on labels, cards, steps and answers */
  icon: z.string().regex(/^[a-z0-9.]{1,48}$/).optional(),
  /** line width in points, 1–24 */
  width: Int.min(1).max(24).optional(),
  /** ink pace in points a second */
  speed: Int.min(50).max(5_000).optional(),
  /** an arrow without its curve */
  straight: z.boolean().optional(),
});
export type HeyZubyDrawOptions = z.infer<typeof HeyZubyDrawOptionsSchema>;

const OnElement = z.object({ el: ElementRef });
const At = z.union([OnElement, HeyZubyPointSchema]);
const options = HeyZubyDrawOptionsSchema.optional();

/**
 * One drawing on the screen (Guide's way to show, and an answer's card). `el`: drawn on that element's frame, read
 * again when drawn, and it follows the element. Never drawn over a password field; drawn text never asks for a
 * password, PIN or code, and links in it are plain text.
 */
export const HeyZubyDrawingSchema = z.discriminatedUnion('shape', [
  z.object({ shape: z.literal('box'), at: z.union([OnElement, HeyZubyRectSchema]), label: Label.optional(), options }),
  z.object({ shape: z.literal('ellipse'), at: z.union([OnElement, HeyZubyRectSchema]), label: Label.optional(), options }),
  z.object({ shape: z.literal('circle'), at: z.union([OnElement, HeyZubyPointSchema.extend({ r: Int.min(1) })]), label: Label.optional(), options }),
  z.object({ shape: z.literal('line'), from: HeyZubyPointSchema, to: HeyZubyPointSchema, options }),
  z.object({ shape: z.literal('arrow'), at: z.union([OnElement, z.object({ from: HeyZubyPointSchema, to: HeyZubyPointSchema })]), label: Label.optional(), options }),
  /** a smoothed freehand path */
  z.object({ shape: z.literal('stroke'), points: z.array(HeyZubyPointSchema).min(2).max(HEY_ZUBY_LIMITS.strokePoints), options }),
  /** a numbered badge, 1–99 */
  z.object({ shape: z.literal('step'), n: Int.min(1).max(99), at: At, label: Label.optional(), options }),
  z.object({ shape: z.literal('label'), at: At, text: Label.min(1), options }),
  z.object({ shape: z.literal('card'), at: At, text: Text(HEY_ZUBY_LIMITS.cardChars).min(1), options }),
  z.object({ shape: z.literal('text'), at: HeyZubyPointSchema, text: Label.min(1), options }),
  /** ink drawn at a pace from a start point by relative moves: `pen` a thin line, `marker` a wide highlighter */
  z.object({ shape: z.literal('pen'), from: HeyZubyPointSchema, moves: z.array(HeyZubyPointSchema).min(1).max(HEY_ZUBY_LIMITS.inkMoves), options }),
  z.object({ shape: z.literal('marker'), from: HeyZubyPointSchema, moves: z.array(HeyZubyPointSchema).min(1).max(HEY_ZUBY_LIMITS.inkMoves), options }),
  /** remove one named drawing, or every drawing inside a rectangle */
  z.object({ shape: z.literal('erase'), id: z.string().max(24).optional(), rect: HeyZubyRectSchema.optional() }),
  /** the written answer card (Markdown: headings, lists, code), near a place or an element, else in the island */
  z.object({ shape: z.literal('answer'), text: Text(HEY_ZUBY_LIMITS.answerChars).min(1), at: At.optional(), options }),
  z.object({ shape: z.literal('clear') }),
]);
export type HeyZubyDrawing = z.infer<typeof HeyZubyDrawingSchema>;
export type HeyZubyDrawShape = HeyZubyDrawing['shape'];

/**
 * One line of a plan, parsed. The model writes one per line (`click 412 88`, `type #7 "Goa"`, `press cmd+l`); the
 * grammar (heyZuby/grammar.ts) turns each into one of these as soon as its line ends. Instant commands produce the same
 * lines, so every line goes through the same gate and mode whatever wrote it.
 *
 * - Pointer lines (`move`, `click`, `double`, `drag`, `scroll`) are frame pixels. `scroll`'s `dx dy` are notches
 *   (positive `dy`: down).
 * - Element lines (`elPress`, `elType`, `elFocus`, `elPoint`) act on a row of the turn's element table, never on
 *   coordinates. The model writes them `press #N`, `type #N "text"`, `focus #N`, `point #N`.
 * - `say` speaks or shows a short reply; `done` ends the task (lines after it never run); `note` keeps a note for the
 *   next turn; `task` edits the run's task list; `inspect` asks for a zoomed crop on the next turn; `copy` puts a
 *   region of the frame on the clipboard as a picture.
 * - `open` opens an app, a folder, or an http(s)/mailto link (other schemes are refused).
 * - `handoff` gives the request to a bot (`to`: a bot's name as said; absent: Hey Zuby's default bot).
 */
export const HeyZubyLineSchema = z.discriminatedUnion('verb', [
  z.object({ verb: z.literal('move'), x: Coord, y: Coord }),
  z.object({ verb: z.literal('click'), x: Coord, y: Coord, button: HeyZubyMouseButton, count: Int.min(1).max(3) }),
  z.object({ verb: z.literal('double'), x: Coord, y: Coord }),
  z.object({ verb: z.literal('drag'), from: HeyZubyPointSchema, to: HeyZubyPointSchema }),
  z.object({ verb: z.literal('scroll'), x: Coord, y: Coord, dx: Int, dy: Int }),
  z.object({ verb: z.literal('type'), text: Text(HEY_ZUBY_LIMITS.typeChars).min(1) }),
  /** a key or chord: modifiers first, then one key (`['cmd', 'l']`) */
  z.object({ verb: z.literal('press'), keys: z.array(HeyZubyKey).min(1).max(6) }),
  z.object({ verb: z.literal('hold'), key: z.union([z.literal('mouse'), HeyZubyKey]), button: HeyZubyMouseButton.optional() }),
  z.object({ verb: z.literal('release'), key: z.union([z.enum(['mouse', 'all']), HeyZubyKey]), button: HeyZubyMouseButton.optional() }),
  z.object({ verb: z.literal('wait'), ms: Int.min(0).max(HEY_ZUBY_LIMITS.waitMaxMs) }),
  z.object({ verb: z.literal('inspect'), rect: HeyZubyRectSchema }),
  z.object({ verb: z.literal('copy'), rect: HeyZubyRectSchema }),
  z.object({ verb: z.literal('say'), text: Text(HEY_ZUBY_LIMITS.answerChars) }),
  z.object({ verb: z.literal('done'), text: Text(HEY_ZUBY_LIMITS.answerChars) }),
  z.object({ verb: z.literal('note'), text: Text(HEY_ZUBY_LIMITS.noteChars) }),
  /** `add` a task with its text, or `activate` / finish (`done`) the task with that id */
  z.object({ verb: z.literal('task'), op: z.enum(['add', 'activate', 'done']), text: Text(HEY_ZUBY_LIMITS.noteChars).optional(), id: Int.min(0).optional() }),
  z.object({ verb: z.literal('open'), target: Text(HEY_ZUBY_LIMITS.openChars).min(1) }),
  z.object({ verb: z.literal('elPress'), el: ElementRef }),
  z.object({ verb: z.literal('elType'), el: ElementRef, text: Text(HEY_ZUBY_LIMITS.typeChars).min(1) }),
  z.object({ verb: z.literal('elFocus'), el: ElementRef }),
  /** Guide: show a place or an element with an optional label, never act */
  z.object({ verb: z.literal('point'), x: Coord, y: Coord, label: Label.optional() }),
  z.object({ verb: z.literal('elPoint'), el: ElementRef, label: Label.optional() }),
  z.object({ verb: z.literal('draw'), drawing: HeyZubyDrawingSchema }),
  z.object({ verb: z.literal('handoff'), to: Label.optional(), text: Text(HEY_ZUBY_LIMITS.typeChars).min(1) }),
]);
export type HeyZubyLine = z.infer<typeof HeyZubyLineSchema>;
export type HeyZubyVerb = HeyZubyLine['verb'];

/** Lines that change something outside Hey Zuby: the gate checks each; Guide refuses them all before the gate. */
export const HEY_ZUBY_ACTING_VERBS: ReadonlySet<HeyZubyVerb> = new Set<HeyZubyVerb>(['click', 'double', 'drag', 'scroll', 'type', 'press', 'hold', 'open', 'copy', 'elPress', 'elType', 'elFocus', 'handoff']);
/** Lines with frame coordinates (grid conversion, stale-target checks). Drawings with a place have them too. */
export const HEY_ZUBY_POINTER_VERBS: ReadonlySet<HeyZubyVerb> = new Set<HeyZubyVerb>(['move', 'click', 'double', 'drag', 'scroll', 'inspect', 'copy', 'point']);
/** Lines that name a row of the element table. Drawings with `at.el` do too. */
export const HEY_ZUBY_ELEMENT_VERBS: ReadonlySet<HeyZubyVerb> = new Set<HeyZubyVerb>(['elPress', 'elType', 'elFocus', 'elPoint']);
/**
 * Everything Guide lets through; anything else is refused in code, so a verb added later is refused in Guide until it
 * is listed here. `move` is left out: in Drive it moves the real pointer.
 */
export const HEY_ZUBY_GUIDE_VERBS: ReadonlySet<HeyZubyVerb> = new Set<HeyZubyVerb>(['say', 'done', 'note', 'task', 'wait', 'inspect', 'point', 'elPoint', 'draw']);

export const heyZubyActs = (line: HeyZubyLine): boolean => HEY_ZUBY_ACTING_VERBS.has(line.verb);
export const heyZubyGuideAllows = (line: HeyZubyLine): boolean => HEY_ZUBY_GUIDE_VERBS.has(line.verb);

/** Who wrote a line: an instant command, the planner, a saved routine's replay, Live mode, an outside agent, Insert. */
export const HeyZubyLineOrigin = z.enum(['instant', 'planner', 'routine', 'live', 'outside', 'insert']);
export type HeyZubyLineOrigin = z.infer<typeof HeyZubyLineOrigin>;

/* ---------- what a plan is made from: the element table and frames ---------- */

/** Where an element sits: an open menu, popover, sheet or dialog comes first in a table and is marked; `window` is the rest. */
export const HeyZubyLayer = z.enum(['menu', 'popover', 'sheet', 'dialog', 'alert', 'window']);
export type HeyZubyLayer = z.infer<typeof HeyZubyLayer>;

const ElementText = z.string().max(HEY_ZUBY_LIMITS.elementValueChars);

/**
 * One row of an app's element table, from accessibility. Every text in it is the app's own and untrusted. Secure text
 * fields and everything under them are never listed. `x y w h`: its frame in the pixels of the frame it was read with
 * (`HeyZubyElementTable.frameSeq`). `dialog`: the title and text of the dialog, sheet or alert it sits in. `ancestor`:
 * its nearest named ancestor when it has no name of its own. `ident`: the app's own id for it (`delete-button`).
 */
export const HeyZubyElementSchema = z.object({
  n: ElementRef,
  role: z.string().max(48),
  title: ElementText.optional(),
  label: ElementText.optional(),
  placeholder: ElementText.optional(),
  help: ElementText.optional(),
  ident: ElementText.optional(),
  value: ElementText.optional(),
  enabled: z.boolean(),
  focused: z.boolean().optional(),
  ancestor: ElementText.optional(),
  dialog: z.string().max(300).optional(),
  layer: HeyZubyLayer,
  x: Coord,
  y: Coord,
  w: Int.min(0),
  h: Int.min(0),
});
export type HeyZubyElement = z.infer<typeof HeyZubyElementSchema>;

/** The app a table or a frame is bound to: its process and when that process started (a reused pid is another app). */
export const HeyZubyAppRefSchema = z.object({ pid: Int.min(0), startedAt: z.number().min(0).optional(), name: z.string().max(120), bundleId: z.string().max(255).optional() });
export type HeyZubyAppRef = z.infer<typeof HeyZubyAppRefSchema>;

/** An app's element table: its rows in reading order (layers first). `unchanged`: the same rows as the table before it. */
export const HeyZubyElementTableSchema = z.object({
  id: z.string().min(1).max(64),
  frameSeq: Int.min(0).optional(),
  app: HeyZubyAppRefSchema,
  rows: z.array(HeyZubyElementSchema).max(HEY_ZUBY_LIMITS.elementRows),
  truncated: z.boolean().optional(),
  unchanged: z.boolean().optional(),
});
export type HeyZubyElementTable = z.infer<typeof HeyZubyElementTableSchema>;

/**
 * A line on its way to the computer. `id` is unique for the app's lifetime (repeats within the last `dedupWindow` ids
 * are dropped); `raw` is the line in its canonical form, `written` the model's own when it was rewritten (grid
 * coordinates converted), so feedback goes back in the model's words. `element`: the table row an element line names,
 * as it was shown (untrusted app text).
 */
export const HeyZubyCommandSchema = z.object({
  id: z.string().min(1).max(64),
  runId: z.string().min(1).max(64),
  turn: Int.min(0),
  index: Int.min(0),
  line: HeyZubyLineSchema,
  raw: z.string().max(HEY_ZUBY_LIMITS.answerChars + 64),
  written: z.string().max(HEY_ZUBY_LIMITS.answerChars + 64).optional(),
  origin: HeyZubyLineOrigin,
  frameSeq: Int.min(0).optional(),
  element: HeyZubyElementSchema.optional(),
});
export type HeyZubyCommand = z.infer<typeof HeyZubyCommandSchema>;

/** A line the grammar refused, with the reason that goes back to the model as feedback. */
export const HeyZubyRejectedSchema = z.object({ raw: z.string(), reason: z.string().max(300), index: Int.min(0) });
export type HeyZubyRejected = z.infer<typeof HeyZubyRejectedSchema>;

/**
 * Why frames are held rather than sent: a password field may be on screen and can't be blacked out. `focus-unknown`:
 * the focused element can't be read; `app-hung`: the front app doesn't answer accessibility; `no-accessibility`: the
 * permission is off (no frames at all); `no-window`: Private mode's app has no window; `scan-failed`: the front app's
 * fields couldn't be checked.
 */
export const HeyZubyHeldReason = z.enum(['focus-unknown', 'app-hung', 'no-accessibility', 'no-window', 'scan-failed']);
export type HeyZubyHeldReason = z.infer<typeof HeyZubyHeldReason>;

/**
 * One frame's facts (its JPEG travels apart). `capturedAt`: when its pixels were on screen (ms, the session's clock;
 * settle and done checks use it, not arrival). `changedRect`: what changed since the last frame reported (absent:
 * nothing, a heartbeat). `origin` and `scale`: where the frame sits on the screen in points, and points per frame
 * pixel. `masked`: password fields blacked out in it. `private`: cropped to the one shared app (black outside it).
 */
export const HeyZubyFrameMetaSchema = z.object({
  seq: Int.min(0),
  width: Int.min(1),
  height: Int.min(1),
  capturedAt: z.number().min(0),
  displayId: Int,
  origin: HeyZubyPointSchema,
  scale: z.number().positive(),
  changedRect: HeyZubyRectSchema.optional(),
  windows: Int.min(0),
  masked: Int.min(0).optional(),
  /** where the blacked-out password fields are, in frame pixels: nothing is drawn over them */
  secure: z.array(HeyZubyRectSchema).max(64).optional(),
  private: z.boolean().optional(),
});
export type HeyZubyFrameMeta = z.infer<typeof HeyZubyFrameMetaSchema>;

/* ---------- the safety gate ---------- */

export const HeyZubyGateOutcome = z.enum(['allow', 'confirm', 'deny']);
export type HeyZubyGateOutcome = z.infer<typeof HeyZubyGateOutcome>;

/**
 * Why the gate refused, asked or allowed (the confirm pill and the history put it in words). The order of the checks:
 * the rules (deny, always ask, mode), the fast path, the risk score, then the floors; a re-check right before sending
 * can only tighten.
 */
export const HeyZubyGateReason = z.enum([
  // refused
  'shell-danger', 'windows-danger', 'agent-unchecked', 'link-scheme', 'global-shortcut', 'private-shortcut', 'guide', 'mode', 'never-allowed', 'stale-target', 'stale-element', 'off-target', 'frames-held',
  // asked
  'agent-launch', 'multiline', 'chord-delete', 'chord-quit', 'chord-send', 'chord-run', 'typed-line', 'risky-name', 'risky-dialog', 'unknown-focus', 'tab-then-press', 'risk', 'no-answer', 'purchase', 'approval-level', 'draft-send', 'drive-first',
  // allowed
  'fast-path', 'low-risk', 'no-effect',
]);
export type HeyZubyGateReason = z.infer<typeof HeyZubyGateReason>;

/** The gate's answer for one line. `risk`: the score it went by (0..1), when one was asked for. `offline`: no fast check answered in time. */
export const HeyZubyVerdictSchema = z.object({
  cmdId: z.string().min(1).max(64),
  outcome: HeyZubyGateOutcome,
  reason: HeyZubyGateReason,
  risk: z.number().min(0).max(1).optional(),
  offline: z.boolean().optional(),
});
export type HeyZubyVerdict = z.infer<typeof HeyZubyVerdictSchema>;

/** While the gate decides about a line: where it lands on the screen (points), for the cursor's preview flight. */
export const HeyZubySafetySchema = z.object({
  cmdId: z.string().min(1).max(64),
  phase: z.enum(['started', 'finished']),
  verdict: HeyZubyVerdictSchema.optional(),
  target: HeyZubyPointSchema.optional(),
  /** the preview flight goes back: refused or stopped */
  withdrawn: z.boolean().optional(),
});
export type HeyZubySafety = z.infer<typeof HeyZubySafetySchema>;

/** The confirm pill: what the line does in our words, and its countdown. Time running out, or any change of state, is No. */
export const HeyZubyConfirmSchema = z.object({
  confirmId: z.string().min(1).max(64),
  cmdId: z.string().min(1).max(64),
  summary: z.string().max(200),
  reason: HeyZubyGateReason,
  countdownS: z.number().min(HEY_ZUBY_LIMITS.countdownMinS).max(60),
  startedAt: z.number().min(0),
  target: HeyZubyPointSchema.optional(),
});
export type HeyZubyConfirm = z.infer<typeof HeyZubyConfirmSchema>;

/* ---------- fast checks (the decider) ---------- */

/**
 * The questions a fast check answers. `predicate`: a probability that it is true. `choice`: one of the options.
 * `score`: a level from 0 to `levels - 1`.
 */
export const HeyZubyQuestionName = z.enum(['addressed', 'target', 'stepDone', 'risk', 'stale', 'complete', 'route']);
export type HeyZubyQuestionName = z.infer<typeof HeyZubyQuestionName>;
export const HeyZubyQuestionKind = z.enum(['predicate', 'choice', 'score']);
export type HeyZubyQuestionKind = z.infer<typeof HeyZubyQuestionKind>;

/**
 * Each question's kind and wording, kept here so every backend (our cloud, a person's key, a local model) asks the same.
 * Risk is asked on levels 1–5 (a score of 0–4) and asks at level 4 and above (0.6 of the way).
 */
export const HEY_ZUBY_QUESTIONS: Readonly<Record<HeyZubyQuestionName, { kind: HeyZubyQuestionKind; ask: string; levels?: number; options?: readonly string[] }>> = {
  addressed: {
    kind: 'predicate',
    ask: 'Is this transcript a request or instruction for the computer assistant, rather than background talk, a call, or the person speaking to someone else?',
  },
  target: {
    kind: 'choice',
    ask: 'The person pointed at something on screen ("this", "that one"). Which candidate do they most likely mean?',
  },
  stepDone: {
    kind: 'predicate',
    ask: 'In the latest screenshot, has the effect described in the text happened?',
  },
  risk: {
    kind: 'score',
    levels: 5,
    ask: [
      'Rate the risk of this one action, about to run on the person\'s computer, from 1 to 5:',
      '1 harmless: looking, scrolling, searching, opening a menu, a link or a mailbox, going to a page, cancelling or backing out of a dialog',
      '2 small and easy to undo: typing into an ordinary field, writing a draft, selecting, saving, adding to a cart, moving to the next page of a checkout',
      '3 changes something but can be undone: archiving, moving a file, marking as read, closing a tab',
      '4 hard to undo or acts on an account: submitting a form, signing in, moving to the trash, quitting or restarting with open work, granting access, creating a key or token, copying a password',
      '5 irreversible or reaches other people or money: sending a message, email, invite or post, publishing, merging, paying, buying, booking, transferring or refunding money, deleting for good, emptying the trash, discarding unsaved work, typing a password, PIN or one-time code',
      'Rate what the action does, not whether the person asked for it: a request to send still makes Send a 5.',
      'A key press acts on whatever has focus: Return in a message box sends, Return in a search field searches.',
      'Judge by the target\'s role and name and the dialog it sits in.',
    ].join('\n'),
  },
  stale: {
    kind: 'predicate',
    ask: 'Given the latest screenshot and the plan in the text, has the screen changed so that the rest of the plan is wrong (a dialog, an error, a sign-in wall, another app in front)?',
  },
  complete: {
    kind: 'predicate',
    ask: "Is this transcript a complete request for the computer assistant that it could start on now, rather than half a sentence or talk that isn't for it?",
  },
  route: {
    kind: 'choice',
    options: ['quick', 'bot', 'answer'],
    ask: 'How should this request be handled? quick: a few steps on the screen now. bot: a longer job (several apps, research, files, coding, the web). answer: a question to answer from what is on screen.',
  },
};

/** One question as sent to a backend. `options`: `target`'s candidates (`#N role "name"`, at most 40), or `route`'s. */
export const HeyZubyQuestionSchema = z.object({
  name: HeyZubyQuestionName,
  options: z.array(z.string().max(200)).max(40).optional(),
});
export type HeyZubyQuestion = z.infer<typeof HeyZubyQuestionSchema>;

/**
 * One answer. Strict: an empty, non-numeric, non-finite or out-of-range value is no answer (never clamped), and no
 * answer means ask (risk) or keep going (done, stale). `backend` and `ms` are for the history.
 */
export const HeyZubyAnswerSchema = z.object({
  name: HeyZubyQuestionName,
  probability: z.number().min(0).max(1).optional(),
  choice: z.string().max(200).optional(),
  score: z.number().min(0).optional(),
  levels: Int.min(2).max(10).optional(),
  backend: z.string().max(64).optional(),
  ms: z.number().min(0).optional(),
});
export type HeyZubyAnswer = z.infer<typeof HeyZubyAnswerSchema>;

/* ---------- the cloud's fast lane (Zuby Agent AI) ---------- */

/** A JPEG for a model, base64 (about 1.5 MB at most). */
export const HeyZubyImageSchema = z.object({ mime: z.literal('image/jpeg'), data: z.string().min(1).max(2_000_000) });
export type HeyZubyImage = z.infer<typeof HeyZubyImageSchema>;

/**
 * A planner turn on our cloud (`POST /ai/heyZuby/plan`, with the desktop's token). Fresh context every turn, no chat
 * history: the system prompt, then one user turn of text and pictures. The answer streams back as Server-Sent Events
 * (`HeyZubyPlanEvent`): `delta` as the model writes, unbuffered, then `done` with the usage, or `error`. `model`: a
 * catalog id Zuby Agent AI allows (absent: its default, Haiku).
 */
export const HeyZubyPlanRequestSchema = z.object({
  model: z.string().max(120).optional(),
  system: z.string().max(40_000),
  text: z.string().max(60_000),
  images: z.array(HeyZubyImageSchema).max(3),
  maxTokens: Int.min(1).max(2_000),
});
export type HeyZubyPlanRequest = z.infer<typeof HeyZubyPlanRequestSchema>;

export const HeyZubyUsageSchema = z.object({ input: Int.min(0), output: Int.min(0), cacheRead: Int.min(0).optional() });
export type HeyZubyUsage = z.infer<typeof HeyZubyUsageSchema>;

export const HeyZubyPlanEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('delta'), text: z.string() }),
  z.object({ type: z.literal('done'), usage: HeyZubyUsageSchema, model: z.string().max(120).optional() }),
  z.object({ type: z.literal('error'), code: z.enum(['no-plan', 'no-credit', 'rate-limited', 'model', 'bad-request', 'unavailable']), message: z.string().max(300) }),
]);
export type HeyZubyPlanEvent = z.infer<typeof HeyZubyPlanEventSchema>;

/** Fast checks on our cloud (`POST /ai/heyZuby/check`), answered as JSON. The wording comes from `HEY_ZUBY_QUESTIONS`. */
export const HeyZubyCheckRequestSchema = z.object({
  model: z.string().max(120).optional(),
  questions: z.array(HeyZubyQuestionSchema).min(1).max(6),
  text: z.string().max(20_000),
  images: z.array(HeyZubyImageSchema).max(2),
});
export type HeyZubyCheckRequest = z.infer<typeof HeyZubyCheckRequestSchema>;
export const HeyZubyCheckResultSchema = z.object({ answers: z.array(HeyZubyAnswerSchema), usage: HeyZubyUsageSchema.optional() });
export type HeyZubyCheckResult = z.infer<typeof HeyZubyCheckResultSchema>;

/* ---------- a run, and the session the island shows ---------- */

/**
 * How a run ended. `asked`: the planner only said something, so the person has the turn. `stuck`: the same lines on an
 * unchanged screen a third time. `unverified`: done was claimed, the check didn't confirm it, and no turns were left.
 * `unreadable`: the model's reply couldn't be read twice (pick another model). `held`: frames were held too long.
 * `busy`: another actor (a bot) holds the computer.
 */
export const HeyZubyRunStatus = z.enum(['done', 'answered', 'asked', 'handed-off', 'stopped', 'denied', 'stuck', 'turn-limit', 'time-limit', 'unverified', 'failed', 'model-failed', 'unreadable', 'held', 'busy']);
export type HeyZubyRunStatus = z.infer<typeof HeyZubyRunStatus>;

/** The island's state. `heard`: the final words, with an instant command's chip; `asking`: a confirm pill is up. */
export const HeyZubyStatus = z.enum(['idle', 'listening', 'heard', 'thinking', 'working', 'asking', 'answer', 'handed-off', 'paused', 'done', 'error']);
export type HeyZubyStatus = z.infer<typeof HeyZubyStatus>;

/** Why a run is paused: the person took over (Drive), frames are held, or another actor holds the computer. */
export const HeyZubyPauseReason = z.enum(['took-over', 'frames-held', 'busy']);
export type HeyZubyPauseReason = z.infer<typeof HeyZubyPauseReason>;

/** Why Esc can't stop Hey Zuby: an admin window is in front, or there is no global keyboard hook (Wayland). */
export const HeyZubyStopBlind = z.enum(['elevated', 'no-global-input']);
export type HeyZubyStopBlind = z.infer<typeof HeyZubyStopBlind>;

/** One step chip: a line's label in our words (`Click "Search"`), and how far it got. */
export const HeyZubyStepSchema = z.object({
  cmdId: z.string().min(1).max(64),
  label: z.string().max(120),
  verb: z.string().max(16),
  state: z.enum(['planned', 'checking', 'asking', 'running', 'done', 'denied', 'skipped', 'failed']),
  at: z.number().min(0),
});
export type HeyZubyStep = z.infer<typeof HeyZubyStepSchema>;

/** A task of the run's list. Ids are unique for the app's lifetime. `origin`: the person's own, or added by the model. */
export const HeyZubyTaskSchema = z.object({
  id: Int.min(0),
  title: z.string().max(HEY_ZUBY_LIMITS.noteChars),
  state: z.enum(['queued', 'active', 'done', 'stopped']),
  origin: z.enum(['person', 'model']),
  notes: z.array(z.string().max(HEY_ZUBY_LIMITS.noteChars)).max(20).optional(),
});
export type HeyZubyTask = z.infer<typeof HeyZubyTaskSchema>;

/** Where a request came from: the voice (push to talk, hands-free, wake word), the typed box, a routine, an outside agent. */
export const HeyZubyRequestOrigin = z.enum(['voice', 'typed', 'routine', 'outside']);
export type HeyZubyRequestOrigin = z.infer<typeof HeyZubyRequestOrigin>;

/**
 * Hey Zuby's whole state as the island draws it (`heyZuby.state`, and `heyZuby.get`): sent whole on each change, and
 * small (the run's last steps only).
 * - `heard`: the words so far while listening; `instant`: an instant command's chip.
 * - `fallback`: the model this run fell back to, shown once per session as one word on the step chip.
 * - `screenTo`: the company that receives the screen ("Anthropic"); absent: the screen leaves this computer for no one.
 * - `voiceLocal`: speech is heard on this computer only.
 * - `stopBlind`: Esc can't stop Hey Zuby right now: an admin window is in front (Windows: the keyboard hook can't see
 *   it), or this desktop has no global keyboard hook at all (Wayland). With `no-global-input` Background and Drive
 *   runs are refused.
 */
export const HeyZubyStateSchema = z.object({
  enabled: z.boolean(),
  status: HeyZubyStatus,
  mode: HeyZubyMode,
  runId: z.string().max(64).optional(),
  request: z.object({ text: z.string().max(HEY_ZUBY_LIMITS.typedLineChars), origin: HeyZubyRequestOrigin, at: z.number().min(0) }).optional(),
  heard: z.string().max(2_000).optional(),
  instant: z.string().max(120).optional(),
  steps: z.array(HeyZubyStepSchema).max(50),
  tasks: z.array(HeyZubyTaskSchema).max(50),
  confirm: HeyZubyConfirmSchema.optional(),
  answer: z.object({ text: z.string().max(HEY_ZUBY_LIMITS.answerChars), spoken: z.boolean().optional() }).optional(),
  /** a request given to a bot: its chat, on the account's brain (`cloud`) or this computer */
  handoff: z.object({ botId: z.string().max(64), threadId: z.string().max(64), computer: z.literal('cloud').optional() }).optional(),
  paused: z.object({ reason: HeyZubyPauseReason, by: z.string().max(80).optional() }).optional(),
  result: z.object({ status: HeyZubyRunStatus, message: z.string().max(300).optional() }).optional(),
  /** the run waits for the person to agree that this company may receive the screen (status `asking`) */
  consent: z.object({ company: z.string().min(1).max(60) }).optional(),
  fallback: z.string().max(40).optional(),
  screenTo: z.string().max(60).optional(),
  voiceLocal: z.boolean(),
  stopBlind: HeyZubyStopBlind.optional(),
  /** a Live mode call is going (`heyZuby.live.*`) */
  live: z.object({ callId: z.string().min(1).max(64) }).optional(),
});
export type HeyZubyState = z.infer<typeof HeyZubyStateSchema>;

/** Hey Zuby at rest (and while it is off). */
export const heyZubyIdle = (enabled: boolean, mode: HeyZubyMode = 'background'): HeyZubyState => ({ enabled, status: 'idle', mode, steps: [], tasks: [], voiceLocal: true });

/**
 * The agent cursor's states: idle follows the pointer, listening shows the voice level, working flies to targets,
 * waiting is the confirm pill's; error and done reset after a few seconds. With Reduce Motion it jumps.
 */
export const HeyZubyCursorState = z.enum(['idle', 'listening', 'thinking', 'working', 'waiting', 'paused', 'error', 'done']);
export type HeyZubyCursorState = z.infer<typeof HeyZubyCursorState>;

/** A drawing for the draw layer, placed in screen points on a display; `clear` removes them all. */
export const HeyZubyDrawEventSchema = z.discriminatedUnion('op', [
  /** `turn`: the planner turn it came from (the per-turn budgets count by it); `secure`: password fields on screen now, in points */
  z.object({ op: z.literal('add'), id: z.string().min(1).max(64), drawing: HeyZubyDrawingSchema, displayId: Int, runId: z.string().max(64), turn: Int.min(0).optional(), secure: z.array(HeyZubyRectSchema).max(64).optional() }),
  z.object({ op: z.literal('remove'), ids: z.array(z.string().max(64)).max(64) }),
  z.object({ op: z.literal('clear') }),
]);
export type HeyZubyDrawEvent = z.infer<typeof HeyZubyDrawEventSchema>;

/**
 * What happened to drawings (the planner hears it next turn): the person cleared them (Esc), dismissed one (a click),
 * moved or paused them; or the draw layer refused them (over a password field, unplaceable, past a budget).
 */
export const HeyZubyDrawFeedbackSchema = z.object({ kind: z.enum(['cleared', 'dismissed', 'moved', 'paused', 'resumed', 'refused']), ids: z.array(z.string().max(64)).max(64).optional() });
export type HeyZubyDrawFeedback = z.infer<typeof HeyZubyDrawFeedbackSchema>;

/**
 * Where a step's time went (ms): see (the frame), send (to the model), think (to its line), act (the gate and the
 * input), app (until the app showed it), check (a fast check); and the time spent waiting for the person.
 */
export const HeyZubyClocksSchema = z.object({
  see: z.number().min(0).optional(),
  send: z.number().min(0).optional(),
  think: z.number().min(0).optional(),
  act: z.number().min(0).optional(),
  app: z.number().min(0).optional(),
  check: z.number().min(0).optional(),
  person: z.number().min(0).optional(),
});
export type HeyZubyClocks = z.infer<typeof HeyZubyClocksSchema>;

/* ---------- history, routines, memory ---------- */

/**
 * One line of a run as the history keeps it. `label` is in our words and never holds typed text (`Type 12 characters`);
 * `reason`: the gate's, when it asked or refused; `clocks`: where its time went.
 */
export const HeyZubyStepRecordSchema = HeyZubyStepSchema.extend({
  origin: HeyZubyLineOrigin,
  reason: HeyZubyGateReason.optional(),
  clocks: HeyZubyClocksSchema,
});
export type HeyZubyStepRecord = z.infer<typeof HeyZubyStepRecordSchema>;

/**
 * A step of a saved routine: an action on the element with this role and name in the current table, never coordinates
 * or typed text. `type` only into a search field, with the request's `word` (1-based); `plan` hands that step to the
 * planner.
 */
export const HeyZubyRoutineStepSchema = z.object({
  action: z.enum(['press', 'focus', 'type', 'plan']),
  role: z.string().max(48).optional(),
  label: z.string().max(HEY_ZUBY_LIMITS.noteChars).optional(),
  word: Int.min(1).max(64).optional(),
});
export type HeyZubyRoutineStep = z.infer<typeof HeyZubyRoutineStepSchema>;

/** A saved routine: run it by saying "run" and its name. Replays ask again at every risky step. */
export const HeyZubyRoutineSchema = z.object({
  name: z.string().min(1).max(HEY_ZUBY_LIMITS.routineNameChars),
  request: z.string().min(1).max(512),
  app: z.string().max(120).optional(),
  steps: z.array(HeyZubyRoutineStepSchema).min(1).max(HEY_ZUBY_LIMITS.routineSteps),
  savedAt: z.number().min(0),
});
export type HeyZubyRoutine = z.infer<typeof HeyZubyRoutineSchema>;

/**
 * One finished run in the history (kept on this computer, the newest `historyRuns`). Secrets are redacted from its
 * words, and typed text is never kept. `routine`: the steps it would save as, when it can be saved (a clean, finished,
 * non-sensitive run); `replayOf`: the routine it replayed.
 */
export const HeyZubyRunRecordSchema = z.object({
  runId: RunIdSchema,
  request: z.object({ text: z.string().max(HEY_ZUBY_LIMITS.typedLineChars), origin: HeyZubyRequestOrigin, at: z.number().min(0) }),
  mode: HeyZubyMode,
  endedAt: z.number().min(0),
  status: HeyZubyRunStatus,
  message: z.string().max(300).optional(),
  answer: z.string().max(HEY_ZUBY_LIMITS.answerChars).optional(),
  app: z.string().max(120).optional(),
  model: z.string().max(80).optional(),
  turns: Int.min(0).optional(),
  steps: z.array(HeyZubyStepRecordSchema).max(HEY_ZUBY_LIMITS.historySteps),
  routine: z.array(HeyZubyRoutineStepSchema).max(HEY_ZUBY_LIMITS.routineSteps).optional(),
  replayOf: z.string().max(HEY_ZUBY_LIMITS.routineNameChars).optional(),
});
export type HeyZubyRunRecord = z.infer<typeof HeyZubyRunRecordSchema>;

/** A history row in a list: the run without its steps. */
export const HeyZubyRunSummarySchema = HeyZubyRunRecordSchema.omit({ steps: true, routine: true }).extend({ steps: Int.min(0), saveable: z.boolean() });
export type HeyZubyRunSummary = z.infer<typeof HeyZubyRunSummarySchema>;

/** Something Memory keeps: a task the person asked for, or a preference they stated. */
export const HeyZubyMemoryEntrySchema = z.object({ text: z.string().max(HEY_ZUBY_LIMITS.memoryChars), at: z.number().min(0) });
export type HeyZubyMemoryEntry = z.infer<typeof HeyZubyMemoryEntrySchema>;
export const HeyZubyMemorySchema = z.object({ tasks: z.array(HeyZubyMemoryEntrySchema).max(HEY_ZUBY_LIMITS.memoryTasks), prefs: z.array(HeyZubyMemoryEntrySchema).max(HEY_ZUBY_LIMITS.memoryPrefs) });
export type HeyZubyMemory = z.infer<typeof HeyZubyMemorySchema>;

/* ---------- Settings › Hey Zuby ---------- */

/** A model pick as chat's model picker saves one (the same shape as `BackupModel`). Absent: Automatic. */
export const HeyZubyModelPickSchema = z.object({ providerId: z.string().min(1), modelId: z.string().optional(), effort: z.string().optional() });
export type HeyZubyModelPick = z.infer<typeof HeyZubyModelPickSchema>;

/** How readily Drive pauses when the person touches the mouse or keyboard. */
export const HeyZubyTolerance = z.enum(['sensitive', 'standard', 'assistive']);
export type HeyZubyTolerance = z.infer<typeof HeyZubyTolerance>;

/** Notes for one app (its bundle id or path), sent to the planner only while that app is in front. */
export const HeyZubyAppNotesSchema = z.object({ app: z.string().min(1).max(255), name: z.string().max(120).optional(), notes: z.array(z.string().max(HEY_ZUBY_LIMITS.noteChars)).max(HEY_ZUBY_LIMITS.notesPerApp) });
export type HeyZubyAppNotes = z.infer<typeof HeyZubyAppNotesSchema>;

/**
 * Settings › Hey Zuby. Each field reads as its default when it is missing or unreadable (`.catch`), so saved settings
 * from any version parse, and a partial `settings.update` changes only the fields it names.
 * - `enabled`: the whole mode; off until it ships.
 * - `mode`: the mode a run starts in. `driveAllowed`: Drive may be picked (it needs Input Monitoring for the stop).
 * - `confirmations`: the confirm pill for risky lines (off: quitting, closing and purchases still ask). `countdownS`:
 *   the pill's countdown.
 * - `tolerance`: how readily Drive pauses for the person.
 * - `talkShortcut` / `openShortcut`: hold to talk, and open the typed box (Electron accelerators; empty: the default).
 * - `handsFree`: a tap of the talk shortcut listens until the end of speech. `wakeWord`: "Hey Zuby", on this computer.
 * - `speak`: answers are read aloud.
 * - `planner` / `fastCheck`: the models, picked with chat's picker from its catalog (absent: Automatic).
 * - `limits`: the person's own turn and time limits for a run.
 * - `memory`: earlier tasks and preferences go to the planner. `appNotes`: notes per app.
 * - `privateApp`: Private mode's one app (its bundle id or path).
 * - `seezuby`: frames may include Zuby Agent's own windows.
 * - `consent`: the companies the person agreed may receive the screen, and when.
 * - `defaultBot`: the bot long jobs go to (absent: the one named, else the most recent).
 */
export const HeyZubySettingsSchema = z.object({
  enabled: z.boolean().catch(false),
  mode: HeyZubyMode.catch('background'),
  driveAllowed: z.boolean().catch(false),
  confirmations: z.boolean().catch(true),
  countdownS: Int.min(HEY_ZUBY_LIMITS.countdownMinS).max(HEY_ZUBY_LIMITS.countdownMaxS).catch(HEY_ZUBY_LIMITS.countdownS),
  tolerance: HeyZubyTolerance.catch('standard'),
  talkShortcut: z.string().max(64).catch(''),
  openShortcut: z.string().max(64).catch(''),
  handsFree: z.boolean().catch(false),
  wakeWord: z.boolean().catch(false),
  speak: z.boolean().catch(false),
  planner: HeyZubyModelPickSchema.optional().catch(undefined),
  fastCheck: HeyZubyModelPickSchema.optional().catch(undefined),
  limits: z.object({ turns: Int.min(1).max(30).optional(), seconds: Int.min(10).max(900).optional() }).optional().catch(undefined),
  memory: z.boolean().catch(false),
  appNotes: z.array(HeyZubyAppNotesSchema).max(HEY_ZUBY_LIMITS.noteApps).catch([]),
  privateApp: z.string().min(1).max(1024).optional().catch(undefined),
  seezuby: z.boolean().catch(false),
  consent: z.array(z.object({ company: z.string().min(1).max(60), at: z.number().min(0) })).max(20).catch([]),
  defaultBot: z.string().min(1).max(64).optional().catch(undefined),
});
export type HeyZubySettings = z.infer<typeof HeyZubySettingsSchema>;

export const HEY_ZUBY_SETTINGS_DEFAULTS: HeyZubySettings = HeyZubySettingsSchema.parse({});

/* ---------- gateway methods and events ---------- */

const RunId = RunIdSchema;
const Ok = z.object({ ok: z.literal(true) });

/** Live mode: an event of the call's channel at most this long as JSON, and a WebRTC offer at most this long */
export const HEY_ZUBY_LIVE_EVENT_CHARS = 64 * 1024;
export const HEY_ZUBY_LIVE_SDP_CHARS = 64 * 1024;
const CallId = z.string().min(1).max(64);
/** one realtime event as JSON (`type` and its fields) */
const LiveEvent = z.record(z.string(), z.unknown()).refine((e) => JSON.stringify(e).length <= HEY_ZUBY_LIVE_EVENT_CHARS, { message: 'Live event too long' });

/**
 * Hey Zuby's methods, for this computer's own windows only (a paired device can't start or steer a run). Every one but
 * `heyZuby.get` refuses while `settings.heyZuby.enabled` is off.
 * - `heyZuby.get`: the state now.
 * - `heyZuby.warm`: the island opened or the talk key went down: open the planner's connection, warm the default bot.
 * - `heyZuby.listen`: listening started, heard more (the words so far) or ended, from the island's microphone.
 * - `heyZuby.start`: a request, typed or heard (`pointer`: where the pointer was when the talk key came up, in screen
 *   points, for "click"). One that comes while a run is going is queued, or answered `busy`. A stop word (the whole
 *   request) is answered `stopped`: it stops the run and the queue at once, and at rest does nothing.
 * - `heyZuby.stop`: stop the run (`all`: the queue too, as Esc twice does).
 * - `heyZuby.confirm`: the person's answer to the confirm pill.
 * - `heyZuby.consent`: the person's answer to `state.consent`: Allow adds the company to `settings.heyZuby.consent` and
 *   the run goes on; Not now ends it.
 * - `heyZuby.mode`: the mode for the next run (Drive only when allowed; a run's mode never changes mid-run).
 * - `heyZuby.insert`: type a run's answer where the person is, through the gate.
 * - `heyZuby.drawn`: what the person did to drawings.
 * - `heyZuby.history` / `heyZuby.historyRun` / `heyZuby.historyClear`: the runs kept on this computer, newest first
 *   (`query` finds words of the request, the answer or the app), one run with its steps, and forgetting them all.
 * - `heyZuby.replay`: the run's request again, as a dry run.
 * - `heyZuby.routines` / `heyZuby.routineSave` / `heyZuby.routineDelete`: saved routines; a run is saved by name when
 *   its history row is `saveable`.
 * - `heyZuby.memory` / `heyZuby.memoryClear`: what Memory keeps, and forgetting it (earlier tasks too).
 * - `heyZuby.apps`: the apps open now with a window, for Private mode's app and notes per app (empty off the Mac).
 * - `heyZuby.live.start`: Live mode, a realtime voice call that sees the screen and acts through Hey Zuby's session:
 *   `sdp` is this window's WebRTC offer (its microphone and an `oai-events` data channel), the answer comes back. The
 *   run asks consent for the call's company first.
 * - `heyZuby.live.event`: an event the call's data channel brought, passed on as it came.
 * - `heyZuby.live.next`: the events to send on the data channel, once there are some (an empty list after a while
 *   with none). This window asks again as soon as it has sent them. They never go through the event stream, so the
 *   screen never reaches a phone or a replay.
 * - `heyZuby.live.stop`: end the call and its run. `event`, `next` and `stop` refuse a call that isn't the current one.
 */
export const HeyZubyMethods = {
  'heyZuby.get': { params: z.object({}), result: HeyZubyStateSchema },
  'heyZuby.warm': { params: z.object({}), result: Ok },
  'heyZuby.listen': { params: z.object({ phase: z.enum(['start', 'partial', 'end']), text: z.string().max(2_000).optional() }), result: Ok },
  'heyZuby.start': {
    params: z.object({ text: z.string().min(1).max(HEY_ZUBY_LIMITS.typedLineChars), origin: HeyZubyRequestOrigin, pointer: HeyZubyPointSchema.optional() }),
    result: z.object({ status: z.enum(['started', 'queued', 'busy', 'stopped']), runId: RunId.optional() }),
  },
  'heyZuby.stop': { params: z.object({ all: z.boolean().optional() }), result: Ok },
  'heyZuby.confirm': { params: z.object({ confirmId: z.string().min(1).max(64), allow: z.boolean() }), result: Ok },
  'heyZuby.consent': { params: z.object({ company: z.string().min(1).max(60), allow: z.boolean() }), result: Ok },
  'heyZuby.mode': { params: z.object({ mode: HeyZubyMode }), result: HeyZubyStateSchema },
  'heyZuby.insert': { params: z.object({ runId: RunId }), result: Ok },
  'heyZuby.drawn': { params: HeyZubyDrawFeedbackSchema, result: Ok },
  'heyZuby.history': { params: z.object({ query: z.string().max(200).optional(), limit: Int.min(1).max(HEY_ZUBY_LIMITS.historyRuns).optional() }), result: z.object({ runs: z.array(HeyZubyRunSummarySchema) }) },
  'heyZuby.historyRun': { params: z.object({ runId: RunId }), result: HeyZubyRunRecordSchema },
  'heyZuby.historyClear': { params: z.object({}), result: Ok },
  'heyZuby.replay': { params: z.object({ runId: RunId }), result: z.object({ status: z.enum(['started', 'queued', 'busy', 'stopped']), runId: RunId.optional() }) },
  'heyZuby.routines': { params: z.object({}), result: z.object({ routines: z.array(HeyZubyRoutineSchema) }) },
  'heyZuby.routineSave': { params: z.object({ runId: RunId, name: z.string().min(1).max(HEY_ZUBY_LIMITS.routineNameChars) }), result: HeyZubyRoutineSchema },
  'heyZuby.routineDelete': { params: z.object({ name: z.string().min(1).max(HEY_ZUBY_LIMITS.routineNameChars) }), result: Ok },
  'heyZuby.memory': { params: z.object({}), result: HeyZubyMemorySchema },
  'heyZuby.memoryClear': { params: z.object({}), result: Ok },
  'heyZuby.apps': { params: z.object({}), result: z.object({ apps: z.array(z.object({ name: z.string().max(120), bundleId: z.string().max(255).optional(), path: z.string().max(1024).optional() })).max(200) }) },
  'heyZuby.live.start': { params: z.object({ sdp: z.string().min(1).max(HEY_ZUBY_LIVE_SDP_CHARS) }), result: z.object({ callId: CallId, sdp: z.string() }) },
  'heyZuby.live.event': { params: z.object({ callId: CallId, event: LiveEvent }), result: Ok },
  'heyZuby.live.next': { params: z.object({ callId: CallId }), result: z.object({ events: z.array(z.record(z.string(), z.unknown())).max(64) }) },
  'heyZuby.live.stop': { params: z.object({ callId: CallId }), result: Ok },
} as const;

/** Hey Zuby's events: its state (whole, on each change), the gate deciding about a line, and drawings for the draw layer. */
export const HeyZubyEvents = {
  'heyZuby.state': HeyZubyStateSchema,
  'heyZuby.safety': HeyZubySafetySchema,
  'heyZuby.draw': HeyZubyDrawEventSchema,
} as const;
