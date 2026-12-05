# Third-Party Notices

The MIT licence in `LICENSE` covers the VI Safety source code only. The files below are adaptations of third-party works and keep their own licence.

## EasyList and EasyPrivacy

| File | Source |
| :--- | :--- |
| `src/rules/easylist.json` | EasyList — <https://easylist.to/> |
| `src/rules/easyprivacy.json` | EasyPrivacy — <https://easylist.to/> |
| `src/rules/cosmetic.json` | element-hiding filters of EasyList and EasyPrivacy |

- **Copyright:** The EasyList authors (<https://easylist.to/>).
- **Licence:** Creative Commons Attribution-ShareAlike 3.0 Unported (CC BY-SA 3.0), <https://creativecommons.org/licenses/by-sa/3.0/>. EasyList and EasyPrivacy are dual licensed under GPL-3.0-or-later or CC BY-SA 3.0+; VI Safety uses them under CC BY-SA 3.0.
- **Changes:** the filter lists are converted to Chrome `declarativeNetRequest` rules by `scripts/build-rules.js` (filters that cannot be expressed as network rules are dropped; plain `||domain^` filters are merged into `requestDomains` rules; rule ids are renumbered); element-hiding filters are collected into `cosmetic.json` (snippet, extended and procedural filters are dropped). The converted files are distributed under CC BY-SA 3.0.
- **Update:** `npm run rules:update`.

## Build-time tools (not distributed)

- `@eyeo/webext-ad-filtering-solution` (GPL-3.0) — filter-to-`declarativeNetRequest` converter, used only by `scripts/build-rules.js` at development time; no part of it is included in the extension.
