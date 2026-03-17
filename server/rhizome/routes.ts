import { Router } from "express";
import { rhizome } from "./orchestrator";
import { SpawnRequestSchema, BidSchema } from "../../shared/rhizome-types";

const router = Router();

// --- System Control ---

router.post("/boot", (_req, res) => {
  rhizome.boot();
  res.json({ status: "booted", stats: rhizome.getFullStats() });
});

router.post("/shutdown", (_req, res) => {
  rhizome.shutdown();
  res.json({ status: "shutdown" });
});

// --- Dashboard ---

router.get("/dashboard", (_req, res) => {
  res.json(rhizome.getDashboardSnapshot());
});

router.get("/stats", (_req, res) => {
  res.json(rhizome.getFullStats());
});

// --- Agent Network ---

router.get("/nodes", (req, res) => {
  const { role, status } = req.query;
  const nodes = rhizome.network.getNodes({
    role: role as any,
    status: status as any,
  });
  res.json(nodes);
});

router.get("/nodes/:id", (req, res) => {
  const node = rhizome.network.getNode(req.params.id);
  if (!node) return res.status(404).json({ error: "Node not found" });
  res.json(node);
});

router.post("/nodes/spawn", (req, res) => {
  const parsed = SpawnRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const result = rhizome.network.spawnNode(parsed.data);
  res.json(result);
});

router.post("/nodes/swarm", (req, res) => {
  const { role, count, computePerNode, ttlSeconds } = req.body;
  if (!role || !count) return res.status(400).json({ error: "role and count required" });
  const results = rhizome.network.spawnSwarm(role, count, computePerNode ?? 20, ttlSeconds);
  res.json({ spawned: results.length, results });
});

router.delete("/nodes/:id", (req, res) => {
  const success = rhizome.network.dissolveNode(req.params.id);
  res.json({ dissolved: success });
});

router.post("/nodes/:id/heartbeat", (req, res) => {
  const success = rhizome.network.heartbeat(req.params.id);
  res.json({ acknowledged: success });
});

// --- Knowledge Propagation ---

router.get("/knowledge", (req, res) => {
  const limit = parseInt(req.query.limit as string) || 50;
  res.json(rhizome.network.getRecentKnowledge(limit));
});

router.post("/knowledge/propagate", (req, res) => {
  const { type, originNodeId, payload, ttl } = req.body;
  if (!type || !originNodeId || !payload) {
    return res.status(400).json({ error: "type, originNodeId, and payload required" });
  }
  const packet = rhizome.network.propagateKnowledge(type, originNodeId, payload, ttl);
  res.json(packet);
});

// --- Negotiations ---

router.get("/negotiations", (req, res) => {
  const { state } = req.query;
  res.json(rhizome.gameTheory.getNegotiations(state as any));
});

router.get("/negotiations/:id", (req, res) => {
  const neg = rhizome.gameTheory.getNegotiation(req.params.id);
  if (!neg) return res.status(404).json({ error: "Negotiation not found" });
  res.json(neg);
});

router.post("/negotiations", (req, res) => {
  const { initiatorId, counterpartyId, brokerNodeId, assetType, openingBid } = req.body;
  if (!initiatorId || !counterpartyId || !brokerNodeId || !assetType || openingBid == null) {
    return res.status(400).json({ error: "Missing required fields" });
  }
  const neg = rhizome.gameTheory.createNegotiation(
    initiatorId, counterpartyId, brokerNodeId, assetType, openingBid
  );
  res.json(neg);
});

router.post("/negotiations/:id/bid", (req, res) => {
  const parsed = BidSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const result = rhizome.gameTheory.submitBid(req.params.id, parsed.data);
  if (!result) return res.status(404).json({ error: "Negotiation not found or closed" });
  res.json(result);
});

router.get("/negotiations/:id/optimal-bid", (req, res) => {
  const bid = rhizome.gameTheory.computeOptimalBid(req.params.id);
  if (bid === null) return res.status(404).json({ error: "Cannot compute bid" });
  res.json({ optimalBid: bid });
});

router.post("/negotiations/:id/settle", (req, res) => {
  const { amount } = req.body;
  if (amount == null) return res.status(400).json({ error: "amount required" });
  const result = rhizome.gameTheory.settleNegotiation(req.params.id, amount);
  if (!result) return res.status(404).json({ error: "Negotiation not found" });
  res.json(result);
});

router.get("/negotiations/stats/summary", (_req, res) => {
  res.json(rhizome.gameTheory.getStats());
});

// --- Quant Engine ---

router.get("/markets", (req, res) => {
  const { assetClass } = req.query;
  const books = rhizome.quant.getMarketSummary(assetClass as any);
  res.json(books.map(b => ({
    assetClass: b.assetClass,
    region: b.region,
    ema12: b.ema12,
    ema26: b.ema26,
    vwap: b.vwap,
    volatility: b.volatility,
    tickCount: b.ticks.length,
    latestPrice: b.ticks[b.ticks.length - 1]?.price ?? 0,
  })));
});

router.get("/markets/analytics", (_req, res) => {
  res.json(rhizome.quant.getAnalytics());
});

router.get("/arbitrage", (req, res) => {
  const includeExpired = req.query.includeExpired === "true";
  res.json(rhizome.quant.getOpportunities(includeExpired));
});

router.post("/arbitrage/:id/execute", (req, res) => {
  const result = rhizome.quant.executeArbitrage(req.params.id);
  if (!result) return res.status(404).json({ error: "Opportunity not found or expired" });
  res.json(result);
});

router.post("/markets/simulate-tick", (_req, res) => {
  const ticks = rhizome.quant.simulateMarketTick();
  res.json({ generated: ticks.length });
});

// --- Transactions ---

router.get("/transactions", (req, res) => {
  const { type, status, agentId, limit } = req.query;
  res.json(rhizome.transactions.getTransactions({
    type: type as any,
    status: status as any,
    agentId: agentId as string,
    limit: limit ? parseInt(limit as string) : undefined,
  }));
});

router.get("/transactions/:id", (req, res) => {
  const tx = rhizome.transactions.getTransaction(req.params.id);
  if (!tx) return res.status(404).json({ error: "Transaction not found" });
  res.json(tx);
});

router.get("/transactions/stats/protocol", (_req, res) => {
  res.json(rhizome.transactions.getProtocolStats());
});

router.post("/transactions", (req, res) => {
  const { type, fromAgentId, toAgentId, assetClass, amount, brokerNodeId, negotiationId } = req.body;
  if (!type || !fromAgentId || !toAgentId || !assetClass || amount == null) {
    return res.status(400).json({ error: "Missing required fields" });
  }
  const tx = rhizome.transactions.createTransaction(
    type, fromAgentId, toAgentId, assetClass, amount, brokerNodeId, negotiationId
  );
  res.json(tx);
});

router.post("/transactions/:id/advance", (req, res) => {
  const tx = rhizome.transactions.advanceTransaction(req.params.id);
  if (!tx) return res.status(404).json({ error: "Transaction not found" });
  res.json(tx);
});

export default router;
