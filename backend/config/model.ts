import ms from 'ms';

export interface IAppConfig {
  isProduction: boolean;
  enableCors: boolean;
  corsOrigins?: string[];
  port?: number;
  /** Number of reverse proxies in front of the API. Leave unset when exposed directly. */
  trustProxyHops?: number;
  enableSwagger?: boolean;
  enableTasks?: boolean;
  uploadsDir: string;
}

export interface IEnvironmentConfig {
  production: boolean;
}

export interface IDbConfig {
  mongoUri: string;
}

export interface IAuthConfig {
  jwtSecret: string;
  jwtExpirationTime: number | ms.StringValue;
  jwtRefreshSecret: string;
  jwtRefreshExpirationTime: number | ms.StringValue;
  userBlockTime: number;
  loginAttempts: number;
  encryptionKey?: string;

  statePrivateKey?: string;
  statePublicKey?: string;
}

export interface IMigrationsConfig {
  /** Apply pending migrations in the cluster primary before workers start. */
  runOnStartup: boolean;
  /** How long startup waits for another process holding the migrations lock. Default 300000. */
  startupLockTimeoutMs?: number;
}

export interface IConfig {
  app: IAppConfig;
  db: IDbConfig;
  auth: IAuthConfig;
  migrations: IMigrationsConfig;
}
