---
name: create-backend-entity
description: Build or extend a persisted NestJS entity and its REST API.
---

# Create backend entity

**Last updated:** 2026-12-29

Follow [AGENTS.md](../../../AGENTS.md) and all matching rules.

1. Establish ownership, access rules, filters and write operations. Compare the users module and check the catalog for an existing owner.
2. Follow the backend entity checklist in AGENTS.md. Trace a request through contracts, guards, controller, service, model and mapper. Check module registration and exports.
3. Test success, denial, malformed input, missing records and paging. Verify returned DTOs and persisted changes. Update the API catalog and any shared infrastructure entries.
