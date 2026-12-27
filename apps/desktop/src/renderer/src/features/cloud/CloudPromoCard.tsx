/**
 * The sidebar's cloud card (chat-core `CLOUD_PROMO`, `cloudPromoShows`): above Settings and Connect apps, for people
 * without a cloud computer (`useCloudOfferEligible`), under What's new's card. Its picture is drawn here in the app's
 * own flat look (2026-11-17, the owner's "card and UI don't match at all": the painting that topped it, a twilight
 * river in purples and pinks, had nothing of the app in it): the person's own bots, as the roster draws them, riding a
 * cloud at night (`Scene`: ink tints over the sidebar's tone, the bots the only colour, so it follows the colour scheme
 * and the chosen background; they bob, the stars twinkle, and the bots cheer when the pointer comes onto the card). Under
 * it the roster's type and the offer as a small filled pill. It opens Billing's plan cards ("Try 3 days for
 * $1" while a first plan starts with the trial, "Try free for 3 days" where it is free). It comes back for them (the owner's calls, 2026-11-17): its ✕
 * (under the pointer) puts it away for a day, `CLOUD_PROMO_SNOOZE_MS` (localStorage `appubot.cloudPromoSnoozedUntil`),
 * and a dismissal for good saved by an older version (`appubot.cloudPromoDismissed`) is ignored. Mock:
 * `?cloud=signed-out` (or any state without a plan of one's own).
 */
import { useRef } from 'react';
import { useOffscreenPause } from '../../lib/away';
import type { Bot } from '@appubot/protocol';
import { BotAvatar } from '../../components/ui';
import { useStore } from '../../lib/store';
import './cloudPromo.css';

type Rider = Pick<Bot, 'shape' | 'color' | 'characterId'> & { id: string };
/** who rides before the bots are here (a moment at launch): the app's own orange bot */
const STAND_IN: Rider = { id: 'stand-in', shape: 'circle', color: '#f58a2a' };
/** the stars: % across, px down, px wide, seconds into the twinkle */
const STARS: readonly (readonly [number, number, number, number])[] = [
  [7, 15, 2, 0], [17, 38, 1.5, 1.2], [29, 11, 1.5, 2.1], [42, 6, 2, 0.6], [61, 10, 1.5, 1.7], [72, 30, 2, 2.6], [94, 44, 1.5, 0.9], [80, 9, 1.5, 3.1],
];
/** a cloud: three bumps on a flat base (200 by 64) */
const CLOUD = 'M18 64A22 22 0 0 1 30 24A30 30 0 0 1 84 14A30 30 0 0 1 140 20A31 31 0 0 1 182 64Z';

function Cloud({ className, way }: { className: string; way?: 'back' }) {
  return <svg viewBox="0 0 200 64" data-way={way} className={className}><path d={CLOUD} fill="currentColor" /></svg>;
}

/** Up to three of the person's bots on a cloud, the first one in the middle and a little bigger. */
export function Scene({ cheer }: { cheer: number }) {
  const bots = useStore((s) => s.bots);
  const [lead = STAND_IN, second, third] = bots as readonly Rider[];
  const riders: { bot: Rider; size: number }[] = third && second
    ? [{ bot: second, size: 38 }, { bot: lead, size: 46 }, { bot: third, size: 38 }]
    : second ? [{ bot: lead, size: 48 }, { bot: second, size: 40 }] : [{ bot: lead, size: 52 }];
  const sky = useRef<HTMLSpanElement>(null);
  useOffscreenPause(sky);
  return (
    // the scene fades into the card at its foot, so the cloud never ends on a hard line
    <span ref={sky} aria-hidden className="ab-idle-loop relative block h-[96px] w-full overflow-hidden [mask-image:linear-gradient(to_bottom,#000_58%,transparent)]">
      {STARS.map(([x, y, w, at], i) => (
        <span key={i} className="cp-star absolute rounded-full bg-fg" style={{ left: `${x}%`, top: y, width: w, height: w, animationDelay: `-${at}s` }} />
      ))}
      {/* a crescent moon */}
      <svg viewBox="0 0 24 24" className="absolute top-3 end-[11%] size-[13px] text-[color-mix(in_srgb,var(--ab-fg)_46%,transparent)]">
        <path d="M20.5 14.2A8.7 8.7 0 0 1 9.8 3.5a8.7 8.7 0 1 0 10.7 10.7Z" fill="currentColor" />
      </svg>
      <Cloud className="cp-wisp absolute top-[46px] start-[4%] w-10" />
      <Cloud className="cp-wisp absolute top-[56px] end-[3%] w-8" way="back" />
      {/* the cloud they ride: its back, the bots, then its front over their feet */}
      <span className="absolute bottom-[-9px] left-1/2 block h-[92px] w-[196px] -translate-x-1/2">
        <span className="cp-float absolute inset-0 block">
          <Cloud className="cp-back absolute bottom-0 start-0 w-full" />
          {/* seated in it: the front cloud covers their lower part */}
          <span className="absolute bottom-[29px] left-1/2 flex -translate-x-1/2 items-end -space-x-1.5">
            {riders.map(({ bot, size }) => <BotAvatar key={bot.id} bot={bot} size={size} cheerKey={cheer} />)}
          </span>
          <Cloud className="cp-front absolute bottom-[-7px] left-1/2 w-[152px] -translate-x-1/2" />
        </span>
      </span>
    </span>
  );
}

export function CloudPromoCard() {
  return null;
}
