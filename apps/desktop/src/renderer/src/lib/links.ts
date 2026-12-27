/** Where Zuby Agent lives outside the app: shared by Settings › About's links and onboarding. */
import { siteUrl } from '@appubot/protocol';

/** the site's terms and privacy policy (setup's welcome links them) */
export const TERMS_URL = siteUrl('/terms');
export const PRIVACY_URL = siteUrl('/privacy');

/** the phone apps themselves (the same links as the website's): drawn as codes by `PhoneAppCodes`. The App Store link names no country, so it opens each person's own store. */
export const IOS_APP_URL = 'https://apps.apple.com/app/id6829390070';
export const ANDROID_APP_URL = 'https://play.google.com/store/apps/details?id=com.appubot.app';
/** the site's phone downloads: opened on a phone, it offers that phone's store (the account menu's code) */
export const PHONE_DOWNLOAD_URL = siteUrl('/download#phone');

/** Zuby Agent's Telegram group for people using it ('' hides its row in Settings › About) */
export const TELEGRAM_GROUP_URL = 'https://t.me/appubotcom';
export const TELEGRAM_GROUP_HANDLE = '@appubotcom';
