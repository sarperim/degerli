---
id: SLICE-044
status: done
scope:
  - .pipeline/slices/044-stock-page-metric-help-tooltips.md
  - src/Web/src/components/ui/help-tooltip.tsx
  - src/Web/src/components/ui/help-tooltip.test.tsx
  - src/Web/src/screens/stock-page/conceptGlossary.ts
  - src/Web/src/screens/stock-page/conceptGlossary.test.ts
  - src/Web/src/screens/stock-page/ValuationSection.tsx
  - src/Web/src/screens/stock-page/StockSections.tsx
  - src/Web/src/screens/stock-page/KeyMetricsPanel.tsx
  - src/Web/src/screens/stock-page/StatementsView.tsx
  - src/Web/src/screens/stock-page/KeyMetricsPanel.test.tsx
  - src/Web/src/screens/stock-page/Valuation.test.tsx
  - src/Web/src/screens/stock-page/StockPage.test.tsx
  - src/Web/src/screens/stock-page/StatementsView.test.tsx
  - src/Web/src/i18n/catalogs/en.json
  - src/Web/src/i18n/catalogs/tr.json
---

# SLICE-044 — Stock Page Metric & Concept Help Tooltips (`?` Icon)

## Context & Goal

Add a compact, hoverable circular `?` help icon beside financial metrics and jargon on the Stock Page (`SCR-005`) — such as `ROIC`, `CROIC`, `EV/EBITDA`, `FCF Yield`, `P/TBV`, `TMS 29`, `CAGR`, `BVPS`, `Payout Ratio`, `Bedelli / Bedelsiz`, and `Ex-Dividend Date` — so readers who are unfamiliar with a concept can hover (or focus/tap) the icon to read a short, plain-language explanation in TR or EN.

### 1. Reusable `HelpTooltip` Component (`src/Web/src/components/ui/help-tooltip.tsx`)

- **Visual icon (Değerli editorial palette):** Compact `14px × 14px`–`15px × 15px` inline circular `?` badge styled exclusively with Değerli's archival paper (light) / warm obsidian (dark) design tokens in `src/Web/src/styles/tokens.css` (no hardcoded teal/cyan). At rest, it sits quietly alongside metric labels using `border border-[var(--border-strong)] bg-secondary text-muted-foreground` (or `bg-[var(--brand-accent-soft)] text-[var(--stale-foreground)]` on hover/focus with `border-[var(--brand-accent-border)]`), with a crisp monospace `?` glyph (`font-mono text-[10px] font-semibold leading-none`) and accessible `focus-visible:ring-2 focus-visible:ring-ring`.
- **Popover surface:** Theme-aware `rounded-[2px] border border-[var(--border-strong)] bg-popover px-3 py-2 text-xs leading-relaxed text-popover-foreground shadow-md max-w-[260px]` (matching the editorial `--radius: 2px` token), rendered via `createPortal(..., document.body)` and positioned from `getBoundingClientRect()` with viewport edge clamping so it never clips inside horizontally scrollable `TableContainer` (`overflow-x-auto`) wrappers.
- **Interaction model:**
  - Shows on pointer hover (`onMouseEnter` / `onMouseLeave` with a brief hover-intent/grace window or direct hover on trigger + tooltip) and keyboard focus (`onFocus` / `onBlur`).
  - Toggles on click/tap for coarse-pointer / touch devices and closes on outside pointer-down or `Escape`.
  - Uses `role="tooltip"` linked via `aria-describedby` on the `<button type="button">` trigger.

### 2. Centralized Stock-Page Concept Glossary (`src/Web/src/screens/stock-page/conceptGlossary.ts`)

Map each non-obvious financial concept ID to an explicit literal i18n key (`stockPage.glossary.<concept>`) so `npm run check:i18n` statically verifies TR/EN parity and zero unused keys. Keep descriptions to 1–2 concise, neutral sentences (no formulas walls, no editorializing).

### 3. Stock Page (`SCR-005`) Placement Map

Attach `<HelpTooltip>` inline beside the label (leaving plain self-explanatory labels like `Period` or `Revenue` uncluttered):

- **`02 Valuation` (`ValuationSection.tsx`):**
  - Current canonical multiples and `VsSectorStrip` labels: `pe`, `pb`, `ev_ebitda`, `ev_fcf`, `fcf_yield`.
- **`03 Financials` (`StockSections.tsx`):**
  - Summary table headers: `ebitda`, `ebit`, `fcf`.
- **`04 Profitability` (`StockSections.tsx`):**
  - Metric rows: `roic`, `roe`, `gross_margin`, `operating_margin`.
- **`05 Growth` (`StockSections.tsx`):**
  - Growth timeline / header concepts: `cagr`, `tms29`; growth families: `eps`, `fcf`.
- **`06 Balance Sheet` (`StockSections.tsx`):**
  - Headline cards: `bookValue`, `bookValuePerShare`; non-obvious lines: `sharesDiluted`.
- **`07 Dividends` (`StockSections.tsx`):**
  - Table header / footer concepts: `exDate`, `ttm`.
