import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, ArrowUpRight, ArrowDownRight } from "lucide-react";

interface MarketBook {
  assetClass: string;
  region: string;
  ema12: number;
  ema26: number;
  vwap: number;
  volatility: number;
}

interface ArbitrageOpportunity {
  id: string;
  assetClass: string;
  buyRegion: string;
  sellRegion: string;
  buyPrice: number;
  sellPrice: number;
  spread: number;
  estimatedProfit: number;
  confidence: number;
  executed: boolean;
}

const assetLabels: Record<string, string> = {
  compute_gpu: "GPU Compute",
  compute_cpu: "CPU Compute",
  data_storage: "Storage",
  bandwidth: "Bandwidth",
  api_calls: "API Calls",
  model_inference: "Inference",
  synthetic_asset: "Synthetic",
};

export function MarketPanel({
  markets,
  opportunities,
}: {
  markets: MarketBook[];
  opportunities: ArbitrageOpportunity[];
}) {
  // Group by asset class
  const byAsset = markets.reduce<Record<string, MarketBook[]>>((acc, m) => {
    (acc[m.assetClass] ??= []).push(m);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {/* Arbitrage Opportunities */}
      {opportunities.length > 0 && (
        <Card className="bg-gray-900/50 border-amber-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-amber-400">
              <ArrowUpRight className="w-4 h-4" />
              Live Arbitrage Opportunities
              <Badge variant="outline" className="ml-auto border-amber-500/30 text-amber-400 text-xs">
                {opportunities.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {opportunities.map((opp) => (
                <div
                  key={opp.id}
                  className="flex items-center gap-2 text-xs px-2.5 py-1.5 rounded bg-gray-800/50"
                >
                  <Badge variant="outline" className="border-gray-700 text-gray-400 text-[10px]">
                    {assetLabels[opp.assetClass] ?? opp.assetClass}
                  </Badge>
                  <span className="text-emerald-400">{opp.buyRegion}</span>
                  <span className="text-gray-600">→</span>
                  <span className="text-violet-400">{opp.sellRegion}</span>
                  <span className="text-gray-500 ml-auto">
                    spread: {(opp.spread * 100).toFixed(2)}%
                  </span>
                  <span className="text-amber-400 font-mono">
                    +{opp.estimatedProfit.toFixed(2)}
                  </span>
                  <ConfidenceBar confidence={opp.confidence} />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Market Books by Asset */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {Object.entries(byAsset).map(([asset, books]) => (
          <Card key={asset} className="bg-gray-900/50 border-gray-800">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2 text-gray-300">
                <TrendingUp className="w-4 h-4 text-blue-400" />
                {assetLabels[asset] ?? asset}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                {books.map((book) => {
                  const trend = book.ema12 > book.ema26;
                  return (
                    <div
                      key={`${book.assetClass}-${book.region}`}
                      className="flex items-center gap-2 text-xs px-2 py-1 rounded bg-gray-800/30"
                    >
                      <span className="text-gray-500 w-20 truncate">{book.region}</span>
                      <span className="font-mono text-white flex-1 text-right">
                        {book.vwap.toFixed(4)}
                      </span>
                      {trend ? (
                        <ArrowUpRight className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <ArrowDownRight className="w-3 h-3 text-red-400" />
                      )}
                      <span className={`text-[10px] w-14 text-right ${book.volatility > 0.01 ? "text-amber-400" : "text-gray-600"}`}>
                        σ {(book.volatility * 100).toFixed(2)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function ConfidenceBar({ confidence }: { confidence: number }) {
  const pct = Math.round(confidence * 100);
  const color = pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="flex items-center gap-1">
      <div className="w-12 h-1.5 bg-gray-800 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[10px] text-gray-600 w-7">{pct}%</span>
    </div>
  );
}
