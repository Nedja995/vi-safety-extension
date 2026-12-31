# White-Label Branding — Design Notes

> **Status:** *Planned* — `TODO.md` v0.8.0. Nothing here is implemented. Discussion notes from 2026-12-05; to be turned into ADR AD-15 after the first store release.
> Supersedes the v0.4.3 `[DECISION]` "root `public/` vs. `src/`" (closed 2026-12-05: keep `src/`, AD-01).

---

## 1. Moving files out of `src/` — what it would touch

Manifest paths are relative to `dist/`, so the browser never sees where a file lives in source. A move changes only build scripts, tests and docs:

- **Scripts:** `webpack.config.js` copy patterns, `scripts/build-rules.js` output folder, `scripts/build.js` required-rules check, `scripts/generate-icons.js` input / output; tests that use those paths.
- **Docs:** the `AGENTS.md` and `README.md` trees, the paths in AD-01, AD-11 and AD-12.
- **Browser requirement:** `_locales/` must end up at the root of `dist/<target>/` — independent of its source location.
- **Filter lists:** `src/rules/*.json` is generated data shared by every brand, not a brand asset — moving it to `public/` gains nothing.

**Conclusion:** `public/` or `assets/` sort files by type; white-labeling needs them sorted by brand → a `brands/` folder instead.

## 2. Proposed layout

```text
brands/
  vitec/                      # one folder per brand (the current one first)
    brand.json                # identity + store IDs
    icon.svg                  # → generated icon-{16,32,48,128}.png
    _locales/en/messages.json # overrides only: extensionName, extensionDescription, …
    theme.css                 # CSS custom properties only (--vi-primary, …)
src/                          # code, base locales, rules — shared by every brand
```

## 3. `brand.json` (example)

```json
{
  "id": "vitec",
  "author": "ViTec",
  "homepageUrl": "https://github.com/Nedja995/vi-safety-extension",
  "supportEmail": "support@example.com",
  "geckoId": "viguardext@vitec.com",
  "safariBundleId": "com.vitec.viguardext"
}
```

## 4. Build flow

`npm run build:chrome -- --brand=vitec` → `dist/vitec/chrome/`

- **Manifest:** the build already writes the `package.json` version into the manifest (AD-01, v0.4.3). The same step also fills `author`, `homepage_url` and the Firefox ID from `brand.json`; `src/manifest/*.json` become templates shared by all brands.
- **Name / description:** keep `__MSG_extensionName__`. The build merges the brand's `messages.json` overrides over the base locale file — translations keep working, a brand changes only the strings it needs.
- **Styling:** popup, options, block page CSS and the overlay's `content.css` use `var(--vi-…)` tokens; the brand's `theme.css` sets their values. The only real refactor: colors are hard-coded today. No logic changes.

## 5. Things to watch

- **Hard-coded name:** `EXTENSION_NAME = 'ViGuard'` in `src/shared/constants.js` must come from `getMessage` or the manifest. Internal `vi_` storage keys and CSS prefixes can stay — users never see them.
- **Store policy:** the Chrome Web Store spam policy (as far as known on 2026-12-05) forbids one developer account publishing several near-identical extensions. White-label copies published under each client's own account are the usual way around it — confirm with the current policy text before planning releases.
- **One identity per brand:** each brand needs its own Chrome key, Firefox ID, Safari bundle ID and store listing. A published ID can never change.
- **Licensing:** the EasyList / EasyPrivacy attribution (CC BY-SA, AD-11) ships with every brand.
- **Tests:** the merge step (manifest + brand, locale + overrides) is pure logic in `scripts/` → unit-tested.

## 6. Open questions (answer before AD-15)

1. Does a brand change only look and identity, or also behaviour (default categories, extra blocklists, hidden features)?
2. Are brands published under the ViTec account or each client's own?
3. Does the current build become brand `vitec`, or a neutral `default` brand?
