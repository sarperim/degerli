import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TooltipContentProps } from 'recharts'

import { NotMeaningful } from '@/components/honest-data'
import { EmptyState } from '@/components/ui/empty-state'
import { HelpTooltip } from '@/components/ui/help-tooltip'
import type {
  SectorStripEntry,
  StockValuationResponse,
  ValuationHistoricalSeries,
} from '@/lib/api/contracts'
import { formatAsOfDate, formatNumber, formatPercent } from '@/lib/format'
import { SectionBody } from '@/screens/stock-page/SectionBody'
import { SectionMarkers } from '@/screens/stock-page/SectionMarkers'
import { SectionShell } from '@/screens/stock-page/StockSections'
import { fetchStockValuation, stockPageQueryKeys } from '@/screens/stock-page/api'
import { CONCEPT_GLOSSARY_KEYS } from '@/screens/stock-page/conceptGlossary'
import {
  filterValuationHistoryByRange,
  isPercentValuationMetric,
  VALUATION_CHART_RANGES,
  valuationHistoryPoints,
  VALUATION_METRIC_ORDER,
  type ValuationChartRange,
  type ValuationHistoryPoint,
  type ValuationMetricCode,
} from '@/screens/stock-page/valuation'

/**
 * SCR-005 §2 — Valuation (FR-RES-006/007/013, UXR-RES-012/013/024/025).
 *
 * The section shows the current canonical multiples and the vs.-sector strip: the
 * stock's five valuation-family multiples next to their sector medians, each with
 * its peer count and — for P/E — the loss-maker exclusion disclosure (the
 * historical price chart lives in `OverviewSection`). A metric with no meaningful
 * own value shows the explicit not-meaningful state; a metric with no available
 * sector median degrades to an honest no-data state. Copy is read from the
 * catalogs; `ValuationHistoryChart` (used by `OverviewSection`) is a Recharts
 * line (architecture §5).
 */

/** Full label keys for the five strip metrics (literals, so i18n parity sees them). */
const VALUATION_METRIC_LABEL_KEYS: Record<ValuationMetricCode, string> = {
  pe: 'stockPage.valuation.metrics.pe',
  pb: 'stockPage.valuation.metrics.pb',
  ev_ebitda: 'stockPage.valuation.metrics.ev_ebitda',
  ev_fcf: 'stockPage.valuation.metrics.ev_fcf',
  fcf_yield: 'stockPage.valuation.metrics.fcf_yield',
}

/** Full label keys for chart time-range options (literals, so i18n parity sees them). */
const RANGE_LABEL_KEYS: Record<ValuationChartRange, string> = {
  '1W': 'stockPage.valuation.history.range.1W',
  '1M': 'stockPage.valuation.history.range.1M',
  '1Y': 'stockPage.valuation.history.range.1Y',
  max: 'stockPage.valuation.history.range.max',
}

/** The chart's height and minimum width for ResponsiveContainer. */
const CHART_HEIGHT = 240
const CHART_MIN_WIDTH = 320

/** Format a valuation metric in its own unit (percent for FCF yield, ratio otherwise). */
function formatMetric(locale: string, code: string, value: number): string {
  return isPercentValuationMetric(code)
    ? formatPercent(locale, value, 2)
    : formatNumber(locale, value)
}

/**
 * The history chart's hover tooltip (TKT-res-012): the hovered point's date and
 * plotted close, formatted with the shared locale helpers (`formatAsOfDate` /
 * `formatNumber`). Recharts injects `active`/`payload`; an entry's `payload` is
 * the plotted `ValuationHistoryPoint` — the same basis-consistent `close` the line
 * draws — so the tooltip adds no basis claim beyond the figure caption
 * (UXR-RES-020). Exported so its output is testable without hover simulation.
 */
export function ValuationTooltipContent({
  active,
  payload,
}: Partial<TooltipContentProps<number, string>>) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'tr'

  if (active !== true || payload === undefined || payload.length === 0) return null
  const point = payload[0].payload as ValuationHistoryPoint | undefined
  if (point === undefined) return null

  return (
    <div
      data-testid="valuation-tooltip"
      className="flex flex-col gap-0.5 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
    >
      <span data-slot="tooltip-date" className="text-muted-foreground">
        {formatAsOfDate(locale, point.date)}
      </span>
      <span
        data-slot="tooltip-close"
        className="font-medium tabular-nums text-foreground"
      >
        {t('stockPage.valuation.history.close')}: {formatNumber(locale, point.close)}
      </span>
    </div>
  )
}

