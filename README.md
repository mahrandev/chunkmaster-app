# ChunkMaster

**Free, ad-free, open-source bilingual (`en` LTR / `ar` RTL) English mastery platform powered by FSRS spaced repetition.**

[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-2563eb.svg)](./LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000.svg)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-149eca.svg)](https://react.dev/)
[![Prisma 7](https://img.shields.io/badge/Prisma-7-2d3748.svg)](https://www.prisma.io/)
[![Live App](https://img.shields.io/badge/Live-ChunkMaster-16a34a.svg)](https://chunkmaster-v2.vercel.app)

---

## Overview

ChunkMaster combines **real-world English chunks**, **spaced repetition (`ts-fsrs`)**, **multi-speaker listening dialogues**, **graded reading audiobooks**, **movie/TV shadowing**, **career vocabulary tracks**, and **adaptive study plans** inside a fast, mobile-first Next.js 16 application that works both **offline in Guest Mode** (IndexedDB via Dexie) and **cloud-synced with Google Sign-In** (PostgreSQL via Prisma).

### Key Capabilities (`v2.26.21`)

- **A1–B2 Structured Curriculum:**
  - **Vocabulary:** `3,600` essential words across `180` units with canonical word-type badges, Arabic hints, and duplicate-safe saving.
  - **Guided Listening:** `96` sequential multi-speaker dialogues (`24` per CEFR level) with interactive *Grammar in Context* breakdowns and quizzes.
  - **Graded Reading:** `34` curated works (`24` full audiobooks across `173` chapters) with chapter quizzes and `US`/`UK` accent badges.
  - **Shadowing Library:** `60` curated Movie/TV/Animation scenes (`1,002` single-sentence synchronized cues) with dual subtitles and key-chunk saving.
- **Career Tracks & Podcasts:** `8` domain-specific career tracks (`64` units / `1,600` specialized terms = **`5,200` total curated dictionary terms**) plus `2` documentary podcast series (`4` episodes) with word-level karaoke sync and offline caching.
- **Study Engine & Assessment:** `4` FSRS study modes (`flashcard`, `dictation`, `meaning_to_word`, `mix`), Rescue/Free practice, `35`-item CEFR Placement Test with verifiable certificates, weekly adaptive exams, and **My Plan** (`v2` personalized monthly schedules).
- **Speaking Club (Optional Discord Integration):** `30` bilingual workshop topics for independent solo practice (`/speaking`), plus an optional HMAC-verified Discord bot worker (`workers/discord-bot/`).
- **6-Tier `$0` AI & Dual-Accent TTS Cascade:** Server-side fallback routing across Gemini, Cerebras, Groq, Mistral, Cloudflare Workers AI, Deepgram, and OpenRouter, with `en-US`/`en-GB` pronunciation caching and Web Speech fallback.

---

## Architecture

```mermaid
flowchart LR
  Browser["Learner Browser\n(Next.js 16 + React 19 + Dexie v8)"] --> Edge["Vercel Static / App Router\n(Origin, Size, Auth & Budget Guards)"]
  Browser --> Media["Cloudflare Pages CDN\n(Audiobooks & Static Media)"]
  Edge --> DB["PostgreSQL / Neon\n(Prisma 7 Pooled Runtime)"]
  Edge --> AI["6-Tier Server-Side AI / TTS\n(Gemini, Groq, CF, Deepgram, OR)"]
  Edge -. optional .-> Worker["Cloudflare Worker\n(Discord Bot / Shared Budget DO)"]
```

---

## Quick Start (Zero API Keys Required)

Use Node.js 22 and npm. Guest Mode stores study progress in IndexedDB. The demo placement test uses sample questions and dialogues from Guided Listening.

```bash
git clone https://github.com/mahrandev/chunkmaster-app.git
cd chunkmaster-app
npm ci
cp .env.example .env.local
npx prisma generate
npm run dev
```

Open `http://localhost:3000`. No API keys, OAuth credentials, or live database are needed to explore Guest Mode or run the unit/security test suite.

### Optional Full-Stack Setup (PostgreSQL + Auth + AI)

1. Set `DATABASE_URL` and `DIRECT_URL` for a dedicated development database, plus `AUTH_SECRET`, `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in `.env.local`. Prisma and seed scripts keep exported variables first, then read `.env.local` and finally `.env`.
2. Check the database target before running `npx prisma migrate deploy`, `npx tsx scripts/seed-books.ts` and `npx tsx prisma/seed-achievements.ts`. The production build command also runs migrations and seeds.
3. Add any optional AI/TTS provider keys from [`.env.example`](./.env.example).

---

## Security & Open-Source Integrity

- **Placement exams.** Leave `PLACEMENT_BANK_KEY` unset on forks and CI. The official build restores the encrypted recordings during `npm run prebuild`. Learners can access the resulting audio through the app. The server loads the encrypted questions separately.
- **API Hardening:** Browser-initiated writes enforce same-origin checks, streaming byte limits, Auth.js session verification, per-IP/account sliding-window rate limits, and daily per-service generation budgets (`API_BUDGET_MODE=local` by default; optional Durable Object worker under `workers/service-budget/`).
- **Zero Client Secrets:** Every AI, TTS, email, database, and Discord credential is strictly server-side.
- **Automated verification.** The CI workflow requests Gitleaks, public file checks, ESLint, TypeScript and unit tests for pull requests targeting `main`. Verify both jobs completed successfully before merging.

See [`SECURITY.md`](./SECURITY.md) for responsible disclosure via GitHub Private Vulnerability Reporting.

---

## Verification Commands

Run the strict file audit in a clean checkout before creating local environment files or building.

```bash
node scripts/check-public-release.mjs --public
```

For normal development, run the following checks.

```bash
node --test __tests__/release/public-release.test.mjs
npm run lint
npx tsc --noEmit
npm run test:unit
```

---

## License & Governance

- **Source code:** [`AGPL-3.0-only`](./LICENSE)
- **Educational content & third-party notices:** [`NOTICE.md`](./NOTICE.md) (`CC BY-NC-SA 4.0` for original content; brand/logo reserved)
- **Contributing & DCO:** [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- **Code of Conduct:** [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)
- **Security Policy:** [`SECURITY.md`](./SECURITY.md)

---

## Infrastructure & Ecosystem

ChunkMaster is built on top of open-source and developer-friendly infrastructure including **Next.js**, **Prisma**, **PostgreSQL / Neon**, **Vercel**, **Cloudflare Pages & Workers**, **Sentry**, and **`ts-fsrs`**.
