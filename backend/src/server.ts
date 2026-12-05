import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createBackgroundTasks } from './lib/background.js';
import { createPrismaClient } from './lib/prisma.js';
import { ConsoleMailer } from './mail/mailer.js';

const config = loadConfig();
const prisma = createPrismaClient(config.databaseUrl);
const background = createBackgroundTasks();
const app = createApp({ config, prisma, mailer: new ConsoleMailer(), background });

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
