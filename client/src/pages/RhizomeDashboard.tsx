import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Activity,
  Network,
  Brain,
  TrendingUp,
  Zap,
  ArrowRightLeft,
  Plus,
  Radio,
} from "lucide-react";
import {
  useDashboard,
  useSpawnNode,
  useSpawnSwarm,
} from "@/hooks/use-rhizome";
import { NetworkTopology } from "@/components/rhizome/NetworkTopology";
import { NegotiationPanel } from "@/components/rhizome/NegotiationPanel";
import { MarketPanel } from "@/components/rhizome/MarketPanel";
import { TransactionFeed } from "@/components/rhizome/TransactionFeed";

const RhizomeDashboard = () => {
  const { data: dashboard, isLoading } = useDashboard();
  const spawnNode = useSpawnNode();
  const spawnSwarm = useSpawnSwarm();
  const [activeTab, setActiveTab] = useState("overview");

  if (isLoading || !dashboard) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <Radio className="w-12 h-12 text-emerald-400 animate-pulse mx-auto mb-4" />
          <p className="text-gray-400 text-lg">Initializing Rhizome Network...</p>
        </div>
      </div>
    );
  }

  const stats = dashboard.stats;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500/20 rounded-lg flex items-center justify-center">
              <Network className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Rhizome Protocol</h1>
              <p className="text-xs text-gray-500">v1.0 — Autonomous Brokerage Architecture</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant="outline" className="border-emerald-500/30 text-emerald-400 bg-emerald-500/5">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full mr-1.5 animate-pulse" />
              {dashboard.isRunning ? "LIVE" : "STOPPED"}
            </Badge>
            <Badge variant="outline" className="border-gray-700 text-gray-400">
              Tick #{dashboard.simulationTick}
            </Badge>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <StatCard
            label="Active Nodes"
            value={stats.activeNodes}
            sub={`/ ${stats.totalNodes} total`}
            icon={<Network className="w-4 h-4" />}
            color="emerald"
          />
          <StatCard
            label="Negotiations"
            value={stats.negotiationsInFlight}
            sub={`~${stats.averageNegotiationRounds} rounds avg`}
            icon={<Brain className="w-4 h-4" />}
            color="violet"
          />
          <StatCard
            label="TPS"
            value={stats.transactionsPerSecond.toFixed(1)}
            sub="transactions/sec"
            icon={<Zap className="w-4 h-4" />}
            color="amber"
          />
          <StatCard
            label="Volume Routed"
            value={formatNumber(stats.totalVolumeRouted)}
            sub="COMPUTE"
            icon={<ArrowRightLeft className="w-4 h-4" />}
            color="blue"
          />
          <StatCard
            label="Fees Collected"
            value={formatNumber(stats.totalFeesCollected)}
            sub="COMPUTE"
            icon={<TrendingUp className="w-4 h-4" />}
            color="rose"
          />
          <StatCard
            label="Arbitrage"
            value={stats.arbitrageOpportunitiesExecuted}
            sub={`/ ${stats.arbitrageOpportunitiesDetected} detected`}
            icon={<Activity className="w-4 h-4" />}
            color="cyan"
          />
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            className="border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
            onClick={() => spawnNode.mutate({ role: "broker", computeUnits: 50 })}
          >
            <Plus className="w-3 h-3 mr-1" /> Spawn Broker
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-violet-500/30 text-violet-400 hover:bg-violet-500/10"
            onClick={() => spawnNode.mutate({ role: "quant", computeUnits: 80 })}
          >
            <Plus className="w-3 h-3 mr-1" /> Spawn Quant
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
            onClick={() => spawnSwarm.mutate({ role: "broker", count: 5, computePerNode: 20, ttlSeconds: 60 })}
          >
            <Zap className="w-3 h-3 mr-1" /> Spawn Swarm (5)
          </Button>
        </div>

        {/* Main Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-gray-900 border border-gray-800">
            <TabsTrigger value="overview" className="data-[state=active]:bg-gray-800">
              <Network className="w-4 h-4 mr-1.5" /> Topology
            </TabsTrigger>
            <TabsTrigger value="negotiations" className="data-[state=active]:bg-gray-800">
              <Brain className="w-4 h-4 mr-1.5" /> Negotiations
            </TabsTrigger>
            <TabsTrigger value="markets" className="data-[state=active]:bg-gray-800">
              <TrendingUp className="w-4 h-4 mr-1.5" /> Markets
            </TabsTrigger>
            <TabsTrigger value="transactions" className="data-[state=active]:bg-gray-800">
              <ArrowRightLeft className="w-4 h-4 mr-1.5" /> Transactions
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-4">
            <NetworkTopology
              nodes={dashboard.nodes}
              knowledge={dashboard.recentKnowledge}
            />
          </TabsContent>

          <TabsContent value="negotiations" className="mt-4">
            <NegotiationPanel negotiations={dashboard.activeNegotiations} />
          </TabsContent>

          <TabsContent value="markets" className="mt-4">
            <MarketPanel
              markets={dashboard.marketSummary}
              opportunities={dashboard.arbitrageOpportunities}
            />
          </TabsContent>

          <TabsContent value="transactions" className="mt-4">
            <TransactionFeed transactions={dashboard.recentTransactions} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

// --- Helper Components ---

function StatCard({
  label,
  value,
  sub,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ReactNode;
  color: string;
}) {
  const colorMap: Record<string, string> = {
    emerald: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    violet: "text-violet-400 bg-violet-500/10 border-violet-500/20",
    amber: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    blue: "text-blue-400 bg-blue-500/10 border-blue-500/20",
    rose: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    cyan: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
  };
  const cls = colorMap[color] ?? colorMap.emerald;

  return (
    <Card className={`border ${cls.split(" ").slice(2).join(" ")} bg-gray-900/50`}>
      <CardContent className="p-3">
        <div className="flex items-center gap-1.5 mb-1">
          <span className={cls.split(" ")[0]}>{icon}</span>
          <span className="text-xs text-gray-500 uppercase tracking-wide">{label}</span>
        </div>
        <div className="text-xl font-bold text-white">{value}</div>
        <div className="text-xs text-gray-500">{sub}</div>
      </CardContent>
    </Card>
  );
}

function formatNumber(n: number): string {
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return n.toFixed(2);
}

export default RhizomeDashboard;
