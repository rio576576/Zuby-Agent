/**
 * Fast checks on Zuby Agent AI: the cloud's fast lane (`../cloudLane.ts`, `POST /v1/ai/heyZuby/check`), which asks Haiku
 * with thinking off and answers with the strict reader's answers. At most two pictures go with a check.
 */
import type { HeyZubyCheckRequest } from '@zuby/protocol';
import type { CloudLane } from '../cloudLane';
import { decisionText } from '../decider';
import type { Decider } from '../contracts';

export function cloudDecider(lane: Pick<CloudLane, 'check'>, model?: string): Decider {
  return {
    name: 'cloud',
    async decide(questions, input, signal) {
      const request: HeyZubyCheckRequest = { ...(model ? { model } : {}), questions: [...questions], text: decisionText(input), images: [...(input.images ?? [])].slice(0, 2) };
      return (await lane.check(request, signal)).answers;
    },
  };
}
