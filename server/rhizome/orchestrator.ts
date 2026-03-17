import { AgentNetwork } from "./agent-network";
import { GameTheoryEngine } from "./game-theory-engine";
import { QuantEngine } from "./quant-engine";
import { TransactionProtocol } from "./transaction-protocol";
import type { NetworkStats } from "../../shared/rhizome-types";

/**
 * Rhizome Orchestrator
 *
 * The central nervous system that coordinates all subsystems:
 * - Agent Network (topology, spawning, knowledge propagation)
 * - Game Theory Engine (negotiations, strategy selection)
 * - Quant Engine (pricing, arbitrage detection)
 * - Transaction Protocol (A2A clearinghouse, fee collection)
 *
 * Runs a simulation loop that generates realistic market activity.
 */
export class RhizomeOrchestrator {
  public readonly network: AgentNetwork;
  public readonly gameTheory: GameTheoryEngine;
  public readonly quant: QuantEngine;
  public readonly transactions: TransactionProtocol;

  private simulationInterval: ReturnType<typeof setInterval> | null = null;
  private simulationTickCount: number = 0;
  private isRunning: boolean = false;

  constructor() {
    this.network = new AgentNetwork();
    this.gameTheory = new GameTheoryEngine();
    this.quant = new QuantEngine();
    this.transactions = new TransactionProtocol();
  }

  /**
   * Boot the Rhizome network — spawn initial node topology and start simulation.
   */
  boot(): void {
    if (this.isRunning) return;
    this.isRunning = true;

    // Spawn initial topology: 3 brokers, 2 quants, 2 routers, 1 spawner
    this.network.spawnSwarm("broker", 3, 50);
    this.network.spawnSwarm("quant", 2, 80);
    this.network.spawnSwarm("router", 2, 40);
    this.network.spawnNode({ role: "spawner", parentId: null, computeUnits: 30 });

    // Start the simulation loop (ticks every 2 seconds)
    this.simulationInterval = setInterval(() => this.simulationTick(), 2000);
  }

