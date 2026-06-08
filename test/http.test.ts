import assert from 'node:assert/strict';
import { test } from 'node:test';
import WebSocket from 'ws';
import { createRuntimeServer } from '../src/http.js';

test('runtime HTTP API exposes health, capabilities, run status, and websocket events', async () => {
  const runtime = await createRuntimeServer({ port: 0 });

  try {
    const health = await fetchJson<{ ok: boolean; name: string }>(`${runtime.url}/health`);
    assert.equal(health.ok, true);
    assert.equal(health.name, 'Azent-Mate');

    const capabilities = await fetchJson<{ capabilities: { shell: string } }>(`${runtime.url}/capabilities`);
    assert.equal(capabilities.capabilities.shell, 'disabled');

    const startResponse = await fetch(`${runtime.url}/flows/runs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        flow: {
          id: 'flow-http',
          name: 'HTTP Flow',
          nodes: [{ id: 'planner', name: 'Planner' }],
          edges: []
        }
      })
    });
    assert.equal(startResponse.status, 202);
    const started = (await startResponse.json()) as { runId: string; status: string };
    assert.equal(started.status, 'running');

    const events = await collectEvents(runtime.url, started.runId);
    assert.ok(events.some((event) => event.type === 'flow.started'));
    assert.ok(events.some((event) => event.type === 'flow.completed'));

    const status = await fetchJson<{ status: string }>(`${runtime.url}/runs/${started.runId}`);
    assert.equal(status.status, 'completed');
  } finally {
    await runtime.close();
  }
});

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  assert.equal(response.status, 200);
  return (await response.json()) as T;
}

async function collectEvents(baseUrl: string, runId: string): Promise<Array<{ type: string }>> {
  const wsUrl = baseUrl.replace('http://', 'ws://');

  return await new Promise((resolve, reject) => {
    const events: Array<{ type: string }> = [];
    const socket = new WebSocket(`${wsUrl}/runs/${runId}/events`);

    const timeout = setTimeout(() => {
      socket.close();
      reject(new Error('Timed out waiting for flow.completed.'));
    }, 1000);

    socket.on('message', (data) => {
      const event = JSON.parse(data.toString()) as { type: string };
      events.push(event);
      if (event.type === 'flow.completed') {
        clearTimeout(timeout);
        socket.close();
        resolve(events);
      }
    });

    socket.on('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}