/** The historical price series as an SVG line on its honest basis (FR-RES-006/013). */
export function ValuationHistoryChart({
  historical,
}: {
  historical: ValuationHistoricalSeries
}) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'tr'
  const [range, setRange] = useState<ValuationChartRange>('max')
  const rawPoints = useMemo(() => valuationHistoryPoints(historical), [historical])
  const points = useMemo(
    () => filterValuationHistoryByRange(rawPoints, range),
    [rawPoints, range],
  )
  const basis = historical.adjusted ? 'adjusted' : 'raw'
  const caption = historical.adjusted
    ? t('stockPage.valuation.history.captionAdjusted', { count: points.length })
    : t('stockPage.valuation.history.captionRaw', { count: points.length })

  return (
    <figure
      data-testid="valuation-history-chart"
      data-slot="valuation-history"
      data-basis={basis}
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-xs font-medium text-muted-foreground">
          {t('stockPage.valuation.history.title')}
          {' — '}
          {caption}
        </figcaption>
        {rawPoints.length > 0 ? (
          <div
            role="group"
            aria-label={t('stockPage.valuation.history.range.label')}
            data-slot="chart-range-toggle"
            className="inline-flex items-center gap-1 font-mono text-[11px]"
          >
            {VALUATION_CHART_RANGES.map((option) => {
              const active = range === option
              return (
                <button
                  key={option}
                  type="button"
                  data-magnetic=""
                  aria-pressed={active}
                  onClick={() => setRange(option)}
                  className={
                    active
                      ? 'rounded-[2px] border border-[var(--brand-accent)] bg-[var(--accent-soft)] px-2 py-0.5 font-medium text-foreground'
                      : 'rounded-[2px] border border-transparent px-2 py-0.5 text-muted-foreground transition-colors hover:text-foreground'
                  }
                >
                  {t(RANGE_LABEL_KEYS[option])}
                </button>
              )
            })}
          </div>
        ) : null}
      </div>
      {points.length > 0 ? (
        <div className="w-full overflow-x-auto" role="img" aria-label={caption}>
          <ResponsiveContainer
            width="100%"
            height={CHART_HEIGHT}
            minWidth={CHART_MIN_WIDTH}
            minHeight={CHART_HEIGHT}
          >
            <LineChart
              data={points}
              accessibilityLayer
              margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
            >
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) => formatAsOfDate(locale, value)}
                tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={{ stroke: 'var(--border)' }}
              />
              <YAxis
                width={56}
                tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={{ stroke: 'var(--border)' }}
              />
              <Line
                type="monotone"
                dataKey="close"
                dot={false}
                isAnimationActive={false}
                stroke="var(--primary)"
                strokeWidth={2}
              />
              <Tooltip
                content={<ValuationTooltipContent />}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : null}
    </figure>
  )
}

/** Percentage geometry for a bullet track: both endpoints scale to the larger magnitude. */
function bulletPercents(value: number, median: number) {
  const scale = Math.max(Math.abs(value), Math.abs(median))
  if (!Number.isFinite(scale) || scale <= 0) {
    return { fill: 0, median: 0 }
  }
  return {
    fill: Math.min(100, (Math.abs(value) / scale) * 100),
    median: Math.min(100, (Math.abs(median) / scale) * 100),
  }
}

/** One strip cell: own value, sector median, peer count (UXR-RES-013/024/025). */
function StripMetric({
  code,
  entry,
  locale,
}: {
  code: ValuationMetricCode
  entry: SectorStripEntry
  locale: string
}) {
  const { t } = useTranslation()
  const label = t(VALUATION_METRIC_LABEL_KEYS[code])
  const value = entry.notMeaningful ? null : entry.value
  const bullet =
    value !== null && entry.sectorMedian !== null
      ? bulletPercents(value, entry.sectorMedian)
      : null
  return (
    <div
      data-metric={code}
      className="flex flex-col gap-1.5 border-b border-border pb-4 lg:border-b-0 lg:pb-0"
    >
      <dt className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span>{label}</span>
          <HelpTooltip
            term={label}
            description={t(CONCEPT_GLOSSARY_KEYS[code])}
          />
        </span>
      </dt>
      <dd className="flex flex-col gap-1">
        <span
          data-slot="stock-value"
          className="font-mono text-2xl font-medium tracking-tight tabular-nums text-foreground"
        >
          {/*
            "Anlamsız" is a verdict about the metric (e.g. P/E on negative
            earnings), so it is rendered only when the server says so. The
            served contract ties the two together: `notMeaningful` is
            `value is null`, unconditionally, and a null `value` is explicit
            "not meaningful, never 0" (BR-RES-008) — there is no
            "uncomputed but meaningful" payload to dash (TKT-foundation-055(c)).
          */}
          {entry.notMeaningful || entry.value === null ? (
            <NotMeaningful />
          ) : (
            formatMetric(locale, code, entry.value)
          )}
        </span>
        {/*
          A bullet track is drawn only when both the stock multiple and the
          sector median are served; siblings without a comparison keep their
          text rows and no gauge (nothing fabricated).
        */}
        {bullet !== null ? (
          <span
            data-slot="bullet-track"
            aria-hidden="true"
            className="relative my-1 block h-1.5 w-full bg-secondary"
          >
            <span
              data-slot="bullet-fill"
              className="absolute inset-y-0 left-0 bg-[var(--brand-accent)]"
              style={{ width: `${bullet.fill}%` }}
            />
            <span
              data-slot="bullet-median"
              className="absolute -top-1 -bottom-1 w-0.5 bg-foreground"
              style={{ left: `calc(${bullet.median}% - 1px)` }}
            />
          </span>
        ) : null}
        <span data-slot="sector-median" className="font-mono text-[11px] text-muted-foreground">
          {entry.sectorMedian === null
            ? t('stockPage.valuation.strip.noMedian')
            : `${t('stockPage.valuation.strip.sectorMedian')}: ${formatMetric(
                locale,
                code,
                entry.sectorMedian,
              )}`}
        </span>
        {/* A median over zero peers is not a comparison basis — never "0 emsal". */}
        {entry.peerCount !== null && entry.peerCount > 0 ? (
          <span data-slot="peer-count" className="font-mono text-[10px] text-muted-foreground">
            {t('stockPage.valuation.strip.peerCount', { count: entry.peerCount })}
          </span>
        ) : null}
      </dd>
    </div>
  )
}

