# NOTICE — ChunkMaster Licensing & Third-Party Attributions

ChunkMaster separates licensing between **software source code** and **educational content / branding**:

## 1. Source Code (`AGPL-3.0-only`)

Unless explicitly stated otherwise below, all source code, scripts, schemas, UI components, and tests in this repository are licensed under the **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)**. See [`LICENSE`](./LICENSE) for the full license text.

## 2. Educational Content (`CC BY-NC-SA 4.0`)

ChunkMaster licenses its original lesson writing, dialogue scripts, explanations, quizzes and study-plan templates under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Credit ChunkMaster, link to the source and license, and identify changes. This grant covers only material the project owns. Third-party material embedded in code or data files is excluded from the project's license grants.

### Content register

| Material | Where to find the source information | Scope and outstanding checks |
| --- | --- | --- |
| Reading texts | [Reading catalog](./src/data/reading-library.ts) lists titles and authors | Verify the specific edition, adaptation and territory before reuse. The catalog does not establish rights to every edition. |
| Covers and illustrations | [Cover files](./public/covers) and the catalog's `coverImage` fields | Separate artwork. Per-image creator credits and redistribution permissions remain unverified. |
| Film and TV dialogue | [Shadowing catalog](./src/data/shadowing-clips.ts) records video IDs and time ranges | Playback uses YouTube embeds. English excerpts and Arabic translations are stored locally. The project does not grant rights to the underlying dialogue, translations, thumbnails or footage. |
| Vocabulary | [Essential dataset](./src/data/4000-essential-words.json), [Arabic glosses](./src/data/essential-words-ar.json) and [career track index](./src/data/specialized-books.ts) | Check provenance and permissions for the compilation, definitions, examples and translations before redistribution. The project makes no blanket grant for third-party entries. |

Contributors should include source and permission records with new assets. Report missing or incorrect attribution through a content correction issue.

- **Synthetic Audio Assets:** Speech recordings under `public/audio/` and external CDN storage were generated using commercial/developer TTS services (Deepgram Aura, Cloudflare Workers AI, and Microsoft Edge Neural voices for child roles) and long-form documentary podcast episodes via Google NotebookLM. Any reuse or redistribution of those audio files remains subject to the respective service terms.

## 3. Encrypted Production Placement Bank

The official exam items, answer keys and recordings in `src/data/placement-forms.enc.json` and `scripts/placement-audio.enc.json` are excluded from the educational content license. Forks and CI use demo items and Guided Listening tracks. The official app serves playable recordings to learners.

## 4. Trademark & Brand

The **ChunkMaster** name, logo, and visual brand identity remain reserved by the project maintainer (**Amr Mahran**). Forks and modified deployments must use a distinct name and branding so users do not confuse them with the official ChunkMaster service.
