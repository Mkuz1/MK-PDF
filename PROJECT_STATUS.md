# MK PDF: project status

_Source of truth for this app's claude.ai chat. As of 2026-12-18._

View, edit (real text and images, including scans), sign, organize and convert PDFs.

## Current state

| | |
|---|---|
| Version | **1.3.17** (2026-11-18: store editions, draft recovery, About and licences, privacy policy) |
| Platforms | Mac (native SwiftUI), Windows (Electron, installer + portable), Android (Capacitor APK), iPhone/iPad (unsigned IPA, sideload) |
| Downloads | GitHub releases in this repo (`v1.3.17`), built by `release.yml` on a `v*` tag |
| Website | **https://mkpdf.pages.dev** (`docs/`, auto-deploys via `pages.yml` to Pages project `mkpdf`) |
| App Store / Play | **In review**: App Store record `com.mkoussa.mkpdf` (Apple ID 6848466945): iPhone/iPad 1.3.17 (316) submitted 2026-12-18, native Mac 1.3.17 (332) resubmitted 2026-12-18 after the Invalid Binary fix; both WAITING_FOR_REVIEW. Google Play app `com.mkoussa.mkpdf` (app id 4975444725265975311): closed test 1.3.17 (1052) on Alpha, 178 countries, testers = Mushaf Testers, sent for review 2026-12-19; production after 12 testers x 14 days. No store badges until the store pages show the app |
| Microsoft Store | **Live since 2026-12-17**: https://apps.microsoft.com/detail/9NQHK5B206P7 (store page verified; submitted 2026-12-15, 1.3.17 x64 appx, free, Productivity, rated 3+): name "MK PDF" reserved, Store ID 9NQHK5B206P7, identity `MKOUSSA.MKPDF`, publisher MKOUSSA. The direct Windows installer and portable exe stay |
| In-app updates | Every copy checks GitHub Releases at launch, hourly and on focus |

## Recent changes
- 2026-12-19: **Google Play closed test sent for review**: App content done (privacy policy, ads no, data safety no data collected, target audience 13+, content rating via IARC questionnaire, all "No", Mohamad accepted IARC terms), category Productivity, release 1.3.17 (1052) on Alpha sent to Google.
- 2026-12-18: **Mac App Store build fix** (Apple marked the macOS 1.3.17 submission "Invalid Binary" right after it was submitted; the iPhone/iPad build is fine and in review). The SwiftPM-built bundle had no Xcode toolchain keys (DTXcode, DTSDKName, DTPlatformBuild, BuildMachineOSBuild…) and no privacy manifest. `build_app.sh` now writes those keys from the installed Xcode/SDK and copies `mac/PrivacyInfo.xcprivacy` (UserDefaults CA92.1, file timestamps C617.1/3B52.1, no tracking, no data collected); CI builds the MAS bundle and checks both. New Mac build resubmitted.

