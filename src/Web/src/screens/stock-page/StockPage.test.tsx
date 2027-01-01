import { beforeEach, describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'

import { formatAsOfDate } from '@/lib/format'
import { useDraftStore, type StockPageSection } from '@/store/draftStore'
import { formatA11yViolations, runA11y } from '@/test/a11y'
import { catalogValue } from '@/test/i18n'
import { problemHandler } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import {
  BALANCE_SHEET_FIXTURE,
  BANK_FINANCIALS_FIXTURE,
  fill,
  GROWTH_FIXTURE,
  PREPARING_OVERVIEW,
  PUBLISHED_OVERVIEW,
  renderStockPage,
  resetStockPageTest,
  STATEMENTS_ANNUAL_PERIOD,
  STATEMENTS_FINANCIALS_FIXTURE,
  stockBalanceSheetHandler,
  stockFinancialsHandler,
  stockOverviewHandler,
  stockValuationHandler,
  VALUATION_FIXTURE,
} from '@/screens/stock-page/testSupport'

/**
 * SCR-005 Stock Page component tests (TKT-res-008).
 *
 * TC-RES-023 — Section independence and per-section retry (L3).
 * TC-RES-026 — Description rendering and preparing state (L3).
 * TC-RES-027 — Active-section preservation (L3).
 *
 * Expected results are the un-fragmented cases from
 * `.pipeline/testing/stock-research.md`; copy is read from the catalogs (§8.3).
 */

const TR = (key: string) => catalogValue('tr', key)

function region(name: string): HTMLElement {
  return screen.getByRole('region', { name })
}

beforeEach(resetStockPageTest)

describe('TC-RES-023 — section independence and per-section retry', () => {
  it('shows one failing section’s own error while the other seven render', async () => {
    const user = userEvent.setup()
    server.use(problemHandler('/api/v1/stocks/:symbol/financials', 'INTERNAL'))
    renderStockPage()

    // The screen mounted and the overview rendered.
    expect(await screen.findByText(PUBLISHED_OVERVIEW.textTr!)).toBeInTheDocument()
    expect(
      within(region(TR('stockPage.sections.overview'))).getByText(
        PUBLISHED_OVERVIEW.textTr!,
      ),
    ).toBeInTheDocument()

    // The failing section owns its plain-language error and retry…
    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.financials') }),
    )
    const financials = region(TR('stockPage.sections.financials'))
    expect(await within(financials).findByRole('alert')).toBeInTheDocument()
    expect(
      within(financials).getByText(TR('stockPage.sectionErrorTitle')),
    ).toBeInTheDocument()
    expect(
      within(financials).getByText(TR('stockPage.sectionErrorBody')),
    ).toBeInTheDocument()
    expect(
      within(financials).getByRole('button', { name: TR('common.retry') }),
    ).toBeInTheDocument()

    // …while the other sections render normally when selected.
    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.valuation') }),
    )
    expect(
      await within(region(TR('stockPage.sections.valuation'))).findByText(
        TR('stockPage.valuation.strip.title'),
      ),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.profitability') }),
    )
    expect(
      await within(region(TR('stockPage.sections.profitability'))).findByText(
        TR('stockPage.profitability.metrics.roic'),
      ),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.growth') }),
    )
    expect(
      await within(region(TR('stockPage.sections.growth'))).findByText(
        TR('stockPage.growth.families.rev'),
      ),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.balanceSheet') }),
    )
    expect(
      await within(region(TR('stockPage.sections.balanceSheet'))).findByText(
        TR('stockPage.balanceSheet.bookValue'),
      ),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.dividends') }),
    )
    expect(
      await within(region(TR('stockPage.sections.dividends'))).findByText(
        TR('stockPage.dividends.columns.exDate'),
      ),
    ).toBeInTheDocument()
  })

  it('recovers a failed section on retry once the handler is restored', async () => {
    const user = userEvent.setup()
    server.use(problemHandler('/api/v1/stocks/:symbol/financials', 'INTERNAL'))
    renderStockPage()

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.financials') }),
    )
    const financials = region(TR('stockPage.sections.financials'))
    await within(financials).findByRole('alert')

    server.use(stockFinancialsHandler())
    await user.click(
      within(financials).getByRole('button', { name: TR('common.retry') }),
    )

    expect(
      await within(financials).findByText(
        TR('stockPage.financials.columns.revenue'),
      ),
    ).toBeInTheDocument()
    expect(within(financials).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('loads sections with independent loading states', async () => {
    const user = userEvent.setup()
    // Growth is slow; every other section resolves immediately.
    server.use(
      http.get('/api/v1/stocks/:symbol/growth', async () => {
        await delay(120)
        return HttpResponse.json(GROWTH_FIXTURE)
      }),
    )
    renderStockPage()

    await screen.findByText(PUBLISHED_OVERVIEW.textTr!)

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.growth') }),
    )
    const growth = region(TR('stockPage.sections.growth'))
    expect(within(growth).getByRole('status')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.balanceSheet') }),
    )
    const balanceSheet = region(TR('stockPage.sections.balanceSheet'))
    expect(within(balanceSheet).queryByRole('status')).not.toBeInTheDocument()
    expect(
      await within(balanceSheet).findByText(TR('stockPage.balanceSheet.bookValue')),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.growth') }),
    )
    expect(
      await within(region(TR('stockPage.sections.growth'))).findByText(
        TR('stockPage.growth.families.rev'),
      ),
    ).toBeInTheDocument()
  })
})

