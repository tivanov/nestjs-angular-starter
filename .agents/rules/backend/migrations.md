---
paths:
  - "backend/src/migrations/**/*.ts"
---

# Database Migrations

**Last updated:** 2026-12-29

Full guide: `docs/migrations.md`.

- Create migrations with `npm run migration:create -- <Name>` (in `backend/`). Do not hand-write file names.
- Registration is explicit in `registry.ts`. No folder scanning or `DiscoveryService`. Keep the `<migration-imports>` and `<migration-list>` markers.
- Never edit or rename an applied migration. Add a new one.
- Use raw collections (`ctx.collection('users')`), not Mongoose models.
- Pass `ctx.session` to every read and write, including calls to services from `ctx.get()`.
- Transactions are on by default. Use `transactional: false` only for work MongoDB rejects in a transaction or backfills that exceed its time limit, and make those idempotent.
- Omit `down()` only when the change cannot be reverted.
