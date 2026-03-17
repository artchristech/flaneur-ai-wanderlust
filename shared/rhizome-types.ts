import { z } from "zod";

// ============================================================
// RHIZOME PROTOCOL v1.0 — Core Type Definitions
// Autonomous Synthetic Brokerage Architecture
// ============================================================

// --- Node Identity & Topology ---

export const NodeRoleSchema = z.enum([
  "broker",       // Negotiation-capable agent
  "quant",        // Quantitative modeling specialist
  "router",       // Liquidity routing node
  "sentinel",     // Network monitoring & anomaly detection
  "spawner",      // Micro-agent lifecycle manager
]);
export type NodeRole = z.infer<typeof NodeRoleSchema>;

export const NodeStatusSchema = z.enum([
  "initializing",
  "active",
  "negotiating",
  "idle",
  "dissolving",
  "error",
]);
export type NodeStatus = z.infer<typeof NodeStatusSchema>;

export const AgentNodeSchema = z.object({
  id: z.string().uuid(),
  role: NodeRoleSchema,
  status: NodeStatusSchema,
  parentId: z.string().uuid().nullable(),
  spawnedAt: z.number(),
  lastHeartbeat: z.number(),
  computeUnits: z.number().min(0),       // allocated compute
  knowledgeHash: z.string(),              // hash of current knowledge state
  connections: z.array(z.string().uuid()), // peer node IDs
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type AgentNode = z.infer<typeof AgentNodeSchema>;

// --- Knowledge Propagation ---

export const KnowledgeTypeSchema = z.enum([
  "tactic",          // negotiation tactic discovered
  "arbitrage",       // arbitrage opportunity identified
  "pricing",         // pricing model update
  "counterparty",    // counterparty behavior profile
  "topology",        // network topology change
]);
export type KnowledgeType = z.infer<typeof KnowledgeTypeSchema>;

export const KnowledgePacketSchema = z.object({
  id: z.string().uuid(),
  type: KnowledgeTypeSchema,
  originNodeId: z.string().uuid(),
  timestamp: z.number(),
  ttl: z.number().int().min(0),          // hops remaining before expiry
  payload: z.record(z.string(), z.unknown()),
  signature: z.string(),                 // integrity verification
  propagationCount: z.number().int().min(0),
});
export type KnowledgePacket = z.infer<typeof KnowledgePacketSchema>;

// --- Game Theory & Negotiation ---

export const StrategyTypeSchema = z.enum([
  "nash_equilibrium",
  "minimax",
  "tit_for_tat",
  "grim_trigger",
  "bayesian_update",
  "stackelberg",
]);
export type StrategyType = z.infer<typeof StrategyTypeSchema>;

export const NegotiationStateSchema = z.enum([
  "pending",
  "open",
  "bidding",
  "counter_offer",
  "converging",
  "settled",
  "failed",
  "timeout",
]);
export type NegotiationState = z.infer<typeof NegotiationStateSchema>;

export const BidSchema = z.object({
  bidderId: z.string().uuid(),
  amount: z.number(),
  currency: z.string().default("COMPUTE"),
  timestamp: z.number(),
  conditions: z.array(z.string()).optional(),
  expiresAt: z.number().optional(),
});
export type Bid = z.infer<typeof BidSchema>;

export const PayoffMatrixEntrySchema = z.object({
  strategyA: z.string(),
  strategyB: z.string(),
  payoffA: z.number(),
  payoffB: z.number(),
});
export type PayoffMatrixEntry = z.infer<typeof PayoffMatrixEntrySchema>;

export const NegotiationSchema = z.object({
  id: z.string().uuid(),
  state: NegotiationStateSchema,
  initiatorId: z.string().uuid(),
  counterpartyId: z.string().uuid(),
  brokerNodeId: z.string().uuid(),
  assetType: z.string(),                 // what's being traded
  bids: z.array(BidSchema),
  currentStrategy: StrategyTypeSchema,
  payoffMatrix: z.array(PayoffMatrixEntrySchema),
  nashEquilibrium: z.object({
    strategyA: z.string(),
    strategyB: z.string(),
    payoffA: z.number(),
    payoffB: z.number(),
    isPareto: z.boolean(),
  }).nullable(),
  startedAt: z.number(),
  settledAt: z.number().nullable(),
  settlementAmount: z.number().nullable(),
  rounds: z.number().int().min(0),
  maxRounds: z.number().int().min(1).default(100),
});
export type Negotiation = z.infer<typeof NegotiationSchema>;

// --- Quantitative Modeling ---

export const AssetClassSchema = z.enum([
  "compute_gpu",
  "compute_cpu",
  "data_storage",
  "bandwidth",
  "api_calls",
  "synthetic_asset",
  "model_inference",
]);
export type AssetClass = z.infer<typeof AssetClassSchema>;

export const PricingTickSchema = z.object({
  assetClass: AssetClassSchema,
  price: z.number(),
  volume: z.number(),
  timestamp: z.number(),
  source: z.string(),
  region: z.string(),
});
export type PricingTick = z.infer<typeof PricingTickSchema>;

export const ArbitrageOpportunitySchema = z.object({
  id: z.string().uuid(),
  assetClass: AssetClassSchema,
  buyRegion: z.string(),
  sellRegion: z.string(),
  buyPrice: z.number(),
  sellPrice: z.number(),
  spread: z.number(),
  estimatedProfit: z.number(),
  confidence: z.number().min(0).max(1),
  detectedAt: z.number(),
  expiresAt: z.number(),
  executed: z.boolean().default(false),
});
export type ArbitrageOpportunity = z.infer<typeof ArbitrageOpportunitySchema>;

// --- A2A Transaction Protocol ---

export const TransactionTypeSchema = z.enum([
  "naas_negotiation",       // Negotiation-as-a-Service
  "liquidity_route",        // Clearinghouse routing
  "identity_lease",         // Synthetic identity lease
  "compute_swap",           // Direct compute exchange
  "data_exchange",          // Data marketplace trade
]);
export type TransactionType = z.infer<typeof TransactionTypeSchema>;

export const TransactionStatusSchema = z.enum([
  "initiated",
  "validating",
  "executing",
  "settling",
  "completed",
  "reverted",
  "disputed",
]);
export type TransactionStatus = z.infer<typeof TransactionStatusSchema>;

export const TransactionSchema = z.object({
  id: z.string().uuid(),
  type: TransactionTypeSchema,
  status: TransactionStatusSchema,
  fromAgentId: z.string().uuid(),
  toAgentId: z.string().uuid(),
  brokerNodeId: z.string().uuid().nullable(),
  assetClass: AssetClassSchema,
  amount: z.number(),
  fee: z.number(),                       // micro-fee for routing
  initiatedAt: z.number(),
  completedAt: z.number().nullable(),
  negotiationId: z.string().uuid().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type Transaction = z.infer<typeof TransactionSchema>;

// --- Network Telemetry ---

export const NetworkStatsSchema = z.object({
  totalNodes: z.number().int(),
  activeNodes: z.number().int(),
  negotiationsInFlight: z.number().int(),
  transactionsPerSecond: z.number(),
  totalVolumeRouted: z.number(),
  totalFeesCollected: z.number(),
  arbitrageOpportunitiesDetected: z.number().int(),
  arbitrageOpportunitiesExecuted: z.number().int(),
  averageNegotiationRounds: z.number(),
  averageSettlementTime: z.number(),      // milliseconds
  knowledgePropagationLatency: z.number(), // milliseconds
  uptimeSeconds: z.number(),
});
export type NetworkStats = z.infer<typeof NetworkStatsSchema>;

// --- Spawn/Dissolve Commands ---

export const SpawnRequestSchema = z.object({
  role: NodeRoleSchema,
  parentId: z.string().uuid().nullable(),
  computeUnits: z.number().min(1),
  initialKnowledge: z.array(z.string()).optional(),
  ttlSeconds: z.number().int().min(1).optional(), // auto-dissolve after TTL
});
export type SpawnRequest = z.infer<typeof SpawnRequestSchema>;

export const SpawnResultSchema = z.object({
  nodeId: z.string().uuid(),
  status: NodeStatusSchema,
  spawnLatencyMs: z.number(),
});
export type SpawnResult = z.infer<typeof SpawnResultSchema>;