describe('TC-RES-026 — description rendering and preparing state', () => {
  it('renders the published description in the selected language with its last-reviewed date', async () => {
    let overviewCalls = 0
    server.use(
      http.get('/api/v1/stocks/:symbol/overview', () => {
        overviewCalls += 1
        return HttpResponse.json(PUBLISHED_OVERVIEW)
      }),
    )

    const { i18n } = renderStockPage()

    expect(await screen.findByText(PUBLISHED_OVERVIEW.textTr!)).toBeInTheDocument()
    expect(
      screen.getByText(
        fill(TR('stockPage.descriptionLastReviewed'), {
          date: formatAsOfDate('tr', PUBLISHED_OVERVIEW.lastReviewedAt!),
        }),
      ),
    ).toBeInTheDocument()

    // Switching language re-renders both pre-served texts without a refetch.
    await act(async () => {
      await i18n.changeLanguage('en')
    })
    expect(await screen.findByText(PUBLISHED_OVERVIEW.textEn!)).toBeInTheDocument()
    expect(screen.queryByText(PUBLISHED_OVERVIEW.textTr!)).not.toBeInTheDocument()
    expect(overviewCalls).toBe(1)
  })

  it('shows the preparing state while the numbers sections stay fully populated', async () => {
    const user = userEvent.setup()
    server.use(stockOverviewHandler(PREPARING_OVERVIEW))
    renderStockPage()

    const overview = await screen.findByRole('region', {
      name: TR('stockPage.sections.overview'),
    })
    expect(
      await within(overview).findByText(TR('honestData.preparingTitle')),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.financials') }),
    )
    expect(
      await within(region(TR('stockPage.sections.financials'))).findByText(
        TR('stockPage.financials.columns.revenue'),
      ),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.profitability') }),
    )
    expect(
      await within(region(TR('stockPage.sections.profitability'))).findByText(
        TR('stockPage.profitability.metrics.roic'),
      ),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.balanceSheet') }),
    )
    expect(
      await within(region(TR('stockPage.sections.balanceSheet'))).findByText(
        TR('stockPage.balanceSheet.bookValue'),
      ),
    ).toBeInTheDocument()
  })
})

describe('TC-RES-027 — active-section preservation', () => {
  it('preserves the active section across navigation away and back', async () => {
    const user = userEvent.setup()
    renderStockPage()
    await screen.findByText(PUBLISHED_OVERVIEW.textTr!)

    await user.click(
      screen.getByRole('button', {
        name: TR('stockPage.sections.balanceSheet'),
      }),
    )
    expect(
      screen.getByRole('button', {
        name: TR('stockPage.sections.balanceSheet'),
      }),
    ).toHaveAttribute('aria-current', 'true')

    // Navigate away via the DCF hand-off, then return.
    await user.click(
      screen.getByRole('link', { name: TR('stockPage.dcfHandoff') }),
    )
    expect(await screen.findByTestId('dcf-stub')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'back-to-stock' }))

    await within(region(TR('stockPage.sections.balanceSheet'))).findByText(
      TR('stockPage.balanceSheet.bookValue'),
    )
    expect(
      screen.getByRole('button', {
        name: TR('stockPage.sections.balanceSheet'),
      }),
    ).toHaveAttribute('aria-current', 'true')
  })
})

