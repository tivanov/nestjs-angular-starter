---
name: finish-work
description: Close out finished or half-finished work. Compare plans with the code, record decisions and open items, remove single-use documents and report leftover branches. Use when the user asks to wrap up, clean up documents, plans or branches, or asks what is built and what is left.
---

# Finish work

**Last updated:** 2026-12-30

The aim is that the user knows what is built, what is left, and has no leftovers to wonder about. If they ask only for status, do step 1, report and change nothing.

## 1. Compare the plan with the code

1. Find the plans, reviews and notes that belong to the work, plus the documents of the work. When asked about the whole project, search all of `docs/` for single-use documents.
2. For each step, look in the code and tests. A checked box or a "done" note is a claim, and so is an old "not built".
3. Sort the steps into built and tested, built but not verified, not built, and dropped or replaced. Give the file or test that shows it.

Finish small gaps that belong to the request. Report larger ones instead of starting them.

## 2. Look for leftovers in the change

Search the diff for debug output, temporary files, commented-out code, unused exports, translations and dependencies, skipped tests, and names that no longer match what the code does. Check that a dependency is unused in scripts and configuration too before removing it.

## 3. Close the documents

1. Move lasting decisions into the doc or rule that covers the topic.
2. Then delete the finished plan or review and fix every link that pointed to it. Keep it while it has open items, and list those items at the top.
3. Update the catalogs named in [AGENTS.md](../../../AGENTS.md) and remove statements there that are no longer true.

## 4. Branches, worktrees and processes

- List branches and worktrees left from the work and say whether each is merged or holds something that exists nowhere else. Check worktrees for uncommitted files.
- Delete them only when the user asked for it. A general "clean up the branches" covers merged ones. For a branch with unmerged commits or a worktree with uncommitted files, say what would be lost and ask.
- Stop the servers and agents you started. Leave the others running.

## 5. Final check and report

Run the suites for what changed ([testing](../../../docs/testing.md)) if they have not run on the final code. Commit only when the user asks.

Report in plain words: what is built, what is left and who has to do it, what was removed or moved, and any manual step such as a migration, a local database reset, new settings or a deployment change.
