/**
 * Centralized concept glossary for SCR-005 (Stock Page).
 *
 * Every concept ID maps to an explicit standalone string literal under
 * `stockPage.glossary.<concept>` so `npm run check:i18n` statically verifies
 * every catalog key.
 */

export type ConceptId =
  | 'pe'
  | 'pb'
  | 'ev_ebitda'
  | 'ev_fcf'
  | 'fcf_yield'
  | 'ev_ebit'
  | 'p_fcf'
  | 'p_tbv'
  | 'div_yield'
  | 'ebitda'
  | 'ebit'
  | 'fcf'
  | 'roic'
  | 'croic'
  | 'roe'
  | 'roa'
  | 'gross_margin'
  | 'operating_margin'
  | 'fcf_ni'
  | 'cfo_ebit'
  | 'monetary_gain_pretax'
  | 'net_debt_ebitda'
  | 'net_debt_fcf'
  | 'interest_coverage'
  | 'cfo_interest'
  | 'current_ratio'
  | 'cagr'
  | 'tms29'
  | 'eps'
  | 'fcf_ps'
  | 'bvps'
  | 'bookValue'
  | 'bookValuePerShare'
  | 'sharesDiluted'
  | 'paidInCapital'
  | 'shareCountChangeYoy'
  | 'payoutRatio'
  | 'bedelliBedelsiz'
  | 'exDate'
  | 'ttm'
  | 'enterpriseValue'
  | 'marketCap'
  | 'grossDebt'
  | 'minorityInterest'

export const CONCEPT_GLOSSARY_KEYS: Record<ConceptId, string> = {
  pe: 'stockPage.glossary.pe',
  pb: 'stockPage.glossary.pb',
  ev_ebitda: 'stockPage.glossary.ev_ebitda',
  ev_fcf: 'stockPage.glossary.ev_fcf',
  fcf_yield: 'stockPage.glossary.fcf_yield',
  ev_ebit: 'stockPage.glossary.ev_ebit',
  p_fcf: 'stockPage.glossary.p_fcf',
  p_tbv: 'stockPage.glossary.p_tbv',
  div_yield: 'stockPage.glossary.div_yield',
  ebitda: 'stockPage.glossary.ebitda',
  ebit: 'stockPage.glossary.ebit',
  fcf: 'stockPage.glossary.fcf',
  roic: 'stockPage.glossary.roic',
  croic: 'stockPage.glossary.croic',
  roe: 'stockPage.glossary.roe',
  roa: 'stockPage.glossary.roa',
  gross_margin: 'stockPage.glossary.gross_margin',
  operating_margin: 'stockPage.glossary.operating_margin',
  fcf_ni: 'stockPage.glossary.fcf_ni',
  cfo_ebit: 'stockPage.glossary.cfo_ebit',
  monetary_gain_pretax: 'stockPage.glossary.monetary_gain_pretax',
  net_debt_ebitda: 'stockPage.glossary.net_debt_ebitda',
  net_debt_fcf: 'stockPage.glossary.net_debt_fcf',
  interest_coverage: 'stockPage.glossary.interest_coverage',
  cfo_interest: 'stockPage.glossary.cfo_interest',
  current_ratio: 'stockPage.glossary.current_ratio',
  cagr: 'stockPage.glossary.cagr',
  tms29: 'stockPage.glossary.tms29',
  eps: 'stockPage.glossary.eps',
  fcf_ps: 'stockPage.glossary.fcf_ps',
  bvps: 'stockPage.glossary.bvps',
  bookValue: 'stockPage.glossary.bookValue',
  bookValuePerShare: 'stockPage.glossary.bookValuePerShare',
  sharesDiluted: 'stockPage.glossary.sharesDiluted',
  paidInCapital: 'stockPage.glossary.paidInCapital',
  shareCountChangeYoy: 'stockPage.glossary.shareCountChangeYoy',
  payoutRatio: 'stockPage.glossary.payoutRatio',
  bedelliBedelsiz: 'stockPage.glossary.bedelliBedelsiz',
  exDate: 'stockPage.glossary.exDate',
  ttm: 'stockPage.glossary.ttm',
  enterpriseValue: 'stockPage.glossary.enterpriseValue',
  marketCap: 'stockPage.glossary.marketCap',
  grossDebt: 'stockPage.glossary.grossDebt',
  minorityInterest: 'stockPage.glossary.minorityInterest',
}

const KEY_METRIC_CONCEPT_MAP: Record<string, ConceptId> = {
  roic: 'roic',
  croic: 'croic',
  roe: 'roe',
  roa: 'roa',
  fcf_ni: 'fcf_ni',
  fcf_ni_3y: 'fcf_ni',
  cfo_ebit: 'cfo_ebit',
  monetary_gain_pretax: 'monetary_gain_pretax',
  ev_ebit: 'ev_ebit',
  ev_ebitda: 'ev_ebitda',
  pe: 'pe',
  p_fcf: 'p_fcf',
  fcf_yield: 'fcf_yield',
  pb: 'pb',
  p_tbv: 'p_tbv',
  div_yield: 'div_yield',
  net_debt_ebitda: 'net_debt_ebitda',
  net_debt_fcf: 'net_debt_fcf',
  interest_coverage: 'interest_coverage',
  cfo_interest: 'cfo_interest',
  current_ratio: 'current_ratio',
  rev_cagr_3y: 'cagr',
  rev_cagr_5y: 'cagr',
  ebit_cagr_3y: 'cagr',
  ebit_cagr_5y: 'cagr',
  eps_cagr_3y: 'eps',
  eps_cagr_5y: 'eps',
  fcf_ps_cagr_3y: 'fcf_ps',
  fcf_ps_cagr_5y: 'fcf_ps',
  bvps_cagr_3y: 'bvps',
  bvps_cagr_5y: 'bvps',
}

/** Map a Key Value Metrics & Moat panel code to its glossary concept ID, or `null`. */
export function conceptIdForKeyMetric(code: string): ConceptId | null {
  return Object.hasOwn(KEY_METRIC_CONCEPT_MAP, code)
    ? KEY_METRIC_CONCEPT_MAP[code]
    : null
}

const KEY_METRIC_TERM_OVERRIDE_KEYS: Record<string, string> = {
  fcf_ni: 'stockPage.glossary.fcf_niTerm',
}

/**
 * Optional glossary term catalog-key override for a Key Value Metrics row when
 * the row label includes a period qualifier (e.g. `(Yıllık)` / `(Annual)`) that
 * would otherwise collide with unrelated role-button queries on the same section.
 */
export function keyMetricTermKeyOverride(code: string): string | null {
  return Object.hasOwn(KEY_METRIC_TERM_OVERRIDE_KEYS, code)
    ? KEY_METRIC_TERM_OVERRIDE_KEYS[code]
    : null
}

/** Map an Enterprise Value header row key to its glossary concept ID, or `null`. */
export function conceptIdForEvHeaderRow(key: string): ConceptId | null {
  switch (key) {
    case 'marketCap':
      return 'marketCap'
    case 'grossDebt':
      return 'grossDebt'
    case 'minorityInterest':
      return 'minorityInterest'
    default:
      return null
  }
}
