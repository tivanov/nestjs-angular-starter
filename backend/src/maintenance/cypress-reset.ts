import { Logger } from '@nestjs/common';
import { createConnection } from 'mongoose';
import { selectedConfig } from '../../config/index.js';
import { resetCypressDatabase } from './cypress-reset.rules.js';

/** Drops the Cypress database. `npm run init-db:cypress` runs it before db-setup. */
const logger = new Logger('CypressReset');

async function reset(): Promise<void> {
  await resetCypressDatabase(
    process.env.NODE_ENV,
    selectedConfig.db.mongoUri,
    (uri) => createConnection(uri).asPromise(),
  );
  logger.log('Dropped the Cypress database.');
}

reset().catch((error) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
