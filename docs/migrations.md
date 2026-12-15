# Database Migrations

**Last updated:** 2026-12-15

Ordered schema and data changes for MongoDB, in the style of Entity Framework migrations. Each
migration is a class with `up` and an optional `down`. The `migrations` collection records which
ones have been applied.

## Create one

```bash
cd backend
npm run migration:create -- BackfillUserFlags
```

This writes `src/migrations/scripts/<timestamp>-backfill-user-flags.migration.ts` and adds it to
`src/migrations/registry.ts`. Only registered migrations run; there is no folder scanning.

```ts
@MigrationScript({
  name: '20261210143000-backfill-user-flags',
  description: 'Backfill user flags',
})
export class BackfillUserFlags20261210143000 implements IMigration {
  async up(ctx: MigrationContext) {
    await ctx
      .collection('users')
      .updateMany(
        { flags: { $exists: false } },
        { $set: { flags: [] } },
        { session: ctx.session },
      );
  }

  async down(ctx: MigrationContext) {
    await ctx
      .collection('users')
      .updateMany({}, { $unset: { flags: 1 } }, { session: ctx.session });
  }
}
```

Names are `YYYYMMDDHHmmss-kebab-case` (UTC). Name order is execution order. The app refuses to
start if the registry has a duplicate, an out-of-order entry, a malformed name or an
undecorated class.

## Rules

- **Never edit or rename an applied migration.** Add a new one.
- **Always pass `ctx.session`** to every read and write. A call without it happens outside the
  transaction and is not rolled back.
- **Use raw collections** (`ctx.collection('users')`), not Mongoose models. Models keep changing;
  the migration has to keep working against the data as it was.
- If you need a service, resolve it with `ctx.get(SomeService)` and pass `ctx.session` to its
  methods. If a method takes no session, its writes are outside the transaction.

## Transactions

On by default. The migration's writes and its row in `migrations` commit together, so a failure
leaves nothing behind.

Set `transactional: false` for:

- Work MongoDB rejects inside a transaction, such as creating or dropping indexes on existing
  collections, or dropping a collection.
- Backfills too long for one transaction (MongoDB aborts after 60 seconds by default).

A non-transactional migration can stop halfway and will be run again from the start, so make it
**idempotent**.

## Irreversible migrations

Leave out `down()` when the change cannot be undone. Any rollback that would pass through it is
rejected (`MIGRATION_IRREVERSIBLE`) before anything runs.

## Running

| How | What it does |
|-----|--------------|
| App start | With `migrations.runOnStartup`, the cluster primary applies everything pending before starting workers. A failure exits with code `1`. Before the first write the registry sync waits for the `migrations` collection and its unique index to exist (`Model.init()`); without that, a brand-new database could fail the first transactional migration on a lock timeout. |
| Admin UI | **System → Migrations**: apply pending, or migrate forward or back to any row. Shows the steps before running them. |
| CLI | See below. |

```bash
npm run migrations:status
```

```bash
npm run migrations:up
```

```bash
npm run migrations:up -- --to=<name>
```

```bash
npm run migrations:down -- --to=<name|0> --yes
```

`down` without `--yes` only prints the plan. Deployed builds have `:stage` and `:prod` variants.

## Targets

| Target | Effect |
|--------|--------|
| omitted | Apply everything pending. Never reverts. |
| a migration name | Revert applied migrations newer than it, then apply pending ones up to and including it. |
| `0` | Revert everything. |

A pending migration older than ones already applied (merged late from another branch) is still
applied.

With `runOnStartup` on, the next start applies anything you rolled back, as long as the code
still contains it.

## Failures

The run stops at the first failing step; earlier steps stay applied. The error is saved on the
row (`lastError`), and an error alert is created.

| Failed | Row status | Next run |
|--------|------------|----------|
| `up` | `failed` | Retries it |
| `down` | stays `applied` | Retries it on the next rollback |

A row shows `missing` when it was applied (or failed) but its class is no longer in the code,
for example after deploying an older build. If any applied migration is missing, every run is
refused with `MIGRATION_MISSING`, so startup with `runOnStartup: true` exits with code 1. To go back
to older code, first roll the migrations back with the build that contains them (admin UI or
`migrations:down`), then deploy the older build. A missing row that was never applied (it only
failed) does not block anything.

Only one run happens at a time, across all servers (`MutexService`, key `migrations`). Startup
waits for the lock; the admin UI and CLI return `MUTEX_LOCKED`.

## Not included

Run history beyond the last run of each migration, checksums or drift detection, and background
execution. Seeding stays in `backend/src/maintenance/db-setup.ts`: development, test and Cypress databases get the demo users of `definitions/users.ts` (`UsersDefinition`: one account per role with password = role name, plus 25 fixed regular users) and the default tasks; stage and production get one administrator with a random password.
