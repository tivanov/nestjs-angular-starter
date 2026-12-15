import { join } from 'path';
import { IConfig } from './model.js';

/** Browser tests (`npm run e2e` in frontend). The database is dropped before each run. */
const config: IConfig = {
  app: {
    isProduction: false,
    enableCors: true,
    corsOrigins: ['http://localhost:5111', 'http://localhost:5211'],
    port: 8211,
    // One process, so logs and timing are predictable.
    workers: 1,
    // The browser suite shares one address, so the usual 20 calls would refuse it.
    rateLimit: { ttl: 10000, limit: 10000 },
    // Background jobs must not change data during a test.
    enableTasks: false,
    uploadsDir: join(process.cwd(), 'cypress-data/uploads'),
  },
  db: {
    mongoUri:
      'mongodb://localhost/nest-angular-starter-cypress?replicaSet=rs0&retryWrites=true',
  },
  auth: {
    jwtSecret: 'YOURJWTSECRETCHANGEIT55',
    jwtExpirationTime: '30m',
    jwtRefreshSecret: 'YOURJWTSECRETCHANGEIT',
    jwtRefreshExpirationTime: '7d',
    userBlockTime: 86400000,
    loginAttempts: 10,
  },
  migrations: {
    runOnStartup: true,
    startupLockTimeoutMs: 300000,
  },
};

export default config;
