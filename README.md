<# Zuby Agent

A local-first desktop AI agent workspace. Create and run AI bots directly on your computer with no cloud subscription required.

## Features

- **Local-First Bots** — Run AI agents directly on your Mac, Windows, or Linux machine.
- **Direct API Support** — Connect your own API endpoint and key (OpenAI-compatible, Gemini, OpenRouter, etc.).
- **Multi-Agent Workspace** — Manage multiple assistants, tools, and workflows in one desktop app.
- **No Paywalls or Cloud Gates** — All local features are unlocked out of the box.

## Getting Started (Development)

```bash
git clone [https://github.com/apanimelover55-cmyk/Zuby-Agent.git](https://github.com/apanimelover55-cmyk/Zuby-Agent.git)
pnpm install
pnpm dev1

div align="center">

# Zuby Agent

**A local-first desktop AI agent app with a team of bots that work directly on your own computer.**

Give a bot a job in plain words. It opens your apps, completes tasks, and sends back the result — running locally with all features unlocked and no cloud account required.

<p>
<a href="#features">Features</a> ·
<a href="#direct-api-support">Direct API</a> ·
<a href="#getting-started">Getting Started</a> ·
<a href="#project-structure">Project Structure</a> ·
<a href="#safety-and-privacy">Safety &amp; Privacy</a> ·
<a href="#license">License</a>
</p>

<sub>Local-first · Direct API &amp; ACP agents · All local features unlocked · Apache 2.0</sub>

</div>

## Overview

**Zuby Agent** is a cross-platform desktop application (macOS, Windows, and Linux) where you manage AI bots that live and run on your own machine. No hosted account, subscription, or paywall gate is required to use local features.

Connect directly to your preferred AI model via **Direct API** (OpenAI-compatible endpoints, Google Gemini, OpenRouter, or custom/local servers like Ollama and LM Studio) or use ACP-compatible coding agents you already have installed.

## Features

- **Local computer-use bots:** Bots can click, type, scroll, and interact with real desktop apps while you watch their cursor and take over anytime.
- **Multi-agent workspace:** Create as many bots as you need — each with its own name, look, role, memory, tools, and AI model. Start group chats so bots can collaborate and hand off work to each other.
- **Direct API support:** Built-in **Direct API** dialog in **Settings › Bots › Agents / Model connections** with quick presets for **OpenAI**, **Google Gemini** (OpenAI-compatible endpoint), **OpenRouter**, and **Custom** servers. Configure Base URL, API key, and model name directly — or auto-discover models from `/models`.
- **All local features unlocked:** No sign-in gate, no subscription checks, no locked agents, and no upsells.
- **Learns by watching (Teach mode):** Perform a workflow once while Zuby Agent records it so a bot can repeat it as a reusable skill.
- **Scheduled routines:** Automate recurring jobs such as morning digests, inbox summaries, or weekly reports.
- **Channels &amp; integrations:** Connect bots to Telegram, WhatsApp, Slack, Discord, or iMessage, plus tools and apps you choose to grant per bot.
- **Files, documents &amp; voice:** Send PDFs, spreadsheets, images, and voice notes in; receive structured reports, charts, and files out.
- **Multi-language UI:** Full localization across 20 languages powered by `@appubot/chat-core`.

## Direct API Support

Connect your own API keys directly without any hosted cloud service:

1. Open **Settings › Bots › Agents**.
2. Click **Direct API** (in the Agents header or **Model connections** section).
3. Choose a preset — **OpenAI**, **Gemini**, **OpenRouter**, or **Custom** — or fill in your own **Base URL**, **API Key**, and **Model name**.
4. Optionally click **Fetch models** to discover models from your endpoint's `/models` route, then click **Save connection**.

All Direct API endpoints and keys are stored locally on your machine in `<dataDir>/model-endpoints.json` with restrictive file permissions (`0600`) and are never sent to any hosted account service.

| Preset | Default Base URL | Example Model |
| --- | --- | --- |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o` |
| **Gemini** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `anthropic/claude-sonnet-4` |
| **Custom** | Any OpenAI-compatible URL (e.g. Ollama, LM Studio, vLLM) | Your model ID |

### ACP Agents

Zuby Agent also supports local agents speaking the Agent Client Protocol (ACP):

| Agent | Runs on |
| --- | --- |
| **Claude Code** | Your local Claude CLI / account |
| **Codex** | Your local Codex CLI / account |
| **GitHub Copilot** | Your Copilot account |
| **Cursor** | Your Cursor account |
| **Grok** | Your Grok account |
| **OpenCode** | Local models, Direct API connections, or configured providers |

## Safety and Privacy

