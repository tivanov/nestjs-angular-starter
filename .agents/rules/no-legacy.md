# Compatibility in the starter

**Last updated:** 2026-12-29

For unshipped features, update contracts, persistence, callers and tests together. Avoid speculative compatibility aliases, dual reads or writes, version branches and backfills. Preserve intentional API versioning and the migration subsystem.

If existing data or shipped consumers must be supported, establish the requirement and follow [migration conventions](backend/migrations.md). Report any reset needed for local data. Never reset or migrate a developer database automatically. Keep test resets confined to the isolated environments in [testing](../../docs/testing.md).
