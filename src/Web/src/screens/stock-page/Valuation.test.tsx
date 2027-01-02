import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { formatAsOfDate, formatNumber } from '@/lib/format'
import { formatA11yViolations, runA11y } from '@/test/a11y'
import { catalogValue } from '@/test/i18n'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/msw/server'
import { fill } from '@/screens/stock-page/testSupport'
import {
  BETA_VALUATION_FIXTURE,
  EPSL_VALUATION_FIXTURE,
  NO_MEDIAN_VALUATION_FIXTURE,
  NO_PEERS_VALUATION_FIXTURE,
  RAW_VALUATION_FIXTURE,
  resetStockPageTest,
  stockValuationHandler,
  VALUATION_FIXTURE,
} from '@/screens/stock-page/testSupport'
import { OverviewSection } from '@/screens/stock-page/StockSections'
import {
  ValuationHistoryChart,
  ValuationSection,
  ValuationTooltipContent,
  VsSectorStrip,
} from '@/screens/stock-page/ValuationSection'
import {
  filterValuationHistoryByRange,
  valuationHistoryPoints,
  type ValuationHistoryPoint,
} from '@/screens/stock-page/valuation'

/**
 * SCR-005 Valuation section component tests (TKT-res-009).
 *
 * TC-RES-025 — Vs.-sector strip component (L3; decision table — populated /
 * not-meaningful / no-median classes). Traces UXR-RES-013/024/025.
 * TC-RES-032 — Adjusted historical data (L4; SCR-005 critical flow 5). Traces
 * UXR-RES-020. Expected results are the un-fragmented cases from
 * `.pipeline/testing/stock-research.md`; copy is read from the catalogs.
 */

const TR = (key: string) => catalogValue('tr', key)

function metric(container: HTMLElement, code: string): HTMLElement {
  const node = container.querySelector(`[data-metric="${code}"]`)
  if (!(node instanceof HTMLElement)) {
    throw new Error(`strip metric "${code}" not found`)
  }
  return node
}

const originalGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect

