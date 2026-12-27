/**
 * Settings › Hey Zuby's parts about apps and what Hey Zuby keeps: Private mode's one app, notes per app, the history and
 * saved routines. The apps come from `heyZuby.apps` (the apps open now with a window).
 */
import { useCallback, useEffect, useState } from 'react';
import { HEY_ZUBY_LIMITS, type HeyZubyAppNotes, type HeyZubyRoutine, type HeyZubySettings } from '@zuby/protocol';
import { Button, Dialog, Input, Select } from '../../../components/ui';
import { call } from '../../../lib/actions';
import { rpc } from '../../../lib/gateway';
import { useT } from '../../../lib/i18n';
import { HeyZubyHistory } from '../../heyZuby/History';
import { SettingRow, SettingsGroup } from './shared';

type App = { name: string; bundleId?: string; path?: string };

/** what Settings saves for an app: its bundle id, else its path */
const appId = (a: App): string => a.bundleId ?? a.path ?? a.name;

/** A saved app's name: its own name, else its path's last part, else its bundle id's last part. */
export function savedAppName(id: string, name?: string): string {
  if (name?.trim()) return name.trim();
  if (id.includes('/')) return (id.replace(/\/+$/, '').split('/').pop() ?? id).replace(/\.app$/i, '');
  return id.split('.').pop() || id;
}

/** The apps open now (none off the Mac, or while Hey Zuby isn't running). */
export function useOpenApps(on: boolean): App[] {
  const [apps, setApps] = useState<App[]>([]);
  useEffect(() => {
    if (!on) return;
    let live = true;
    void rpc('heyZuby.apps', {}).then((r) => { if (live) setApps(r.apps); }).catch(() => undefined);
    return () => { live = false; };
  }, [on]);
  return apps;
}

export function PrivateAppRow({ h, apps, update }: { h: HeyZubySettings; apps: App[]; update: (p: Partial<HeyZubySettings>) => void }) {
  const t = useT();
  const saved = h.privateApp;
  const listed = saved && !apps.some((a) => appId(a) === saved) ? [{ name: savedAppName(saved), bundleId: saved }, ...apps] : apps;
  return (
    <SettingRow title={t('heyZuby.settings.privateApp')}>
      <Select fit aria-label={t('heyZuby.settings.privateApp')} value={saved ?? ''} disabled={!h.enabled} onChange={(e) => update({ privateApp: e.target.value || undefined })}>
        <option value="">{t('heyZuby.settings.off')}</option>
        {listed.map((a) => <option key={appId(a)} value={appId(a)}>{a.name}</option>)}
      </Select>
    </SettingRow>
  );
}

