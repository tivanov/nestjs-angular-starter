---
name: delegate-implementation
description: Hand implementation to a cheaper model while the main session advises, verifies and stays responsible. Use when the user asks to have Sonnet or a subagent do the work, to save usage, or to supervise an implementation.
---

# Delegate implementation

**Last updated:** 2026-12-30

The cheaper model writes the code. You make the decisions, verify the result and are responsible for it. The aim is to spend less without lowering quality.

In Claude Code, start a subagent with the model the user named, or Sonnet if they named none. Where no cheaper subagent is available, say so and either do the work or give the user a prompt to paste (see [write-implementation-plan](../write-implementation-plan/SKILL.md)).

## 1. Decide first

- Read the code that matters and settle design, contracts and names before handing off. Take open product questions to the user, not to the subagent.
- Split the work into parts that can be checked separately. Run parts in parallel only when they touch different files. Otherwise run them in order, in one agent that keeps its context.
- Keep a change here when explaining it takes longer than making it. Keep subtle design here too.

## 2. Write the brief

A subagent does not see this conversation. Include:

- the goal and why it matters, in two or three sentences
- exact files to change, and existing code to copy the pattern from
- decisions already made, including names and contract shapes
- the rules to read: AGENTS.md and the matching rows of the rules table in AGENTS.md
- the tests to add and the commands to run
- what not to touch, including other uncommitted work in the tree. No commits, pushes, branch changes or database resets unless the user asked for them
- when to stop: if the code contradicts the brief, report it instead of improvising
- what to report: files changed, commands with results, anything skipped or uncertain

## 3. Verify it yourself

The subagent's report is a claim. Check it:

- Read the whole diff, not a summary. Look for changes outside the brief, weakened or skipped tests, changed line endings, duplicated helpers, vague names and broken rules.
- Run the important checks yourself.
- For access, money and data changes, trace the refusal paths yourself. Passing tests from the same author prove less there.
- Look at every changed screen in the browser. Screens from large runs are often poor, so give UI its own step with [admin-ui-ux-review](../admin-ui-ux-review/SKILL.md).
- Send problems back to the same agent with the file, what is wrong and what you expect. If the same problem comes back twice, fix it yourself.

## 4. Save usage

- During the work, run only the checks for the changed files. Run the slow suites (Cypress and backend API suites) once at the end, then again only for what later fixes touched.
- Do not repeat work a subagent is doing, and do not start several agents to explore the same code.
- Stop agents and processes you started when they are no longer needed.

## 5. Report

Tell the user what now works, what you checked yourself, what you corrected in the subagent's work, and what is still unverified.
