import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RuntimeEngine } from '../src/runtime.js';

test('RuntimeEngine simulates a flow to completion', async () => {
  const engine = new RuntimeEngine();
  const run = engine.startRun({
    id: 'flow-1',
    name: 'Demo',
    nodes: [
      { id: 'planner', name: 'Planner' },
      { id: 'executor', name: 'Executor' }
    ],
    edges: [{ id: 'edge-1', source: 'planner', target: 'executor', kind: 'control' }]
  });

  await new Promise((resolve) => setTimeout(resolve, 220));
  const finished = engine.getRun(run.runId);

  assert.equal(finished?.status, 'completed');
  assert.equal(finished?.events.at(0)?.type, 'flow.started');
  assert.equal(finished?.events.at(-1)?.type, 'flow.completed');
  assert.ok(finished?.events.some((event) => event.type === 'node.completed' && event.nodeId === 'executor'));
});

test('RuntimeEngine can cancel a running flow', () => {
  const engine = new RuntimeEngine();
  const run = engine.startRun({
    id: 'flow-2',
    name: 'Slow Demo',
    nodes: [{ id: 'planner', name: 'Planner' }],
    edges: []
  });

  const cancelled = engine.cancelRun(run.runId);

  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.events.at(-1)?.type, 'flow.cancelled');
});
