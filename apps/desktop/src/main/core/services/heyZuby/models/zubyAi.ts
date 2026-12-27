/**
 * A planner on Zuby Agent AI: the cloud's fast lane (`../cloudLane.ts`), on the plan's credit, no key needed. Haiku by
 * default; Sonnet when picked, marked Slow. The screen goes to Anthropic through our cloud.
 */
import { ZUBY_AI_DEFAULT_MODEL, type HeyZubyPlanRequest, type HeyZubyUsage } from '@zuby/protocol';
import type { CloudLane } from '../cloudLane';
import type { PlannerModel } from '../contracts';
import { claudeApiModel, claudeSlow, modelLabel } from './catalog';

export class ZubyAiPlanner implements PlannerModel {
  readonly id: string;
  readonly label: string;
  readonly company = 'Anthropic';
  readonly space = 'pixels' as const;
  readonly slow: boolean;
  private readonly model: string;

  constructor(private lane: Pick<CloudLane, 'plan' | 'warm' | 'usage'>, model?: string) {
    this.model = model ? claudeApiModel(model) : ZUBY_AI_DEFAULT_MODEL;
    this.id = `zuby-ai:${this.model}`;
    this.label = modelLabel(this.model);
    this.slow = claudeSlow(this.model);
  }

  warm(): Promise<void> { return this.lane.warm(); }
  plan(request: HeyZubyPlanRequest, signal: AbortSignal): AsyncIterable<string> { return this.lane.plan({ ...request, model: this.model }, signal); }
  usage(): HeyZubyUsage | undefined { return this.lane.usage(); }
  close(): void { /* the lane is shared */ }
}
