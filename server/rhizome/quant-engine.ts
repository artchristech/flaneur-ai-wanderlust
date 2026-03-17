import { randomUUID } from "crypto";
import type {
  AssetClass,
  PricingTick,
  ArbitrageOpportunity,
} from "../../shared/rhizome-types";

/**
 * Quantitative Modeling Engine
 *
 * Ingests real-time pricing data across compute, data storage, and synthetic assets.
 * Identifies arbitrage opportunities across regions and asset classes.
 * Implements VWAP, EMA, and spread analytics for market-making.
 */

interface MarketBook {
  assetClass: AssetClass;
  region: string;
  ticks: PricingTick[];
  ema12: number;
  ema26: number;
  vwap: number;
  volatility: number;
}

export class QuantEngine {
  private books: Map<string, MarketBook> = new Map();
  private opportunities: Map<string, ArbitrageOpportunity> = new Map();
  private executedArbitrage: number = 0;
  private totalVolumeRouted: number = 0;
  private totalFeesCollected: number = 0;

  private static readonly REGIONS = [
    "us-east", "us-west", "eu-west", "eu-central",
    "ap-southeast", "ap-northeast", "sa-east",
  ];

  private static readonly FEE_RATE = 0.0003; // 3 basis points per transaction

  constructor() {
    this.initializeMarkets();
  }

  /**
   * Ingest a new pricing tick and update all analytics.
   */
  ingestTick(tick: PricingTick): void {
    const key = `${tick.assetClass}:${tick.region}`;
    let book = this.books.get(key);

    if (!book) {
      book = {
        assetClass: tick.assetClass,
        region: tick.region,
        ticks: [],
        ema12: tick.price,
        ema26: tick.price,
        vwap: tick.price,
        volatility: 0,
      };
      this.books.set(key, book);
    }

    book.ticks.push(tick);
    if (book.ticks.length > 500) book.ticks.shift();

    // Update EMA (Exponential Moving Average)
    const k12 = 2 / (12 + 1);
    const k26 = 2 / (26 + 1);
    book.ema12 = tick.price * k12 + book.ema12 * (1 - k12);
    book.ema26 = tick.price * k26 + book.ema26 * (1 - k26);

    // Update VWAP (Volume-Weighted Average Price)
    const recentTicks = book.ticks.slice(-50);
    const totalVolume = recentTicks.reduce((s, t) => s + t.volume, 0);
    book.vwap = totalVolume > 0
      ? recentTicks.reduce((s, t) => s + t.price * t.volume, 0) / totalVolume
      : tick.price;

    // Update volatility (rolling standard deviation)
    if (recentTicks.length >= 10) {
      const prices = recentTicks.map(t => t.price);
      const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
      const variance = prices.reduce((s, p) => s + (p - mean) ** 2, 0) / prices.length;
      book.volatility = Math.sqrt(variance) / mean; // normalized volatility
    }
  }

  /**
   * Scan all market books for cross-region arbitrage opportunities.
   */
  scanArbitrage(minSpreadPct: number = 0.005): ArbitrageOpportunity[] {
    const newOpportunities: ArbitrageOpportunity[] = [];
    const assetClasses = Array.from(new Set(Array.from(this.books.values()).map(b => b.assetClass)));

    for (const asset of assetClasses) {
      const regional = Array.from(this.books.values()).filter(b => b.assetClass === asset);

      for (let i = 0; i < regional.length; i++) {
        for (let j = i + 1; j < regional.length; j++) {
          const a = regional[i];
          const b = regional[j];

          // Check both directions
          for (const [buy, sell] of [[a, b], [b, a]]) {
            if (buy.vwap <= 0 || sell.vwap <= 0) continue;
            const spread = (sell.vwap - buy.vwap) / buy.vwap;

            if (spread > minSpreadPct) {
              const volume = Math.min(
                buy.ticks[buy.ticks.length - 1]?.volume ?? 0,
                sell.ticks[sell.ticks.length - 1]?.volume ?? 0,
              );
              const estimatedProfit = volume * spread * buy.vwap;
              const confidence = this.computeArbitrageConfidence(buy, sell, spread);

              const opp: ArbitrageOpportunity = {
                id: randomUUID(),
                assetClass: asset,
                buyRegion: buy.region,
                sellRegion: sell.region,
                buyPrice: Math.round(buy.vwap * 10000) / 10000,
                sellPrice: Math.round(sell.vwap * 10000) / 10000,
                spread: Math.round(spread * 10000) / 10000,
                estimatedProfit: Math.round(estimatedProfit * 100) / 100,
                confidence,
                detectedAt: Date.now(),
                expiresAt: Date.now() + 30000, // 30s expiry
                executed: false,
              };

              this.opportunities.set(opp.id, opp);
              newOpportunities.push(opp);
            }
          }
        }
      }
    }

    return newOpportunities;
  }

