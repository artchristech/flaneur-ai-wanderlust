import { randomUUID } from "crypto";
import type {
  Negotiation,
  NegotiationState,
  Bid,
  StrategyType,
  PayoffMatrixEntry,
} from "../../shared/rhizome-types";

/**
 * Game Theory Negotiation Engine
 *
 * Implements multi-strategy negotiation with Nash Equilibrium mapping,
 * minimax decision trees, and Bayesian updating for counterparty modeling.
 */
export class GameTheoryEngine {
  private negotiations: Map<string, Negotiation> = new Map();
  private completedCount: number = 0;
  private totalRounds: number = 0;
  private totalSettlementTime: number = 0;

  /**
   * Initiate a new negotiation between two agents.
   * Generates the initial payoff matrix and selects optimal opening strategy.
   */
  createNegotiation(
    initiatorId: string,
    counterpartyId: string,
    brokerNodeId: string,
    assetType: string,
    openingBid: number,
  ): Negotiation {
    const payoffMatrix = this.generatePayoffMatrix(assetType, openingBid);
    const nashEq = this.findNashEquilibrium(payoffMatrix);
    const optimalStrategy = this.selectStrategy(payoffMatrix, nashEq);

    const negotiation: Negotiation = {
      id: randomUUID(),
      state: "open",
      initiatorId,
      counterpartyId,
      brokerNodeId,
      assetType,
      bids: [{
        bidderId: initiatorId,
        amount: openingBid,
        currency: "COMPUTE",
        timestamp: Date.now(),
      }],
      currentStrategy: optimalStrategy,
      payoffMatrix,
      nashEquilibrium: nashEq,
      startedAt: Date.now(),
      settledAt: null,
      settlementAmount: null,
      rounds: 1,
      maxRounds: 100,
    };

    this.negotiations.set(negotiation.id, negotiation);
    return negotiation;
  }

  /**
   * Submit a counter-bid in an active negotiation.
   * The engine recalculates optimal strategy based on observed behavior.
   */
  submitBid(negotiationId: string, bid: Bid): Negotiation | null {
    const neg = this.negotiations.get(negotiationId);
    if (!neg || neg.state === "settled" || neg.state === "failed") return null;

    neg.bids.push(bid);
    neg.rounds++;
    neg.state = "counter_offer";

    // Bayesian update: adjust strategy based on counterparty's bidding pattern
    if (neg.bids.length >= 3) {
      const counterpartyBids = neg.bids.filter(b => b.bidderId === neg.counterpartyId);
      const aggressiveness = this.measureAggressiveness(counterpartyBids, neg.bids[0].amount);
      neg.currentStrategy = this.adaptStrategy(neg.currentStrategy, aggressiveness);
    }

    // Check for convergence
    if (neg.bids.length >= 2) {
      const lastTwo = neg.bids.slice(-2);
      const spread = Math.abs(lastTwo[0].amount - lastTwo[1].amount);
      const avgAmount = (lastTwo[0].amount + lastTwo[1].amount) / 2;

      if (spread / avgAmount < 0.02) {
        // Within 2% — converging
        neg.state = "converging";
      }

      if (spread / avgAmount < 0.005) {
        // Within 0.5% — settle
        neg.state = "settled";
        neg.settlementAmount = avgAmount;
        neg.settledAt = Date.now();
        this.recordCompletion(neg);
      }
    }

    // Max rounds exceeded
    if (neg.rounds >= neg.maxRounds) {
      neg.state = "failed";
    }

    return neg;
  }

  /**
   * Force-settle a negotiation at a specific amount.
   */
  settleNegotiation(negotiationId: string, amount: number): Negotiation | null {
    const neg = this.negotiations.get(negotiationId);
    if (!neg) return null;
    neg.state = "settled";
    neg.settlementAmount = amount;
    neg.settledAt = Date.now();
    this.recordCompletion(neg);
    return neg;
  }

