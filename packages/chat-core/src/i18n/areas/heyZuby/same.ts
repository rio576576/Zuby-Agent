import type { LocaleCode } from '../../locales';

/**
 * Keys whose text is rightly the English word for word in a language (a name, a loanword the language uses as it is),
 * which the check for English left untranslated would otherwise flag. Keep it short: most strings translate.
 */
export const same: Partial<Record<LocaleCode, string[]>> = {
  es: ['heyZuby.clock.app'],
  fr: ['heyZuby.clock.app', 'heyZuby.settings.routines'],
  de: ['heyZuby.clock.app'],
  it: ['heyZuby.clock.app'],
  'pt-BR': ['heyZuby.clock.app'],
  nl: ['heyZuby.clock.app', 'heyZuby.settings.routines'],
  id: ['heyZuby.clock.app'],
};