/**
 * TC-MDF-115 (v) — the balance-sheet `SHARES_OUT` row is a share COUNT again.
 *
 * TKT-foundation-086 reverts the 072 (iii) mislabel (TKT-foundation-065's consequence 2):
 * the row carries the statement's `SHARES_OUT` line — a count of shares — while the
 * paid-in-capital figure lives in the `shareCount.paidInCapital` block, never here. The
 * label and the unit therefore say a count, never TRY; the row is an honest dash until a
 * statements decoder actually emits `SHARES_OUT` (none does today).
 */
describe('TC-MDF-115 (v) — the balance-sheet shares row carries count semantics', () => {
  it('labels the row as a share count with a count unit, never as paid-in capital', async () => {
    renderStockPage(['/stocks/ALFA'], { section: 'balanceSheet' })

    const balanceSheet = region(TR('stockPage.sections.balanceSheet'))
    await within(balanceSheet).findByText(TR('stockPage.balanceSheet.bookValue'))

    const row = balanceSheet.querySelector('[data-line="sharesOutstanding"]')
    expect(row).not.toBeNull()
    expect(row as HTMLElement).toHaveTextContent(
      TR('stockPage.balanceSheet.lines.sharesOutstanding'),
    )
    expect(row as HTMLElement).toHaveTextContent(TR('units.count'))

    // The reverted money reading must be gone from this row.
    expect(row as HTMLElement).not.toHaveTextContent(TR('units.currencyTry'))
    expect(row as HTMLElement).not.toHaveTextContent(/ödenmiş sermaye/i)
    expect(row as HTMLElement).not.toHaveTextContent(/paid-in capital/i)
  })

  it('keeps the row an honest dash — no zero, no count unit — while no decoder emits SHARES_OUT', async () => {
    // The shipped production state: no statements decoder maps `SHARES_OUT` (0 rows), so the
    // served figure is null. The row must read as absent — the honest dash — and never as a
    // `0` count or a count unit attached to nothing.
    server.use(
      stockBalanceSheetHandler({
        ...BALANCE_SHEET_FIXTURE,
        lines: {
          ...BALANCE_SHEET_FIXTURE.lines,
          sharesOutstanding: { value: null, restated: false },
        },
      }),
    )
    renderStockPage(['/stocks/ALFA'], { section: 'balanceSheet' })

    const balanceSheet = region(TR('stockPage.sections.balanceSheet'))
    await within(balanceSheet).findByText(TR('stockPage.balanceSheet.bookValue'))

    const row = balanceSheet.querySelector(
      '[data-line="sharesOutstanding"]',
    ) as HTMLElement
    expect(row).not.toBeNull()
    expect(row).toHaveTextContent(TR('stockPage.balanceSheet.lines.sharesOutstanding'))

    // The value slot holds the dash and nothing else: no figure (so no `0`), no count unit,
    // no currency.
    const value = row.querySelector('dd') as HTMLElement
    const dash = value.querySelector('[data-slot="no-value"]')
    expect(dash).not.toBeNull()
    expect(dash!.textContent).toBe('—')
    expect(value.textContent).toBe('—')
    expect(value.textContent).not.toContain('0')
    expect(value.querySelector('[data-slot="unit"]')).toBeNull()
    expect(value).not.toHaveTextContent(TR('units.count'))
    expect(value).not.toHaveTextContent(TR('units.currencyTry'))
  })

  it('carries the English count label and count unit too', async () => {
    const EN = (key: string) => catalogValue('en', key)
    renderStockPage(['/stocks/ALFA'], { language: 'en', section: 'balanceSheet' })

    const balanceSheet = screen.getByRole('region', {
      name: EN('stockPage.sections.balanceSheet'),
    })
    await within(balanceSheet).findByText(EN('stockPage.balanceSheet.bookValue'))

    const row = balanceSheet.querySelector(
      '[data-line="sharesOutstanding"]',
    ) as HTMLElement
    expect(row).toHaveTextContent(EN('stockPage.balanceSheet.lines.sharesOutstanding'))
    expect(row).toHaveTextContent(EN('units.count'))
    expect(row).not.toHaveTextContent(EN('units.currencyTry'))
    expect(row).not.toHaveTextContent(/paid-in capital/i)
  })
})

