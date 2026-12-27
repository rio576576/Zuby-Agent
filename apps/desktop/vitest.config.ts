import { defineConfig } from 'vitest/config';
import { TimedSequencer } from './vitest.shards';

export default defineConfig({
  test: {
    environment: 'node',
    // Node's built-in localStorage otherwise shadows happy-dom's storage on Node 25+.
    poolOptions: { forks: { execArgv: Number(process.versions.node.split('.')[0]) >= 25 ? ['--no-experimental-webstorage'] : [] } },
    include: ['src/main/core/**/*.test.ts', 'src/main/electron/**/*.test.ts', 'src/renderer/src/lib/**/*.test.ts', 'src/renderer/src/components/**/*.test.ts', 'src/renderer/src/features/**/*.test.ts', 'src/renderer/src/web/**/*.test.ts'],
    setupFiles: ['src/main/core/testing/waits.ts', 'src/main/core/testing/heyZuby.ts'],
    sequence: { sequencer: TimedSequencer },
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