  /**
   * Compute the optimal next bid for our agent in a negotiation.
   */
  computeOptimalBid(negotiationId: string): number | null {
    const neg = this.negotiations.get(negotiationId);
    if (!neg || neg.bids.length === 0) return null;

    const ourId = neg.initiatorId;
    const ourBids = neg.bids.filter(b => b.bidderId === ourId);
    const theirBids = neg.bids.filter(b => b.bidderId !== ourId);

    if (theirBids.length === 0) return neg.bids[0].amount;

    const lastTheirs = theirBids[theirBids.length - 1].amount;
    const lastOurs = ourBids.length > 0 ? ourBids[ourBids.length - 1].amount : neg.bids[0].amount;

    switch (neg.currentStrategy) {
      case "nash_equilibrium":
        // Move toward Nash equilibrium price
        if (neg.nashEquilibrium) {
          const target = neg.nashEquilibrium.payoffA;
          return lastOurs + (target - lastOurs) * 0.3;
        }
        return (lastOurs + lastTheirs) / 2;

      case "minimax":
        // Minimize maximum possible loss
        return lastOurs + (lastTheirs - lastOurs) * 0.4;

      case "tit_for_tat":
        // Mirror the counterparty's last move
        if (theirBids.length >= 2) {
          const theirDelta = theirBids[theirBids.length - 1].amount - theirBids[theirBids.length - 2].amount;
          return lastOurs + theirDelta;
        }
        return (lastOurs + lastTheirs) / 2;

      case "bayesian_update": {
        // Weight toward expected value based on observed distribution
        const theirAmounts = theirBids.map(b => b.amount);
        const mean = theirAmounts.reduce((a, b) => a + b, 0) / theirAmounts.length;
        const variance = theirAmounts.reduce((sum, x) => sum + (x - mean) ** 2, 0) / theirAmounts.length;
        const confidence = 1 / (1 + Math.sqrt(variance) / mean);
        return lastOurs + (mean - lastOurs) * confidence * 0.5;
      }

      case "stackelberg":
        // Leader strategy: commit to a position that forces follower response
        return lastOurs * 0.95; // Small concession to demonstrate commitment

      case "grim_trigger":
        // Cooperate until defection detected, then hold firm
        if (theirBids.length >= 2) {
          const lastDelta = theirBids[theirBids.length - 1].amount - theirBids[theirBids.length - 2].amount;
          if (Math.abs(lastDelta) < 0.01 * lastTheirs) {
            // Counterparty is not moving — hold firm
            return lastOurs;
          }
        }
        return lastOurs + (lastTheirs - lastOurs) * 0.25;

      default:
        return (lastOurs + lastTheirs) / 2;
    }
  }

  /**
   * Get a negotiation by ID.
   */
  getNegotiation(id: string): Negotiation | undefined {
    return this.negotiations.get(id);
  }

  /**
   * Get all negotiations, optionally filtered by state.
   */
  getNegotiations(state?: NegotiationState): Negotiation[] {
    const all = Array.from(this.negotiations.values());
    return state ? all.filter(n => n.state === state) : all;
  }

  /**
   * Get aggregated negotiation statistics.
   */
  getStats(): {
    active: number;
    completed: number;
    failed: number;
    averageRounds: number;
    averageSettlementTimeMs: number;
  } {
    const all = Array.from(this.negotiations.values());
    const active = all.filter(n => !["settled", "failed", "timeout"].includes(n.state)).length;
    const failed = all.filter(n => n.state === "failed" || n.state === "timeout").length;

    return {
      active,
      completed: this.completedCount,
      failed,
      averageRounds: this.completedCount > 0 ? Math.round(this.totalRounds / this.completedCount) : 0,
      averageSettlementTimeMs: this.completedCount > 0 ? Math.round(this.totalSettlementTime / this.completedCount) : 0,
    };
  }

  // --- Core Game Theory Algorithms ---

  /**
   * Generate a payoff matrix for a given asset type and price point.
   * Models strategies: aggressive bid, moderate bid, conservative bid, hold.
   */
  private generatePayoffMatrix(assetType: string, basePrice: number): PayoffMatrixEntry[] {
    const strategies = ["aggressive", "moderate", "conservative", "hold"];
    const matrix: PayoffMatrixEntry[] = [];

    for (const stratA of strategies) {
      for (const stratB of strategies) {
        const { payoffA, payoffB } = this.computePayoffs(stratA, stratB, basePrice, assetType);
        matrix.push({ strategyA: stratA, strategyB: stratB, payoffA, payoffB });
      }
    }

    return matrix;
  }

