// Settings › Hey Zuby: on or off, the mode the next run starts in (Drive only once allowed) and how readily Drive
// pauses for the person, the Planner and Fast checks models (chat's model picker, "Automatic" when none is picked),
// the hold-to-talk and open shortcuts, the confirm pill and its countdown, what the model may see and keep, and the
// companies the screen has gone to. Turning it on opens its first run (HeyZubySetup.tsx) until that is done. This
// Mac's own settings (`settings.heyZuby`); the page shows only once Hey Zuby is on, or in the browser preview with
// `?heyZuby=on`.
import { useCallback, useEffect, useState } from 'react';
import { HEY_ZUBY_LIMITS, heyZubyAvailable, heyZubyPickSupport, type HeyZubyMode, type HeyZubyModelPick, type HeyZubySettings, type HeyZubyTolerance } from '@zuby/protocol';
import { Button, Select, SettingsSegmented, Switch, TitleTag } from '../../../components/ui';
import { MAC_WINDOW, PLATFORM } from '../../../lib/platform';
import { native } from '../../../lib/native';
import { useT } from '../../../lib/i18n';
import { getState, macSettingsOf, ui, useStore } from '../../../lib/store';
import { updateMacSettings } from '../../../lib/thisMac';
import { ModelPicker } from '../../providers/ModelPicker';
import { refreshComputerStatus } from '../../computer/PermissionRows';
import { shortcutLabel } from '../../floating/shortcut';
import { PERMISSIONS_TITLE, settingAnchorId } from '../nav';
import { HeyZubySetup, heyZubyTried, useHeyZubyPermissionsMissing } from './HeyZubySetup';
import { KeptGroup, NotesGroup, PrivateAppRow, useOpenApps } from './HeyZubyKept';
import { call } from '../../../lib/actions';
import { SectionLoading, SettingRow, SettingsGroup } from './shared';

type Keys = Awaited<ReturnType<ReturnType<typeof native>['heyZubyKeys']>>;

const forced = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('heyZuby') === 'on';

/**
 * The page shows on a Mac (Hey Zuby itself is off by default, in beta), while it is on, and in the browser preview with
 * `?heyZuby=on`; never while Hey Zuby is out of the product (`HEY_ZUBY_AVAILABLE`).
 */
export function useHeyZubyShown(): boolean {
  const on = useStore((s) => !!macSettingsOf(s)?.heyZuby?.enabled);
  return heyZubyAvailable() && (MAC_WINDOW || on || forced());
}

function update(patch: Partial<HeyZubySettings>): void {
  const now = macSettingsOf(getState())?.heyZuby;
  if (now) void updateMacSettings({ heyZuby: { ...now, ...patch } });
}

const MODES: HeyZubyMode[] = ['background', 'drive', 'guide', 'dry-run'];
const MODE_LABEL = { background: 'heyZuby.mode.background', drive: 'heyZuby.mode.drive', guide: 'heyZuby.mode.guide', 'dry-run': 'heyZuby.mode.dryRun' } as const;
const TOLERANCES: HeyZubyTolerance[] = ['sensitive', 'standard', 'assistive'];
const TOLERANCE_LABEL = { sensitive: 'heyZuby.settings.tolerance.sensitive', standard: 'heyZuby.settings.tolerance.standard', assistive: 'heyZuby.settings.tolerance.assistive' } as const;
const COUNTDOWNS = Array.from({ length: HEY_ZUBY_LIMITS.countdownMaxS - HEY_ZUBY_LIMITS.countdownMinS + 1 }, (_, i) => HEY_ZUBY_LIMITS.countdownMinS + i);
const CONTROL = 'w-full @min-[400px]:w-auto';

/**
 * A model row: chat's picker, its "Automatic" row while none is picked. `levels`: false keeps no level (Fast checks run
 * without thinking). `use`: what the model is for; a model with no fast path for it is greyed out, a slow planner tagged.
 */