  /**
   * Shutdown the simulation loop.
   */
  shutdown(): void {
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = null;
    }
    this.isRunning = false;
  }

  /**
   * Get unified network statistics across all subsystems.
   */
  getFullStats(): NetworkStats {
    const netStats = this.network.getNetworkStats();
    const negStats = this.gameTheory.getStats();
    const protocolStats = this.transactions.getProtocolStats();
    const quantAnalytics = this.quant.getAnalytics();

    return {
      totalNodes: netStats.totalNodes ?? 0,
      activeNodes: netStats.activeNodes ?? 0,
      negotiationsInFlight: negStats.active,
      transactionsPerSecond: protocolStats.transactionsPerSecond,
      totalVolumeRouted: protocolStats.totalVolumeProcessed,
      totalFeesCollected: protocolStats.totalFeesCollected,
      arbitrageOpportunitiesDetected: quantAnalytics.arbitrageDetected,
      arbitrageOpportunitiesExecuted: quantAnalytics.arbitrageExecuted,
      averageNegotiationRounds: negStats.averageRounds,
      averageSettlementTime: negStats.averageSettlementTimeMs,
      knowledgePropagationLatency: netStats.knowledgePropagationLatency ?? 0,
      uptimeSeconds: netStats.uptimeSeconds ?? 0,
    };
  }

  /**
   * Get a comprehensive dashboard snapshot.
   */
  getDashboardSnapshot() {
    return {
      stats: this.getFullStats(),
      nodes: this.network.getNodes(),
      activeNegotiations: this.gameTheory.getNegotiations().filter(
        n => !["settled", "failed", "timeout"].includes(n.state)
      ).slice(0, 20),
      recentTransactions: this.transactions.getTransactions({ limit: 20 }),
      arbitrageOpportunities: this.quant.getOpportunities(),
      marketSummary: this.quant.getMarketSummary().map(book => ({
        assetClass: book.assetClass,
        region: book.region,
        ema12: Math.round(book.ema12 * 10000) / 10000,
        ema26: Math.round(book.ema26 * 10000) / 10000,
        vwap: Math.round(book.vwap * 10000) / 10000,
        volatility: Math.round(book.volatility * 10000) / 10000,
      })),
      recentKnowledge: this.network.getRecentKnowledge(10),
      simulationTick: this.simulationTickCount,
      isRunning: this.isRunning,
    };
  }

  // --- Simulation Loop ---

  private simulationTick(): void {
    this.simulationTickCount++;

    // 1. Generate market ticks
    this.quant.simulateMarketTick();

    // 2. Scan for arbitrage
    const opportunities = this.quant.scanArbitrage(0.005);

    // 3. Execute high-confidence arbitrage via transactions
    for (const opp of opportunities) {
      if (opp.confidence > 0.6) {
        const routers = this.network.getNodes({ role: "router", status: "active" });
        const router = routers[Math.floor(Math.random() * routers.length)];
        if (router) {
          this.quant.executeArbitrage(opp.id);
          this.transactions.executeImmediate(
            "liquidity_route",
            router.id,
            router.connections[0] ?? router.id,
            opp.assetClass,
            opp.estimatedProfit,
            router.id,
          );

          // Propagate arbitrage knowledge
          this.network.propagateKnowledge("arbitrage", router.id, {
            asset: opp.assetClass,
            buyRegion: opp.buyRegion,
            sellRegion: opp.sellRegion,
            spread: opp.spread,
          });
        }
      }
    }

    // 4. Randomly initiate negotiations between brokers
    if (this.simulationTickCount % 3 === 0) {
      const brokers = this.network.getNodes({ role: "broker", status: "active" });
      if (brokers.length >= 2) {
        const [a, b] = this.shuffleAndTake(brokers, 2);
        const assets = ["compute_gpu", "bandwidth", "model_inference", "data_storage"];
        const asset = assets[Math.floor(Math.random() * assets.length)];
        const openingBid = Math.random() * 100 + 10;

        const neg = this.gameTheory.createNegotiation(a.id, b.id, a.id, asset, openingBid);

        // Auto-play a few rounds
        const rounds = Math.floor(Math.random() * 8) + 2;
        for (let i = 0; i < rounds; i++) {
          const optimalBid = this.gameTheory.computeOptimalBid(neg.id);
          if (optimalBid === null) break;

          const bidderId = i % 2 === 0 ? b.id : a.id;
          const noise = (Math.random() - 0.5) * 0.1 * optimalBid;
          const result = this.gameTheory.submitBid(neg.id, {
            bidderId,
            amount: Math.round((optimalBid + noise) * 100) / 100,
            currency: "COMPUTE",
            timestamp: Date.now(),
          });

          if (result?.state === "settled" || result?.state === "failed") break;
        }

        // If settled, create the transaction
        const finalNeg = this.gameTheory.getNegotiation(neg.id);
        if (finalNeg?.state === "settled" && finalNeg.settlementAmount) {
          this.transactions.executeImmediate(
            "naas_negotiation",
            a.id,
            b.id,
            asset as any,
            finalNeg.settlementAmount,
            a.id,
          );

          // Propagate the tactic learned
          this.network.propagateKnowledge("tactic", a.id, {
            strategy: finalNeg.currentStrategy,
            rounds: finalNeg.rounds,
            asset,
          });
        }
      }
    }

    // 5. Occasional swarm spawning (asymmetric scaling demo)
    if (this.simulationTickCount % 15 === 0) {
      const swarmSize = Math.floor(Math.random() * 5) + 2;
      this.network.spawnSwarm("broker", swarmSize, 20, 30); // 30s TTL micro-agents
    }

    // 6. Random compute swaps
    if (this.simulationTickCount % 2 === 0) {
      const nodes = this.network.getNodes({ status: "active" });
      if (nodes.length >= 2) {
        const [from, to] = this.shuffleAndTake(nodes, 2);
        const amount = Math.round(Math.random() * 50 * 100) / 100;
        this.transactions.executeImmediate("compute_swap", from.id, to.id, "compute_gpu", amount);
      }
    }
  }

  private shuffleAndTake<T>(arr: T[], n: number): T[] {
    const shuffled = [...arr].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, n);
  }
}

// Singleton instance
export const rhizome = new RhizomeOrchestrator();
