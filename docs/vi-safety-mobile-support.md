# Vi-Safety — Mobile Browser Support

> Checked 2026-12-05 against the repository (`main` at `0515ed7`, v0.3.1 closed) and current public sources.

## Summary

Yes, on some of them — and your Safari and Firefox builds are already most of the way there. Chrome on phones is the one target you can't reach.

## Support by browser

| Mobile browser | Extensions? | Vi-Safety build |
| :--- | :--- | :--- |
| **Safari on iPhone and iPad** | Yes, packaged inside an app from the App Store (the Xcode conversion is already done for Safari) | `dist/safari`: MV3 service worker + `declarativeNetRequest`. Good fit — iOS has no `webRequest`; `declarativeNetRequest` is the only way to block content. User lists already go through `updateDynamicRules` (v0.3.1), so the network-level path is in place. |
| **Firefox for Android** | Yes — the most complete support on mobile | `dist/firefox`, with two catches (below). |
| **Edge for Android** | Yes, in stable since v134.0.3124.57, with a catalog of 20+ extensions | Not practical: Microsoft chooses the catalog, so you can't publish there the way you do on desktop. |
| **Chrome for Android** | No | Not possible. Google's "Desktop Android" Chrome with extensions is aimed at ChromeOS / large screens, not phones. |
| **Samsung Internet, Vivaldi, Quetta, Helium** | Samsung Internet supports extensions; Vivaldi for Android added the whole Chrome Web Store; Quetta and Helium are Chromium forks running MV3 extensions from the Chrome Web Store | The Chrome build might run in some of these, but none is an official target. |

## Firefox for Android — two catches in the current files

- **`manifest.firefox.json` sets `"persistent": true` with `webRequest` blocking.** On Android that background page isn't reliably kept alive: Mozilla notes the Android OS may terminate the background page outside of the control of the extension and browser. Firefox also supports `declarativeNetRequest`, so blocking would be more reliable on Android if the Firefox build used the same rules as the MV3 path.
- **The manifest has no `gecko_android` entry** under `browser_specific_settings`. Without it, AMO won't list the add-on as available for Android.

## All mobile targets

- Check the popup and Options page at phone width.
- iOS Safari asks users to grant the extension access to websites.

## Next step

Making mobile a goal should be a `[DECISION]` item in `TODO.md`. Scope options:

1. Safari iOS only.
2. Safari iOS + Firefox Android.
3. Firefox Android switched to `declarativeNetRequest`.

Current work is v0.3.2; nothing in the repo was changed.

## Sources

- [Apple Developer Forums — content blocking with Safari web extensions on iOS](https://developer.apple.com/forums/thread/764002)
- [Mozilla Add-ons Blog — declarativeNetRequest available in Firefox](https://blog.mozilla.org/addons/2023/05/17/declarativenetrequest-available-in-firefox/)
- [Android Authority — Edge for Android extensions](https://www.androidauthority.com/microsoft-edge-extensions-android-3535402)
- [Android Authority — Chrome for Android with extensions (Desktop Android)](https://www.androidauthority.com/chrome-for-android-with-extensions-demo-3540132)
- [Windows Central — Edge extension support on Android](https://www.windowscentral.com/software-apps/browsing/edge-extension-support-on-android-will-give-you-a-genuine-reason-to-switch-from-chrome-as-long-as-microsoft-doesnt-mess-it-up)
- [Computerworld — Vivaldi Android adds Chrome Web Store extensions](https://www.computerworld.com/article/4222336/chrome-android-extensions-efficiency.html)
- [ExtensionBooster — Chrome extensions on Android in 2026](https://extensionbooster.net/blog/chrome-extensions-android-2026-what-works-guide/)
