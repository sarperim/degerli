import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { HelpTooltip } from '@/components/ui/help-tooltip'
import { formatA11yViolations, runA11y } from '@/test/a11y'
import { catalogValue } from '@/test/i18n'
import { renderWithProviders } from '@/test/render'

const fill = (template: string, vars: Record<string, string>) =>
  template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => vars[key] ?? '')

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('HelpTooltip', () => {
  it('is closed by default with localized accessible name and no popover in DOM', () => {
    renderWithProviders(<HelpTooltip term="F/K" description="Fiyat/Kazanç oranı." />)

    const expectedLabel = fill(catalogValue('tr', 'stockPage.glossary.triggerLabel'), {
      term: 'F/K',
    })
    const trigger = screen.getByRole('button', { name: expectedLabel })

    expect(trigger).toHaveAttribute('data-slot', 'help-tooltip-trigger')
    expect(trigger).toHaveAttribute('data-state', 'closed')
    expect(trigger).not.toHaveAttribute('aria-describedby')
    expect(trigger.textContent).toBe('')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('uses EN localized accessible name when language is EN', () => {
    renderWithProviders(
      <HelpTooltip term="P/E" description="Price-to-Earnings ratio." />,
      { language: 'en' },
    )

    const expectedLabel = fill(catalogValue('en', 'stockPage.glossary.triggerLabel'), {
      term: 'P/E',
    })
    expect(screen.getByRole('button', { name: expectedLabel })).toBeInTheDocument()
  })

  it('shows on pointer hover, stays open when moving onto popover, and closes after unhover grace window', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

    renderWithProviders(<HelpTooltip term="F/K" description="Açıklama metni." />)
    const trigger = screen.getByRole('button')

    await user.hover(trigger)
    const tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent('Açıklama metni.')
    expect(tooltip.parentElement).toBe(document.body)
    expect(trigger).toHaveAttribute('data-state', 'open')
    expect(trigger).toHaveAttribute('aria-describedby', tooltip.id)

    // Leave trigger and move pointer onto the tooltip popover within grace window
    fireEvent.mouseLeave(trigger)
    act(() => {
      vi.advanceTimersByTime(60)
    })
    fireEvent.mouseEnter(tooltip)
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(screen.getByRole('tooltip')).toBeInTheDocument()

    // Leaving the tooltip schedules close and hides after grace window
    fireEvent.mouseLeave(tooltip)
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(130)
    })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    expect(trigger).toHaveAttribute('data-state', 'closed')
    expect(trigger).not.toHaveAttribute('aria-describedby')
  })

  it('opens on keyboard Tab focus and closes on blur', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <div>
        <HelpTooltip term="ROIC" description="Yatırılan sermaye getirisi." />
        <button type="button">Next control</button>
      </div>,
    )

    await user.tab()
    const trigger = screen.getByRole('button', {
      name: fill(catalogValue('tr', 'stockPage.glossary.triggerLabel'), {
        term: 'ROIC',
      }),
    })
    expect(trigger).toHaveFocus()
    expect(screen.getByRole('tooltip')).toHaveTextContent('Yatırılan sermaye getirisi.')

    await user.tab()
    expect(screen.getByRole('button', { name: 'Next control' })).toHaveFocus()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('toggles on click/tap and closes on Escape key and outside pointer-down', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <div>
        <HelpTooltip term="ROE" description="Özkaynak kârlılığı." />
        <div data-testid="outside">Outside area</div>
      </div>,
    )

    const trigger = screen.getByRole('button')

    // Click to open
    await user.click(trigger)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Özkaynak kârlılığı.')

    // Click again to toggle closed
    await user.click(trigger)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    // Click to re-open, then dismiss with Escape
    await user.click(trigger)
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    // Click to re-open, then dismiss with outside pointer-down
    await user.click(trigger)
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
    await user.click(screen.getByTestId('outside'))
    await waitFor(() => {
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    })
  })

  it('positions popover via getBoundingClientRect and flips/clamps within viewport edges', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(320)
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(240)

    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        const slot = this.getAttribute('data-slot')
        if (slot === 'help-tooltip-trigger') {
          return {
            top: 210,
            bottom: 225,
            left: 295,
            right: 310,
            width: 15,
            height: 15,
            x: 295,
            y: 210,
            toJSON: () => ({}),
          }
        }
        if (slot === 'help-tooltip-content') {
          return {
            top: 0,
            bottom: 80,
            left: 0,
            right: 260,
            width: 260,
            height: 80,
            x: 0,
            y: 0,
            toJSON: () => ({}),
          }
        }
        return {
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          width: 0,
          height: 0,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        }
      })

    renderWithProviders(<HelpTooltip term="EV/EBITDA" description="Clamped tooltip." />)
    await user.click(screen.getByRole('button'))

    const tooltip = screen.getByRole('tooltip')
    expect(rectSpy).toHaveBeenCalled()
    // Right edge clamped: 320 - 260 - 8 = 52px
    expect(tooltip.style.left).toBe('52px')
    // Flipped above trigger: 210 - 80 - 6 = 124px
    expect(tooltip.style.top).toBe('124px')
  })

  it('passes axe-core accessibility checks both closed and open', async () => {
    const user = userEvent.setup()
    const { container } = renderWithProviders(
      <main>
        <HelpTooltip term="FCF" description="Serbest nakit akışı açıklaması." />
      </main>,
    )

    const closedViolations = await runA11y(container)
    expect(closedViolations, formatA11yViolations(closedViolations)).toEqual([])

    await user.click(screen.getByRole('button'))
    expect(screen.getByRole('tooltip')).toBeInTheDocument()

    const openViolations = await runA11y(container)
    expect(openViolations, formatA11yViolations(openViolations)).toEqual([])
  })
})
