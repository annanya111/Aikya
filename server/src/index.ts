import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServerApp } from './app.js';
import { logger } from './utils/logger.js';

// Load server/.env automatically in local dev and production without extra dependencies.
// Existing process.env values (e.g., from Render or shell) take precedence and are never overwritten.
// Never logs environment variable values or secrets.
const serverEnvPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env');
if (fs.existsSync(serverEnvPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(serverEnvPath);
}

const instance = createServerApp();

const HOST = '0.0.0.0';

instance.server.listen(instance.config.PORT, HOST, () => {
  logger.info('Signalling server listening', {
    host: HOST,
    port: instance.config.PORT,
    env: instance.config.NODE_ENV,
  });
});

let shuttingDown = false;
function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Received ${signal}, shutting down gracefully`);
  const forceTimer = setTimeout(() => {
    logger.warn('Graceful shutdown timed out, exiting');
    process.exit(1);
  }, 10_000);
  forceTimer.unref();

  void instance
    .close()
    .then(() => {
      clearTimeout(forceTimer);
      process.exit(0);
    })
    .catch((err) => {
      logger.error('Error during graceful shutdown', err);
      clearTimeout(forceTimer);
      process.exit(1);
    });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
