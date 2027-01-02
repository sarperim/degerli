import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

export interface HelpTooltipProps {
  /** Localized label/term used in the trigger button's accessible name. */
  term: string
  /** Plain-language explanation rendered inside the tooltip popover. */
  description: string
  className?: string
}

const VIEWPORT_PADDING = 8
const POPOVER_GAP = 6
const FALLBACK_WIDTH = 260
const FALLBACK_HEIGHT = 64
const CLOSE_DELAY_MS = 120

/**
 * Compact editorial `?` help tooltip for financial concepts and metrics.
 *
 * Mounts its popover into `document.body` only while open so it never clips
 * inside `TableContainer` (`overflow-x-auto`) and hidden explanations never
 * pollute table cell text.
 */
export function HelpTooltip({ term, description, className }: HelpTooltipProps) {
  const { t } = useTranslation()
  const tooltipId = useId()
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const closeTimerRef = useRef<number | null>(null)
  const pointerDownRef = useRef(false)
  const pinnedRef = useRef(false)

  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  })

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const scheduleClose = useCallback(() => {
    if (pinnedRef.current) return
    cancelClose()
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null
      setOpen(false)
    }, CLOSE_DELAY_MS)
  }, [cancelClose])

  useEffect(() => cancelClose, [cancelClose])

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current
    const tooltipEl = tooltipRef.current
    if (!triggerEl || !tooltipEl) return

    const triggerRect = triggerEl.getBoundingClientRect()
    const tooltipRect = tooltipEl.getBoundingClientRect()
    const tooltipWidth = tooltipRect.width > 0 ? tooltipRect.width : FALLBACK_WIDTH
    const tooltipHeight = tooltipRect.height > 0 ? tooltipRect.height : FALLBACK_HEIGHT

    const belowTop = triggerRect.bottom + POPOVER_GAP
    const aboveTop = triggerRect.top - tooltipHeight - POPOVER_GAP
    const overflowsBottom = belowTop + tooltipHeight > window.innerHeight - VIEWPORT_PADDING
    const roomBelow = window.innerHeight - triggerRect.bottom
    const roomAbove = triggerRect.top
    const desiredTop =
      overflowsBottom && roomAbove > roomBelow ? aboveTop : belowTop

    const centeredLeft =
      triggerRect.left + triggerRect.width / 2 - tooltipWidth / 2
    const left = Math.max(
      VIEWPORT_PADDING,
      Math.min(centeredLeft, window.innerWidth - tooltipWidth - VIEWPORT_PADDING),
    )
    const top = Math.max(
      VIEWPORT_PADDING,
      Math.min(desiredTop, window.innerHeight - tooltipHeight - VIEWPORT_PADDING),
    )

    setCoords((prev) =>
      prev.top === top && prev.left === left ? prev : { top, left },
    )
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()

    const handleReposition = () => updatePosition()
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)
    return () => {
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [open, description, updatePosition])

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (
        target &&
        (triggerRef.current?.contains(target) || tooltipRef.current?.contains(target))
      ) {
        return
      }
      cancelClose()
      pinnedRef.current = false
      setOpen(false)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        cancelClose()
        pinnedRef.current = false
        setOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, cancelClose])

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={t('stockPage.glossary.triggerLabel', { term })}
        aria-describedby={open ? tooltipId : undefined}
        data-slot="help-tooltip-trigger"
        data-state={open ? 'open' : 'closed'}
        onMouseEnter={() => {
          cancelClose()
          setOpen(true)
        }}
        onMouseLeave={scheduleClose}
        onPointerDown={() => {
          pointerDownRef.current = true
        }}
        onFocus={() => {
          if (pointerDownRef.current) {
            pointerDownRef.current = false
            return
          }
          cancelClose()
          setOpen(true)
        }}
        onBlur={(event) => {
          if (!tooltipRef.current?.contains(event.relatedTarget as Node | null)) {
            cancelClose()
            pinnedRef.current = false
            setOpen(false)
          }
        }}
        onClick={() => {
          cancelClose()
          if (pinnedRef.current) {
            pinnedRef.current = false
            setOpen(false)
          } else {
            pinnedRef.current = true
            setOpen(true)
          }
        }}
        className={cn(
          'inline-flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-semibold leading-none transition-colors align-middle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          open
            ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--stale-foreground)]'
            : 'border-[var(--border-strong)] bg-secondary text-muted-foreground hover:border-[var(--brand-accent-border)] hover:bg-[var(--brand-accent-soft)] hover:text-[var(--stale-foreground)] focus-visible:border-[var(--brand-accent-border)] focus-visible:bg-[var(--brand-accent-soft)] focus-visible:text-[var(--stale-foreground)]',
          className,
        )}
      >
        <span
          aria-hidden="true"
          className="inline-flex items-center justify-center leading-none before:content-['?']"
        />
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={tooltipRef}
              id={tooltipId}
              role="tooltip"
              data-slot="help-tooltip-content"
              onMouseEnter={cancelClose}
              onMouseLeave={scheduleClose}
              style={{
                position: 'fixed',
                top: `${coords.top}px`,
                left: `${coords.left}px`,
              }}
              className="z-50 max-w-[260px] rounded-[2px] border border-[var(--border-strong)] bg-popover px-3 py-2 text-left font-sans text-xs font-normal leading-relaxed normal-case tracking-normal text-popover-foreground shadow-md"
            >
              {description}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
