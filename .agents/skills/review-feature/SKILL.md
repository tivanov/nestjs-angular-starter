---
name: review-feature
description: Review a change or assess implementation against requirements without editing.
---

# Review feature

**Last updated:** 2026-12-29

Follow [AGENTS.md](../../../AGENTS.md) and all matching rules.

1. Establish the review scope and baseline. Inspect the diff, callers, applicable rules and acceptance criteria.
2. Trace observable behavior through validation, authorization, persistence, mapping and UI states. Check failure cases and whether tests prove the behavior.
3. Report findings in severity order with file and line, trigger, impact and supporting evidence. Separate open questions and untested paths. Keep review-only requests read-only.
