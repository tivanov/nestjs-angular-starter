import { bootstrapServer } from './bootstrap/bootstrap-server.js';
import { runCluster } from './bootstrap/run-cluster.js';
import { runStartupMigrations } from './bootstrap/run-startup-migrations.js';

runCluster(bootstrapServer, runStartupMigrations);
