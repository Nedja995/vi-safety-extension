# Vi-Safety Extension — Session Handoff & Active State

> **AI Entry Point:** Read `AGENTS.md` first, then this file. Keep this file under 150 lines—overwrite active state when tasks finish; move completed work to `CHANGELOG.md`.

---

## 1. Where We Are

- **Project:** `vi-safety-extension` (Cross-browser Content Safety & Blocker Extension)
- **Targets:** Chrome (MV3), Edge (MV3), Safari (MV3), Firefox (MV2)
- **Current Version:** `v0.2.1` verified; starting **`v0.2.2`**.
- **Stack:** JavaScript (ES2022+ ESM), Webpack, Jest (`--experimental-vm-modules`), ESLint, Prettier, `web-ext`.

---

## 2. Current Verification Baseline

Run these single-line commands in `cmd.exe`:

- **Unit Tests:** `npm test`
- **Linting:** `npm run lint`
- **Dev Build (Chrome):** `npm run build:chrome`
- **All Targets Build:** `npm run build:all`

---

## 3. Next Active Tasks (`v0.2.2`)

1. **Repo Hygiene Audit:** Check `scripts/build.js` and `webpack.config.js` to confirm whether root `_locales/` and `icons/icon.png` are unused duplicates of `src/_locales/` and `src/assets/icons/`, and remove unused copies.
2. **URL Normalization & Subdomain Audit:** Verify `src/shared/rules.js` strips protocols/paths (`https://example.com` → `example.com`) cleanly when adding sites in Popup/Options and handles subdomains as expected.
3. **Block Warning Overlay & MV3 Wakeup Checks:** Test *"Show block warning page"* toggle (overlay vs. silent network block) and MV3 `service-worker.js` re-hydration after idle termination.

---

## 4. Open Bugs & Blockers

- *None registered yet.* (When a bug is confirmed, write a failing Jest test in `tests/unit/` first before fixing.)

---

## 5. Settled Decisions (Do Not Re-Debate)

- **Single-Repo Dual-Build:** Keep `scripts/build.js` (plain copy) + `webpack.config.js` (production bundle); do **not** migrate to a `packages/` monorepo.
- **Firefox MV2 / Others MV3:** Keep `webRequest` in `background.firefox.js` and `declarativeNetRequest` in `service-worker.js`.
- **Keep Original `README.md`:** Keep the detailed `README.md` with VS Code tasks, Safari Xcode packaging, and store submission steps; only add the top doc-links banner.
