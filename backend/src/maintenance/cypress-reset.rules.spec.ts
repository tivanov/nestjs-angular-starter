import { resetCypressDatabase } from './cypress-reset.rules.js';

const uri = 'mongodb://localhost/nest-angular-starter-cypress';

function fakeConnection(name = 'nest-angular-starter-cypress') {
  const connection = {
    name,
    dropDatabase: vi.fn().mockResolvedValue(true),
    close: vi.fn().mockResolvedValue(undefined),
  };
  return { connection, connect: vi.fn().mockResolvedValue(connection) };
}

describe('resetCypressDatabase', () => {
  it.each([
    uri,
    'mongodb://localhost:27017/nest-angular-starter-cypress',
    'mongodb://127.0.0.1/nest-angular-starter-cypress',
    'mongodb://localhost/nest-angular-starter-cypress?replicaSet=rs0&retryWrites=true',
  ])('drops the Cypress database at %s', async (mongoUri) => {
    const { connection, connect } = fakeConnection();

    await resetCypressDatabase('cypress', mongoUri, connect);

    expect(connect).toHaveBeenCalledWith(mongoUri);
    expect(connection.dropDatabase).toHaveBeenCalledTimes(1);
    expect(connection.close).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, '', 'development', 'test', 'stage', 'production'])(
    'refuses when NODE_ENV is %s',
    async (nodeEnv) => {
      const { connect } = fakeConnection();

      await expect(resetCypressDatabase(nodeEnv, uri, connect)).rejects.toThrow(
        'NODE_ENV',
      );
      expect(connect).not.toHaveBeenCalled();
    },
  );

  it.each([
    'mongodb://localhost/nest-angular-starter',
    'mongodb://localhost/nest-angular-starter-test',
    'mongodb://localhost/nest-angular-starter-cypress-2',
    'mongodb://localhost/Nest-Angular-Starter-Cypress',
    'mongodb://localhost/',
  ])('refuses the database in %s', async (mongoUri) => {
    const { connect } = fakeConnection();

    await expect(
      resetCypressDatabase('cypress', mongoUri, connect),
    ).rejects.toThrow('the database is');
    expect(connect).not.toHaveBeenCalled();
  });

  it.each([
    'mongodb://db.example.com/nest-angular-starter-cypress',
    'mongodb://localhost.example.com/nest-angular-starter-cypress',
    'mongodb://localhost,db.example.com/nest-angular-starter-cypress',
    'mongodb://user:secret@db.example.com/nest-angular-starter-cypress',
    'mongodb+srv://localhost/nest-angular-starter-cypress',
    'mongodb://localhost',
    '',
  ])('refuses the host in "%s"', async (mongoUri) => {
    const { connect } = fakeConnection();

    await expect(
      resetCypressDatabase('cypress', mongoUri, connect),
    ).rejects.toThrow('not localhost');
    expect(connect).not.toHaveBeenCalled();
  });

  it('refuses when the driver connected to another database', async () => {
    const { connection, connect } = fakeConnection('nest-angular-starter');

    await expect(resetCypressDatabase('cypress', uri, connect)).rejects.toThrow(
      'connected to "nest-angular-starter"',
    );
    expect(connection.dropDatabase).not.toHaveBeenCalled();
    expect(connection.close).toHaveBeenCalledTimes(1);
  });
});
