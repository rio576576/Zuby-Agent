/**
 * What @appubot/client gives: the typed gateway client (gatewayClient.ts), the gateway's plain HTTP calls (http.ts),
 * Zuby Agent Connect's relay sessions (connect.ts) and the Zuby Agent Cloud API (cloudApi.ts).
 */
export { GatewayClient, type ConnectionState, type GatewayClientOptions, type CallOptions } from './gatewayClient';
export { pairWithCode, checkHealth, probeHosts, uploadFile, uploadBytes, type ProbeOptions } from './http';
export { GatewayError } from './errors';
export * from './connect';
export * from './cloudApi';
export { BrainClient, BrainApiError, type BrainClientEvents, type BrainClientOptions, type BrainConnectionState, type BrainReady } from './brainClient';
export { PlansClient, PlansApiError, planSignInEnded, type PlansClientOptions } from './plansClient';
export { BRAIN_GATEWAY_PATH, TicketRefused, brainGatewayBase, brainGatewaySocketUrl, brainPathFor, ticketSocket, type TicketSocketOptions } from './brainSocket';
export { SANDBOX_POLL_MS, SANDBOX_READY_WAIT_MS, sandboxDesktopLink, type SandboxDesktopOps } from './sandboxDesktop';