/**
 * The vs.-sector strip: the five valuation-family multiples, each next to its
 * sector median with the peer count behind it and the P/E loss-maker exclusion
 * disclosed inline (UXR-RES-013/024/025). When no metric has a served sector
 * median — the zero-shares world until 058's share counts land — the block
 * states one honest no-data empty instead of presenting absence as per-row
 * "not meaningful" verdicts (TKT-foundation-055(c)).
 */
export function VsSectorStrip({ strip }: { strip: Record<string, SectorStripEntry> }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'tr'
  const peExcluded = strip.pe?.excludedCount ?? 0

  /*
   * A comparison exists only where a sector median is served — the peers behind
   * it are what make the row a comparison. In the zero-shares world (TKT-
   * foundation-033 → 058) no peer has a computable metric, so every entry comes
   * back without a median: rendering the rows anyway produced the user-reported
   * wall of per-row "Anlamsız" and "0 emsal" verdicts over pure absence. The
   * block then states the honest empty once, and populates by itself as the
   * share counts land (TKT-foundation-055(c), the 052 doctrine).
   */
  const hasComparablePeers = VALUATION_METRIC_ORDER.some((code) => {
    const entry = strip[code]
    return entry !== undefined && entry.sectorMedian !== null
  })

  return (
    <div data-slot="vs-sector-strip" className="flex flex-col gap-2">
      <h3 className="text-xs font-medium text-muted-foreground">
        {t('stockPage.valuation.strip.title')}
      </h3>
      {hasComparablePeers ? (
        <>
          <dl className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {VALUATION_METRIC_ORDER.map((code) => {
              const entry = strip[code]
              if (entry === undefined) return null
              return <StripMetric key={code} code={code} entry={entry} locale={locale} />
            })}
          </dl>
          {peExcluded > 0 ? (
            <p
              data-slot="pe-exclusion"
              className="border-l-2 border-[var(--border-strong)] pl-3 font-mono text-xs text-muted-foreground"
            >
              {t('stockPage.valuation.strip.exclusionDisclosure', { count: peExcluded })}
            </p>
          ) : null}
        </>
      ) : (
        <EmptyState
          data-testid="vs-sector-no-data"
          title={t('stockPage.valuation.strip.noSectorDataTitle')}
        />
      )}
    </div>
  )
}

/** SCR-005 §2 — the Valuation section (FR-RES-006/007/013). */
export function ValuationSection({ symbol }: { symbol: string }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'tr'
  const label = t('stockPage.sections.valuation')
  const query = useQuery({
    queryKey: stockPageQueryKeys.valuation(symbol),
    queryFn: ({ signal }) => fetchStockValuation(symbol, signal),
  })

  const data: StockValuationResponse | undefined = query.data

  return (
    <SectionShell section="valuation" titleKey="stockPage.sections.valuation">
      <SectionBody
        label={label}
        isPending={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
      >
        {data ? (
          <div className="flex flex-col gap-4">
            {/*
              The stock's own canonical multiples stay machine-addressable
              (`data-metric` / `data-slot="stock-value"`) regardless of the
              vs.-sector strip: the strip states an honest empty when no peer
              median is served, but the canonical own P/E and friends are still
              the figures TC-RES-028 / TC-XC-008 read off this region.
            */}
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-medium text-muted-foreground">
                {t('stockPage.valuation.current.title')}
              </h3>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {VALUATION_METRIC_ORDER.map((code) => {
                  const value = data.current[code] ?? null
                  const metricLabel = t(VALUATION_METRIC_LABEL_KEYS[code])
                  return (
                    <div
                      key={code}
                      data-metric={code}
                      className="flex items-center justify-between gap-3"
                    >
                      <dt className="text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <span>{metricLabel}</span>
                          <HelpTooltip
                            term={metricLabel}
                            description={t(CONCEPT_GLOSSARY_KEYS[code])}
                          />
                        </span>
                      </dt>
                      <dd
                        data-slot="stock-value"
                        className="text-sm font-medium tabular-nums text-foreground"
                      >
                        {value === null ? (
                          <NotMeaningful />
                        ) : (
                          formatMetric(locale, code, value)
                        )}
                      </dd>
                    </div>
                  )
                })}
              </dl>
            </div>

            <VsSectorStrip strip={data.strip} />

            <SectionMarkers asOf={data.asOf} stale={data.stale} />
          </div>
        ) : null}
      </SectionBody>
    </SectionShell>
  )
}
