---
name: review-feature
description: Review a change, a feature or a whole project layer for bugs, security problems, broken rules and hard-to-read code. Use for code reviews, adversarial reviews, a senior review before production, and checks against requirements. Does not edit code.
---

# Review a feature

**Last updated:** 2026-12-30

Follow [AGENTS.md](../../../AGENTS.md) and all matching rules. A review changes no code. If fixes are requested too, continue with [fix-review-findings](../fix-review-findings/SKILL.md).

## 1. Set the scope

- **A change** (the default): the uncommitted work, including staged and untracked files. For a branch, compare it with its merge base. If there is nothing to review, say so instead of picking another target.
- **A feature**: follow its current behavior, even when the diff is empty.
- **A whole layer or project**: see step 3.

Read the rules and docs for the layers involved. Separate a problem the change introduced from one that was already there.

## 2. Look for real failures

Read as a senior developer reviewing a junior's code, and assume the happy path was tested. Start where a mistake loses data or money, or crosses a permission. Follow a real request through validation, authorization, service, database, mapping and screen, including callers outside the diff.

| Area | Questions |
| --- | --- |
| Access | Do lists, totals, exports, nested writes and background tasks apply the same restrictions as the main route? |
| Data | What happens on a double submit, a retry, two updates at once, a failure between two writes, or a deleted parent? |
| Several processes | What does a second cluster worker see? Does something run twice, or live only in one process's memory? |
| Load | Are queries limited and indexed? Does work grow with the number of records? |
| Screens | What happens when responses arrive late or in the wrong order? Can a failed or pending save look finished? |
| Tests | Would the test fail if the behavior disappeared? |

Then read for the person who has to maintain it: vague or outdated names, duplicated logic, functions and classes that do several jobs, needless layers, code nothing uses, and broken project rules. Name the rule. Suggest a simplification only when it removes something specific.

Try to disprove every finding before you report it. Look for a guard, index, transaction, default or test that already prevents it.

## 3. Reviewing a whole layer or project

1. List the modules or features, then read the riskiest first: auth, money and data changes, background tasks, shared base classes.
2. Go through them one at a time and keep a list of what has been read, so the report can say what was not.
3. Report a repeated mistake once, with every place it occurs.
4. Finish with the few structural changes that would help most, separate from the bugs.

## 4. Report

Number the findings, most serious first. For each give the file and line, what triggers it, what goes wrong for the user, the smallest complete fix and the test that would catch it. Describe it so the owner understands it without opening the code.

- **Critical**: data loss, a security hole or an outage in normal use
- **High**: wrong results or access in a realistic case
- **Medium**: a real problem in a narrow case
- **Low**: readability, naming or a broken convention

Keep open questions separate. End with the checks you ran and what you did not review. If nothing is wrong, say so; do not fill the list. Write a file only when the user asks for one.
