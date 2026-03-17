import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Network, Radio, Brain, TrendingUp, Cpu, Router } from "lucide-react";

interface AgentNode {
  id: string;
  role: string;
  status: string;
  computeUnits: number;
  connections: string[];
  spawnedAt: number;
}

interface KnowledgePacket {
  id: string;
  type: string;
  originNodeId: string;
  timestamp: number;
  propagationCount: number;
  payload: Record<string, unknown>;
}

const roleIcons: Record<string, React.ReactNode> = {
  broker: <Brain className="w-4 h-4" />,
  quant: <TrendingUp className="w-4 h-4" />,
  router: <Router className="w-4 h-4" />,
  sentinel: <Radio className="w-4 h-4" />,
  spawner: <Cpu className="w-4 h-4" />,
};

const roleColors: Record<string, string> = {
  broker: "bg-violet-500/20 text-violet-400 border-violet-500/30",
  quant: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  router: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  sentinel: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  spawner: "bg-rose-500/20 text-rose-400 border-rose-500/30",
};

const statusColors: Record<string, string> = {
  active: "bg-emerald-500",
  negotiating: "bg-violet-500",
  idle: "bg-gray-500",
  initializing: "bg-amber-500",
  dissolving: "bg-red-500",
  error: "bg-red-600",
};

export function NetworkTopology({
  nodes,
  knowledge,
}: {
  nodes: AgentNode[];
  knowledge: KnowledgePacket[];
}) {
  const roleGroups = nodes.reduce<Record<string, AgentNode[]>>((acc, node) => {
    (acc[node.role] ??= []).push(node);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {/* Node Grid by Role */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.entries(roleGroups).map(([role, group]) => (
          <Card key={role} className="bg-gray-900/50 border-gray-800">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <span className={roleColors[role]?.split(" ")[1] ?? "text-gray-400"}>
                  {roleIcons[role] ?? <Network className="w-4 h-4" />}
                </span>
                <span className="uppercase tracking-wide text-gray-300">
                  {role}s
                </span>
                <Badge variant="outline" className="ml-auto border-gray-700 text-gray-500 text-xs">
                  {group.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {group.slice(0, 10).map((node) => (
                <div
                  key={node.id}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border ${roleColors[role] ?? "bg-gray-800 border-gray-700"}`}
                >
                  <span className={`w-2 h-2 rounded-full ${statusColors[node.status] ?? "bg-gray-500"}`} />
                  <span className="text-xs font-mono text-gray-300 flex-1 truncate">
                    {node.id.slice(0, 8)}
                  </span>
                  <span className="text-xs text-gray-500">
                    {node.computeUnits} CU
                  </span>
                  <span className="text-xs text-gray-600">
                    {node.connections.length} peers
                  </span>
                </div>
              ))}
              {group.length > 10 && (
                <div className="text-xs text-gray-600 text-center">
                  +{group.length - 10} more
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Knowledge Propagation Feed */}
      <Card className="bg-gray-900/50 border-gray-800">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2 text-gray-300">
            <Radio className="w-4 h-4 text-cyan-400" />
            Knowledge Propagation Feed
          </CardTitle>
        </CardHeader>
        <CardContent>
          {knowledge.length === 0 ? (
            <p className="text-gray-600 text-sm">No knowledge packets yet...</p>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {knowledge.slice().reverse().map((pkt) => (
                <div
                  key={pkt.id}
                  className="flex items-center gap-2 text-xs px-2 py-1 rounded bg-gray-800/50"
                >
                  <Badge variant="outline" className="border-cyan-500/30 text-cyan-400 text-[10px]">
                    {pkt.type}
                  </Badge>
                  <span className="font-mono text-gray-500">
                    from {pkt.originNodeId.slice(0, 8)}
                  </span>
                  <span className="text-gray-600">
                    → {pkt.propagationCount} nodes reached
                  </span>
                  <span className="ml-auto text-gray-600">
                    {new Date(pkt.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
