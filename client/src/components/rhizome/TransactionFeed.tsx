import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRightLeft } from "lucide-react";
import { useProtocolStats } from "@/hooks/use-rhizome";

interface Transaction {
  id: string;
  type: string;
  status: string;
  fromAgentId: string;
  toAgentId: string;
  assetClass: string;
  amount: number;
  fee: number;
  initiatedAt: number;
  completedAt: number | null;
}

const typeColors: Record<string, string> = {
  naas_negotiation: "border-violet-500/30 text-violet-400",
  liquidity_route: "border-blue-500/30 text-blue-400",
  identity_lease: "border-rose-500/30 text-rose-400",
  compute_swap: "border-emerald-500/30 text-emerald-400",
  data_exchange: "border-amber-500/30 text-amber-400",
};

const statusIndicators: Record<string, string> = {
  initiated: "bg-gray-500",
  validating: "bg-amber-500",
  executing: "bg-blue-500",
  settling: "bg-violet-500",
  completed: "bg-emerald-500",
  reverted: "bg-red-500",
  disputed: "bg-red-600",
};

const typeLabels: Record<string, string> = {
  naas_negotiation: "NaaS",
  liquidity_route: "Liquidity",
  identity_lease: "ID Lease",
  compute_swap: "Swap",
  data_exchange: "Data Xchg",
};

export function TransactionFeed({ transactions }: { transactions: Transaction[] }) {
  const { data: protocolStats } = useProtocolStats();

  return (
    <div className="space-y-4">
      {/* Protocol Summary */}
      {protocolStats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MiniStat label="Total Processed" value={protocolStats.completedTransactions} />
          <MiniStat label="Volume" value={`${protocolStats.totalVolumeProcessed.toFixed(2)}`} />
          <MiniStat label="Fees Collected" value={`${protocolStats.totalFeesCollected.toFixed(4)}`} />
          <MiniStat label="Avg Latency" value={`${protocolStats.averageLatencyMs}ms`} />
        </div>
      )}

      {/* Type Breakdown */}
      {protocolStats?.byType && Object.keys(protocolStats.byType).length > 0 && (
        <Card className="bg-gray-900/50 border-gray-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-gray-300">Revenue by Type</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {Object.entries(protocolStats.byType).map(([type, data]: [string, any]) => (
                <div key={type} className="bg-gray-800/50 rounded px-3 py-2">
                  <div className="text-[10px] text-gray-500 uppercase mb-1">
                    {typeLabels[type] ?? type}
                  </div>
                  <div className="text-sm font-mono text-white">{data.count} txns</div>
                  <div className="text-xs text-gray-500">
                    Vol: {data.volume.toFixed(2)} · Fee: {data.fees.toFixed(4)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Transaction Feed */}
      <Card className="bg-gray-900/50 border-gray-800">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2 text-gray-300">
            <ArrowRightLeft className="w-4 h-4 text-emerald-400" />
            Live Transaction Feed
            <Badge variant="outline" className="ml-auto border-gray-700 text-gray-500 text-xs">
              {transactions.length} recent
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1 max-h-96 overflow-y-auto">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center gap-2 text-xs px-2.5 py-1.5 rounded bg-gray-800/30 hover:bg-gray-800/50 transition-colors"
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusIndicators[tx.status] ?? "bg-gray-500"}`} />
                <Badge variant="outline" className={`text-[10px] ${typeColors[tx.type] ?? ""}`}>
                  {typeLabels[tx.type] ?? tx.type}
                </Badge>
                <span className="font-mono text-gray-500">
                  {tx.fromAgentId.slice(0, 6)}
                </span>
                <span className="text-gray-700">→</span>
                <span className="font-mono text-gray-500">
                  {tx.toAgentId.slice(0, 6)}
                </span>
                <span className="font-mono text-white ml-auto">
                  {tx.amount.toFixed(2)}
                </span>
                <span className="text-gray-600 text-[10px]">
                  fee: {tx.fee.toFixed(4)}
                </span>
                <span className="text-gray-700 text-[10px] w-16 text-right">
                  {tx.completedAt
                    ? `${tx.completedAt - tx.initiatedAt}ms`
                    : tx.status}
                </span>
              </div>
            ))}
            {transactions.length === 0 && (
              <p className="text-gray-600 text-sm text-center py-6">
                No transactions yet. The simulation will generate them automatically.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-gray-900/50 border border-gray-800 rounded-lg px-3 py-2">
      <div className="text-[10px] text-gray-500 uppercase tracking-wide">{label}</div>
      <div className="text-lg font-mono font-bold text-white">{value}</div>
    </div>
  );
}
