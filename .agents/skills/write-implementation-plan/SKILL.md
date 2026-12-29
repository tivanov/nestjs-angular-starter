---
name: write-implementation-plan
description: Write a detailed implementation plan that another, often cheaper, model can follow without this conversation, plus the prompt to start it. Use when the user asks for a plan, a plan for a lesser model, a handoff or a prompt to continue work. Also use to review such a plan before it is built.
---

# Write an implementation plan

**Last updated:** 2026-12-30

The reader has the repository but not this conversation, and may be a weaker model. Anything you leave open, it will guess.

## 1. Settle the open questions

1. Read the catalog and the rules for every layer involved.
2. Read the code the plan will change. Name real files, classes and methods, and check that each one exists.
3. Look for a simpler design first: extend what exists, and leave out anything nobody asked for. If the user points to another project as the model for a feature, read that code and say what is copied and what differs.
4. Ask the user about choices that change the product, all at once, each with your recommendation. Make the other choices yourself and list them in the plan.

If the user asked only for a plan, do not start building.

## 2. Write the plan

Save it as `docs/plans/<topic>.md`. Include:

- **Goal**: what the user will be able to do, and what is out of scope.
- **Decisions**: each with its reason, so the implementer does not reopen it.
- **Current state**: the files that matter and the existing code to reuse.
- **Steps**: usually contracts, backend, frontend, then documentation. Each step leaves the project working and lists:
  - files to create or change, and what changes in each
  - exact names, contract shapes, error codes and edge cases
  - the pattern to copy, by file path
  - tests to add, the command to run and the expected result
- **Screens**: a separate step for each new or changed screen, with who uses it, what they need to see first, a small wireframe and its empty and error states. Require [admin-ui-ux-review](../admin-ui-ux-review/SKILL.md) on the built screen, with screenshots.
- **Manual steps**: for example a migration, a local database reset or a deployment setting.
- **Done when**: a list that can be checked, including the full test suites once at the end.

Leave out code the implementer can write from the description. Include it where a detail is easy to get wrong.

## 3. Check it as the implementer

Read the plan from the start as if you knew nothing else. Fix any step that needs a guess, uses something a later step creates, or contradicts a rule. When reviewing someone else's plan, do the same against the current code, then correct the plan and list what changed.

## 4. Give the prompt

End your reply with a prompt in a code block that the user can paste into a new session. It names the plan file, the step to start from, the rules to read ([AGENTS.md](../../../AGENTS.md)), when to stop and ask, whether commits are allowed, and what to report. The details stay in the plan.

For a handoff in the middle of the work, also state what is finished and verified, what is uncommitted, and what failed.
