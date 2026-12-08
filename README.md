# DEI Staff Portal

Staff portal for the Directorate for Ethics and Integrity, Office of the President (Uganda): leave requests and approvals, out-of-office requests, fingerprint attendance (CSV import from the machine), staff records and files, appraisals, recruitment, the HR home and the Permanent Secretary's overview. HR, the Permanent Secretary and administrators sign in with a password and a code from an authenticator app (two-step sign-in).

**Installing on DEI's server:** see [docs/DEPLOY.md](docs/DEPLOY.md) (Docker; one command to install, nightly backups).

## Run it on a Mac (development)

1. Install Node 24, pnpm and PostgreSQL 17 (`brew install postgresql@17`).
2. `pnpm install`
3. First time only, create the project's own database (port 54329, this computer only):
   ```sh
   /opt/homebrew/opt/postgresql@17/bin/initdb -D .pgdata -U dei --auth=trust -E UTF8 --locale=C
   printf "port = 54329\nlisten_addresses = 'localhost'\nunix_socket_directories = ''\n" >> .pgdata/postgresql.conf
   pnpm db:start
   createdb -h localhost -p 54329 -U dei dei_portal && createdb -h localhost -p 54329 -U dei dei_portal_test
   ```
4. Copy `.env.example` to `.env` and fill it in (local values are shown in the file).
5. `pnpm db:migrate` then `pnpm db:seed` (58 made-up staff).
6. `pnpm dev`, then open http://localhost:3000. Sample accounts (made up, password `Sample-Pass-2026`): DEI/0116 Grace Nakato (staff), DEI/0115 Sarah Atim (Head of Ethics), DEI/0094 Agnes Nansubuga (HR office), DEI/0091 Charles Opio (Permanent Secretary), DEI/0095 Robert Kizza (HR office, shows the two-step set-up screen).
   HR, the Permanent Secretary and DEI/0135 David Ssali (administrator) then ask for a two-step code. For a demo, add the sample key `DEISAMPLEKEYFORTHEPITCHDEMOONLY2` to Google or Microsoft Authenticator ("Enter a setup key", time-based). Development only: a real server never has it.

After a restart: `pnpm db:start`, then `pnpm dev`.

## Checks

`pnpm verify` (typecheck, lint, unit tests, build, browser tests on a laptop and a phone size).

## Known

- `next build` prints one harmless warning about the Atkinson font's fallback sizes.
- Appraisal score words (Outstanding to Poor, 1 to 5) are a placeholder until DEI confirms the Public Service appraisal form they use.
- The fingerprint import reads common CSV exports (ZKTeco and others). Once DEI confirms the machine model, a direct connection can be added.

## Where things are

- `design/screens/`: the approved drawings (open `index.html`) and `SCREENS.md` (decisions, open questions).
- `prisma/schema.prisma`: the data model. `prisma/seed.ts`: sample data.
- `src/lib/leave/rules.ts`: leave rules from the Standing Orders. `src/lib/leave/service.ts`: who can do what.
- `src/lib/auth/`: sessions, two-step sign-in (`totp.ts`, `twostep.ts`). `src/lib/appraisal/`, `src/lib/recruitment/`: those rules.
- `Dockerfile`, `compose.yaml`, `deploy/`: the server package. `scripts/`: server scripts (set-up, first account, reset two-step).
- `src/app/`: pages. `src/components/`: shared pieces.
