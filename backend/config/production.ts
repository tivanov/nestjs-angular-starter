import { join } from 'path';
import { IConfig } from './model.js';

const config: IConfig = {
  app: {
    isProduction: true,
    enableCors: true,
    // Set your deployed admin-ui and user-ui origins before going live
    corsOrigins: [],
    port: 8200,
    // nginx. See docs/deployment/backend-deployment.md
    trustProxyHops: 1,
    enableTasks: true,
    uploadsDir: join(process.cwd(), '/uploads'),
    rateLimit: { ttl: 10000, limit: 20 },
  },
  db: {
    mongoUri:
      'mongodb://localhost/nest-angular-starter-prod?replicaSet=rs0&retryWrites=true',
  },
  auth: {
    jwtSecret: 'YOURJWTSECRETCHANGEIT55',
    jwtExpirationTime: '30m',
    jwtRefreshSecret: 'YOURJWTSECRETCHANGEIT',
    jwtRefreshExpirationTime: '2h',
    userBlockTime: 86400000,
    loginAttempts: 10,
  },
  migrations: {
    runOnStartup: true,
    startupLockTimeoutMs: 300000,
  },
};

export default config;
