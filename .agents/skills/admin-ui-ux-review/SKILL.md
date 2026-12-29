---
name: admin-ui-ux-review
description: Review or redesign an admin screen, component or section that is cluttered, dense, unclear, hard to use or inconsistent with the rest of the app. Use when the user points at an admin route, component or screenshot and asks to review, improve, clean up or redesign it, and to check a newly built screen.
---

# Admin UI UX review

**Last updated:** 2026-12-30

Work out what the screen is for, then design it around that. The standard is [admin screen design](../../rules/frontend/admin-ui-ux.md). Build with the [core components](../../rules/frontend/admin-ui-core-components.md) and [styling](../../rules/frontend/admin-ui-styling.md), and follow the other matching rules in [AGENTS.md](../../../AGENTS.md).

## 1. Understand the screen

1. Find the route in `frontend/projects/admin-ui/src/app/app.routes.ts`, then read the component, its children and its services. Know every value it shows and every action it offers.
2. Write down who uses it and how often, the question they come with, the primary action, what they must see first and what they rarely need.
3. Open two or three sibling screens. The result should look like it belongs with them.

## 2. Diagnose

List concrete problems and the rule each breaks. Look at order and emphasis, container choice, wasted or crowded space, raw ids and enum values, missing states, color, forms and accessibility. The most common ones here are:

- too much information with the same weight
- text that explains the system instead of helping the person decide
- wording only a developer understands
- a card inside a dialog, or a card around a single field
- custom markup where a core component exists

For a review, report this list and stop.

## 3. Design

- For a structural change (tabs, split pages, moved or removed sections), show the user a short wireframe with the reasons and wait for agreement.
- For layout and polish inside the same structure, go straight to building.
- When the user is still trying out variants, change only the screen. Update tests and docs once they accept the design.

## 4. Build

- Keep behavior, API calls, permissions and `data-testid` values unless the redesign needs them to change.
- Extend a core component that almost fits instead of copying it, and keep its other uses working.
- Remove styles and code that nothing uses anymore. Report every piece of information that moved or was removed.

## 5. Check the built screen

1. Open the running screen and take screenshots at phone (375), tablet (768) and wide desktop (1440 or more). If a sign-in is needed, ask the user to sign in.
2. Go through loading, empty, error, long text and missing values. Check keyboard order, visible focus, contrast and button labels.
3. Compare the screenshots with step 1: is the answer the first thing you see? Fix what is not.
4. Run `cd frontend && npm run lint` and `npm run build:admin`, then the affected browser tests as described in [testing](../../../docs/testing.md).

## 6. Report

Show the screenshots. Say what the screen is for, what changed and why, what moved or was removed, and what you could not check. List the same problem on other screens as a suggestion. Update [the frontend catalog](../../../docs/features-frontend.md) when visible behavior changed.
