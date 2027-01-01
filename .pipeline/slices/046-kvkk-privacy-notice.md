---
id: SLICE-046
status: done
scope:
  - .pipeline/slices/046-kvkk-privacy-notice.md
  - src/Api/appsettings.json
  - src/Api/Identity/AuthOptions.cs
  - tests/Api.IntegrationTests/Acc002RegistrationConsentSessionTests.cs
  - src/Web/src/screens/privacy/PrivacyNoticeScreen.tsx
  - src/Web/src/screens/privacy/PrivacyNoticeScreen.test.tsx
  - src/Web/src/App.tsx
  - src/Web/src/components/AppShell.tsx
  - src/Web/src/screens/register/RegisterScreen.tsx
  - src/Web/src/screens/register/RegisterScreen.test.tsx
  - src/Web/src/screens/register/validators.ts
  - src/Web/src/screens/register/validators.test.ts
  - src/Web/src/i18n/catalogs/tr.json
  - src/Web/src/i18n/catalogs/en.json
---

# SLICE-046 — Bilingual KVKK *Aydınlatma Metni* `/privacy` Page & `2027-01` Consent Notice Version

## Context & Goal

Provide a dedicated, bilingual (TR/EN) KVKK Law No. 6698 Article 10 *Aydınlatma Metni* (Privacy Notice) at `/privacy`, linked from both the global shell footer (`AppShell.tsx`) and the registration privacy notice box (`RegisterScreen.tsx`), and bump the active client consent notice version to `"2027-01"` while keeping `"2026-10"` accepted on the backend for backward compatibility.

## Rules & Invariants

- **Backward-compatible consent versions:** `Auth:NoticeVersions` in `src/Api/appsettings.json` and `AuthOptions.cs` accepts both `"2026-10"` and `"2027-01"`. Existing `"2026-10"` and stale `"1999-01"` tests remain intact.
- **i18n parity (`npm run check:i18n`):** Every key added to `tr.json` and `en.json` must have exact 1-to-1 TR/EN parity and be referenced in source as a static string literal `t('...')`.
- **Advice-vocabulary gate (`npm run check:advice`):** Zero catalog values may contain banned TR/EN recommendation terms (`tavsiye`, `öneri`, `önerir`, `öneriyor`, `alım`, `satım`, `satın al`, `almalı`, `satmalı`, `advice`, `recommend`, `buy`, `sell`, `price target`, `target price`).
- **Route config stability:** Wire `/privacy` directly in `App.tsx` after `verify-email` without modifying `APP_ROUTES` or `SCREEN_IDS`.
- **Registration form input count:** Keep exactly 3 `<input>` elements (e-mail, password, consent) in `RegisterScreen.tsx`.
- **Accessibility:** `PrivacyNoticeScreen` must pass `axe-core` with 0 violations.

## Blockers & Dependencies

- None.

## Verification

- Web checks in `src/Web`: `npm run check:i18n && npm run check:advice && npm run typecheck && npm run lint && npx vitest run src/screens/privacy/ src/screens/register/`
- Backend integration test `SLICE_046_accepts_2027_01_notice_version` in `tests/Api.IntegrationTests/Acc002RegistrationConsentSessionTests.cs` (deferred to CI / parent dotnet run per task constraints).

## Result

- Added bilingual KVKK Law No. 6698 Article 10 *Aydınlatma Metni* / Privacy Notice page at `/privacy` ([PrivacyNoticeScreen.tsx](../../src/Web/src/screens/privacy/PrivacyNoticeScreen.tsx)), wired in [App.tsx](../../src/Web/src/App.tsx) and linked from [RegisterScreen.tsx](../../src/Web/src/screens/register/RegisterScreen.tsx) and the global footer in [AppShell.tsx](../../src/Web/src/components/AppShell.tsx).
- Bumped active client consent notice version to `"2027-01"` ([validators.ts](../../src/Web/src/screens/register/validators.ts)) and updated backend `Auth:NoticeVersions` ([appsettings.json](../../src/Api/appsettings.json), [AuthOptions.cs](../../src/Api/Identity/AuthOptions.cs)) to accept both `"2026-10"` and `"2027-01"` (pinned by `SLICE_046_accepts_2027_01_notice_version` in [Acc002RegistrationConsentSessionTests.cs](../../tests/Api.IntegrationTests/Acc002RegistrationConsentSessionTests.cs)).
- Verified locally: `dotnet build Degerli.sln -c Release` (0 warnings, 0 errors); `src/Web` `lint`, `typecheck`, `check:i18n` (976 keys), `check:advice` (0 hits), `check:api`, `vite build`, `PrivacyNoticeScreen.test.tsx` (2/2 + 0 axe violations), `RegisterScreen.test.tsx` (14/14), `validators.test.ts` (2/2), and `StatementsView.test.tsx` (19/19).
