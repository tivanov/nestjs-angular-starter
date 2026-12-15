/**
 * The only database a maintenance script may drop. Every condition must hold, so a
 * wrong NODE_ENV or an edited config cannot reach another database.
 */
const resettableEnvironment = 'cypress';
const resettableDatabase = 'nest-angular-starter-cypress';

export interface ResettableConnection {
  readonly name: string;
  dropDatabase(): Promise<unknown>;
  close(): Promise<unknown>;
}

export function assertCypressDatabase(
  nodeEnv: string | undefined,
  mongoUri: string,
): void {
  if (nodeEnv !== resettableEnvironment) {
    throw new Error(
      `Refusing to reset: NODE_ENV is "${nodeEnv ?? ''}", not "${resettableEnvironment}".`,
    );
  }

  // Plain single-host form only: no SRV record, no host list, no credentials.
  const match = /^mongodb:\/\/([^/?#,@]+)\/([^/?#]*)(?:\?.*)?$/.exec(mongoUri);
  const [, host, database] = match ?? [];
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? '')) {
    throw new Error('Refusing to reset: the database host is not localhost.');
  }

  if (database !== resettableDatabase) {
    throw new Error(
      `Refusing to reset: the database is "${database}", not "${resettableDatabase}".`,
    );
  }
}

/** What the driver resolved must agree with what the URI said. */
export function assertConnectedToCypressDatabase(connectedName: string): void {
  if (connectedName !== resettableDatabase) {
    throw new Error(
      `Refusing to reset: connected to "${connectedName}", not "${resettableDatabase}".`,
    );
  }
}

export async function resetCypressDatabase(
  nodeEnv: string | undefined,
  mongoUri: string,
  connect: (uri: string) => Promise<ResettableConnection>,
): Promise<void> {
  assertCypressDatabase(nodeEnv, mongoUri);
  const connection = await connect(mongoUri);
  try {
    assertConnectedToCypressDatabase(connection.name);
    await connection.dropDatabase();
  } finally {
    await connection.close();
  }
}
