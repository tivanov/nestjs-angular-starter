---
name: fix-review-findings
description: Verify the findings of a code review and fix the ones that are real. Use when the user pastes or points to review remarks, a findings list or another model's review and asks to verify, check or fix them.
---

# Fix review findings

**Last updated:** 2026-12-30

Follow [AGENTS.md](../../../AGENTS.md) and all matching rules. A finding is a claim, not a fact: the review may be wrong, outdated or written by a weaker model.

## 1. Verify before changing anything

1. Number the findings, or keep the numbers they came with. Check the working tree first, so you do not overwrite unfinished work or blame it on the review.
2. For each finding, open the current code and trace the case it describes, including callers, guards, indexes, defaults and tests. Check the matching rules and docs for a choice made on purpose.
3. Give each finding one verdict:
   - **Real**: you can name the input or state that causes the wrong result.
   - **Partly real**: the problem exists, but the cause, severity or proposed fix is wrong. Say what is true.
   - **Not real**: say what in the code prevents it.
   - **Already fixed**: name where.
   - **Needs a decision**: the answer depends on what the product should do.

When asked only to verify, report the verdicts and stop. When asked to fix, carry on with the real ones and ask about the decisions together, not one at a time.

## 2. Fix the cause

1. Group findings that share a cause and fix them together. Fix what others depend on first.
2. Fix the cause where it starts, not only the place the review pointed to. The proposed fix is a suggestion: use a better one if there is one and say why.
3. For a behavior bug, add a test that fails without the fix. For a race, control the order of events instead of using delays. Naming and cleanup need no new test.
4. Search for the same mistake elsewhere. Fix it where it is the same small change, and report the rest.
5. If wrong code also saved wrong data, say which data and how to correct it. Fixing only the records leaves the bug in place.
6. Keep each fix inside its finding. Report unrelated problems you notice instead of fixing them.

## 3. Check and report

Run the checks in [testing](../../../docs/testing.md) for every layer you touched, then read the full diff once as a reviewer, looking for anything the fixes broke.

Report a short table with every finding: number, verdict, what changed and the test that covers it. List rejected findings with the reason, open decisions, and checks that did not run. For documents, keep a review document while it has open findings. Otherwise remove it as described in [documentation](../../rules/documentation.md).
