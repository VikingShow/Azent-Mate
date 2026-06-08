# Azent-Mate

Azent-Mate is the local-first Companion Runtime for Azent.

It runs on the user's own computer and exposes a local HTTP/WebSocket protocol for the HarmonyOS App. The first milestone is LAN execution: the tablet sends a Flow to the desktop runtime, and the runtime streams node events back to the app.

## Current Scope

Implemented in this scaffold:

- `GET /health`
- `GET /capabilities`
- `POST /flows/runs`
- `GET /runs/:runId`
- `POST /runs/:runId/cancel`
- `WS /runs/:runId/events`

The runtime currently simulates execution. It does not execute shell commands, read files, call models, or start MCP tools yet.

## Quick Start

```powershell
npm install
npm test
npm run build
npm run dev
```

Default endpoint:

```text
http://127.0.0.1:8765
```

## Product Boundary

Azent-Mate provides runtime capability. The Azent HarmonyOS App remains responsible for visual editing, approvals, local snapshots, and user-facing orchestration controls.

The first connection mode is LAN direct connection. Broker and Relay support are future phases.
