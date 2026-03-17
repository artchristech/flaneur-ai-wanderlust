import { randomUUID } from "crypto";
import type {
  AgentNode,
  NodeRole,
  NodeStatus,
  KnowledgePacket,
  KnowledgeType,
  SpawnRequest,
  SpawnResult,
  NetworkStats,
} from "../../shared/rhizome-types";

/**
 * Rhizome Agent Network — Manages the distributed topology of agent nodes.
 * Handles spawning, dissolving, knowledge propagation, and heartbeat tracking.
 */
export class AgentNetwork {
  private nodes: Map<string, AgentNode> = new Map();
  private knowledgeBuffer: KnowledgePacket[] = [];
  private startTime: number = Date.now();
  private propagationLatencies: number[] = [];

  constructor() {
    // Spawn the root sentinel node on initialization
    this.spawnNode({
      role: "sentinel",
      parentId: null,
      computeUnits: 100,
      initialKnowledge: ["network_bootstrap"],
    });
  }

  /**
   * Spawn a new agent node into the network.
   * Connections are automatically formed with existing nodes of compatible roles.
   */
  spawnNode(request: SpawnRequest): SpawnResult {
    const startMs = performance.now();
    const nodeId = randomUUID();
    const now = Date.now();

    // Auto-connect to compatible peers
    const connections: string[] = [];
    for (const [id, node] of Array.from(this.nodes.entries())) {
      if (node.status === "active" || node.status === "idle") {
        // Brokers connect to routers and quants; sentinels connect to everything
        if (this.shouldConnect(request.role, node.role)) {
          connections.push(id);
          // Bidirectional connection
          node.connections.push(nodeId);
        }
      }
    }

    const knowledgeHash = this.computeKnowledgeHash(request.initialKnowledge || []);

    const agent: AgentNode = {
      id: nodeId,
      role: request.role,
      status: "active",
      parentId: request.parentId,
      spawnedAt: now,
      lastHeartbeat: now,
      computeUnits: request.computeUnits,
      knowledgeHash,
      connections,
      metadata: request.ttlSeconds ? { ttlSeconds: request.ttlSeconds, expiresAt: now + request.ttlSeconds * 1000 } : undefined,
    };

    this.nodes.set(nodeId, agent);

    // Auto-dissolve after TTL if specified
    if (request.ttlSeconds) {
      setTimeout(() => this.dissolveNode(nodeId), request.ttlSeconds * 1000);
    }

    const spawnLatencyMs = performance.now() - startMs;
    return { nodeId, status: "active", spawnLatencyMs };
  }

  /**
   * Spawn multiple micro-agents simultaneously (asymmetric scaling).
   */
  spawnSwarm(role: NodeRole, count: number, computePerNode: number, ttlSeconds?: number): SpawnResult[] {
    const parentId = this.getSentinelId();
    const results: SpawnResult[] = [];
    for (let i = 0; i < count; i++) {
      results.push(this.spawnNode({
        role,
        parentId,
        computeUnits: computePerNode,
        ttlSeconds,
      }));
    }
    return results;
  }

  /**
   * Dissolve a node, cleaning up its connections.
   */
  dissolveNode(nodeId: string): boolean {
    const node = this.nodes.get(nodeId);
    if (!node) return false;

    node.status = "dissolving";

    // Remove from all peer connection lists
    for (const peerId of node.connections) {
      const peer = this.nodes.get(peerId);
      if (peer) {
        peer.connections = peer.connections.filter(id => id !== nodeId);
      }
    }

    this.nodes.delete(nodeId);
    return true;
  }