- 2026-12-18: **Store listings refreshed for reach** (Mohamad: every listing should show all features in a catchy way with better store SEO). App Store: Arabic and French listings (name, subtitle, keywords, promo, description) and English keywords without words already in the name, ready for the first submission. All text in `store/listing-refresh.json`.
- 2026-12-18: **Build files (GitHub Actions artifacts) now expire sooner** so the account's artifact storage stops filling up (it blocked MK Draw and MK Board builds on 18 Dec): 3 days for builds and screenshots, 7 days for store files (Play bundle, Microsoft Store package). Releases are unaffected; download a store file within 7 days of its run. Old artifacts were deleted by hand the same day.
- 2026-12-18: **Fixed the flaky e2e test F16-E1** ("Discard forgets the draft"; its first try failed on 14 of the last 15 GitHub runs). Cause: the test waited a fixed 1.8 s after clicking Reverse, but the draft is only written 1.2 s after the edit *lands*, and on GitHub's slower runners the edit itself takes long enough that the reload came first, so no draft was offered. F16-H1 and F16-E1 now wait until the draft is really stored (new `drafts()` helper in `cross/e2e/helpers.ts`, reads IndexedDB) and, after Discard/Save, until it is gone. No app code changed. Also: the e2e job now keeps traces and screenshots of failures (`include-hidden-files`, the `.out` folder was skipped before).
- 2026-12-18: The design is now called **MK Glass** (its old name was another company's design term) in all text, site, store copy and comments (Mohamad's choice). Code identifiers unchanged; no change to how the app looks or works.
- 2026-12-18: Removed the old research notes about another PDF product from the repo. The app's features (done and planned) now live in `docs/FEATURES.md`; the test plan and bug log moved from `replica/` to `qa/`.
- 2026-12-18: **Website SEO** (mkpdf.pages.dev): title 44 chars, description 157; FAQ structured data rebuilt from the 9 visible questions (had 7); sitemap date.
- 2026-12-17: **App Store + Google Play submission prep** (branch `claude/project-thread-eehve9`, PR open): privacy policy and support pages on the site (`docs/privacy.html`, `docs/support.html`, footer + sitemap); every link to the old `mohamdbeam-star` account replaced (Mac privacy link and updater repo, phone/Windows updater, electron-builder publish owner, README, STORE.md, PRIVACY.md); iPhone/iPad password protect and unlock now use Apple's PDFKit (`PdfSecurityPlugin` in `cross/ios/App/App/NativePlugins.swift`, `security.ts` calls it on iOS) so the App Store build ships no encryption code of its own (`ITSAppUsesNonExemptEncryption` stays false); phone tools sheet gets a near-solid background (`--sheet`) so its text stays readable over the page; store listing text `store/appstore/metadata.json` and `store/play/listing.json` (name "MK PDF: Edit, Sign & Scan"); captioned screenshots for iPhone 6.9", iPad 13", Play phone/tablet, feature graphic and icon (`tools/store_screens.py`, raw captures by `store/appstore/raw/shots-mobile.cjs`); Mac screenshots captured from the real Mac App Store build by `mac-shots.yml` (`MKPDF_SHOT` env, `ScreenshotMode.swift`); `play-bundle.yml` builds the Play bundle alone; Android version codes are now 1000 + commit count in both workflows (codes only go up); `build_app.sh` takes `ENTITLEMENTS_FILE`. Uploads and submissions run from the private repo Mkuz1/mk-analyst (`store-publish`, same as MK Prod and MK Draw).
- 2026-12-17: **Live on the Microsoft Store** (Microsoft's "processed" email; store page checked): https://apps.microsoft.com/detail/9NQHK5B206P7. mkpdf.pages.dev Windows card gets a Microsoft Store button before Installer and Portable (direct downloads kept), FAQ mentions the Store; koussa.net Windows row gets a Microsoft Store button (MK-APPS PR).
- 2026-12-15: **Microsoft Store**: `windows-store.yml` builds the MSIX (`npm run dist:store`, appx settings in `cross/package.json`, tiles from `tools/winstore_assets.py`; the app's own updater is off in the Store copy via `process.windowsStore`) and puts it with the Store screenshots on branch `winstore-<version>` of this repo for upload (delete after). Submission 1 (1.3.17) sent for certification 2026-12-15 from Partner Center; it publishes automatically once certified (https://apps.microsoft.com/detail/9NQHK5B206P7). Captioned 2880x1800 screenshots (EN/AR/FR captions, English UI) from the real app UI: raw captures + sample PDF + capture script in `store/winstore/raw/`, framed by `tools/winstore_screens.py` into `store/winstore/screenshots/`. Listing text `store/winstore/listing.json`. `tools/msstore_submit.py` + the workflow's `submit` input send later versions through the Store API (secrets MSSTORE_TENANT_ID / MSSTORE_CLIENT_ID / MSSTORE_CLIENT_SECRET added 2026-12-15).
- 2026-12-13: New workflow `keep-latest-build.yml`: after each build it deletes older copies of the build files (GitHub Actions artifacts) and keeps only the newest of each, so the account's artifact storage quota doesn't fill up again (it was full on 2026-12-13 and blocked uploads; 803 old artifacts, about 22 GB, were deleted across all repos). Also runs weekly and by hand. GitHub releases are not affected.
- 2026-12-07: **Follow MK Apps** row on the website: icon buttons for the official MK Apps Instagram, Facebook, Threads and TikTok (the accounts connected in MK Publish), under the "More free apps by MK" box; the same links added as `sameAs` on the MK Apps organization in the JSON-LD.
- 2026-11-27: **Website security headers** (MK Apps security review): CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy and Permissions-Policy for every page, in `docs/_headers`. The CSP lists exactly the hosts the site uses (Google Fonts, GitHub API, Cloudflare Web Analytics); if you add a new script, font, embed or API host, add it to the CSP or it will be blocked.
- 2026-11-26: Landing page with live download links for every platform, redesigned; auto-deploy (PR #2); koussa.net invite (PR #3); SEO/share previews, 1200x630 share image (PR #4); recon notes (PR #1).

## Open items

- Merge the Microsoft Store link PRs (MK-PDF, MK-APPS), then check mkpdf.pages.dev and koussa.net.
- `ci.yml` (runs on every push to main) had one existing failing app test on 2026-11-26, unrelated to the site.
- App Store: wait for Apple's review (iOS + Mac). Play: closed test review, then 12 testers x 14 days (~2 Jan), then apply for production. Add store badges to mkpdf.pages.dev and koussa.net only once live. After this PR merges, point mk-analyst's store-publish.yml mkpdf job back to main.

## Rules for every MK app (decided in the MK APPS project)

- **This file is the hand-off to the app's own Claude chat.** That chat reads it from GitHub through Project knowledge. Every change to this app (code, release, store, website, decision) must also update this file in the same PR or commit.
- **Nothing local-only.** Every asset, store file and site file lives in the app's GitHub repo. Signing keys and passwords are the only exception and are never committed (they stay in `~/keys` on the Mac).
- **Websites deploy themselves** to Cloudflare Pages from GitHub Actions on push (secrets `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` are set on the repo). No manual or terminal deploys.
- **Every app site invites visitors to https://www.koussa.net** (the MK Apps showcase, source in `Mkuz1/MK-APPS`, served by Cloudflare project `mkuzapps`). Keep that card when editing the site, and update the app's row in `MK-APPS/build.py` when platforms, versions or store links change.
- **SEO and share previews (done 2026-11-26):** keep the OG + Twitter tags with an absolute 1200x630 image under 300 KB, canonical, favicon.ico + 192/512 icons + 180 px touch icon, web manifest, robots.txt, sitemap.xml and SoftwareApplication JSON-LD. When replacing a share image, give it a new file name so WhatsApp refreshes its cache.
- **Store badges only for what is really live.** Re-check the App Store / Play page before adding a badge.
- **Mohamad merges pull requests himself** (Claude Code's auto mode on the Mac blocks `gh pr merge`).

---
_Last updated 2026-12-17. Update this file with every change to the app._