  /**
   * Execute an arbitrage opportunity — simulates the cross-region trade.
   */
  executeArbitrage(opportunityId: string): {
    success: boolean;
    profit: number;
    fee: number;
  } | null {
    const opp = this.opportunities.get(opportunityId);
    if (!opp || opp.executed || Date.now() > opp.expiresAt) return null;

    opp.executed = true;
    this.executedArbitrage++;

    const fee = opp.estimatedProfit * QuantEngine.FEE_RATE;
    const netProfit = opp.estimatedProfit - fee;
    this.totalVolumeRouted += opp.buyPrice + opp.sellPrice;
    this.totalFeesCollected += fee;

    return {
      success: true,
      profit: Math.round(netProfit * 100) / 100,
      fee: Math.round(fee * 100) / 100,
    };
  }

  /**
   * Get market summary for a specific asset class.
   */
  getMarketSummary(assetClass?: AssetClass): MarketBook[] {
    const books = Array.from(this.books.values());
    return assetClass ? books.filter(b => b.assetClass === assetClass) : books;
  }

  /**
   * Get all detected arbitrage opportunities.
   */
  getOpportunities(includeExpired: boolean = false): ArbitrageOpportunity[] {
    const opps = Array.from(this.opportunities.values());
    if (includeExpired) return opps;
    return opps.filter(o => !o.executed && Date.now() <= o.expiresAt);
  }

  /**
   * Get quantitative analytics for the engine.
   */
  getAnalytics(): {
    marketsTracked: number;
    totalTicks: number;
    arbitrageDetected: number;
    arbitrageExecuted: number;
    totalVolumeRouted: number;
    totalFeesCollected: number;
    topVolatileMarkets: { asset: string; region: string; volatility: number }[];
  } {
    const books = Array.from(this.books.values());
    const totalTicks = books.reduce((s, b) => s + b.ticks.length, 0);
    const sorted = [...books].sort((a, b) => b.volatility - a.volatility);

    return {
      marketsTracked: books.length,
      totalTicks,
      arbitrageDetected: this.opportunities.size,
      arbitrageExecuted: this.executedArbitrage,
      totalVolumeRouted: Math.round(this.totalVolumeRouted * 100) / 100,
      totalFeesCollected: Math.round(this.totalFeesCollected * 100) / 100,
      topVolatileMarkets: sorted.slice(0, 5).map(b => ({
        asset: b.assetClass,
        region: b.region,
        volatility: Math.round(b.volatility * 10000) / 10000,
      })),
    };
  }

  /**
   * Simulate market activity — generates realistic pricing ticks.
   */
  simulateMarketTick(): PricingTick[] {
    const ticks: PricingTick[] = [];
    const basePrices: Record<AssetClass, number> = {
      compute_gpu: 2.50,
      compute_cpu: 0.08,
      data_storage: 0.023,
      bandwidth: 0.09,
      api_calls: 0.002,
      synthetic_asset: 15.0,
      model_inference: 0.03,
    };

    for (const [key, book] of Array.from(this.books.entries())) {
      const lastPrice = book.ticks.length > 0 ? book.ticks[book.ticks.length - 1].price : (basePrices[book.assetClass as keyof typeof basePrices] ?? 1.0);
      // Random walk with mean reversion
      const meanPrice = basePrices[book.assetClass as keyof typeof basePrices] ?? 1.0;
      const noise = (Math.random() - 0.5) * 0.02 * lastPrice;
      const reversion = (meanPrice - lastPrice) * 0.01;
      const newPrice = Math.max(0.001, lastPrice + noise + reversion);

      const tick: PricingTick = {
        assetClass: book.assetClass,
        price: Math.round(newPrice * 10000) / 10000,
        volume: Math.round(Math.random() * 1000 + 100),
        timestamp: Date.now(),
        source: "rhizome-sim",
        region: book.region,
      };

      this.ingestTick(tick);
      ticks.push(tick);
    }

    return ticks;
  }

  // --- Private ---

  private initializeMarkets(): void {
    const assetClasses: AssetClass[] = [
      "compute_gpu", "compute_cpu", "data_storage",
      "bandwidth", "api_calls", "model_inference",
    ];

    const basePrices: Record<string, number> = {
      compute_gpu: 2.50,
      compute_cpu: 0.08,
      data_storage: 0.023,
      bandwidth: 0.09,
      api_calls: 0.002,
      model_inference: 0.03,
    };

    for (const asset of assetClasses) {
      for (const region of QuantEngine.REGIONS) {
        const regionMultiplier = 0.9 + Math.random() * 0.2; // ±10% regional variance
        const price = (basePrices[asset] ?? 1.0) * regionMultiplier;
        const tick: PricingTick = {
          assetClass: asset,
          price: Math.round(price * 10000) / 10000,
          volume: Math.round(Math.random() * 500 + 100),
          timestamp: Date.now(),
          source: "rhizome-init",
          region,
        };
        this.ingestTick(tick);
      }
    }
  }

  private computeArbitrageConfidence(buy: MarketBook, sell: MarketBook, spread: number): number {
    // Higher confidence when: low volatility, high volume, large spread
    const volFactor = 1 - Math.min(1, (buy.volatility + sell.volatility) * 5);
    const spreadFactor = Math.min(1, spread * 20);
    const tickCount = Math.min(1, (buy.ticks.length + sell.ticks.length) / 100);
    return Math.round(Math.max(0, Math.min(1, (volFactor * 0.4 + spreadFactor * 0.4 + tickCount * 0.2))) * 100) / 100;
  }
}
