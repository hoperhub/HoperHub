<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Hoper Hub workspace UI

- Follow the Option C direction in `../docs/UI_DESIGN_DIRECTION.md`. Use the implementation contracts in `../docs/DESIGN_SYSTEM.md`, `../docs/UI_UX_GUIDELINES.md`, and `../docs/APP_SHELL_SPEC.md`.
- Keep visual tokens in `app/workspace/tokens.css` and compose existing controls. Treat `templates/` as a read-only reference for CMS Full Form patterns. Keep it outside production imports and TypeScript.
- Navigation and quick actions must correspond to existing routes and permissions. Reuse domain forms and API logic in previews. Verify keyboard, focus, responsive layouts, and the live business workflow before marking a change complete.
