// What Settings shows on the computer on screen: which pages its nav lists, and which sections its pages hold.
import { IS_WEB } from '../../lib/platform';
import { settingsPageOf, useStore, type SettingsSection } from '../../lib/store';
import { useCloudLink } from '../cloud/cloudClient';
import { useDevicesPage, useNoBackups } from '../devices/devicesPage';
import { useCloudLacks } from '../cloud/useCloudLacks';
import { SHOW_COMPUTER_SETTINGS } from './nav';
import { useHeyZubyShown } from './sections/HeyZuby';

/**
 * Whether a page, or a section of one, shows here: Voice on a cloud computer only once it reads aloud, no Account or
 * Billing without the account service, Team only on a team, Transfer only with an Zuby Agent computer on screen and the
 * API only without, Backups not on a cloud whose bots have no computer of their own, Shortcuts only with a keyboard,
 * Hey Zuby on this computer's own screen. A section shows only where its page does.
 */
export function useSettingsShown(): (id: SettingsSection) => boolean {
  // the cloud computer hears nothing, but one that reads aloud (`VoiceStatus.speaks`) has its voice to pick
  const lacks = useCloudLacks();
  const speaks = useStore((s) => !!s.voice?.speaks);
  const onCloud = useCloudLink((s) => s.computer === 'cloud');
  // Hey Zuby works on this Mac's own screen
  const heyZuby = useHeyZubyShown() && !onCloud && !IS_WEB;
  // a cloud whose bots have no computer of their own: Devices is a page, where one is added for them
  const devicesPage = useDevicesPage();
  const noBackups = useNoBackups();
  return (id) => {
    // a phone or a tablet has no keyboard to set shortcuts for
    if (id === 'keyboard' && IS_WEB && window.matchMedia('(pointer: coarse)').matches) return false;
    const page = settingsPageOf(id);
    if (page === 'computer' && !SHOW_COMPUTER_SETTINGS) return false;
    if (page === 'voice' && lacks.voice && !speaks) return false;
    if (page === 'account' || page === 'billing') return false;
    if (id === 'workDevices') return devicesPage;
    // its page's own rows; what else the section holds is this computer's
    if (id === 'devices') return !devicesPage;
    if (id === 'team') return false;
    if (id === 'transfer') return false;
    if (id === 'api') return !onCloud;
    if (id === 'backups') return !noBackups;
    if (id === 'heyZuby') return heyZuby;
    return true;
  };
}
