# Azent-Mate Runtime Protocol

## Base URL

```text
http://127.0.0.1:8765
```

For LAN use, the runtime should bind to a private network address only after pairing and user approval.

## Health

```text
GET /health
```

Response:

```json
{
  "ok": true,
  "name": "Azent-Mate",
  "version": "0.1.0"
}
```

## Capabilities

```text
GET /capabilities
```

Response:

```json
{
  "device": {
    "deviceId": "local-dev",
    "name": "Azent Mate",
    "os": "windows",
    "runtimeVersion": "0.1.0",
    "status": "online",
    "connectionMode": "lan"
  },
  "capabilities": {
    "llm": false,
    "localFiles": false,
    "shell": "disabled",
    "mcp": false,
    "ollama": false,
    "gpu": false
  }
}
```

## Start Run

```text
POST /flows/runs
```

Request:

```json
{
  "flow": {
    "id": "demo-flow",
    "name": "Demo Flow",
    "nodes": [],
    "edges": []
  }
}
```

Response:

```json
{
  "runId": "run_...",
  "status": "running"
}
```

## Run Status

```text
GET /runs/{runId}
```

## Cancel Run

```text
POST /runs/{runId}/cancel
```

## Event Stream

```text
WS /runs/{runId}/events
```

Event types:

- `flow.started`
- `node.queued`
- `node.started`
- `node.log`
- `node.completed`
- `node.failed`
- `flow.completed`
- `flow.cancelled`
