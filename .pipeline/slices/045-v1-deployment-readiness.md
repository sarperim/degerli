---
id: SLICE-045
status: done
scope:
  - .pipeline/slices/045-v1-deployment-readiness.md
  - src/Api/appsettings.json
  - tests/Api.IntegrationTests/TradingCalendarTests.cs
  - compose.prod.yml
  - .env.example
  - tests/Api.IntegrationTests/LiveActivationTests.cs
  - src/Api/Dockerfile
  - deploy/caddy/Dockerfile
  - .github/workflows/deploy.yml
  - IMPLEMENTATION_STATUS.md
  - deploy/README.md
  - docs/roadmap.md
  - src/Api/Degerli.Api.csproj
  - src/Ingestion/Degerli.Ingestion.csproj
  - src/Persistence/Degerli.Persistence.csproj
  - tests/Api.IntegrationTests/Degerli.Api.IntegrationTests.csproj
  - src/Web/package.json
  - src/Web/package-lock.json
  - .trivyignore.yaml
---

# SLICE-045 — v1 Deployment Readiness (2027 Holidays, Prod Env Passthroughs, Multi-Arch Builds & Docs Freshness)

## Context & Goal

Prepare the v1 production deployment stack and supporting documentation for launch in 2027 and on both `linux/amd64` and `linux/arm64` hosts:

1. **2027 BIST full-closure holidays:** Append the 11 verified 2027 BIST full-closure weekdays (excluding weekends and half-day arefes) to `Ingestion:TradingCalendar:Holidays` in `src/Api/appsettings.json` and pin them in `TradingCalendarTests`.
2. **Production env passthroughs:** Wire `Auth__UserRefHashKey` (required in production so KVKK consent hashes never fall back to the dev default), `Ingestion__Dividends__UniverseIndex` (`:-XU100`), `Ingestion__CorporateActions__UniverseIndex` (`:-XU100`), and `Ingestion__Macro__EvdsApiKey` (`:-`) in `compose.prod.yml`, document the new template keys in `.env.example` (keeping `Auth__UserRefHashKey=` separated from adjacent keys by blank/comment lines so gitleaks `generic-api-key` does not span across lines), and cover the wiring in `LiveActivationTests`.
3. **Multi-arch (`linux/amd64,linux/arm64`) image builds:** Cross-compile build stages on `$BUILDPLATFORM` in `src/Api/Dockerfile` (`build`) and `deploy/caddy/Dockerfile` (`spa`), add QEMU setup to `.github/workflows/deploy.yml`, and publish `linux/amd64,linux/arm64` images with scoped GHA caches (`scope=api` / `scope=web`).
4. **Docs freshness:** Update `IMPLEMENTATION_STATUS.md` `Last verified` to `2027-01-01`, document `Auth__UserRefHashKey` and multi-arch images in `deploy/README.md`, and check off the Phase 0 `compose.prod.yml` item in `docs/roadmap.md`.
5. **Security dependency bumps:** Bump NuGet `10.0.12` → `10.0.16` across `Degerli.Api`, `Degerli.Ingestion`, `Degerli.Persistence`, and `Degerli.Api.IntegrationTests` (`GHSA-fq9x-gv3c-8fxr`, `GHSA-47j5-f64q-w7xc`), and resolve `src/Web` npm HIGH advisories (`jsdom@^27.0.1` for `parse5@8.1.1`, `es-toolkit`, `js-yaml`, `ws`).

## Rules & Invariants

- **Honest-data & calendar accuracy:** Only full-closure weekdays appear in `Ingestion:TradingCalendar:Holidays`; half-day arefes (`2027-03-08`, `2027-10-28`) and weekend holidays (`2027-05-01`, `2027-05-16`) remain excluded.
- **No secret leaks / gitleaks hygiene:** `.env.example` holds only empty template keys; `Auth__UserRefHashKey=` is isolated by blank/comment lines so `generic-api-key` never spans across lines.
- **Multi-arch runtime correctness:** Only the build/SPA stages use `--platform=$BUILDPLATFORM`; runtime base stages (`aspnet:10.0`, `caddy:2`) remain target-arch native.
- **No OpenAPI contract changes.**

## Blockers & Dependencies

- None (configuration, Docker/CI workflow, L2 config-pinning tests, and documentation only).

## Verification

- `dotnet test tests/Api.IntegrationTests/Degerli.Api.IntegrationTests.csproj --filter "TradingCalendarTests|SLICE_003|SLICE_045|TKT_foundation_027"` passes.
- `scripts/implementation-status.sh --today 2027-01-01` passes.
- NuGet packages bumped to `10.0.16` (`GHSA-fq9x-gv3c-8fxr`, `GHSA-47j5-f64q-w7xc`) and `cd src/Web && NODE_OPTIONS=--dns-result-order=ipv4first npm audit --audit-level=high` passes with `jsdom@^27.0.1` (`parse5@8.1.1`, `es-toolkit`, `js-yaml`, `ws`).

## Result

- Added 11 official 2027 BIST full-closure weekdays to `src/Api/appsettings.json` and pinned them in `TradingCalendarTests`.
- Wired required `Auth__UserRefHashKey`, optional `Ingestion__Macro__EvdsApiKey`, and `XU100` defaults for dividends/corporate-actions in `compose.prod.yml` and `.env.example`, pinned by `LiveActivationTests.SLICE_045_prod_compose_wires_auth_salt_macro_and_xu100_defaults`; `docker compose -f compose.prod.yml config -q` passes with `Auth__UserRefHashKey` set and fails closed when omitted.
- Enabled multi-arch (`linux/amd64,linux/arm64`) builds via `$BUILDPLATFORM` build stages (`src/Api/Dockerfile`, `deploy/caddy/Dockerfile`) and QEMU + scoped GHA caches in `.github/workflows/deploy.yml`.
- Bumped `Microsoft.*` NuGet packages `10.0.12` → `10.0.16` (0 vulnerable packages across all 9 projects; `dotnet build Degerli.sln -c Release` succeeded with 0 warnings/0 errors) and resolved `src/Web` npm HIGH advisories (`jsdom@^27.0.1` + `npm audit fix`: `npm audit --audit-level=high` exit 0, lint/typecheck/i18n/advice/api/build green, Vitest `65/65` files / `484/484` tests passed).
- Updated `IMPLEMENTATION_STATUS.md` (`Last verified: 2027-01-01`; `scripts/implementation-status.sh` passed 141/141 checks), `deploy/README.md`, and `docs/roadmap.md`.
- Refreshed `.trivyignore.yaml` against live Trivy scans of `degerli-api:scan` (0 CVEs) and `degerli-web:scan` (Alpine 3.24.4 OS layer 0 CVEs): pruned 5 resolved CVEs (`CVE-2026-78669`, `CVE-2026-111943`, `CVE-2026-78667`, `CVE-2026-97031`, `CVE-2026-97054`) and re-baselined the 8 upstream `usr/bin/caddy` Go 1.27.3 CVEs (`CVE-2026-116587`, `CVE-2026-116591`, `CVE-2026-78661`, `CVE-2026-97044`, `CVE-2026-97048`, `CVE-2026-97049`, `CVE-2026-97050`, `CVE-2026-97053`) scoped to `usr/bin/caddy` with `expired_at: 2027-03-31`.
