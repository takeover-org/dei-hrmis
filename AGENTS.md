# DEI Staff Portal

**The one thing:** the Directorate for Ethics and Integrity's own day-to-day office tool for leave, attendance, time out of the office, staff files and HR alerts. Payroll and the official establishment record stay in the Government HCM system.

Built for about 58 staff, most of them not technical. Simple beats complete: a common task is 1–3 taps from the person's home.

## Rules (each with what enforces it)

- Screens follow the approved drawings in `design/screens/` (`SCREENS.md` lists decisions and open questions). No new screen without a drawing approved by the owner.
- Colours and sizes come only from the tokens at the top of `src/app/globals.css` (Uganda black, flag yellow; red only for warnings).
- Leave rules come from the Uganda Public Service Standing Orders 2021 and live in `src/lib/leave/rules.ts` (pure, unit-tested). Settings and holidays are data, not code.
- Every page and server action checks the signed-in person on the server (`src/lib/auth/dal.ts`). A record the person may not see returns "not found". Tested in `tests/e2e/leave.spec.ts`.
- Nothing is hard-deleted: requests are withdrawn or sent back with a reason. Every change writes an `AuditLog` row in the same transaction.
- Sample data is made up (`prisma/seed.ts`); phone numbers use `+256 700 000 xxx`. The seed and the tests refuse non-local databases; tests need a database ending in `_test`.
- Never run `prisma migrate reset` (Prisma blocks AI agents from it). Tests use `migrate deploy` plus the seed.
- Commits, pushes and deploys only on the owner's word.

## Checks

`pnpm verify` runs typecheck, lint, unit tests, a production build and the browser tests (laptop 1440 and phone 390, using the installed Chrome).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