beforeEach(() => {
  resetStockPageTest()
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.classList?.contains('recharts-responsive-container')) {
      return {
        width: 640,
        height: 240,
        top: 0,
        left: 0,
        bottom: 240,
        right: 640,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }
    }
    return originalGetBoundingClientRect.call(this)
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('TC-RES-025 — vs.-sector strip component', () => {
  it('shows the stock value next to the sector median with its peer count and the P/E exclusion disclosure', () => {
    const { container } = renderWithProviders(
      <VsSectorStrip strip={VALUATION_FIXTURE.strip} />,
    )

    const pe = metric(container, 'pe')
    expect(pe.querySelector('[data-slot="stock-value"]')).toHaveTextContent('10')
    expect(pe.querySelector('[data-slot="sector-median"]')).toHaveTextContent('10')
    expect(pe.querySelector('[data-slot="peer-count"]')).toHaveTextContent(
      fill(TR('stockPage.valuation.strip.peerCount'), { count: 3 }),
    )

    // The loss-maker exclusion behind the P/E median is disclosed inline (UXR-RES-013).
    expect(container.querySelector('[data-slot="pe-exclusion"]')).toHaveTextContent(
      fill(TR('stockPage.valuation.strip.exclusionDisclosure'), { count: 2 }),
    )

    // A metric with no exclusions carries no P/E-specific disclosure of its own.
    const pb = metric(container, 'pb')
    expect(pb.querySelector('[data-slot="peer-count"]')).toHaveTextContent(
      fill(TR('stockPage.valuation.strip.peerCount'), { count: 5 }),
    )
  })

  it('shows the not-meaningful state for the stock’s own value while keeping the median and peer count', () => {
    const { container } = renderWithProviders(
      <VsSectorStrip strip={BETA_VALUATION_FIXTURE.strip} />,
    )

    const pe = metric(container, 'pe')
    expect(pe.querySelector('[data-slot="stock-value"]')).toHaveTextContent(
      TR('honestData.notMeaningful'),
    )
    // The comparison basis is still served honestly (TC-RES-008 / UXR-RES-025).
    expect(pe.querySelector('[data-slot="sector-median"]')).toHaveTextContent(
      formatNumber('tr', 12.5),
    )
    expect(pe.querySelector('[data-slot="peer-count"]')).toHaveTextContent(
      fill(TR('stockPage.valuation.strip.peerCount'), { count: 4 }),
    )
  })

  it('degrades a metric with no sector median to an honest no-data state', () => {
    const { container } = renderWithProviders(
      <VsSectorStrip strip={NO_MEDIAN_VALUATION_FIXTURE.strip} />,
    )

    const evFcf = metric(container, 'ev_fcf')
    expect(evFcf.querySelector('[data-slot="stock-value"]')).toHaveTextContent('22')
    expect(evFcf.querySelector('[data-slot="sector-median"]')).toHaveTextContent(
      TR('stockPage.valuation.strip.noMedian'),
    )
    expect(evFcf.querySelector('[data-slot="peer-count"]')).not.toBeInTheDocument()
  })
})

/**
 * TKT-foundation-055 — the sector comparison's honest empty must not take the
 * stock's own canonical multiples down with it. The own-multiple rows carry the
 * same `data-metric` / `data-slot="stock-value"` hooks as the strip rows, so the
 * canonical figure stays machine-readable off the valuation region when no peer
 * median is served (the TC-RES-028 / TC-XC-008 contract).
 */
describe('TKT-foundation-055 — current multiples stay addressable while the strip is empty', () => {
  it('keeps the canonical own P/E hooked when no peer median is served', async () => {
    server.use(
      stockValuationHandler({
        ...NO_PEERS_VALUATION_FIXTURE,
        current: VALUATION_FIXTURE.current,
      }),
    )
    const { container } = renderWithProviders(<ValuationSection symbol="ALFA" />)

    // The comparison block states its one honest empty…
    await screen.findByTestId('vs-sector-no-data')

    // …and the canonical own multiple is still rendered and addressable.
    const ownPe = VALUATION_FIXTURE.current.pe
    if (ownPe === null) throw new Error('fixture canonical P/E missing')
    const pe = container.querySelector('[data-metric="pe"] [data-slot="stock-value"]')
    expect(pe).toHaveTextContent(formatNumber('tr', ownPe))
    // The empty strip contributes no per-row hooks of its own.
    expect(
      container.querySelectorAll('[data-slot="vs-sector-strip"] [data-metric]'),
    ).toHaveLength(0)
  })
})

describe('TC-RES-032 — adjusted historical data', () => {
  it('selects the adjusted close when the series is on the adjusted basis', () => {
    const points = valuationHistoryPoints(EPSL_VALUATION_FIXTURE.historical)

    // The split cliff (raw 100 → 20) is not plotted; the adjusted close is (50 → 49).
    expect(points.map((point) => point.close)).toEqual([50, 49])
    expect(points.every((point) => point.adjusted)).toBe(true)
  })

  it('keeps the raw close when the series is on the raw basis', () => {
    const points = valuationHistoryPoints(RAW_VALUATION_FIXTURE.historical)

    expect(points.map((point) => point.close)).toEqual([100, 98])
    expect(points.every((point) => point.adjusted)).toBe(false)
  })

  it('renders the adjusted series and carries the adjusted-data disclaimer for a split history', async () => {
    server.use(stockValuationHandler(EPSL_VALUATION_FIXTURE))
    renderWithProviders(<OverviewSection symbol="EPSL" />)

    const chart = await screen.findByTestId('valuation-history-chart')
    expect(chart).toHaveAttribute('data-basis', 'adjusted')
    expect(chart.querySelector('svg')).toBeInTheDocument()
    expect(screen.getByText(TR('honestData.adjustedNotice'))).toBeInTheDocument()
  })

  it('does not claim the adjusted disclaimer over a raw-basis series', async () => {
    server.use(stockValuationHandler(RAW_VALUATION_FIXTURE))
    renderWithProviders(<OverviewSection symbol="ALFA" />)

    const chart = await screen.findByTestId('valuation-history-chart')
    expect(chart).toHaveAttribute('data-basis', 'raw')
    expect(
      screen.queryByText(TR('honestData.adjustedNotice')),
    ).not.toBeInTheDocument()
  })
})

/**
 * TKT-res-012 — the historical price chart exposes per-point values on hover.
 *
 * Explicit-criteria acceptance for the user-reported defect of 2026-10-18 (hover
 * highlights a point but shows neither date nor price). No tooltip-specific TC
 * exists in `.pipeline/testing/stock-research.md` yet — the test-planner follow-up
 * is recorded on the ticket — so these specs are named for the ticket rather than
 * an invented TC ID.
 *
 * Determinism: the tooltip content is rendered directly with synthetic Recharts
 * props instead of simulating a mouse move (Recharts hover geometry is not
 * reliably reproducible in jsdom), and every formatted figure is compared against
 * the shared `@/lib/format` helpers in both locales.
 */
describe('TKT-res-012 — valuation history chart hover tooltip', () => {
  it('mounts a Recharts tooltip inside the history chart', () => {
    const { container } = renderWithProviders(
      <ValuationHistoryChart historical={VALUATION_FIXTURE.historical} />,
    )

    expect(
      container.querySelector('.recharts-tooltip-wrapper'),
    ).toBeInTheDocument()
  })

  it('shows the hovered point’s date and plotted close in the TR locale', () => {
    const point = valuationHistoryPoints(VALUATION_FIXTURE.historical)[0]
    const { container } = renderWithProviders(
      <ValuationTooltipContent
        active
        payload={[{ graphicalItemId: 'close', payload: point }]}
      />,
    )

    expect(container.querySelector('[data-slot="tooltip-date"]')).toHaveTextContent(
      formatAsOfDate('tr', point.date),
    )
    expect(container.querySelector('[data-slot="tooltip-close"]')).toHaveTextContent(
      `${TR('stockPage.valuation.history.close')}: ${formatNumber('tr', point.close)}`,
    )
  })

  it('renders the same figures in the EN locale (no hardcoded locale)', () => {
    const point = valuationHistoryPoints(VALUATION_FIXTURE.historical)[1]
    const { container } = renderWithProviders(
      <ValuationTooltipContent
        active
        payload={[{ graphicalItemId: 'close', payload: point }]}
      />,
      { language: 'en' },
    )

    expect(container.querySelector('[data-slot="tooltip-date"]')).toHaveTextContent(
      formatAsOfDate('en', point.date),
    )
    expect(container.querySelector('[data-slot="tooltip-close"]')).toHaveTextContent(
      `${catalogValue('en', 'stockPage.valuation.history.close')}: ${formatNumber(
        'en',
        point.close,
      )}`,
    )
  })

  it('carries the plotted (adjusted) close, never the raw close behind a split', () => {
    const point = valuationHistoryPoints(EPSL_VALUATION_FIXTURE.historical)[0]
    const { container } = renderWithProviders(
      <ValuationTooltipContent
        active
        payload={[{ graphicalItemId: 'close', payload: point }]}
      />,
    )

    const close = container.querySelector('[data-slot="tooltip-close"]')
    expect(close).toHaveTextContent(formatNumber('tr', 50))
    expect(close).not.toHaveTextContent(formatNumber('tr', 100))
  })

  it('renders no content when no point is active', () => {
    renderWithProviders(<ValuationTooltipContent active={false} payload={[]} />)

    expect(screen.queryByTestId('valuation-tooltip')).not.toBeInTheDocument()
  })
})

describe('SLICE-034 — historical price chart time-range presets', () => {
  const samplePoints: ValuationHistoryPoint[] = [
    { date: '2025-01-15', close: 80, adjusted: true },
    { date: '2025-02-10', close: 85, adjusted: true },
    { date: '2026-01-05', close: 100, adjusted: true },
    { date: '2026-01-10', close: 102, adjusted: true },
    { date: '2026-02-02', close: 108, adjusted: true },
    { date: '2026-02-03', close: 110, adjusted: true },
    { date: '2026-02-10', close: 118, adjusted: false },
  ]

  it('returns input points unchanged for max range', () => {
    expect(filterValuationHistoryByRange(samplePoints, 'max')).toBe(samplePoints)
    expect(filterValuationHistoryByRange([], '1W')).toEqual([])
  })

  it('filters inclusively to trailing 7 calendar days anchored to the latest served date for 1W', () => {
    const oneWeek = filterValuationHistoryByRange(samplePoints, '1W')

    expect(oneWeek).toEqual([
      { date: '2026-02-03', close: 110, adjusted: true },
      { date: '2026-02-10', close: 118, adjusted: false },
    ])
  })

  it('filters inclusively to trailing 1 calendar month with month-end clamping and year rollover for 1M', () => {
    const marchEndSeries: ValuationHistoryPoint[] = [
      { date: '2026-02-27', close: 90, adjusted: true },
      { date: '2026-02-28', close: 95, adjusted: true },
      { date: '2026-03-15', close: 100, adjusted: true },
      { date: '2026-03-31', close: 105, adjusted: true },
    ]
    expect(filterValuationHistoryByRange(marchEndSeries, '1M')).toEqual([
      { date: '2026-02-28', close: 95, adjusted: true },
      { date: '2026-03-15', close: 100, adjusted: true },
      { date: '2026-03-31', close: 105, adjusted: true },
    ])

    const yearRolloverSeries: ValuationHistoryPoint[] = [
      { date: '2025-12-14', close: 88, adjusted: true },
      { date: '2025-12-15', close: 89, adjusted: true },
      { date: '2026-01-15', close: 94, adjusted: true },
    ]
    expect(filterValuationHistoryByRange(yearRolloverSeries, '1M')).toEqual([
      { date: '2025-12-15', close: 89, adjusted: true },
      { date: '2026-01-15', close: 94, adjusted: true },
    ])
  })

  it('filters inclusively to trailing 12 calendar months with leap-day clamping for 1Y', () => {
    const leapSeries: ValuationHistoryPoint[] = [
      { date: '2023-02-27', close: 50, adjusted: true },
      { date: '2023-02-28', close: 52, adjusted: true },
      { date: '2023-08-01', close: 60, adjusted: true },
      { date: '2024-02-29', close: 75, adjusted: true },
    ]

    expect(filterValuationHistoryByRange(leapSeries, '1Y')).toEqual([
      { date: '2023-02-28', close: 52, adjusted: true },
      { date: '2023-08-01', close: 60, adjusted: true },
      { date: '2024-02-29', close: 75, adjusted: true },
    ])
  })

  it('handles single-point series, unsorted points, and invalid dates safely', () => {
    const single: ValuationHistoryPoint[] = [
      { date: '2026-02-10', close: 118, adjusted: true },
    ]
    expect(filterValuationHistoryByRange(single, 'max')).toBe(single)
    expect(filterValuationHistoryByRange(single, '1W')).toEqual(single)
    expect(filterValuationHistoryByRange(single, '1M')).toEqual(single)
    expect(filterValuationHistoryByRange(single, '1Y')).toEqual(single)

    const unsorted: ValuationHistoryPoint[] = [
      { date: '2026-02-10', close: 118, adjusted: true },
      { date: '2026-02-01', close: 105, adjusted: true },
      { date: '2026-02-05', close: 112, adjusted: true },
    ]
    expect(filterValuationHistoryByRange(unsorted, '1W')).toEqual([
      { date: '2026-02-10', close: 118, adjusted: true },
      { date: '2026-02-05', close: 112, adjusted: true },
    ])

    const withInvalid: ValuationHistoryPoint[] = [
      { date: '2026-02-01', close: 100, adjusted: true },
      { date: '2026-02-30', close: 105, adjusted: true },
      { date: '2026-13-01', close: 110, adjusted: true },
      { date: 'not-a-date', close: 112, adjusted: true },
      { date: '2026-02-10', close: 118, adjusted: true },
    ]
    expect(filterValuationHistoryByRange(withInvalid, '1W')).toEqual([
      { date: '2026-02-10', close: 118, adjusted: true },
    ])

    const onlyInvalid: ValuationHistoryPoint[] = [
      { date: '2026-02-30', close: 105, adjusted: true },
      { date: 'bad-date', close: 110, adjusted: true },
    ]
    expect(filterValuationHistoryByRange(onlyInvalid, '1W')).toBe(onlyInvalid)
  })

  it('defaults to max and updates aria-pressed and plotted count across 1Y, 1M, and 1W in ValuationHistoryChart', async () => {
    const user = userEvent.setup()
    const historical = {
      adjusted: true,
      series: samplePoints.map((point) => ({
        date: point.date,
        closeRaw: point.close,
        closeAdjusted: point.close,
      })),
    }

    const { container } = renderWithProviders(
      <ValuationHistoryChart historical={historical} />,
    )

    const toggleGroup = container.querySelector('[data-slot="chart-range-toggle"]')
    expect(toggleGroup).toHaveAttribute(
      'aria-label',
      TR('stockPage.valuation.history.range.label'),
    )

    const btn1W = screen.getByRole('button', {
      name: TR('stockPage.valuation.history.range.1W'),
    })
    const btn1M = screen.getByRole('button', {
      name: TR('stockPage.valuation.history.range.1M'),
    })
    const btn1Y = screen.getByRole('button', {
      name: TR('stockPage.valuation.history.range.1Y'),
    })
    const btnMax = screen.getByRole('button', {
      name: TR('stockPage.valuation.history.range.max'),
    })

    expect(btnMax).toHaveAttribute('aria-pressed', 'true')
    expect(btn1W).toHaveAttribute('aria-pressed', 'false')
    expect(btn1M).toHaveAttribute('aria-pressed', 'false')
    expect(btn1Y).toHaveAttribute('aria-pressed', 'false')

    const caption = () => container.querySelector('figcaption')
    expect(caption()).toHaveTextContent(
      fill(TR('stockPage.valuation.history.captionAdjusted'), { count: 7 }),
    )

    await user.click(btn1Y)
    expect(btn1Y).toHaveAttribute('aria-pressed', 'true')
    expect(btnMax).toHaveAttribute('aria-pressed', 'false')
    expect(caption()).toHaveTextContent(
      fill(TR('stockPage.valuation.history.captionAdjusted'), { count: 6 }),
    )

    await user.click(btn1M)
    expect(btn1M).toHaveAttribute('aria-pressed', 'true')
    expect(btn1Y).toHaveAttribute('aria-pressed', 'false')
    expect(caption()).toHaveTextContent(
      fill(TR('stockPage.valuation.history.captionAdjusted'), { count: 4 }),
    )

    await user.click(btn1W)
    expect(btn1W).toHaveAttribute('aria-pressed', 'true')
    expect(btn1M).toHaveAttribute('aria-pressed', 'false')
    expect(caption()).toHaveTextContent(
      fill(TR('stockPage.valuation.history.captionAdjusted'), { count: 2 }),
    )
  })
})

describe('SLICE-044 — Valuation section concept help tooltips', () => {
  it('renders HelpTooltip triggers for current multiples and vs-sector strip and opens TR/EN explanations', async () => {
    const user = userEvent.setup()
    const { container } = renderWithProviders(<ValuationSection symbol="ALFA" />)

    await screen.findByText(TR('stockPage.valuation.strip.title'))

    for (const code of ['pe', 'pb', 'ev_ebitda', 'ev_fcf', 'fcf_yield'] as const) {
      const label = TR(`stockPage.valuation.metrics.${code}`)
      const triggers = screen.getAllByRole('button', {
        name: fill(TR('stockPage.glossary.triggerLabel'), { term: label }),
      })
      // Once in Current Multiples and once in Vs.-sector strip
      expect(triggers).toHaveLength(2)
    }

    const peLabel = TR('stockPage.valuation.metrics.pe')
    const peTrigger = screen.getAllByRole('button', {
      name: fill(TR('stockPage.glossary.triggerLabel'), { term: peLabel }),
    })[0]

    const closedViolations = await runA11y(container)
    expect(closedViolations, formatA11yViolations(closedViolations)).toEqual([])

    await user.click(peTrigger)
    expect(screen.getByRole('tooltip')).toHaveTextContent(TR('stockPage.glossary.pe'))

    const openViolations = await runA11y(container)
    expect(openViolations, formatA11yViolations(openViolations)).toEqual([])
  })

  it('opens English glossary explanations in EN locale', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ValuationSection symbol="ALFA" />, { language: 'en' })

    const EN = (key: string) => catalogValue('en', key)
    await screen.findByText(EN('stockPage.valuation.strip.title'))

    const evEbitdaLabel = EN('stockPage.valuation.metrics.ev_ebitda')
    const trigger = within(
      screen.getByRole('region', { name: EN('stockPage.sections.valuation') }),
    ).getAllByRole('button', {
      name: fill(EN('stockPage.glossary.triggerLabel'), { term: evEbitdaLabel }),
    })[0]

    await user.click(trigger)
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      EN('stockPage.glossary.ev_ebitda'),
    )
  })
})