function ModelRow({ title, pick, levels, use, onPick }: { title: string; pick: HeyZubyModelPick | undefined; levels: boolean; use: 'planner' | 'fastCheck'; onPick: (p: HeyZubyModelPick | undefined) => void }) {
  const t = useT();
  const fallback = useStore((s) => s.settings?.defaultProviderId ?? 'claude-code');
  const rowNote = useCallback((providerId: string, modelId: string) => {
    const support = heyZubyPickSupport(providerId, modelId);
    if (use === 'fastCheck') return support.fastCheck ? undefined : { off: t('heyZuby.settings.unsupported') };
    return support.planner === 'none' ? { off: t('heyZuby.settings.unsupported') } : support.planner === 'slow' ? { tag: t('heyZuby.settings.slow') } : undefined;
  }, [use, t]);
  return (
    <SettingRow title={title} controlClassName={CONTROL}>
      <ModelPicker
        context="defaults"
        label={title}
        className="w-full sm:w-auto sm:max-w-[24rem]"
        align="end"
        providerId={pick?.providerId ?? fallback}
        modelId={pick?.modelId ?? ''}
        effort={levels ? pick?.effort ?? '' : ''}
        efforts={pick && levels ? undefined : []}
        unset={{ label: t('prefs.voice.automatic'), on: !pick, onReset: () => onPick(undefined) }}
        rowNote={rowNote}
        onChange={(n) => {
          const providerId = n.providerId ?? pick?.providerId ?? fallback;
          const moved = providerId !== pick?.providerId;
          const modelId = n.modelId !== undefined ? n.modelId : moved ? '' : pick?.modelId ?? '';
          const effort = levels ? (n.effort !== undefined ? n.effort : moved ? '' : pick?.effort ?? '') : '';
          onPick({ providerId, ...(modelId ? { modelId } : {}), ...(effort ? { effort } : {}) });
        }}
      />
    </SettingRow>
  );
}

/** The shortcuts as main applies them, asked again once a change has landed (it registers the open one as it does). */
function useHeyZubyKeys(h: HeyZubySettings | undefined): Keys {
  const [keys, setKeys] = useState<Keys>(null);
  const ptt = useStore((s) => macSettingsOf(s)?.floating);
  const key = `${h?.enabled}:${h?.talkShortcut}:${h?.openShortcut}:${ptt?.talk}:${ptt?.talkShortcut}`;
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => { void native().heyZubyKeys().then((k) => { if (live) setKeys(k); }).catch(() => undefined); }, 150);
    return () => { live = false; clearTimeout(timer); };
  }, [key]);
  return keys;
}

function ShortcutsGroup({ h, keys }: { h: HeyZubySettings; keys: Keys }) {
  const t = useT();
  if (!keys?.choices.length) return null;
  const free = keys.choices.filter((c) => c !== keys.pushToTalk);
  const label = (c: string) => shortcutLabel(c, PLATFORM, t('general.onScreen.space'));
  // picking the other's shortcut swaps the two
  const pick = (which: 'talk' | 'open', c: string) => {
    const other = which === 'talk' ? keys.open : keys.talk;
    const swap = c === other ? { [which === 'talk' ? 'openShortcut' : 'talkShortcut']: (which === 'talk' ? keys.talk : keys.open) ?? '' } : {};
    update({ [which === 'talk' ? 'talkShortcut' : 'openShortcut']: c, ...swap });
  };
  const row = (which: 'talk' | 'open', title: string, now: string | null, taken: boolean) => (
    <SettingRow title={title} description={taken ? <span className="text-warning">{t('general.onScreen.taken')}</span> : undefined}>
      <Select fit aria-label={title} value={now ?? ''} disabled={!h.enabled} onChange={(e) => pick(which, e.target.value)}>
        {free.map((c) => <option key={c} value={c}>{label(c)}</option>)}
      </Select>
    </SettingRow>
  );
  return (
    <SettingsGroup title={t('heyZuby.settings.shortcuts')}>
      {row('talk', t('heyZuby.settings.talkKey'), keys.talk, false)}
      {row('open', t('heyZuby.settings.openKey'), keys.open, h.enabled && !!keys.open && !keys.openRegistered)}
    </SettingsGroup>
  );
}

