import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import rhizomeRoutes from "./rhizome/routes";
import { rhizome } from "./rhizome/orchestrator";

export async function registerRoutes(app: Express): Promise<Server> {
  // Mount the Rhizome Protocol API
  app.use("/api/rhizome", rhizomeRoutes);

  // Auto-boot the Rhizome network on server start
  rhizome.boot();

  const httpServer = createServer(app);

  return httpServer;
}
