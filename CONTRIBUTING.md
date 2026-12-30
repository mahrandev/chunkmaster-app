# Contributing to ChunkMaster

Thank you for your interest in contributing to **ChunkMaster**! Contributions across code, accessibility, bilingual copy (`en` / `ar` RTL), tests, and bug fixes are welcome.

## Quick Start (Zero API Keys Needed)

ChunkMaster supports **Guest Mode** out of the box using IndexedDB (`Dexie`) and the public synthetic placement demo bank (`src/data/placement-demo.ts`). You do **not** need API keys or a production database to develop or run unit tests:

```bash
npm ci
cp .env.example .env.local
npx prisma generate
npm run dev
```

For full database-backed features (auth, cloud sync, server-side progress), point `DATABASE_URL` and `DIRECT_URL` in `.env.local` to a local PostgreSQL 17 instance and run `npx prisma migrate deploy`.

## Contribution Guidelines

1. **Respect Core Domain Invariants**
   - **FSRS scheduling (`src/lib/srs.ts`):** Do not change retention/interval defaults (`request_retention = 0.9`, `maximum_interval = 36500`) without an issue and benchmark discussion.
   - **Placement test integrity.** Keep production exam items, answers and recordings out of commits. Leave `PLACEMENT_BANK_KEY` unset for the demo bank and course dialogues.
   - **Content rights.** For each submitted asset or excerpt, identify its creator, source URL or edition, license or permission, and any translations or edits. Check the [content register](./NOTICE.md) before including third-party material.
   - **API security:** Preserve `rejectUnsafeWrite` / `readApiJson` origin and body-size checks (`src/lib/api-write.ts`), session checks (`auth()`), and generation budgets (`src/lib/service-budget.ts`).
   - **Dual language & RTL:** Keep both `src/locales/en.json` and `src/locales/ar.json` updated for UI strings, and test layouts in both LTR (`en`) and RTL (`ar`).
   - **Category normalization:** Use `normalizeCategory` (`src/lib/category-normalizer.ts`) when creating or editing card categories.
   - **TTS centralization:** Route speech playback through `src/lib/tts.ts` rather than calling `window.speechSynthesis` directly inside components.

2. **Code Quality Checks Before Opening a PR**
   ```bash
   node --test __tests__/release/public-release.test.mjs
   npm run lint
   npx tsc --noEmit
   npm run test:unit
   ```
   All checks must pass with zero errors. The optional Worker loopback test uses `node scripts/bench/test-worker-local.mjs` with a local Wrangler installation or `WRANGLER_BIN` pointing to Wrangler's JavaScript entry file.

3. **Testing Rules**
   - Place unit tests under `__tests__/{lib,features,api,components,hooks}/` and register new `__tests__/lib/` or `__tests__/api/` files in `vitest.unit.config.ts`.
   - Use `// @vitest-environment happy-dom` at the top of React component/hook tests.
   - Never run integration tests against a production database.

4. **Never Commit Secrets or Personal Data**
   - `.env*` files (except `.env.example`), personal emails, tokens, and real user names must never appear in commits or tests.
   - Automated Gitleaks scanning runs in GitHub Actions on every PR.

## Developer Certificate of Origin (DCO)

By submitting a pull request, you certify under the **Developer Certificate of Origin 1.1** (`https://developercertificate.org/`) that you wrote the contribution or otherwise have the right to submit it under this project's license (`AGPL-3.0-only` for code; `CC BY-NC-SA 4.0` for educational content — see [`NOTICE.md`](./NOTICE.md)).

Please sign off your commits with `-s`:

```bash
git commit -s -m "fix: describe your change"
```

## Reporting Bugs or Suggesting Features

Use the issue templates under `.github/ISSUE_TEMPLATE/` for bug reports, feature requests, and content/translation fixes. For security issues, follow [`SECURITY.md`](./SECURITY.md) instead of opening a public issue.
