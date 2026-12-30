import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { UsersService } from '../users/services/users.service.js';
import { MaintenanceModule } from './maintenance.module.js';
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { UserRoleEnum, CircuitBreakerStateEnum } from '@app/contracts';
import { TasksService } from 'src/tasks/services/tasks.service.js';
import { TasksDefinition } from 'src/tasks/definitions.js';
import { UsersDefinition } from './definitions/users.js';
import {
  CircuitBreakersDefinition,
  CircuitBreakerSeedOperation,
} from './definitions/circuit-breakers.js';
import { CircuitBreakersService } from '../utils/services/circuit-breakers.service.js';

class DbInitializer {
  private users: UsersService;

  private tasks: TasksService;

  private circuitBreakers: CircuitBreakersService;

  constructor(context: INestApplication) {
    this.users = context.get(UsersService);
    this.tasks = context.get(TasksService);
    this.circuitBreakers = context.get(CircuitBreakersService);
  }

  public async initUsers(): Promise<void> {
    for (const def of UsersDefinition) {
      // create() consumes the command, so hand it a copy.
      await this.users.create({ ...def });
      console.log(`Created user ${def.userName} with pass: ${def.password}`);
    }
  }

  /** Stage and production get one administrator with a random password. */
  public async initAdmin(): Promise<void> {
    const userName = UserRoleEnum.Admin;
    const password = randomBytes(18).toString('base64url');

    await this.users.create({ userName, password, role: UserRoleEnum.Admin });
    console.log(`Created user ${userName} with pass: ${password}`);
    console.log('Save the password now, it is not shown again.');
  }

  public async initTasks(): Promise<void> {
    for (const def of TasksDefinition) {
      await this.tasks.create(def);
    }
  }

  public async initCircuitBreakers(): Promise<void> {
    for (const def of CircuitBreakersDefinition) {
      await this.circuitBreakers.baseCreate({
        operation: CircuitBreakerSeedOperation,
        resourceId: def.resourceId,
        ...(def.open && {
          state: CircuitBreakerStateEnum.Open,
          failureCount: 5,
          lastFailureTime: new Date(),
          nextAttemptTime: new Date(Date.now() + 15 * 60 * 1000),
          lastError: 'Demo failure',
        }),
      });
    }
  }

  public async initDb(): Promise<void> {
    const env = process.env.NODE_ENV;
    // Demo accounts have known passwords, so servers never get them
    if (env === 'stage' || env === 'production') {
      await this.initAdmin();
    } else {
      await this.initUsers();
      await this.initCircuitBreakers();
    }

    await this.initTasks();
  }
}

export const seedDatabase = async (
  context: INestApplication,
): Promise<void> => {
  const initializer = new DbInitializer(context);
  await initializer.initDb();
};

const bootstrap = async (): Promise<void> => {
  const context = await NestFactory.create(MaintenanceModule);
  try {
    await context.init();
    console.log('Created maintenance module.');
    await seedDatabase(context);
    console.log('Done');
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  } finally {
    await context.close();
  }
};

const entry = process.argv[1];
const entryUrl = entry ? pathToFileURL(entry).href : undefined;
// `nest start` runs the compiled file without a .js suffix.
const isDirectRun =
  entryUrl === import.meta.url || `${entryUrl}.js` === import.meta.url;

if (isDirectRun) {
  void bootstrap();
}
