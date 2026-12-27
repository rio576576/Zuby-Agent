// Hey Zuby's first run, opened as it is turned on: the permissions it needs on a Mac (Accessibility and Screen
// Recording for any picture of the screen, so password fields can be found; Input Monitoring for the key that stops a
// run), then a try on the person's own screen: hold the talk key and say "scroll down", an instant command that needs
// no model. The try is kept as done on this computer, so the sheet comes back only while a permission is missing.
import { useEffect, useState } from 'react';
import { Button, Dialog, Icon } from '../../../components/ui';
import { CircleCheck } from '../../../components/ui/icons';
import { IS_MAC, PLATFORM } from '../../../lib/platform';
import { useT } from '../../../lib/i18n';
import { useStore } from '../../../lib/store';
import { PermissionRows, refreshComputerStatus } from '../../computer/PermissionRows';
import { shortcutLabel } from '../../floating/shortcut';
import { useHeyZuby } from '../../floating/heyZuby/useHeyZuby';

const TRIED = 'zuby.heyZuby.tried';

export const heyZubyTried = (): boolean => { try { return localStorage.getItem(TRIED) === '1'; } catch { return false; } };
const markTried = (): void => { try { localStorage.setItem(TRIED, '1'); } catch { /* private storage */ } };

/** What Hey Zuby still needs from macOS: Accessibility, Screen Recording, and Input Monitoring once it is known missing. */
export function useHeyZubyPermissionsMissing(): boolean {
  const p = useStore((s) => s.computer?.permissions);
  return IS_MAC && !!p && (!p.accessibility || !p.screenRecording || p.inputMonitoring === false);
}

type Step = 'permissions' | 'try';

export function HeyZubySetup({ open, talkKey, onClose }: { open: boolean; talkKey: string | null; onClose: () => void }) {
  const t = useT();
  const missing = useHeyZubyPermissionsMissing();
  const [step, setStep] = useState<Step>('try');
  useEffect(() => { if (open) { void refreshComputerStatus(); setStep(missing ? 'permissions' : 'try'); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- the first step is picked as it opens
  const state = useHeyZuby(null);
  const [worked, setWorked] = useState(false);
  // an instant command that ran to the end, after the sheet opened
  useEffect(() => { if (open && step === 'try' && state?.instant && state.result?.status === 'done') setWorked(true); }, [open, step, state]);
  useEffect(() => { if (!open) setWorked(false); }, [open]);

  const done = () => { if (worked) markTried(); onClose(); };
  const keys = talkKey ? shortcutLabel(talkKey, PLATFORM, t('general.onScreen.space')) : null;
  return (
    <Dialog
      open={open}
      onClose={done}
      size="sm"
      title={t('heyZuby.setup.title')}
      footer={step === 'permissions'
        ? <Button variant="primary" data-autofocus disabled={missing} onClick={() => setStep('try')}>{t('onboarding.continue')}</Button>
        : <Button variant={worked ? 'primary' : 'secondary'} data-autofocus onClick={done}>{t('prefs.common.done')}</Button>}
    >
      {step === 'permissions' ? (
        <PermissionRows settings heyZuby className="pt-2 pb-1" />
      ) : (
        <div className="flex flex-col items-center gap-3 px-2 pt-4 pb-3 text-center">
          {worked ? <Icon icon={CircleCheck} size={28} className="text-success" /> : null}
          <p className="text-copy leading-relaxed text-fg-2">
            {worked ? t('heyZuby.setup.worked') : keys ? t('heyZuby.setup.try', { keys }) : t('heyZuby.setup.tryNoKey')}
          </p>
        </div>
      )}
    </Dialog>
  );
}
