import { randomUUID } from "crypto";
import type {
  Transaction,
  TransactionType,
  TransactionStatus,
  AssetClass,
} from "../../shared/rhizome-types";

/**
 * A2A Transaction Protocol
 *
 * Handles the full lifecycle of agent-to-agent transactions:
 * NaaS negotiations, liquidity routing, compute swaps, and data exchanges.
 * Acts as the central clearinghouse with micro-fee collection.
 */
export class TransactionProtocol {
  private transactions: Map<string, Transaction> = new Map();
  private tpsWindow: number[] = [];
  private static readonly FEE_SCHEDULE: Record<TransactionType, number> = {
    naas_negotiation: 0.005,     // 50 bps
    liquidity_route: 0.0003,     // 3 bps
    identity_lease: 0.01,        // 100 bps
    compute_swap: 0.0005,        // 5 bps
    data_exchange: 0.001,        // 10 bps
  };

  /**
   * Initiate a new A2A transaction.
   */
  createTransaction(
    type: TransactionType,
    fromAgentId: string,
    toAgentId: string,
    assetClass: AssetClass,
    amount: number,
    brokerNodeId?: string,
    negotiationId?: string,
  ): Transaction {
    const fee = amount * TransactionProtocol.FEE_SCHEDULE[type];

    const tx: Transaction = {
      id: randomUUID(),
      type,
      status: "initiated",
      fromAgentId,
      toAgentId,
      brokerNodeId: brokerNodeId ?? null,
      assetClass,
      amount,
      fee: Math.round(fee * 10000) / 10000,
      initiatedAt: Date.now(),
      completedAt: null,
      negotiationId: negotiationId ?? null,
    };

    this.transactions.set(tx.id, tx);
    return tx;
  }

  /**
   * Advance a transaction through its lifecycle states.
   */
  advanceTransaction(txId: string): Transaction | null {
    const tx = this.transactions.get(txId);
    if (!tx) return null;

    const stateFlow: Record<string, TransactionStatus> = {
      initiated: "validating",
      validating: "executing",
      executing: "settling",
      settling: "completed",
    };

    const nextState = stateFlow[tx.status];
    if (!nextState) return tx;

    tx.status = nextState;
    if (nextState === "completed") {
      tx.completedAt = Date.now();
      this.tpsWindow.push(Date.now());
      // Clean old TPS entries (keep last 60s)
      const cutoff = Date.now() - 60000;
      this.tpsWindow = this.tpsWindow.filter(t => t > cutoff);
    }

    return tx;
  }

  /**
   * Fast-path: execute a transaction through all states immediately.
   */
  executeImmediate(
    type: TransactionType,
    fromAgentId: string,
    toAgentId: string,
    assetClass: AssetClass,
    amount: number,
    brokerNodeId?: string,
  ): Transaction {
    const tx = this.createTransaction(type, fromAgentId, toAgentId, assetClass, amount, brokerNodeId);
    this.advanceTransaction(tx.id); // -> validating
    this.advanceTransaction(tx.id); // -> executing
    this.advanceTransaction(tx.id); // -> settling
    this.advanceTransaction(tx.id); // -> completed
    return tx;
  }

  /**
   * Revert a transaction (for dispute resolution).
   */
  revertTransaction(txId: string): Transaction | null {
    const tx = this.transactions.get(txId);
    if (!tx || tx.status === "completed") return null;
    tx.status = "reverted";
    return tx;
  }

  /**
   * Get transaction by ID.
   */
  getTransaction(txId: string): Transaction | undefined {
    return this.transactions.get(txId);
  }

  /**
   * Get transactions, optionally filtered.
   */
  getTransactions(filters?: {
    type?: TransactionType;
    status?: TransactionStatus;
    agentId?: string;
    limit?: number;
  }): Transaction[] {
    let txs = Array.from(this.transactions.values());

    if (filters?.type) txs = txs.filter(t => t.type === filters.type);
    if (filters?.status) txs = txs.filter(t => t.status === filters.status);
    if (filters?.agentId) {
      txs = txs.filter(t => t.fromAgentId === filters.agentId || t.toAgentId === filters.agentId);
    }

    txs.sort((a, b) => b.initiatedAt - a.initiatedAt);
    if (filters?.limit) txs = txs.slice(0, filters.limit);

    return txs;
  }

  /**
   * Get protocol-level analytics.
   */
  getProtocolStats(): {
    totalTransactions: number;
    completedTransactions: number;
    totalVolumeProcessed: number;
    totalFeesCollected: number;
    transactionsPerSecond: number;
    byType: Record<string, { count: number; volume: number; fees: number }>;
    averageLatencyMs: number;
  } {
    const txs = Array.from(this.transactions.values());
    const completed = txs.filter(t => t.status === "completed");

    const totalVolume = completed.reduce((s, t) => s + t.amount, 0);
    const totalFees = completed.reduce((s, t) => s + t.fee, 0);

    // TPS from sliding window
    const cutoff = Date.now() - 60000;
    const recentCompletions = this.tpsWindow.filter(t => t > cutoff).length;
    const tps = recentCompletions / 60;

    // Average latency
    const latencies = completed
      .filter(t => t.completedAt)
      .map(t => t.completedAt! - t.initiatedAt);
    const avgLatency = latencies.length > 0
      ? latencies.reduce((a, b) => a + b, 0) / latencies.length
      : 0;

    // By type breakdown
    const byType: Record<string, { count: number; volume: number; fees: number }> = {};
    for (const tx of completed) {
      if (!byType[tx.type]) byType[tx.type] = { count: 0, volume: 0, fees: 0 };
      byType[tx.type].count++;
      byType[tx.type].volume += tx.amount;
      byType[tx.type].fees += tx.fee;
    }

    // Round all values
    for (const entry of Object.values(byType)) {
      entry.volume = Math.round(entry.volume * 100) / 100;
      entry.fees = Math.round(entry.fees * 10000) / 10000;
    }

    return {
      totalTransactions: txs.length,
      completedTransactions: completed.length,
      totalVolumeProcessed: Math.round(totalVolume * 100) / 100,
      totalFeesCollected: Math.round(totalFees * 10000) / 10000,
      transactionsPerSecond: Math.round(tps * 100) / 100,
      byType,
      averageLatencyMs: Math.round(avgLatency),
    };
  }
}