  /**
   * Propagate a knowledge packet across the network.
   * Uses flood-fill with TTL to prevent infinite propagation.
   */
  propagateKnowledge(
    type: KnowledgeType,
    originNodeId: string,
    payload: Record<string, unknown>,
    ttl: number = 5
  ): KnowledgePacket {
    const startMs = performance.now();
    const packet: KnowledgePacket = {
      id: randomUUID(),
      type,
      originNodeId,
      timestamp: Date.now(),
      ttl,
      payload,
      signature: this.signPacket(originNodeId, payload),
      propagationCount: 0,
    };

    // BFS propagation from origin
    const visited = new Set<string>([originNodeId]);
    const queue: { nodeId: string; hopsRemaining: number }[] = [];

    const origin = this.nodes.get(originNodeId);
    if (origin) {
      for (const peerId of origin.connections) {
        queue.push({ nodeId: peerId, hopsRemaining: ttl - 1 });
      }
    }

    while (queue.length > 0) {
      const { nodeId, hopsRemaining } = queue.shift()!;
      if (visited.has(nodeId) || hopsRemaining < 0) continue;
      visited.add(nodeId);

      const node = this.nodes.get(nodeId);
      if (!node || node.status === "dissolving") continue;

      // Node receives the knowledge — update its hash
      node.knowledgeHash = this.computeKnowledgeHash([node.knowledgeHash, packet.id]);
      packet.propagationCount++;

      // Continue propagation if TTL allows
      if (hopsRemaining > 0) {
        for (const peerId of node.connections) {
          if (!visited.has(peerId)) {
            queue.push({ nodeId: peerId, hopsRemaining: hopsRemaining - 1 });
          }
        }
      }
    }

    const latency = performance.now() - startMs;
    this.propagationLatencies.push(latency);
    if (this.propagationLatencies.length > 1000) this.propagationLatencies.shift();

    this.knowledgeBuffer.push(packet);
    if (this.knowledgeBuffer.length > 500) this.knowledgeBuffer.shift();

    return packet;
  }

  /**
   * Heartbeat update for a node.
   */
  heartbeat(nodeId: string): boolean {
    const node = this.nodes.get(nodeId);
    if (!node) return false;
    node.lastHeartbeat = Date.now();
    return true;
  }

  /**
   * Get a specific node by ID.
   */
  getNode(nodeId: string): AgentNode | undefined {
    return this.nodes.get(nodeId);
  }

  /**
   * Get all nodes, optionally filtered by role or status.
   */
  getNodes(filters?: { role?: NodeRole; status?: NodeStatus }): AgentNode[] {
    let nodes = Array.from(this.nodes.values());
    if (filters?.role) nodes = nodes.filter(n => n.role === filters.role);
    if (filters?.status) nodes = nodes.filter(n => n.status === filters.status);
    return nodes;
  }

  /**
   * Get recent knowledge packets.
   */
  getRecentKnowledge(limit: number = 50): KnowledgePacket[] {
    return this.knowledgeBuffer.slice(-limit);
  }

  /**
   * Compute network-wide statistics.
   */
  getNetworkStats(): Partial<NetworkStats> {
    const nodes = Array.from(this.nodes.values());
    const active = nodes.filter(n => n.status === "active" || n.status === "negotiating");
    const avgLatency = this.propagationLatencies.length > 0
      ? this.propagationLatencies.reduce((a, b) => a + b, 0) / this.propagationLatencies.length
      : 0;

    return {
      totalNodes: nodes.length,
      activeNodes: active.length,
      knowledgePropagationLatency: Math.round(avgLatency * 100) / 100,
      uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1000),
    };
  }

  // --- Private helpers ---

  private shouldConnect(newRole: NodeRole, existingRole: NodeRole): boolean {
    const connectMap: Record<NodeRole, NodeRole[]> = {
      broker: ["router", "quant", "sentinel"],
      quant: ["broker", "router", "sentinel"],
      router: ["broker", "quant", "sentinel", "spawner"],
      sentinel: ["broker", "quant", "router", "spawner", "sentinel"],
      spawner: ["sentinel", "router"],
    };
    return connectMap[newRole]?.includes(existingRole) ?? false;
  }

  private getSentinelId(): string | null {
    for (const [id, node] of Array.from(this.nodes.entries())) {
      if (node.role === "sentinel" && node.status === "active") return id;
    }
    return null;
  }

  private computeKnowledgeHash(inputs: string[]): string {
    // Simple hash for simulation — production would use SHA-256
    let hash = 0;
    const str = inputs.join("|");
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return Math.abs(hash).toString(16).padStart(8, "0");
  }

  private signPacket(originId: string, payload: Record<string, unknown>): string {
    return this.computeKnowledgeHash([originId, JSON.stringify(payload), Date.now().toString()]);
  }
}
