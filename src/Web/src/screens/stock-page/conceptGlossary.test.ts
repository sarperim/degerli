import { describe, expect, it } from 'vitest'

import {
  CONCEPT_GLOSSARY_KEYS,
  conceptIdForEvHeaderRow,
  conceptIdForKeyMetric,
  keyMetricTermKeyOverride,
  type ConceptId,
} from '@/screens/stock-page/conceptGlossary'
import { KEY_METRIC_CODES } from '@/screens/stock-page/keyMetricsView'
import { catalogValue } from '@/test/i18n'

describe('conceptGlossary', () => {
  it('maps every ConceptId to stockPage.glossary.<id> and resolves to non-empty TR and EN strings', () => {
    const entries = Object.entries(CONCEPT_GLOSSARY_KEYS) as [ConceptId, string][]
    expect(entries.length).toBe(44)

    for (const [id, key] of entries) {
      expect(key).toBe(`stockPage.glossary.${id}`)
      expect(catalogValue('tr', key).trim().length).toBeGreaterThan(0)
      expect(catalogValue('en', key).trim().length).toBeGreaterThan(0)
    }
  })

  it('maps all 31 KEY_METRIC_CODES to valid ConceptIds', () => {
    expect(KEY_METRIC_CODES).toHaveLength(31)

    for (const code of KEY_METRIC_CODES) {
      const conceptId = conceptIdForKeyMetric(code)
      expect(conceptId, `missing concept mapping for ${code}`).not.toBeNull()
      expect(CONCEPT_GLOSSARY_KEYS[conceptId!]).toBe(`stockPage.glossary.${conceptId}`)
    }

    expect(conceptIdForKeyMetric('fcf_ni_3y')).toBe('fcf_ni')
    expect(conceptIdForKeyMetric('rev_cagr_3y')).toBe('cagr')
    expect(conceptIdForKeyMetric('ebit_cagr_5y')).toBe('cagr')
    expect(conceptIdForKeyMetric('eps_cagr_3y')).toBe('eps')
    expect(conceptIdForKeyMetric('fcf_ps_cagr_5y')).toBe('fcf_ps')
    expect(conceptIdForKeyMetric('bvps_cagr_3y')).toBe('bvps')
    expect(conceptIdForKeyMetric('unknown_metric')).toBeNull()
  })

  it('maps EV header operand rows to their ConceptIds or null', () => {
    expect(conceptIdForEvHeaderRow('marketCap')).toBe('marketCap')
    expect(conceptIdForEvHeaderRow('grossDebt')).toBe('grossDebt')
    expect(conceptIdForEvHeaderRow('minorityInterest')).toBe('minorityInterest')
    expect(conceptIdForEvHeaderRow('sharePrice')).toBeNull()
    expect(conceptIdForEvHeaderRow('splitAdjShares')).toBeNull()
    expect(conceptIdForEvHeaderRow('cash')).toBeNull()
  })

  it('provides a period-free term override for fcf_ni without touching other metrics', () => {
    const key = keyMetricTermKeyOverride('fcf_ni')
    expect(key).toBe('stockPage.glossary.fcf_niTerm')
    expect(catalogValue('tr', key!)).not.toContain(
      catalogValue('tr', 'stockPage.financials.basis.annual'),
    )
    expect(catalogValue('en', key!)).not.toContain(
      catalogValue('en', 'stockPage.financials.basis.annual'),
    )
    expect(keyMetricTermKeyOverride('roe')).toBeNull()
  })
})
