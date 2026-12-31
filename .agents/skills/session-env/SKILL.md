---
name: session-env
description: Use when working outside Windows cmd.exe — in the Claude cloud VM or container (connected folder under mnt/), or in a macOS session (zsh, Safari) — before running builds, tests, Prettier or git there.
---

# Session Environments — Cloud VM and macOS

The default environment is Windows `cmd.exe` (`AGENTS.md` §1). Follow this file only in the environments below.

## Claude cloud VM (repository mounted under `mnt/`)

- **Build:** `npm run build:all` fails — `dist/` cannot be deleted (webpack `clean` → `EPERM`). Build one target to `/tmp`: `node node_modules/webpack-cli/bin/cli.js --config webpack.config.js --env target=<t> --output-path /tmp/<t>`
- **Prettier:** `npx prettier` misbehaves — use `node node_modules/prettier/bin/prettier.cjs --check …`
- **Jest:** run it from a copy outside `mnt/`, with `node_modules` symlinked to the repository's.
- **Network:** no CA bundle — HTTPS fetches run in the cloud container instead; `gh` has no repository access.
- **git:** commit, pull and stash delete their own lock files — ask the user for delete permission in the folder first, or git leaves `.lock` files behind. The VM has no git identity: commit with `-c user.name=… -c user.email=…` taken from the user's earlier commits.

## macOS session

- **Shell:** zsh, not `cmd.exe`. Repository: `/Users/macbook_air/__PROJECTS/proj_vi_safety/vi-safety-extension`.
- **Safari, temporary extension:** Settings → Developer → *Add Temporary Extension…* → `dist/safari`; after `npm run build:safari` press *Reload*.
- **Safari background console:** Develop → Web Extension Background Content → the extension's name (ViGuard; VI Safety in builds before the 2026-12-08 rename).
- **Safari fallback test (B-22):** `phishing-test.vi-safety.example` cannot test it — no DNS, so no page and no content script. Add a resolving host to the stored list from the background console instead (`CHANGELOG.md` v0.4.1, B-22).
- **Xcode app:** `README.md` → Safari (converter command, bundle id `com.vitec.viguardext`).
