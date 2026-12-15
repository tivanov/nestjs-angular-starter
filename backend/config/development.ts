import { join } from 'path';
import { IConfig } from './model.js';

const config: IConfig = {
  app: {
    isProduction: false,
    enableCors: true,
    corsOrigins: ['http://localhost:5100', 'http://localhost:5200'],
    port: 8200,
    enableTasks: true,
    uploadsDir: join(process.cwd(), '/uploads'),
    workers: 2,
    rateLimit: { ttl: 10000, limit: 20 },
  },
  db: {
    mongoUri:
      'mongodb://localhost/nest-angular-starter?replicaSet=rs0&retryWrites=true',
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
