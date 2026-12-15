// `npm run e2e`, `e2e:ui`, `e2e:full-stack`, `e2e:user`: start what the suite needs, run
// Cypress, stop the servers and exit with Cypress's code. The UI suite needs only the admin
// app; the user suite only the user app; the full-stack suite also a freshly seeded database
// and the API. Other arguments go to Cypress.
const { spawn, spawnSync } = require('node:child_process');
const { createWriteStream, globSync, mkdirSync, readFileSync } = require('node:fs');
const { connect } = require('node:net');
const { constants } = require('node:os');
const { join, relative, resolve } = require('node:path');

const frontend = join(__dirname, '..');
const backend = join(frontend, '..', 'backend');
const logs = join(frontend, 'cypress', 'logs');
const apiPort = 8211;
const adminPort = 5111;
const userPort = 5211;
const startTimeoutMs = 3 * 60_000;
const stopTimeoutMs = 10_000;
const windows = process.platform === 'win32';

// In run order. `specs` repeats each config's specPattern, to route `--spec`. `app` is the
// frontend app the suite browses; `api` whether it needs the real API and database.
const suites = {
  ui: { config: 'cypress.ui.config.ts', specs: ['cypress/ui/**/*.cy.ts'], app: 'admin' },
  'full-stack': {
    config: 'cypress.config.ts',
    specs: ['cypress/full-stack/**/*.cy.ts'],
    app: 'admin',
    api: true,
  },
  user: { config: 'cypress.user.config.ts', specs: ['cypress/user/**/*.cy.ts'], app: 'user' },
};

const apps = {
  admin: { port: adminPort, script: 'start:admin:cypress', log: 'admin.log' },
  user: { port: userPort, script: 'start:user:cypress', log: 'user.log' },
};

const running = new Set();
let interrupted;

function portInUse(port) {
  const answers = (host) =>
    new Promise((resolve) => {
      const socket = connect({ port, host });
      const done = (inUse) => {
        socket.destroy();
        resolve(inUse);
      };
      socket.setTimeout(1000, () => done(false));
      socket.once('connect', () => done(true));
      socket.once('error', () => done(false));
    });
  // Servers may listen on IPv4 only or IPv6 only.
  return Promise.all([answers('127.0.0.1'), answers('::1')]).then((found) => found.includes(true));
}

function start(cwd, command, args, { log, env } = {}) {
  if (interrupted) throw new Error('Interrupted.');
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, NG_CLI_ANALYTICS: 'false', ...env },
    // Its own process group, so the whole tree can be stopped.
    detached: !windows,
    stdio: ['ignore', log ? 'pipe' : 'inherit', log ? 'pipe' : 'inherit'],
  });
  const entry = { child, log };
  if (log) {
    const file = createWriteStream(log);
    child.stdout.pipe(file, { end: false });
    child.stderr.pipe(file, { end: false });
  }
  entry.exited = new Promise((resolve) => {
    child.once('error', (error) => {
      console.error(error.message);
      resolve(1);
    });
    child.once('exit', (code, signal) => resolve(code ?? 128 + (constants.signals[signal] ?? 0)));
  }).then((code) => {
    entry.code = code;
    return code;
  });
  running.add(entry);
  return entry;
}

function npm(cwd, script, options) {
  const cli = process.env.npm_execpath;
  return cli
    ? start(cwd, process.execPath, [cli, 'run', script], options)
    : start(cwd, windows ? 'npm.cmd' : 'npm', ['run', script], options);
}

/** The process and everything it started, including children that left its group. */
function tree(pid) {
  const rows = spawnSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8' })
    .stdout.trim()
    .split('\n')
    .map((row) => row.trim().split(/\s+/).map(Number));
  const found = [pid];
  for (const parent of found) {
    for (const [child, ppid] of rows) if (ppid === parent) found.push(child);
  }
  return found;
}

function signalAll(pids, signal) {
  let alive = false;
  for (const pid of pids) {
    try {
      process.kill(pid, signal);
      alive = true;
    } catch {
      // Already gone.
    }
  }
  return alive;
}

async function stop(entry) {
  const { pid } = entry.child;
  if (!pid) return;
  if (windows) {
    spawnSync('taskkill', ['/pid', String(pid), '/t', '/f']);
    return;
  }
  // Negative: the process group, which outlives its leader.
  const pids = [-pid, ...tree(pid)];
  if (!signalAll(pids, 'SIGTERM')) return;
  const deadline = Date.now() + stopTimeoutMs;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (!signalAll(pids, 0)) return;
  }
  signalAll(pids, 'SIGKILL');
}

async function stopAll() {
  await Promise.all([...running].map(stop));
  running.clear();
}

