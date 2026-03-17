import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Brain, ArrowRight } from "lucide-react";

interface Negotiation {
  id: string;
  state: string;
  initiatorId: string;
  counterpartyId: string;
  assetType: string;
  currentStrategy: string;
  rounds: number;
  maxRounds: number;
  bids: { bidderId: string; amount: number; timestamp: number }[];
  nashEquilibrium: {
    strategyA: string;
    strategyB: string;
    payoffA: number;
    payoffB: number;
    isPareto: boolean;
  } | null;
  settlementAmount: number | null;
  startedAt: number;
}

const stateColors: Record<string, string> = {
  open: "border-emerald-500/30 text-emerald-400",
  bidding: "border-blue-500/30 text-blue-400",
  counter_offer: "border-amber-500/30 text-amber-400",
  converging: "border-violet-500/30 text-violet-400",
  settled: "border-green-500/30 text-green-400",
  failed: "border-red-500/30 text-red-400",
  timeout: "border-gray-500/30 text-gray-400",
};

const strategyLabels: Record<string, string> = {
  nash_equilibrium: "Nash Eq.",
  minimax: "Minimax",
  tit_for_tat: "Tit-for-Tat",
  grim_trigger: "Grim Trigger",
  bayesian_update: "Bayesian",
  stackelberg: "Stackelberg",
};

export function NegotiationPanel({ negotiations }: { negotiations: Negotiation[] }) {
  if (negotiations.length === 0) {
    return (
      <Card className="bg-gray-900/50 border-gray-800">
        <CardContent className="py-12 text-center">
          <Brain className="w-12 h-12 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500">No active negotiations. The engine will initiate them automatically.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {negotiations.map((neg) => (
        <Card key={neg.id} className="bg-gray-900/50 border-gray-800">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2 text-gray-300">
                <Brain className="w-4 h-4 text-violet-400" />
                <span className="font-mono">{neg.id.slice(0, 8)}</span>
                <Badge variant="outline" className="text-[10px] uppercase">
                  {neg.assetType.replace(/_/g, " ")}
                </Badge>
              </CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className={`text-[10px] ${stateColors[neg.state] ?? ""}`}>
                  {neg.state.replace(/_/g, " ").toUpperCase()}
                </Badge>
                <Badge variant="outline" className="border-gray-700 text-gray-500 text-[10px]">
                  {strategyLabels[neg.currentStrategy] ?? neg.currentStrategy}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Participants */}
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono text-violet-400">{neg.initiatorId.slice(0, 8)}</span>
              <ArrowRight className="w-3 h-3 text-gray-600" />
              <span className="font-mono text-blue-400">{neg.counterpartyId.slice(0, 8)}</span>
              <span className="ml-auto text-gray-500">
                Round {neg.rounds}/{neg.maxRounds}
              </span>
            </div>

            {/* Bid History */}
            {neg.bids.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] text-gray-500 uppercase tracking-wide">Bid History</div>
                <div className="flex gap-1 flex-wrap">
                  {neg.bids.slice(-8).map((bid, i) => (
                    <span
                      key={i}
                      className={`text-xs px-1.5 py-0.5 rounded font-mono ${
                        bid.bidderId === neg.initiatorId
                          ? "bg-violet-500/10 text-violet-400"
                          : "bg-blue-500/10 text-blue-400"
                      }`}
                    >
                      {bid.amount.toFixed(2)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Nash Equilibrium */}
            {neg.nashEquilibrium && (
              <div className="flex items-center gap-3 text-xs bg-gray-800/50 rounded px-2.5 py-1.5">
                <span className="text-gray-500">Nash Eq:</span>
                <span className="text-emerald-400">
                  {neg.nashEquilibrium.strategyA} / {neg.nashEquilibrium.strategyB}
                </span>
                <span className="text-gray-500">→</span>
                <span className="text-amber-400">
                  ({neg.nashEquilibrium.payoffA.toFixed(2)}, {neg.nashEquilibrium.payoffB.toFixed(2)})
                </span>
                {neg.nashEquilibrium.isPareto && (
                  <Badge variant="outline" className="border-green-500/30 text-green-400 text-[10px]">
                    Pareto Optimal
                  </Badge>
                )}
              </div>
            )}

            {/* Settlement */}
            {neg.settlementAmount !== null && (
              <div className="text-xs bg-green-500/10 border border-green-500/20 rounded px-2.5 py-1.5 text-green-400">
                Settled at {neg.settlementAmount.toFixed(2)} COMPUTE
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
