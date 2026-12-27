/** Builds the stdio MCP server spec the ACP agent launches: the Zuby Agent MCP bridge (bridge.mjs). */
import type { McpServerStdio } from '@zuby/agent-runtime';

export interface BridgeOptions {
  bridgePath: string;
  port: number;
  token: string;
  threadId: string;
  botId: string;
  botName: string;
  computerUse: boolean;
  /** the bot may use connected apps (Composio): the bridge offers its apps tools */
  apps?: boolean;
  /** the bot may use some custom connector's tools: the bridge offers them (`ZUBY_CONNECTORS=1`) */
  connectors?: boolean;
  /** one of the user's own computers lends this one its files: the bridge offers the `mac_files_*` tools (`ZUBY_MAC_FILES`: its name) */
  macFiles?: string;
  /** an Zuby Agent Cloud computer: the computer tools name the apps its image has (`ZUBY_CLOUD=1`) */
  cloud?: boolean;
  launcher?: { command: string; env: Record<string, string> };
}

export function defaultBridgeLauncher(): { command: string; env: Record<string, string> } {
  return { command: process.execPath, env: process.versions.electron ? { ELECTRON_RUN_AS_NODE: '1' } : {} };
}

/**
 * The command line Claude Code runs as Zuby Agent's floor hook: the bridge with `--floor-hook` (floorHook.ts). Claude
 * Code runs hooks in a POSIX shell (Git Bash on Windows), so the launcher's env goes in front of the command.
 */
export function floorHookCommand(launcher: { command: string; env: Record<string, string> }, bridgePath: string): string {
  const q = (s: string) => `"${s.replace(/(["\\$`])/g, '\\$1')}"`;
  const env = Object.entries(launcher.env).map(([k, v]) => `${k}=${q(v)} `).join('');
  return `${env}${q(launcher.command)} ${q(bridgePath)} --floor-hook`;
}

export function buildBridgeServer(o: BridgeOptions): McpServerStdio {
  const launcher = o.launcher ?? defaultBridgeLauncher();
  return {
    name: 'zuby',
    command: launcher.command,
    args: [o.bridgePath],
    env: {
      ...launcher.env,
      ZUBY_GATEWAY_URL: `http://127.0.0.1:${o.port}`,
      ZUBY_TOKEN: o.token,
      ZUBY_THREAD_ID: o.threadId,
      ZUBY_BOT_ID: o.botId,
      ZUBY_BOT_NAME: o.botName,
      ZUBY_COMPUTER_USE: o.computerUse ? '1' : '0',
      ZUBY_APPS: o.apps ? '1' : '0',
      ...(o.connectors ? { ZUBY_CONNECTORS: '1' } : {}),
      ...(o.cloud ? { ZUBY_CLOUD: '1' } : {}),
      ...(o.macFiles ? { ZUBY_MAC_FILES: o.macFiles } : {}),
    },
  };
}