async function waitFor(name, server, url, ready) {
  const deadline = Date.now() + startTimeoutMs;
  while (Date.now() < deadline && !interrupted) {
    if (server.code !== undefined) break;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (await ready(response)) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (interrupted) throw new Error('Interrupted.');
  const tail = readFileSync(server.log, 'utf8').split('\n').slice(-40).join('\n');
  throw new Error(`The ${name} did not start. End of ${server.log}:\n${tail}`);
}

/** The suites to run, each with the Cypress arguments meant for it. */
function plan(argv) {
  let names = Object.keys(suites);
  const args = [];
  const patterns = [];
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].split(/=(.*)/s);
    if (flag === '--suite') {
      names = inline.split(',');
      for (const name of names) {
        if (!suites[name]) throw new Error(`Unknown suite "${name}". Suites: ${Object.keys(suites).join(', ')}.`);
      }
    } else if (flag === '--spec' || flag === '-s') {
      patterns.push(...(inline ?? argv[++i] ?? '').split(','));
    } else {
      args.push(argv[i]);
    }
  }
  if (!patterns.length) return names.map((name) => ({ name, args }));

  const expand = (globs) =>
    globs.flatMap((pattern) =>
      globSync(pattern, { cwd: frontend }).map((file) => relative(frontend, resolve(frontend, file))),
    );
  const selected = new Set(expand(patterns));
  const planned = names.flatMap((name) => {
    const specs = expand(suites[name].specs).filter((spec) => selected.has(spec));
    return specs.length ? [{ name, args: [...args, '--spec', specs.join(',')] }] : [];
  });
  if (!planned.length) throw new Error(`No spec of ${names.join(' or ')} matches ${patterns.join(', ')}.`);
  return planned;
}

let browser;

/** E2E_BROWSER, else Chrome if installed, else Chromium. Looked up once, and printed. */
function pickBrowser() {
  if (browser) return browser;
  if (process.env.E2E_BROWSER) {
    browser = process.env.E2E_BROWSER;
  } else {
    const info = spawnSync(process.execPath, [join(frontend, 'node_modules', 'cypress', 'bin', 'cypress'), 'info'], {
      encoding: 'utf8',
    }).stdout;
    const installed = [...info.matchAll(/^\s*- Name: (\S+)/gm)].map((match) => match[1]);
    browser = ['chrome', 'chromium'].find((name) => installed.includes(name));
    if (!browser) {
      throw new Error(
        `Neither Chrome nor Chromium is installed (found: ${installed.join(', ') || 'none'}). Install one, or set E2E_BROWSER to a browser Cypress can run.`,
      );
    }
  }
  console.log(`Browser: ${browser}`);
  return browser;
}

async function cypress({ name, args }) {
  console.log(`\nRunning the ${name} suite.`);
  if (!args.some((arg) => /^(--browser|-b)\b/.test(arg))) {
    args = ['--browser', pickBrowser(), ...args];
  }
  return start(frontend, process.execPath, [
    join(frontend, 'node_modules', 'cypress', 'bin', 'cypress'),
    'run',
    '--config-file',
    suites[name].config,
    ...args,
  ]).exited;
}

async function run() {
  const planned = plan(process.argv.slice(2));
  // Fail before any server starts if there is no browser to run.
  if (!planned.every((suite) => suite.args.some((arg) => /^(--browser|-b)\b/.test(arg)))) pickBrowser();
  const fullStack = planned.some((suite) => suites[suite.name].api);
  const needed = Object.entries(apps).filter(([name]) =>
    planned.some((suite) => suites[suite.name].app === name),
  );
  const ports = [...(fullStack ? [apiPort] : []), ...needed.map(([, app]) => app.port)];
  for (const port of ports) {
    if (await portInUse(port)) {
      throw new Error(`Port ${port} is in use. Stop what is listening there, then run again.`);
    }
  }

  mkdirSync(logs, { recursive: true });
  const started = needed.map(([name, app]) => {
    console.log(`Starting the ${name} app on ${app.port}; logs in ${logs}`);
    return { name, app, server: npm(frontend, app.script, { log: join(logs, app.log) }) };
  });
  await Promise.all(
    started.map(({ name, app, server }) =>
      waitFor(`${name} app`, server, `http://localhost:${app.port}/env.js`, async (response) =>
        (await response.text()).includes(`localhost:${apiPort}`),
      ),
    ),
  );

  let code = 0;
  for (const suite of planned) {
    if (suites[suite.name].api) {
      console.log('Building the API, then resetting and seeding the Cypress database.');
      const seed = npm(backend, 'init-db:cypress', { log: join(logs, 'seed.log') });
      if ((await seed.exited) !== 0) {
        const tail = readFileSync(seed.log, 'utf8').split('\n').slice(-40).join('\n');
        throw new Error(`Resetting or seeding the Cypress database failed. End of ${seed.log}:\n${tail}`);
      }
      const api = npm(backend, 'start:cypress', { log: join(logs, 'api.log') });
      console.log(`Starting the API on ${apiPort}.`);
      // Any answer means Nest is listening.
      await waitFor('API', api, `http://localhost:${apiPort}/v1`, () => true);
    }
    // Run every suite; the first failure decides the exit code.
    const result = await cypress(suite);
    code ||= result;
  }
  return code;
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    if (interrupted) return;
    interrupted = signal;
    console.error(`\n${signal}: stopping the servers.`);
    stopAll().finally(() => process.exit(128 + constants.signals[signal]));
  });
}

run()
  .catch((error) => {
    if (!interrupted) console.error(error.message);
    return 1;
  })
  .then(async (code) => {
    // The signal handler exits on its own once everything has stopped.
    if (interrupted) return;
    await stopAll();
    process.exit(code);
  });
