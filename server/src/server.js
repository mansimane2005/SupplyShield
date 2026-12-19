import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';

let server;

const startServer = async () => {
  await connectDatabase();

  server = app.listen(env.port, () => {
    console.log(
      `[SERVER] SupplyShield API running in ${env.nodeEnv} mode on http://localhost:${env.port}`
    );
  });
};

const shutdown = async (signal) => {
  console.log(`\n[SERVER] Received ${signal}. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await disconnectDatabase();
      console.log('[SERVER] Shutdown complete.');
      process.exit(0);
    });
  } else {
    await disconnectDatabase();
    process.exit(0);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  console.error(`[SERVER] Unhandled rejection: ${message}`);
  shutdown('unhandledRejection');
});

startServer().catch((error) => {
  console.error(`[SERVER] Startup aborted: ${error.message}`);
  process.exit(1);
});
