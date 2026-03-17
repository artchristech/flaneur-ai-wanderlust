import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const API = "/api/rhizome";

async function fetchJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

async function postJson(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export function useDashboard() {
  return useQuery({
    queryKey: ["rhizome", "dashboard"],
    queryFn: () => fetchJson(`${API}/dashboard`),
    refetchInterval: 2000,
  });
}

export function useNetworkStats() {
  return useQuery({
    queryKey: ["rhizome", "stats"],
    queryFn: () => fetchJson(`${API}/stats`),
    refetchInterval: 2000,
  });
}

export function useNodes(filters?: { role?: string; status?: string }) {
  const params = new URLSearchParams();
  if (filters?.role) params.set("role", filters.role);
  if (filters?.status) params.set("status", filters.status);
  return useQuery({
    queryKey: ["rhizome", "nodes", filters],
    queryFn: () => fetchJson(`${API}/nodes?${params}`),
    refetchInterval: 3000,
  });
}

export function useNegotiations(state?: string) {
  const params = state ? `?state=${state}` : "";
  return useQuery({
    queryKey: ["rhizome", "negotiations", state],
    queryFn: () => fetchJson(`${API}/negotiations${params}`),
    refetchInterval: 3000,
  });
}

export function useMarkets(assetClass?: string) {
  const params = assetClass ? `?assetClass=${assetClass}` : "";
  return useQuery({
    queryKey: ["rhizome", "markets", assetClass],
    queryFn: () => fetchJson(`${API}/markets${params}`),
    refetchInterval: 2000,
  });
}

export function useMarketAnalytics() {
  return useQuery({
    queryKey: ["rhizome", "markets", "analytics"],
    queryFn: () => fetchJson(`${API}/markets/analytics`),
    refetchInterval: 5000,
  });
}

export function useArbitrage() {
  return useQuery({
    queryKey: ["rhizome", "arbitrage"],
    queryFn: () => fetchJson(`${API}/arbitrage`),
    refetchInterval: 2000,
  });
}

export function useTransactions(limit: number = 20) {
  return useQuery({
    queryKey: ["rhizome", "transactions", limit],
    queryFn: () => fetchJson(`${API}/transactions?limit=${limit}`),
    refetchInterval: 2000,
  });
}

export function useProtocolStats() {
  return useQuery({
    queryKey: ["rhizome", "protocol-stats"],
    queryFn: () => fetchJson(`${API}/transactions/stats/protocol`),
    refetchInterval: 3000,
  });
}

export function useSpawnNode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { role: string; computeUnits: number; ttlSeconds?: number }) =>
      postJson(`${API}/nodes/spawn`, { ...body, parentId: null }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rhizome"] }),
  });
}

export function useSpawnSwarm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { role: string; count: number; computePerNode?: number; ttlSeconds?: number }) =>
      postJson(`${API}/nodes/swarm`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rhizome"] }),
  });
}

export function useBootNetwork() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => postJson(`${API}/boot`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rhizome"] }),
  });
}
