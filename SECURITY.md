# Security Policy

## Reporting a Vulnerability

Please **do not** disclose security vulnerabilities in public GitHub issues, pull requests, or discussions.

Instead, report vulnerabilities privately using **GitHub Private Vulnerability Reporting**:

1. Open the **Security** tab of this repository.
2. Click **Report a vulnerability**.
3. Include:
   - Affected route, component, or file path
   - Clear reproduction steps or proof-of-concept
   - Expected vs. actual behavior and potential impact

## What to Expect

- We aim to acknowledge reports within **3 business days**.
- Valid vulnerabilities will be triaged, patched, and disclosed responsibly once a fix is deployed.

## Scope & Hardening Notes

- Production API keys, database credentials, and the `PLACEMENT_BANK_KEY` decryption key are server-only environment variables and are never included in this repository.
- Browser-initiated write endpoints enforce same-origin checks, byte-size limits, session authentication, and per-account/process daily generation caps.
- Production placement test answers are stored encrypted (`AES-256-GCM`) to protect certificate integrity.
- Forks and CI use demo questions and public course audio. Official builds restore exam audio for browser playback. Anyone who can play a recording can save it.
- Run `node scripts/check-public-release.mjs --public` on a clean checkout. The audit checks paths, sensitive patterns and encrypted envelope structure. It cannot establish whether a credential has ever appeared in Git history.