export function HeyZubySection() {
  const t = useT();
  const h = useStore((s) => macSettingsOf(s)?.heyZuby);
  const keys = useHeyZubyKeys(h);
  const missing = useHeyZubyPermissionsMissing();
  const [setup, setSetup] = useState(false);
  const apps = useOpenApps(!!h?.enabled);
  useEffect(() => { void refreshComputerStatus(); }, []);
  if (!h) return <SectionLoading />;
  const off = !h.enabled;
  const modes = MODES.filter((m) => m !== 'drive' || h.driveAllowed);

  return (
    <div className="space-y-6">
      <SettingsGroup>
        <SettingRow title={<span className="inline-flex items-center gap-2">{t('settings.page.heyZuby')}<TitleTag title="Beta" /></span>}>
          <Switch
            label={t('settings.page.heyZuby')}
            checked={h.enabled}
            onChange={(enabled) => { update({ enabled }); if (enabled && (missing || !heyZubyTried())) setSetup(true); }}
          />
        </SettingRow>
        <SettingRow title={t('heyZuby.mode')} controlClassName={CONTROL}>
          <SettingsSegmented
            label={t('heyZuby.mode')}
            options={modes.map((m) => ({ value: m, label: t(MODE_LABEL[m]) }))}
            value={modes.includes(h.mode) ? h.mode : 'background'}
            onChange={(mode) => update({ mode })}
          />
        </SettingRow>
        <SettingRow title={t('heyZuby.settings.allowDrive')}>
          <Switch
            label={t('heyZuby.settings.allowDrive')}
            checked={h.driveAllowed}
            disabled={off}
            onChange={(driveAllowed) => update({ driveAllowed, ...(!driveAllowed && h.mode === 'drive' ? { mode: 'background' as const } : {}) })}
          />
        </SettingRow>
        {h.driveAllowed ? (
          <SettingRow title={t('heyZuby.settings.tolerance')} controlClassName={CONTROL}>
            <SettingsSegmented
              label={t('heyZuby.settings.tolerance')}
              options={TOLERANCES.map((v) => ({ value: v, label: t(TOLERANCE_LABEL[v]) }))}
              value={h.tolerance}
              onChange={(tolerance) => update({ tolerance })}
            />
          </SettingRow>
        ) : null}
        <SettingRow title={t('heyZuby.settings.speak')}>
          <Switch label={t('heyZuby.settings.speak')} checked={h.speak} disabled={off} onChange={(speak) => update({ speak })} />
        </SettingRow>
        <PrivateAppRow h={h} apps={apps} update={update} />
      </SettingsGroup>

      {missing ? (
        <SettingsGroup>
          <SettingRow title={t('prefs.computer.permissionsNeeded')}>
            <Button size="sm" variant="secondary" onClick={() => ui.openSettings('permissions', settingAnchorId(PERMISSIONS_TITLE))}>{t('prefs.computer.openPermissions')}</Button>
          </SettingRow>
        </SettingsGroup>
      ) : null}

      <SettingsGroup title={t('heyZuby.settings.models')}>
        <ModelRow title={t('heyZuby.settings.planner')} pick={h.planner} levels use="planner" onPick={(planner) => update({ planner })} />
        <ModelRow title={t('heyZuby.settings.fastCheck')} pick={h.fastCheck} levels={false} use="fastCheck" onPick={(fastCheck) => update({ fastCheck })} />
      </SettingsGroup>

      <ShortcutsGroup h={h} keys={keys} />

      <SettingsGroup title={t('heyZuby.settings.privacy')}>
        <SettingRow title={t('heyZuby.settings.confirm')}>
          {h.confirmations ? (
            <Select fit aria-label={t('heyZuby.settings.countdown')} value={h.countdownS} disabled={off} onChange={(e) => update({ countdownS: Number(e.target.value) })}>
              {COUNTDOWNS.map((n) => <option key={n} value={n}>{t('heyZuby.settings.seconds', { n })}</option>)}
            </Select>
          ) : null}
          <Switch label={t('heyZuby.settings.confirm')} checked={h.confirmations} disabled={off} onChange={(confirmations) => update({ confirmations })} />
        </SettingRow>
        <SettingRow title={t('heyZuby.settings.seezuby')}>
          <Switch label={t('heyZuby.settings.seezuby')} checked={h.seezuby} disabled={off} onChange={(seezuby) => update({ seezuby })} />
        </SettingRow>
        <SettingRow title={t('heyZuby.settings.memory')}>
          {h.memory ? <Button size="sm" variant="secondary" disabled={off} onClick={() => void call('heyZuby.memoryClear', {})}>{t('heyZuby.settings.clear')}</Button> : null}
          <Switch label={t('heyZuby.settings.memory')} checked={h.memory} disabled={off} onChange={(memory) => update({ memory })} />
        </SettingRow>
      </SettingsGroup>

      <NotesGroup h={h} apps={apps} update={update} />

      <KeptGroup h={h} />

      {h.consent.length ? (
        <SettingsGroup title={t('heyZuby.settings.screenTo')}>
          {h.consent.map((c) => (
            <SettingRow key={c.company} title={c.company}>
              <Button size="sm" variant="secondary" onClick={() => update({ consent: h.consent.filter((o) => o.company !== c.company) })}>{t('heyZuby.settings.forget')}</Button>
            </SettingRow>
          ))}
        </SettingsGroup>
      ) : null}

      <HeyZubySetup open={setup} talkKey={keys?.talk ?? null} onClose={() => setSetup(false)} />
    </div>
  );
}