/** One app's notes, edited in a dialog: up to five lines of up to 200 characters. */
function NotesDialog({ entry, onSave, onRemove, onClose }: { entry: HeyZubyAppNotes; onSave: (notes: string[]) => void; onRemove: () => void; onClose: () => void }) {
  const t = useT();
  const [notes, setNotes] = useState(() => Array.from({ length: HEY_ZUBY_LIMITS.notesPerApp }, (_, i) => entry.notes[i] ?? ''));
  const save = () => onSave(notes.map((n) => n.replace(/\s+/g, ' ').trim()).filter(Boolean));
  return (
    <Dialog
      open onClose={onClose} size="sm" title={t('heyZuby.notes.title', { app: savedAppName(entry.app, entry.name) })}
      footer={(
        <>
          <Button variant="ghost" className="me-auto text-danger" onClick={onRemove}>{t('heyZuby.notes.remove')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" onClick={save}>{t('prefs.common.save')}</Button>
        </>
      )}
    >
      <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {notes.map((n, i) => (
          <Input
            key={i} value={n} maxLength={HEY_ZUBY_LIMITS.noteChars} autoFocus={i === 0} aria-label={t('heyZuby.notes.placeholder')}
            placeholder={i === 0 ? t('heyZuby.notes.placeholder') : undefined}
            onChange={(e) => setNotes((all) => all.map((x, j) => (j === i ? e.target.value : x)))}
          />
        ))}
        <button type="submit" className="hidden" />
      </form>
    </Dialog>
  );
}

export function NotesGroup({ h, apps, update }: { h: HeyZubySettings; apps: App[]; update: (p: Partial<HeyZubySettings>) => void }) {
  const t = useT();
  const [editing, setEditing] = useState<string | null>(null);
  const list = h.appNotes;
  const set = (next: HeyZubyAppNotes[]) => update({ appNotes: next.slice(0, HEY_ZUBY_LIMITS.noteApps) });
  const addable = apps.filter((a) => !list.some((e) => e.app === appId(a)));
  const entry = list.find((e) => e.app === editing);
  return (
    <SettingsGroup title={t('heyZuby.settings.notes')}>
      {list.map((e) => (
        <SettingRow key={e.app} title={savedAppName(e.app, e.name)} description={e.notes.length ? e.notes.join(' · ') : undefined}>
          <Button size="sm" variant="secondary" disabled={!h.enabled} onClick={() => setEditing(e.app)}>{t('heyZuby.settings.edit')}</Button>
        </SettingRow>
      ))}
      {list.length < HEY_ZUBY_LIMITS.noteApps ? (
        <SettingRow title={t('heyZuby.settings.addApp')}>
          <Select
            fit aria-label={t('heyZuby.settings.addApp')} value="" disabled={!h.enabled || !addable.length}
            onChange={(ev) => {
              const a = addable.find((x) => appId(x) === ev.target.value);
              if (!a) return;
              set([...list, { app: appId(a), name: a.name, notes: [] }]);
              setEditing(appId(a));
            }}
          >
            <option value="" disabled>{t('heyZuby.notes.pick')}</option>
            {addable.map((a) => <option key={appId(a)} value={appId(a)}>{a.name}</option>)}
          </Select>
        </SettingRow>
      ) : null}
      {entry ? (
        <NotesDialog
          entry={entry}
          onSave={(notes) => { set(notes.length ? list.map((x) => (x.app === entry.app ? { ...x, notes } : x)) : list.filter((x) => x.app !== entry.app)); setEditing(null); }}
          onRemove={() => { set(list.filter((x) => x.app !== entry.app)); setEditing(null); }}
          onClose={() => { if (!entry.notes.length) set(list.filter((x) => x.app !== entry.app)); setEditing(null); }}
        />
      ) : null}
    </SettingsGroup>
  );
}

/** The history, and saved routines (said as "run <name>"). */
export function KeptGroup({ h }: { h: HeyZubySettings }) {
  const t = useT();
  const [routines, setRoutines] = useState<HeyZubyRoutine[]>([]);
  const [history, setHistory] = useState(false);
  const load = useCallback(() => { void rpc('heyZuby.routines', {}).then((r) => setRoutines(r.routines)).catch(() => undefined); }, []);
  useEffect(load, [load]);
  return (
    <>
      <SettingsGroup>
        <SettingRow title={t('heyZuby.settings.history')}>
          <Button size="sm" variant="secondary" disabled={!h.enabled} onClick={() => setHistory(true)}>{t('heyZuby.settings.open')}</Button>
        </SettingRow>
      </SettingsGroup>
      {routines.length ? (
        <SettingsGroup title={t('heyZuby.settings.routines')}>
          {routines.map((r) => (
            <SettingRow key={r.name} title={r.name} description={r.request}>
              <Button size="sm" variant="secondary" onClick={() => void call('heyZuby.routineDelete', { name: r.name }).then(load)}>{t('common.delete')}</Button>
            </SettingRow>
          ))}
        </SettingsGroup>
      ) : null}
      <HeyZubyHistory open={history} onClose={() => { setHistory(false); load(); }} />
    </>
  );
}
