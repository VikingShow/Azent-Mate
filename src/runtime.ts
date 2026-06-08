import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import type { AgentFlow, RuntimeEvent, RuntimeRun, RunStatus } from './types.js';

export interface RuntimeEventEnvelope {
  runId: string;
  event: RuntimeEvent;
}

export class RuntimeEngine extends EventEmitter {
  private runs = new Map<string, RuntimeRun>();
  private timers = new Map<string, NodeJS.Timeout[]>();

  public startRun(flow: AgentFlow): RuntimeRun {
    if (!flow || !Array.isArray(flow.nodes) || !Array.isArray(flow.edges)) {
      throw new Error('Invalid flow payload.');
    }

    const runId = `run_${randomUUID()}`;
    const run: RuntimeRun = {
      runId,
      flowId: flow.id,
      flowName: flow.name,
      status: 'running',
      startedAt: new Date().toISOString(),
      events: []
    };

    this.runs.set(runId, run);
    this.timers.set(runId, []);
    this.appendEvent(runId, 'flow.started', `Started flow ${flow.name}.`);
    this.scheduleSimulation(flow, runId);

    return run;
  }

  public getRun(runId: string): RuntimeRun | undefined {
    return this.runs.get(runId);
  }

  public cancelRun(runId: string): RuntimeRun {
    const run = this.requireRun(runId);
    if (run.status !== 'running') {
      return run;
    }

    this.clearTimers(runId);
    this.finishRun(runId, 'cancelled', 'flow.cancelled', 'Run cancelled by client.');
    return this.requireRun(runId);
  }

  public listEvents(runId: string): RuntimeEvent[] {
    return [...this.requireRun(runId).events];
  }

  private scheduleSimulation(flow: AgentFlow, runId: string): void {
    const nodes = flow.nodes.length > 0 ? flow.nodes : [{ id: 'empty-flow', name: 'Empty Flow' }];
    let offset = 20;

    for (const node of nodes) {
      this.schedule(runId, offset, () => {
        this.appendEvent(runId, 'node.queued', `${node.name} queued.`, node.id);
      });
      offset += 20;

      this.schedule(runId, offset, () => {
        this.appendEvent(runId, 'node.started', `${node.name} started.`, node.id);
      });
      offset += 20;

      this.schedule(runId, offset, () => {
        this.appendEvent(runId, 'node.log', `${node.name} simulated execution step completed.`, node.id);
      });
      offset += 20;

      this.schedule(runId, offset, () => {
        this.appendEvent(runId, 'node.completed', `${node.name} completed.`, node.id);
      });
      offset += 20;
    }

    this.schedule(runId, offset, () => {
      this.finishRun(runId, 'completed', 'flow.completed', `Completed flow ${flow.name}.`);
    });
  }

  private schedule(runId: string, delayMs: number, callback: () => void): void {
    const timer = setTimeout(() => {
      const run = this.runs.get(runId);
      if (!run || run.status !== 'running') {
        return;
      }
      callback();
    }, delayMs);

    const timers = this.timers.get(runId) ?? [];
    timers.push(timer);
    this.timers.set(runId, timers);
  }

  private appendEvent(
    runId: string,
    type: string,
    message: string,
    nodeId?: string,
    payload?: Record<string, unknown>
  ): RuntimeEvent {
    const run = this.requireRun(runId);
    const event: RuntimeEvent = {
      id: `evt_${randomUUID()}`,
      runId,
      nodeId,
      type,
      timestamp: new Date().toISOString(),
      message,
      payload
    };

    run.events.push(event);
    this.emit('event', { runId, event } satisfies RuntimeEventEnvelope);
    return event;
  }

  private finishRun(runId: string, status: RunStatus, eventType: string, message: string): void {
    const run = this.requireRun(runId);
    if (run.status !== 'running') {
      return;
    }

    run.status = status;
    run.completedAt = new Date().toISOString();
    this.appendEvent(runId, eventType, message);
    this.clearTimers(runId);
  }

  private clearTimers(runId: string): void {
    const timers = this.timers.get(runId) ?? [];
    for (const timer of timers) {
      clearTimeout(timer);
    }
    this.timers.delete(runId);
  }

  private requireRun(runId: string): RuntimeRun {
    const run = this.runs.get(runId);
    if (!run) {
      throw new Error(`Run not found: ${runId}`);
    }
    return run;
  }
}
