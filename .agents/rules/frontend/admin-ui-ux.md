---
paths:
  - "frontend/projects/admin-ui/**/*.html"
  - "frontend/projects/admin-ui/**/*.scss"
  - "frontend/projects/admin-ui/**/*.component.ts"
---

# Admin screen design

**Last updated:** 2026-12-29

Use [admin styling](admin-ui-styling.md) and [core components](admin-ui-core-components.md).

- Identify the role, question and primary action. Put the answer and action first. Keep diagnostics and infrequent details accessible through progressive disclosure.
- Use tables for comparison, labeled values for details and cards for distinct groups. Use wide layouts for related fields and stack them on narrow screens. Keep labels, units and actions visible.
- Show human-readable names and values. Distinguish zero, missing and unavailable data. Pair status colors with text or icons and use theme tokens.
- Design loading, empty, filtered-empty, failed, forbidden and success states. Give recoverable failures a retry path. Preserve form data on errors and prevent duplicate saves.
- Label controls, show field errors after touch or submission and focus the first invalid field. Confirm destructive actions with the affected item named.
- Preserve filters, paging and a way back to the list. Enforce permissions on the server regardless of navigation state.
- Check keyboard navigation, visible focus, accessible names, dark-theme contrast and WCAG 2.2 AA. Announce asynchronous status and errors. Keep accessibility tests enabled.
- Preserve information, actions, contracts and permissions during redesign. Avoid decorative changes unrelated to the task.
