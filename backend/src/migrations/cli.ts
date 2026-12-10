/**
 * Migrations CLI:
 *   status
 *   up   [--to=<name>]
 *   down  --to=<name|0> --yes
 */
import { pathToFileURL } from 'node:url';
import { NestFactory } from '@nestjs/core';
import { MigrationDirectionEnum, MigrationRunSourceEnum } from '@app/contracts';
import { AppModule } from '../app.module.js';
import {
  MigrationPlan,
  MigrationRunnerService,
  MigrationRunResult,
} from './services/migration-runner.service.js';

const USAGE = `Usage:
  migrations:status
  migrations:up   [--to=<name>]
  migrations:down  --to=<name|0> [--yes]`;

type Command = 'status' | 'up' | 'down';

interface CliArgs {
  command: Command;
  to?: string;
  yes: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const [command, ...flags] = argv;
  if (command !== 'status' && command !== 'up' && command !== 'down') {
    throw new Error(USAGE);
  }

  let to: string | undefined;
  let yes = false;

  for (const flag of flags) {
    if (flag.startsWith('--to=') && flag.length > '--to='.length) {
      to = flag.slice('--to='.length);
    } else if (flag === '--yes') {
      yes = true;
    } else {
      // A mistyped flag must not silently become "migrate to latest".
      throw new Error(`Unknown argument "${flag}"\n${USAGE}`);
    }
  }

  if (command === 'down' && !to) {
    throw new Error(`down requires --to=<name|0>\n${USAGE}`);
  }

  return { command, to, yes };
}

async function printStatus(runner: MigrationRunnerService): Promise<void> {
  const rows = await runner.status();
  console.table(
    rows.map((row) => ({
      name: row.name,
      status: row.status,
      appliedAt: row.appliedAt?.toISOString() ?? '',
      lastError: row.lastError?.split('\n')[0] ?? '',
    })),
  );
}

function printPlan(plan: MigrationPlan): void {
  console.log(`Plan to reach "${plan.target}":`);
  for (const step of plan.steps) {
    console.log(`  ${step.direction.padEnd(4)} ${step.name}`);
  }
}

function printResult(result: MigrationRunResult): void {
  for (const step of result.steps) {
    const outcome = step.success ? 'OK  ' : 'FAIL';
    const direction =
      step.direction === MigrationDirectionEnum.Up ? 'up  ' : 'down';
    const error = step.error ? `: ${step.error}` : '';
    console.log(
      `${outcome} ${direction} ${step.name} (${step.durationMs} ms)${error}`,
    );
  }

  console.log(
    result.success ? `Done, ${result.steps.length} step(s).` : 'Failed.',
  );
}

/** Returns the process exit code. */
async function run(
  runner: MigrationRunnerService,
  args: CliArgs,
): Promise<number> {
  if (args.command === 'status') {
    await printStatus(runner);
    return 0;
  }

  // Reverting destroys data, so show what would happen first.
  if (args.command === 'down') {
    const plan = await runner.plan(args.to);
    if (!plan.steps.length) {
      console.log('Already at target.');
      return 0;
    }

    printPlan(plan);
    if (!args.yes) {
      console.log('Nothing was run. Add --yes to execute this plan.');
      return 1;
    }
  }

  const result = await runner.migrate(args.to, MigrationRunSourceEnum.Cli);
  printResult(result);
  return result.success ? 0 : 1;
}

const bootstrap = async (): Promise<void> => {
  let exitCode = 1;

  try {
    const args = parseArgs(process.argv.slice(2));
    const context = await NestFactory.createApplicationContext(AppModule, {
      logger: ['log', 'warn', 'error', 'fatal'],
      abortOnError: false,
    });

    try {
      exitCode = await run(context.get(MigrationRunnerService), args);
    } finally {
      await context.close();
    }
  } catch (e) {
    // App exceptions keep the readable part in their response body.
    const response = (e as any)?.getResponse?.();
    console.error(
      response
        ? `${response.code}: ${response.message ?? ''}`
        : ((e as Error)?.message ?? e),
    );
    exitCode = 1;
  }

  process.exit(exitCode);
};

const entry = process.argv[1];
const entryUrl = entry ? pathToFileURL(entry).href : undefined;
// `nest start` runs the compiled file without a .js suffix.
const isDirectRun =
  entryUrl === import.meta.url || `${entryUrl}.js` === import.meta.url;

if (isDirectRun) {
  void bootstrap();
}