describe('SLICE-033 — part-by-part tabs and KAP jump buttons', () => {
  it('mounts only the active section panel and unmounts previous panels on tab switch', async () => {
    const user = userEvent.setup()
    renderStockPage()

    expect(await screen.findByText(PUBLISHED_OVERVIEW.textTr!)).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: TR('stockPage.sections.overview') }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: TR('stockPage.sections.valuation') }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: TR('stockPage.sections.financials') }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: TR('stockPage.sections.kapReports') }),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: TR('stockPage.sections.valuation'),
      }),
    )

    expect(
      await within(region(TR('stockPage.sections.valuation'))).findByText(
        TR('stockPage.valuation.strip.title'),
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: TR('stockPage.sections.overview') }),
    ).not.toBeInTheDocument()
  })

  it('activates the kapReports rail tab from both overview and financials jump buttons', async () => {
    const user = userEvent.setup()
    renderStockPage()

    expect(await screen.findByText(PUBLISHED_OVERVIEW.textTr!)).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: TR('stockPage.overview.openKapReports'),
      }),
    )

    expect(
      screen.getByRole('button', {
        name: TR('stockPage.sections.kapReports'),
      }),
    ).toHaveAttribute('aria-current', 'true')
    expect(region(TR('stockPage.sections.kapReports'))).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: TR('stockPage.sections.financials'),
      }),
    )
    const financials = region(TR('stockPage.sections.financials'))
    const financialsKapButton = await within(financials).findByRole('button', {
      name: TR('stockPage.financials.openKapReports'),
    })
    await user.click(financialsKapButton)

    expect(
      screen.getByRole('button', {
        name: TR('stockPage.sections.kapReports'),
      }),
    ).toHaveAttribute('aria-current', 'true')
    expect(region(TR('stockPage.sections.kapReports'))).toBeInTheDocument()
  })

  it('suppresses industrial chart, summary table, and restated notice when FinancialsSection renders a bank layout notice', async () => {
    server.use(stockFinancialsHandler(BANK_FINANCIALS_FIXTURE))
    renderStockPage(['/stocks/ALFA'], { section: 'financials' })

    const financials = region(TR('stockPage.sections.financials'))
    expect(await within(financials).findByTestId('layout-notice')).toBeInTheDocument()
    expect(
      financials.querySelector('[data-slot="financials-grouped-chart"]'),
    ).toBeNull()
    expect(financials.querySelector('table')).toBeNull()
    expect(
      within(financials).queryByText(TR('honestData.restatedNotice')),
    ).not.toBeInTheDocument()
  })

  it('falls back safely to overview when persisted activeStockSection is invalid', async () => {
    useDraftStore.setState({ activeStockSection: 'invalid' as StockPageSection })
    renderStockPage()

    expect(await screen.findByText(PUBLISHED_OVERVIEW.textTr!)).toBeInTheDocument()
    expect(region(TR('stockPage.sections.overview'))).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: TR('stockPage.sections.overview'),
      }),
    ).toHaveAttribute('aria-current', 'true')
  })

  it('hides the empty historical chart wrapper when valuation historical series is empty', async () => {
    server.use(
      stockValuationHandler({
        ...VALUATION_FIXTURE,
        historical: { adjusted: false, series: [] },
      }),
    )
    renderStockPage()

    expect(await screen.findByText(PUBLISHED_OVERVIEW.textTr!)).toBeInTheDocument()
    expect(
      region(TR('stockPage.sections.overview')).querySelector(
        '[data-testid="valuation-history-chart"]',
      ),
    ).toBeNull()
  })

  it('keeps the chart asOf and stale envelope when overview text is preparing', async () => {
    server.use(
      stockOverviewHandler(PREPARING_OVERVIEW),
      stockValuationHandler({ ...VALUATION_FIXTURE, stale: true }),
    )
    renderStockPage()

    const overview = await screen.findByRole('region', {
      name: TR('stockPage.sections.overview'),
    })
    expect(
      await within(overview).findByText(TR('honestData.preparingTitle')),
    ).toBeInTheDocument()
    expect(
      await within(overview).findByTestId('valuation-history-chart'),
    ).toBeInTheDocument()
    expect(overview.querySelector('[data-slot="as-of-date"]')).toBeInTheDocument()
    expect(overview.querySelector('[data-slot="stale-badge"]')).toBeInTheDocument()
  })

  it('scopes statement-only restatements to 08 KAP Reports rather than 03 Financials', async () => {
    const baseLines = STATEMENTS_ANNUAL_PERIOD.lines!
    const deepRestatedPayload = {
      ...STATEMENTS_FINANCIALS_FIXTURE,
      periods: [
        {
          ...STATEMENTS_ANNUAL_PERIOD,
          lines: {
            ...baseLines,
            IS: {
              ...baseLines.IS,
              COGS: { value: 600_000, restated: true },
            },
          },
        },
      ],
    }
    server.use(stockFinancialsHandler(deepRestatedPayload))
    const user = userEvent.setup()
    renderStockPage(['/stocks/ALFA'], { section: 'financials' })

    const financials = region(TR('stockPage.sections.financials'))
    await within(financials).findByText(TR('stockPage.financials.columns.revenue'))
    expect(
      within(financials).queryByText(TR('honestData.restatedNotice')),
    ).not.toBeInTheDocument()

    await user.click(
      within(financials).getByRole('button', {
        name: TR('stockPage.financials.openKapReports'),
      }),
    )

    const kapReports = region(TR('stockPage.sections.kapReports'))
    expect(
      await within(kapReports).findByText(TR('honestData.restatedNotice')),
    ).toBeInTheDocument()
  })
})

