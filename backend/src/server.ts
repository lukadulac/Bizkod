import 'dotenv/config';
import { createApp } from './app.js';
import { createAppContext } from './app-context.js';
import { loadConfig } from './config/env.js';
import { startJobTimer } from './jobs/runner.js';
import { createPrismaClient } from './lib/prisma.js';
import { createMailer } from './mail/mailer.js';

const config = loadConfig();
const ctx = createAppContext({
  config,
  prisma: createPrismaClient(config.databaseUrl),
  mailer: createMailer(config.nodeEnv),
});
if (config.nodeEnv === 'production') {
  console.warn('[server] no mail transport configured: password reset emails will not be sent');
}
const app = createApp(ctx);
const jobs = startJobTimer(ctx);

const server = app.listen(config.port, () => {
  const jobsInfo = config.jobsIntervalSeconds > 0 ? `jobs every ${config.jobsIntervalSeconds}s` : 'jobs off';
  console.info(`[server] listening on http://localhost:${config.port} (${config.nodeEnv}, ${jobsInfo})`);
});

function shutdown(signal: string) {
  console.info(`[server] ${signal} received, shutting down`);
  server.close(() => {
    void jobs
      .stop()
      .then(() => ctx.background.drain())
      .then(() => ctx.prisma.$disconnect())
      .finally(() => process.exit(0));
  });
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