- **Approval prompts:** Sending messages, using saved vault credentials, or running risky commands waits for your explicit OK.
- **Local-first storage:** Conversations, bot state, routines, and Direct API keys stay on your computer. Only requests you make to your chosen AI provider leave your machine.
- **Built-in secrets vault:** Saved credentials are kept in the local vault, and bots must ask before using them.
- **No forced telemetry or sign-in gate:** Source builds run fully unlocked locally without requiring an account.

Found a security issue? See [SECURITY.md](SECURITY.md).

## Getting Started

### Prerequisites

| Tool | macOS | Windows | Linux |
| --- | --- | --- | --- |
| Git | ✅ | ✅ | ✅ |
| Node.js 22+ | ✅ | ✅ | ✅ |
| pnpm 11 (`corepack enable`) | ✅ | ✅ | ✅ |
| Xcode Command Line Tools / Swift (`xcode-select --install`) | ✅ | — | — |
| Bash (Git Bash or WSL) for scripts | — | ✅ | — |
| `ruby`, `build-essential`, and `fpm` (Arm `.deb` packaging only) | — | — | ✅ |

### Install &amp; Run

```bash
git clone https://github.com/<YOUR_GITHUB_USERNAME>/zuby-agent.git
cd zuby-agent
pnpm install
```

Build the MCP tools bridge required by the desktop app:

```bash
pnpm -C packages/mcp-bridge build

# macOS only: build the Swift helper for screenshots, input, and notifications
cd native/appubot-helper
swift build -c release
codesign --force --sign - .build/release/appubot-helper .build/release/appubot-notify .build/release/appubot-spawn
cd ../..
```

Start development mode:

```bash
pnpm dev
```

*(To launch only the desktop app, you can also run `pnpm dev:desktop`.)*

On macOS, development builds run under Electron, so Accessibility, Screen Recording, and Microphone permissions apply to Electron / your terminal app rather than the packaged **Zuby Agent** bundle.

### Typecheck, Test &amp; Build

```bash
pnpm typecheck
pnpm test
pnpm build
```

To build the desktop app bundle directly:

```bash
pnpm --filter @appubot/desktop build
```

### Package Installers (Optional)

```bash
pnpm -C apps/desktop dist        # macOS: unpacked .app
pnpm -C apps/desktop dist:win    # Windows: NSIS installer
pnpm -C apps/desktop dist:linux  # Linux: AppImage and .deb
```

Configure your own release repository, website (`<YOUR_SITE_URL>`), code-signing certificates, and icon assets in `apps/desktop/electron-builder.yml` and `apps/desktop/resources/` before distributing builds.

## Project Structure

| Path | Description |
| --- | --- |
| `apps/desktop` | Electron main process (`src/main`), preload bridge (`src/preload`), and React renderer UI (`src/renderer`) |
| `packages/protocol` | Shared schemas and RPC/event contracts |
| `packages/client` | Typed client for the local gateway |
| `packages/chat-core` | Shared chat logic and 20-language i18n strings |
| `packages/agent-runtime` | Runs ACP-compatible AI agents |
| `packages/mcp-bridge` | MCP tools bridge for computer use, files, and user prompts |
| `packages/theme` | Design tokens, colors, typography, and shapes |
| `packages/whatsapp` | WhatsApp channel client |
| `native/appubot-helper` | macOS Swift helper for screenshots, input, and notifications |
| `native/cua-driver` | Computer-use driver build scripts |
| `scripts` | Development, testing, release, and benchmark scripts |

> **Note:** Internal `@appubot/*` workspace package names and `appubot://` deep-link scheme identifiers are intentionally preserved in code for build compatibility.

## Contributing

Issues and pull requests are welcome at `https://github.com/<YOUR_GITHUB_USERNAME>/zuby-agent`. Please review [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [CLA.md](CLA.md) before submitting changes.

## License

This project is open source under the [Apache License 2.0](LICENSE). Keep the notices in [NOTICE](NOTICE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) when redistributing.

- Based on upstream open-source code licensed under Apache License 2.0 (see [LICENSE](LICENSE), [NOTICE](NOTICE), and [TRADEMARKS.md](TRADEMARKS.md)).
- `apps/desktop/src/renderer/src/components/rare` uses Rare UI under its own license in that directory.
- Third-party libraries and logos remain the property of their respective owners; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<br>

<p align="center">
<sub>Zuby Agent · <a href="<YOUR_SITE_URL>">&lt;YOUR_SITE_URL&gt;</a> · <a href="https://github.com/<YOUR_GITHUB_USERNAME>/zuby-agent">GitHub</a></sub>
</p>
