import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createBackgroundTasks } from './lib/background.js';
import { createPrismaClient } from './lib/prisma.js';
import { createMailer } from './mail/mailer.js';

const config = loadConfig();
const prisma = createPrismaClient(config.databaseUrl);
const background = createBackgroundTasks();
if (config.nodeEnv === 'production') {
  console.warn('[server] no mail transport configured: password reset emails will not be sent');
}
const app = createApp({ config, prisma, mailer: createMailer(config.nodeEnv), background });

const server = app.listen(config.port, () => {
  console.info(`[server] listening on http://localhost:${config.port} (${config.nodeEnv})`);
});

function shutdown(signal: string) {
  console.info(`[server] ${signal} received, shutting down`);
  server.close(() => {
    void background
      .drain()
      .then(() => prisma.$disconnect())
      .finally(() => process.exit(0));
  });
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