describe('SLICE-044 — StockSections concept help tooltips and axe-core checks', () => {
  it('places HelpTooltips in 03 Financials (ebitda/ebit/fcf only) and 04 Profitability and passes axe-core', async () => {
    const user = userEvent.setup()
    const { container } = renderStockPage(['/stocks/ALFA'], { section: 'financials' })

    const financials = region(TR('stockPage.sections.financials'))
    await within(financials).findByText(TR('stockPage.financials.columns.revenue'))

    for (const col of ['ebitda', 'ebit', 'fcf'] as const) {
      const label = TR(`stockPage.financials.columns.${col}`)
      expect(
        within(financials).getByRole('button', {
          name: fill(TR('stockPage.glossary.triggerLabel'), { term: label }),
        }),
      ).toBeInTheDocument()
    }
    for (const unadorned of ['period', 'revenue', 'netIncome'] as const) {
      const label = TR(`stockPage.financials.columns.${unadorned}`)
      expect(
        within(financials).queryByRole('button', {
          name: fill(TR('stockPage.glossary.triggerLabel'), { term: label }),
        }),
      ).not.toBeInTheDocument()
    }

    await user.click(
      within(financials).getByRole('button', {
        name: fill(TR('stockPage.glossary.triggerLabel'), {
          term: TR('stockPage.financials.columns.ebitda'),
        }),
      }),
    )
    expect(screen.getByRole('tooltip')).toHaveTextContent(TR('stockPage.glossary.ebitda'))
    await user.keyboard('{Escape}')

    // 04 Profitability
    await user.click(
      screen.getByRole('button', { name: TR('stockPage.sections.profitability') }),
    )
    const profitability = region(TR('stockPage.sections.profitability'))
    await within(profitability).findByText(TR('stockPage.profitability.metrics.roic'))

    for (const metric of ['roic', 'roe', 'gross_margin', 'operating_margin'] as const) {
      const label = TR(`stockPage.profitability.metrics.${metric}`)
      expect(
        within(profitability).getByRole('button', {
          name: fill(TR('stockPage.glossary.triggerLabel'), { term: label }),
        }),
      ).toBeInTheDocument()
    }

    const closedViolations = await runA11y(container)
    expect(closedViolations, formatA11yViolations(closedViolations)).toEqual([])

    await user.click(
      within(profitability).getByRole('button', {
        name: fill(TR('stockPage.glossary.triggerLabel'), {
          term: TR('stockPage.profitability.metrics.roic'),
        }),
      }),
    )
    expect(screen.getByRole('tooltip')).toHaveTextContent(TR('stockPage.glossary.roic'))

    const openViolations = await runA11y(container)
    expect(openViolations, formatA11yViolations(openViolations)).toEqual([])
  })

  it('places HelpTooltips in 05 Growth, 06 Balance Sheet, and 07 Dividends with EN support and passes axe-core', async () => {
    const user = userEvent.setup()
    const EN = (key: string) => catalogValue('en', key)
    const { container } = renderStockPage(['/stocks/ALFA'], {
      language: 'en',
      section: 'growth',
    })

    // 05 Growth
    const growth = screen.getByRole('region', { name: EN('stockPage.sections.growth') })
    await within(growth).findByText(EN('stockPage.growth.families.rev'))

    expect(
      within(growth).getByRole('button', {
        name: fill(EN('stockPage.glossary.triggerLabel'), { term: 'CAGR' }),
      }),
    ).toBeInTheDocument()
    expect(
      within(growth).getByRole('button', {
        name: fill(EN('stockPage.glossary.triggerLabel'), { term: 'TMS 29' }),
      }),
    ).toBeInTheDocument()
    for (const family of ['eps', 'fcf'] as const) {
      const label = EN(`stockPage.growth.families.${family}`)
      expect(
        within(growth).getByRole('button', {
          name: fill(EN('stockPage.glossary.triggerLabel'), { term: label }),
        }),
      ).toBeInTheDocument()
    }
    for (const unadorned of ['rev', 'div'] as const) {
      const label = EN(`stockPage.growth.families.${unadorned}`)
      expect(
        within(growth).queryByRole('button', {
          name: fill(EN('stockPage.glossary.triggerLabel'), { term: label }),
        }),
      ).not.toBeInTheDocument()
    }

    await user.click(
      within(growth).getByRole('button', {
        name: fill(EN('stockPage.glossary.triggerLabel'), { term: 'TMS 29' }),
      }),
    )
    expect(screen.getByRole('tooltip')).toHaveTextContent(EN('stockPage.glossary.tms29'))
    await user.keyboard('{Escape}')

    // 06 Balance Sheet
    await user.click(
      screen.getByRole('button', { name: EN('stockPage.sections.balanceSheet') }),
    )
    const balanceSheet = screen.getByRole('region', {
      name: EN('stockPage.sections.balanceSheet'),
    })
    await within(balanceSheet).findByText(EN('stockPage.balanceSheet.bookValue'))

    for (const key of ['bookValue', 'bookValuePerShare'] as const) {
      const label = EN(`stockPage.balanceSheet.${key}`)
      expect(
        within(balanceSheet).getByRole('button', {
          name: fill(EN('stockPage.glossary.triggerLabel'), { term: label }),
        }),
      ).toBeInTheDocument()
    }
    expect(
      within(balanceSheet).getByRole('button', {
        name: fill(EN('stockPage.glossary.triggerLabel'), {
          term: EN('stockPage.balanceSheet.lines.sharesDiluted'),
        }),
      }),
    ).toBeInTheDocument()
    expect(
      within(balanceSheet).queryByRole('button', {
        name: fill(EN('stockPage.glossary.triggerLabel'), {
          term: EN('stockPage.balanceSheet.lines.cash'),
        }),
      }),
    ).not.toBeInTheDocument()

    // 07 Dividends
    await user.click(
      screen.getByRole('button', { name: EN('stockPage.sections.dividends') }),
    )
    const dividends = screen.getByRole('region', {
      name: EN('stockPage.sections.dividends'),
    })
    await within(dividends).findByText(EN('stockPage.dividends.columns.exDate'))

    expect(
      within(dividends).getByRole('button', {
        name: fill(EN('stockPage.glossary.triggerLabel'), {
          term: EN('stockPage.dividends.columns.exDate'),
        }),
      }),
    ).toBeInTheDocument()
    expect(
      within(dividends).getByRole('button', {
        name: fill(EN('stockPage.glossary.triggerLabel'), {
          term: EN('stockPage.dividends.ttm'),
        }),
      }),
    ).toBeInTheDocument()

    const violations = await runA11y(container)
    expect(violations, formatA11yViolations(violations)).toEqual([])
  })
})