- **`08 KAP Reports` (`KeyMetricsPanel.tsx` & `StatementsView.tsx`):**
  - **Key Value Metrics & Moat table:** `roic`, `croic`, `roe`, `roa`, `fcf_ni` (shared by `fcf_ni_3y`), `cfo_ebit`, `monetary_gain_pretax`, `ev_ebit`, `ev_ebitda`, `pe`, `p_fcf`, `fcf_yield`, `pb`, `p_tbv`, `div_yield`, `net_debt_ebitda`, `net_debt_fcf`, `interest_coverage`, `cfo_interest`, `current_ratio`, plus CAGR family concepts (`cagr`, `eps`, `fcf_ps`, `bvps`).
  - **Capital & Dilution Tracker:** `paidInCapital`, `shareCountChangeYoy`, `payoutRatio`, `bedelliBedelsiz`.
  - **Enterprise Value Header (`StatementsView.tsx`):** `enterpriseValue`, `marketCap` (and debt/cash operands where helpful).

## Rules & Invariants

- **Honest-data & advice-vocabulary gate (`npm run check:advice`):** Every TR and EN glossary string must be strictly informational and neutral. Never use banned recommendation substrings (`buy`, `sell`, `recommend`, `advice`, `price target`, `target price` in EN; `tavsiye`, `öneri`, `önerir`, `öneriyor`, `alım`, `satım`, `satın al`, `almalı`, `satmalı` in TR — note substring matching catches words like "buyback" or "selling", so phrase neutrally e.g. "share repurchases", "revenue from goods/services").
- **i18n parity gate (`npm run check:i18n`):** Every `stockPage.glossary.*` key must exist in both `src/Web/src/i18n/catalogs/tr.json` and `en.json` and be referenced as a standalone literal in `conceptGlossary.ts`.
- **Accessibility & test stability:**
  - Trigger is a native `<button type="button">` with a localized accessible name (`t('stockPage.glossary.triggerLabel', { term })`); the tooltip content is only mounted (or exposed) when open so hidden tooltip text never pollutes table cell text or `getByText` queries in existing Vitest/Playwright suites.
  - Passes `axe-core` checks in both light and dark modes (sufficient contrast on the circular `?` badge and popover).
- **Zero clipping & layering:** Portal tooltip uses `z-50` (above sticky section rail `z-30` and scroll rail `z-45`, below reticle cursor `z-100`).
- **Frontend-only scope:** No backend, persistence, or OpenAPI changes.

## Blockers & Dependencies

- Builds on `SLICE-033` (part-by-part Stock Page tabs `01`..`08`) and `SLICE-039` (scroll rail z-index layering).
- No new npm dependencies required (uses React `createPortal` + Tailwind tokens).

## Verification

- [x] `cd src/Web && npm run check:i18n && npm run check:advice` passes with zero missing/unused keys and zero advice-vocabulary findings.
- [x] `cd src/Web && npm run build && npm run lint` passes (`tsc --noEmit`, `vite build`, ESLint).
- [x] `cd src/Web && npx vitest run src/components/ui/help-tooltip.test.tsx src/screens/stock-page/` passes — covers hover, keyboard focus, Escape dismiss, portal rendering, TR/EN glossary resolution, and `axe-core` a11y checks.
- [ ] Manual browser check in light & dark mode across Stock Page tabs `02`–`08` confirms the circular `?` icon aligns cleanly inline, never clips inside scrollable tables, and displays readable tooltips.
- [ ] PR review agents (`review-lead` / `diff-reviewer`) approve the slice before merge to `dev`.

## Result

Implemented `SLICE-044` across `SCR-005` (Stock Page):

- Added `HelpTooltip` (`src/Web/src/components/ui/help-tooltip.tsx`) with an inline `15px × 15px` circular `?` trigger styled via Değerli editorial tokens, `document.body` portal popover (`z-50`, `max-w-[260px]`, `getBoundingClientRect()` viewport clamping & flip), hover grace timer (`120ms`), keyboard focus/blur, click/tap toggle, and `Escape` / outside `pointerdown` dismissal.
- Added `conceptGlossary.ts` (`src/Web/src/screens/stock-page/conceptGlossary.ts`) mapping 44 concept IDs to explicit `stockPage.glossary.*` literal keys and covering all 31 `KEY_METRIC_CODES` plus EV header operands.
- Added localized TR and EN glossary descriptions (`stockPage.glossary.*`) in `tr.json` and `en.json` complying with `check:i18n` and `check:advice`.
- Placed `HelpTooltip` across `ValuationSection.tsx` (`02`), `StockSections.tsx` (`03`–`07`), `KeyMetricsPanel.tsx` (`08`), and `StatementsView.tsx` (`08`).
- Local verification: `check:i18n` (943 keys OK), `check:advice` (OK), `build` (`tsc --noEmit` + `vite build` 2410 modules), `lint` (0 errors, 2 pre-existing warnings in `HeroInteractivePlate.tsx`), and `vitest` (`13` files, `133` tests passed including `axe-core` a11y checks).
