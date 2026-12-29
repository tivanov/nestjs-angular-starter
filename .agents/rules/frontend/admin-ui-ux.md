---
paths:
  - "frontend/projects/admin-ui/**/*.html"
  - "frontend/projects/admin-ui/**/*.scss"
  - "frontend/projects/admin-ui/**/*.component.ts"
---

# Admin screen design

**Last updated:** 2026-12-30

Use [admin styling](admin-ui-styling.md) and [core components](admin-ui-core-components.md).

- Identify the role, question and primary action. Put the answer and action first. Keep diagnostics and infrequent details accessible through progressive disclosure.
- Problems come first: list errors, then warnings, then normal items. An ordered history keeps its time order.
- Use tables for comparison, labeled values for details and cards for distinct groups. Use wide layouts for related fields and stack them on narrow screens. Keep labels, units and actions visible.
- Never put an `app-card` inside a dialog: the dialog has its own title, content and button areas. When a component is used both on a page and in a dialog, the page puts the card around it.
- Show human-readable names and values. Distinguish zero, missing and unavailable data. Pair status colors with text or icons and use theme tokens.
- Design loading, empty, filtered-empty, failed, forbidden and success states. Give recoverable failures a retry path. Preserve form data on errors and prevent duplicate saves.
- Label controls, show field errors after touch or submission and focus the first invalid field. Confirm destructive actions with the affected item named.
- Do not ask for a choice that has only one answer: when one option is available, select it.
- After creating an entity, return to its list, unless the next step is clearly on the new entity's own page.
- Write so the person using the screen understands it the first time: their words, not the backend's. No engineering remarks or disclaimers that do not help them decide or act.
- Preserve filters, paging and a way back to the list. Enforce permissions on the server regardless of navigation state.
- Check keyboard navigation, visible focus, accessible names, dark-theme contrast and WCAG 2.2 AA. Announce asynchronous status and errors. Keep accessibility tests enabled.
- Preserve information, actions, contracts and permissions during redesign. Avoid decorative changes unrelated to the task.
