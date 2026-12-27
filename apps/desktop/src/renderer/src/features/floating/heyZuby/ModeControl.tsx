// The mode the next run starts in, as a row of segments: Background (the default: acts inside the app, the pointer
// stays the person's), Drive (the real pointer and keyboard; only once Settings allows it), Guide (points and answers,
// never acts) and Dry run (plans and shows, posts nothing). A run's mode never changes once it has started.
import type { HeyZubyMode } from '@zuby/protocol';
import { Icon, cn } from '../../../components/ui';
import { AppWindow, Eye, MousePointer2, PenTool, type IconComponent } from '../../../components/ui/icons';
import { SEGMENT, SEGMENT_TRACK, SegmentChip } from '../../../components/ui/Tabs';
import { t } from '../../../lib/i18n';

const MODES: readonly { mode: HeyZubyMode; icon: IconComponent; key: string }[] = [
  { mode: 'background', icon: AppWindow, key: 'heyZuby.mode.background' },
  { mode: 'drive', icon: MousePointer2, key: 'heyZuby.mode.drive' },
  { mode: 'guide', icon: PenTool, key: 'heyZuby.mode.guide' },
  { mode: 'dry-run', icon: Eye, key: 'heyZuby.mode.dryRun' },
];

export function ModeControl({ mode, driveAllowed, onChange }: { mode: HeyZubyMode; driveAllowed: boolean; onChange: (m: HeyZubyMode) => void }) {
  return (
    <div role="radiogroup" aria-label={t('heyZuby.mode')} className={cn(SEGMENT_TRACK, 'ha-modes')}>
      {MODES.map((m) => {
        const on = m.mode === mode;
        const off = m.mode === 'drive' && !driveAllowed;
        return (
          <button
            key={m.mode}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={off}
            onClick={() => onChange(m.mode)}
            className={cn(SEGMENT, 'h-7 flex-1 px-2.5 text-note', on ? 'text-fg' : 'text-muted hover:text-fg-2', off && 'opacity-40')}
          >
            {on ? <SegmentChip /> : null}
            <span className="relative inline-flex items-center gap-1.5">
              <Icon icon={m.icon} size={13} />
              {t(m.key)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
