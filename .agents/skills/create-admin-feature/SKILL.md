---
name: create-admin-feature
description: Build or extend a routed Angular admin feature, list, form or CRUD flow.
---

# Create admin feature

**Last updated:** 2026-12-29

Follow [AGENTS.md](../../../AGENTS.md) and all matching rules.

1. Trace the user journey and permitted roles. Compare the users feature, shared base classes and existing API contracts. Pair with create-backend-entity for new resources.
2. Follow the admin checklist in AGENTS.md from API client to route, navigation and page states. Reuse shared controls and verify narrow layouts and keyboard use.
3. Test synthetic states with typed builders and real writes through full-stack tests. Verify server readback, every-page coverage and the feature catalog.
