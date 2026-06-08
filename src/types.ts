export type RuntimeConnectionMode = 'local' | 'lan' | 'manual_public' | 'tunnel' | 'relay';

export type ShellCapability = 'disabled' | 'whitelist' | 'approval_required';

export interface RuntimeDevice {
  deviceId: string;
  name: string;
  os: NodeJS.Platform;
  runtimeVersion: string;
  status: 'online' | 'offline';
  connectionMode: RuntimeConnectionMode;
  lastSeenAt: string;
}

export interface RuntimeCapabilities {
  llm: boolean;
  localFiles: boolean;
  shell: ShellCapability;
  mcp: boolean;
  ollama: boolean;
  gpu: boolean;
  maxConcurrentRuns: number;
}

export interface AgentNode {
  id: string;
  name: string;
  type?: string;
  config?: Record<string, unknown>;
}

export interface AgentEdge {
  id: string;
  source: string;
  target: string;
  kind?: string;
}

export interface AgentFlow {
  id: string;
  name: string;
  nodes: AgentNode[];
  edges: AgentEdge[];
}

export interface StartRunRequest {
  flow: AgentFlow;
}

export type RunStatus = 'running' | 'completed' | 'failed' | 'cancelled';

export interface RuntimeRun {
  runId: string;
  flowId: string;
  flowName: string;
  status: RunStatus;
  startedAt: string;
  completedAt?: string;
  events: RuntimeEvent[];
}

export interface RuntimeEvent {
  id: string;
  runId: string;
  nodeId?: string;
  type: string;
  timestamp: string;
  message: string;
  payload?: Record<string, unknown>;
}
