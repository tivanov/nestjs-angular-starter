import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { UsersService } from '../users/services/users.service.js';
import { MaintenanceModule } from './maintenance.module.js';
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CreateUserCommand, UserRoleEnum } from '@app/contracts';
import { TasksService } from 'src/tasks/services/tasks.service.js';
import { TasksDefinition } from 'src/tasks/definitions.js';

class DbInitializer {
  private users: UsersService;

  private tasks: TasksService;

  constructor(context: INestApplication) {
    this.users = context.get(UsersService);
    this.tasks = context.get(TasksService);
  }

  public async initUsers() {
    const { faker } = await import('@faker-js/faker');
    const roles = Object.values(UserRoleEnum);

    for (const role of roles) {
      const userName = role;
      const password = role;

      const cmd: CreateUserCommand = {
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
        email: faker.internet.email(),
        phone: faker.phone.number(),
        address: faker.location.streetAddress(),
        avatar: faker.image.avatar(),
        userName,
        password,
        role,
      };

      await this.users.create(cmd);
      console.log(`Created user ${userName} with pass: ${password}`);
    }

    for (let i = 0; i < 50; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      const userName = `${firstName.toLocaleLowerCase()}.${lastName.toLocaleLowerCase()}`;
      const password = '123456';
      const cmd: CreateUserCommand = {
        firstName,
        lastName,
        userName,
        password,
        avatar: faker.image.avatar(),
        role: UserRoleEnum.Regular,
        email: faker.internet.email(),
        phone: faker.phone.number(),
        address: faker.location.streetAddress(),
      };

      await this.users.create(cmd);
      console.log(`Created user ${userName} with pass: ${password}`);
    }
  }

  /** Stage and production get one administrator with a random password. */
  public async initAdmin() {
    const userName = UserRoleEnum.Admin;
    const password = randomBytes(18).toString('base64url');

    await this.users.create({ userName, password, role: UserRoleEnum.Admin });
    console.log(`Created user ${userName} with pass: ${password}`);
    console.log('Save the password now, it is not shown again.');
  }

  public async initTasks() {
    for (const def of TasksDefinition) {
      await this.tasks.create(def);
    }
  }

  public async initDb() {
    const env = process.env.NODE_ENV;
    // Demo accounts have known passwords, so servers never get them
    if (env === 'stage' || env === 'production') {
      await this.initAdmin();
    } else {
      await this.initUsers();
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
