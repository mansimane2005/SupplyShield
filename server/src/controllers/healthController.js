import { env } from '../config/env.js';
import { getDatabaseHealth } from '../config/db.js';

export const getHealthStatus = (_req, res) => {
  const database = getDatabaseHealth();
  const isHealthy = database.connected;

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    service: 'SupplyShield API',
    status: isHealthy ? 'ok' : 'degraded',
    environment: env.nodeEnv,
    database,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};
