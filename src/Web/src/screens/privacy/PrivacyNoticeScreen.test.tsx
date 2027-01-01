import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

import { PrivacyNoticeScreen } from '@/screens/privacy/PrivacyNoticeScreen'
import { PRIVACY_NOTICE_VERSION } from '@/screens/register/validators'
import { formatA11yViolations, runA11y } from '@/test/a11y'
import { catalogValue } from '@/test/i18n'
import { renderWithProviders } from '@/test/render'

function renderPrivacy(language: 'tr' | 'en' = 'tr') {
  return renderWithProviders(
    <MemoryRouter initialEntries={['/privacy']}>
      <PrivacyNoticeScreen />
    </MemoryRouter>,
    { language },
  )
}

describe('SLICE-046 — PrivacyNoticeScreen (KVKK Aydınlatma Metni)', () => {
  it('renders the Turkish KVKK notice with metadata, Art. 11 rights, navigation links, and 0 axe violations', async () => {
    const { container } = renderPrivacy('tr')

    const root = container.querySelector('[data-screen="PRIVACY"]')
    expect(root).toBeInTheDocument()

    expect(
      screen.getByRole('heading', { level: 1, name: catalogValue('tr', 'privacy.title') }),
    ).toBeInTheDocument()
    expect(screen.getByText(PRIVACY_NOTICE_VERSION)).toBeInTheDocument()
    expect(screen.getByText('2027-01-01')).toBeInTheDocument()
    expect(screen.getAllByText(/privacy@degerli\.tech/).length).toBeGreaterThanOrEqual(1)

    expect(
      screen.getByRole('heading', { level: 2, name: catalogValue('tr', 'privacy.rightsHeading') }),
    ).toBeInTheDocument()
    expect(screen.getByText(catalogValue('tr', 'privacy.rightDelete'))).toBeInTheDocument()

    expect(
      screen.getByRole('link', { name: catalogValue('tr', 'privacy.retentionSettingsLink') }),
    ).toHaveAttribute('href', '/settings')
    expect(
      screen.getByRole('link', { name: catalogValue('tr', 'privacy.backToRegister') }),
    ).toHaveAttribute('href', '/register')
    expect(
      screen.getByRole('link', { name: catalogValue('tr', 'privacy.backToHome') }),
    ).toHaveAttribute('href', '/')

    const violations = await runA11y(container)
    expect(violations, formatA11yViolations(violations)).toEqual([])
  })

  it('renders the English KVKK notice with metadata, Art. 11 rights, navigation links, and 0 axe violations', async () => {
    const { container } = renderPrivacy('en')

    expect(
      screen.getByRole('heading', { level: 1, name: catalogValue('en', 'privacy.title') }),
    ).toBeInTheDocument()
    expect(screen.getByText(PRIVACY_NOTICE_VERSION)).toBeInTheDocument()
    expect(screen.getByText('2027-01-01')).toBeInTheDocument()
    expect(screen.getAllByText(/privacy@degerli\.tech/).length).toBeGreaterThanOrEqual(1)

    expect(
      screen.getByRole('heading', { level: 2, name: catalogValue('en', 'privacy.rightsHeading') }),
    ).toBeInTheDocument()
    expect(screen.getByText(catalogValue('en', 'privacy.rightLearn'))).toBeInTheDocument()

    expect(
      screen.getByRole('link', { name: catalogValue('en', 'privacy.backToRegister') }),
    ).toHaveAttribute('href', '/register')
    expect(
      screen.getByRole('link', { name: catalogValue('en', 'privacy.backToHome') }),
    ).toHaveAttribute('href', '/')

    const violations = await runA11y(container)
    expect(violations, formatA11yViolations(violations)).toEqual([])
  })
})