  /**
   * Compute payoffs for a strategy pair.
   * Models the tension between aggressive extraction and deal completion probability.
   */
  private computePayoffs(
    stratA: string,
    stratB: string,
    basePrice: number,
    _assetType: string,
  ): { payoffA: number; payoffB: number } {
    const aggressiveness: Record<string, number> = {
      aggressive: 0.9,
      moderate: 0.6,
      conservative: 0.3,
      hold: 0.0,
    };

    const a = aggressiveness[stratA] ?? 0.5;
    const b = aggressiveness[stratB] ?? 0.5;

    // Game dynamics: higher aggressiveness yields more if opponent is passive,
    // but mutual aggression causes deal failure (low payoffs for both)
    const dealProbability = 1 - (a * b * 0.8);
    const surplus = basePrice * 0.2; // 20% negotiable surplus

    const shareA = 0.5 + (a - b) * 0.3;
    const shareB = 1 - shareA;

    return {
      payoffA: Math.round(surplus * shareA * dealProbability * 100) / 100,
      payoffB: Math.round(surplus * shareB * dealProbability * 100) / 100,
    };
  }

  /**
   * Find Nash Equilibrium in the payoff matrix.
   * A strategy pair where neither player can improve by unilateral deviation.
   */
  private findNashEquilibrium(matrix: PayoffMatrixEntry[]): Negotiation["nashEquilibrium"] {
    const strategiesA = Array.from(new Set(matrix.map(e => e.strategyA)));
    const strategiesB = Array.from(new Set(matrix.map(e => e.strategyB)));

    for (const entry of matrix) {
      // Check: is this a best response for A given B's strategy?
      const sameB = matrix.filter(e => e.strategyB === entry.strategyB);
      const bestForA = sameB.reduce((best, e) => e.payoffA > best.payoffA ? e : best, sameB[0]);

      // Check: is this a best response for B given A's strategy?
      const sameA = matrix.filter(e => e.strategyA === entry.strategyA);
      const bestForB = sameA.reduce((best, e) => e.payoffB > best.payoffB ? e : best, sameA[0]);

      if (bestForA.strategyA === entry.strategyA && bestForB.strategyB === entry.strategyB) {
        // Check Pareto optimality
        const isPareto = !matrix.some(
          e => e.payoffA >= entry.payoffA && e.payoffB >= entry.payoffB &&
               (e.payoffA > entry.payoffA || e.payoffB > entry.payoffB)
        );

        return {
          strategyA: entry.strategyA,
          strategyB: entry.strategyB,
          payoffA: entry.payoffA,
          payoffB: entry.payoffB,
          isPareto,
        };
      }
    }

    // Fallback: return the entry maximizing joint payoff
    const best = matrix.reduce((best, e) =>
      (e.payoffA + e.payoffB) > (best.payoffA + best.payoffB) ? e : best, matrix[0]);

    return {
      strategyA: best.strategyA,
      strategyB: best.strategyB,
      payoffA: best.payoffA,
      payoffB: best.payoffB,
      isPareto: true,
    };
  }

  /**
   * Select the optimal negotiation strategy given the payoff matrix and Nash equilibrium.
   */
  private selectStrategy(
    matrix: PayoffMatrixEntry[],
    nash: Negotiation["nashEquilibrium"],
  ): StrategyType {
    if (!nash) return "bayesian_update";

    // If Nash equilibrium is Pareto optimal, pursue it directly
    if (nash.isPareto) return "nash_equilibrium";

    // If there's a Pareto improvement available, use Stackelberg leadership
    const paretoImprovements = matrix.filter(
      e => e.payoffA > nash.payoffA && e.payoffB >= nash.payoffB
    );
    if (paretoImprovements.length > 0) return "stackelberg";

    // Default to Bayesian updating for adaptive play
    return "bayesian_update";
  }

  private measureAggressiveness(bids: Bid[], openingAmount: number): number {
    if (bids.length < 2) return 0.5;
    const deltas = [];
    for (let i = 1; i < bids.length; i++) {
      deltas.push((bids[i].amount - bids[i - 1].amount) / openingAmount);
    }
    const avgDelta = deltas.reduce((a, b) => a + b, 0) / deltas.length;
    return Math.max(0, Math.min(1, 0.5 - avgDelta * 5));
  }

  private adaptStrategy(current: StrategyType, counterpartyAggressiveness: number): StrategyType {
    if (counterpartyAggressiveness > 0.8) return "grim_trigger";
    if (counterpartyAggressiveness > 0.6) return "minimax";
    if (counterpartyAggressiveness < 0.3) return "stackelberg";
    if (counterpartyAggressiveness < 0.15) return "nash_equilibrium";
    return current;
  }

  private recordCompletion(neg: Negotiation): void {
    this.completedCount++;
    this.totalRounds += neg.rounds;
    this.totalSettlementTime += (neg.settledAt! - neg.startedAt);
  }
}
