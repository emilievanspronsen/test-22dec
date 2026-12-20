import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { DeliveryPlanner } from './DeliveryPlanner'
import type { PickerProps } from './DeliveryPlanner'
import { advanceCursor, cursorAt, cursorAtRuler, periods, rulerEnd, slotAt, stepsPerHour, timeAt, windowSteps } from './slots'
import type { Cursor, Period } from './slots'

const assetPathPrefix = '/assets'

const assets = {
  line: `${assetPathPrefix}/6dda41be21ddaf5e.svg`,
  dot: `${assetPathPrefix}/bed653bb65fe2466.svg`,
  unavailableDot: `${assetPathPrefix}/0df19ca39c131ff9.svg`,
  separator: `${assetPathPrefix}/e247141e685dfdd6.svg`,
  left: `${assetPathPrefix}/fcedbcad2aefc8f6.svg`,
  right: `${assetPathPrefix}/e429a0bedef7c2f3.svg`,
  expand: `${assetPathPrefix}/c3e6efd3fd0e6134.svg`,
}

function Mark({ kind, width, height }: { kind: keyof typeof assets; width: number; height: number }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    const fallback = { line: '│', dot: '·', unavailableDot: '·', separator: '–', left: '›', right: '›', expand: '›' }
    const color = kind === 'expand' || kind === 'unavailableDot' ? 'text-[#c9c6c3]' : 'text-[#5b534e]'
    return <span aria-hidden="true" className={`grid place-items-center leading-none ${color}`} style={{ width, height }}>{fallback[kind]}</span>
  }
  return <img alt="" draggable={false} className="block shrink-0" src={assets[kind]} width={width} height={height} onError={() => setFailed(true)} />
}

const scalePadding = 16

function TimeScale({ position, period }: { position: number; period: Period }) {
  const { firstHour, totalSteps, gaps } = period
  const tick = Math.round(position)
  const visibleGaps = gaps.filter(({ from, to }) => tick < to && tick + windowSteps > from)
  // Inset the outer edges of the marks, not their centers, so an hour label
  // gets the same breathing room as a quarter-hour tick.
  let width = 0
  const ticks = Array.from({ length: totalSteps + 1 }, (_, step) => {
    const label = step % stepsPerHour === 0 ? timeAt(step, firstHour) : null
    const size = label ? (label.length === 4 ? 35 : label === '11:00' ? 40 : 42) : step % 2 === 0 ? 3 : 1
    const left = width
    width += size
    const unavailable = gaps.some(({ from, to }) => step >= from && step < to)
    return { label, left, center: left + size / 2, right: width, unavailable }
  })
  function edgeAt(step: number, edge: 'left' | 'right') {
    const index = Math.floor(step)
    const start = ticks[index][edge]
    return start + (ticks[Math.ceil(step)][edge] - start) * (step - index)
  }
  const start = edgeAt(position, 'left') - scalePadding
  const end = edgeAt(position + windowSteps, 'right') + scalePadding
  const inset = (end - start) / windowSteps
  function tickPosition(step: number) {
    const offset = step - position
    const adjustment = ticks[step].center - start - offset * inset
    return `calc(${offset / windowSteps * 100}% + ${adjustment}px)`
  }
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* Only the fill breaks at unavailable times. The marks run continuously. */}
      {Array.from({ length: visibleGaps.length + 1 }, (_, index) => {
        const previous = visibleGaps[index - 1]
        const next = visibleGaps[index]
        if (next && next.from <= position || previous && previous.to >= position + windowSteps) return null
        return <span
          key={index}
          className="time-scale-fill"
          data-before-gap={!!next}
          data-after-gap={!!previous}
          style={{
            left: previous ? tickPosition(previous.to) : 0,
            right: next ? `calc(100% - ${tickPosition(next.from)})` : 0,
          }}
        />
      })}
      {ticks.map(({ label, unavailable }, step) => step < tick || step > tick + windowSteps ? null : (
        <span
          key={step}
          className="absolute inset-y-0 -ml-6 flex w-12 items-center justify-center"
          style={{ left: tickPosition(step) }}
        >
          {label ? (
            <span className={`block whitespace-nowrap [font-family:'Inter:Medium',sans-serif] text-[16px] font-medium leading-[17px] tracking-[-0.26px] ${unavailable ? 'text-[#c9c6c3] line-through decoration-from-font [text-decoration-skip-ink:none]' : 'text-[#333] opacity-80'}`}>
              {label}
            </span>
          ) : step % 2 === 0
            ? <Mark kind={unavailable ? 'unavailableDot' : 'dot'} width={3} height={3} />
            : <Mark kind="line" width={1} height={8} />}
        </span>
      ))}
    </div>
  )
}

function TimeBadge({ value, morning }: { value: string; morning: boolean }) {
  return (
    <span className={`w-[54px] rounded-full bg-[#333] py-[7px] text-center text-sm leading-[normal] font-medium tracking-[-0.18px] whitespace-nowrap text-white [font-family:'Inter:Medium',sans-serif] min-[360px]:text-base ${morning ? 'min-[360px]:w-[76px] min-[360px]:last:w-20 min-[360px]:leading-5' : 'min-[360px]:w-16 min-[400px]:w-[76px]'}`}>
      {morning ? value.padStart(5, '0') : value}
    </span>
  )
}

function Chevron({ direction, visible, onClick }: { direction: 'left' | 'right'; visible: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={direction === 'left' ? 'Früheres Zeitfenster' : 'Späteres Zeitfenster'}
      disabled={!visible}
      onClick={onClick}
      className={`grid h-12 w-[39px] shrink-0 cursor-pointer place-items-center rounded-xl select-none disabled:invisible ${direction === 'left' ? 'rotate-180' : ''}`}
    >
      <Mark kind={direction} width={24} height={24} />
    </button>
  )
}

function TimePicker({ value, onChange }: PickerProps) {
  const id = useId()
  const stack = useRef<HTMLDivElement>(null)
  const ruler = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; cursor: Cursor; stepWidth: number } | null>(null)
  const wheel = useRef<{ cursor: Cursor; timer: number } | null>(null)
  const animation = useRef<{ frame: number; target: Cursor } | null>(null)
  const [preview, setPreview] = useState<Cursor | null>(null)
  const [dragging, setDragging] = useState(false)
  const current = preview ?? cursorAt(value ?? 0)
  const { position: rulerPosition, selection } = current
  const active = value === null ? null : slotAt(selection).period
  const previous = useRef(value)

  useLayoutEffect(() => {
    ruler.current?.focus({ preventScroll: true })
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ruler.current?.closest('section')?.scrollIntoView({ block: 'nearest' })
    }
  }, [active])

  useEffect(() => {
    if (previous.current !== null && previous.current !== value && navigator.vibrate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigator.vibrate(7)
    }
    previous.current = value
  }, [value])

  const show = useCallback((cursor: Cursor) => {
    setPreview(cursor)
    onChange(cursor.selection)
  }, [onChange])

  const cancelMotion = useCallback(() => {
    if (animation.current) cancelAnimationFrame(animation.current.frame)
    animation.current = null
    window.clearTimeout(wheel.current?.timer)
    wheel.current = null
  }, [])

  useEffect(() => cancelMotion, [cancelMotion])

  // Animate the same cursor for the ruler, badges and confirmation, rather
  // than letting a CSS transition trail behind the selected time.
  const settle = useCallback((from: Cursor, target: Cursor) => {
    cancelMotion()
    const distance = target.position - from.position
    if (!distance || slotAt(from.selection).period !== slotAt(target.selection).period ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      show(target)
      return
    }
    const start = performance.now()
    function move(now: number) {
      const progress = Math.min(1, Math.max(0, (now - start) / 150))
      if (progress === 1) {
        animation.current = null
        show(target)
        return
      }
      const position = from.position + distance * (1 - (1 - progress) ** 2)
      show(cursorAtRuler(position, from.selection))
      animation.current = { frame: requestAnimationFrame(move), target }
    }
    animation.current = { frame: requestAnimationFrame(move), target }
  }, [cancelMotion, show])

  useEffect(() => {
    const element = stack.current
    if (!element || value === null) return
    const onWheel = (event: WheelEvent) => {
      const slider = ruler.current
      if (!slider || event.ctrlKey || drag.current) return
      // Keep momentum on the stack when the new ruler slides away from the pointer.
      if (!wheel.current && !slider.contains(event.target as Node)) return
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      const width = slider.clientWidth - 2 * scalePadding
      if (!delta || width <= 0) return
      event.preventDefault()
      const pixels = delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1)
      const cursor = advanceCursor(wheel.current?.cursor ?? { position: rulerPosition, selection }, pixels * windowSteps / width)
      cancelMotion()
      const timer = window.setTimeout(() => {
        settle(cursor, cursorAtRuler(Math.round(cursor.position), cursor.selection))
      }, 150)
      wheel.current = { cursor, timer }
      show(cursor)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [value, rulerPosition, selection, cancelMotion, settle, show])

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (value === null || !event.isPrimary || event.button !== 0 || drag.current) return
    const stepWidth = (event.currentTarget.getBoundingClientRect().width - 2 * scalePadding) / windowSteps
    if (stepWidth <= 0) return
    event.preventDefault()
    cancelMotion()
    drag.current = { id: event.pointerId, x: event.clientX, cursor: { position: rulerPosition, selection }, stepWidth }
    // The stack stays mounted and interactive while the originating card collapses.
    stack.current?.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current
    if (gesture?.id !== event.pointerId) return
    gesture.cursor = advanceCursor(gesture.cursor, (gesture.x - event.clientX) / gesture.stepWidth)
    gesture.x = event.clientX
    show(gesture.cursor)
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current
    if (gesture?.id !== event.pointerId) return
    if (event.type === 'pointerup') moveDrag(event)
    drag.current = null
    setDragging(false)
    settle(gesture.cursor, cursorAtRuler(Math.round(gesture.cursor.position), gesture.cursor.selection))
  }

  function select(cursor: Cursor) {
    if (drag.current) return
    cancelMotion()
    show(cursor)
  }

  function nudge(delta: number) {
    if (value === null || drag.current) return
    const base = animation.current?.target.position ?? rulerPosition
    const next = cursorAtRuler(Math.round(base) + delta, selection)
    settle(current, next)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!active || value === null) return
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
      case 'ArrowRight':
      case 'ArrowUp': {
        const delta = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 1
        nudge(delta)
        break
      }
      case 'Home':
        select(cursorAt(active.first))
        break
      case 'End':
        select(cursorAt(active.last))
        break
      default:
        return
    }
    event.preventDefault()
  }

  return <div
    ref={stack}
    className="space-y-3 px-4 pb-4 [overflow-anchor:none] motion-safe:animate-[planner-dissolve_140ms_ease-out] min-[360px]:px-6"
    onPointerMove={moveDrag}
    onPointerUp={endDrag}
    onPointerCancel={endDrag}
    onLostPointerCapture={endDrag}
  >
    {periods.map((period) => {
      const { title, first, last, gaps, rulerOffset, totalSteps } = period
      const open = active === period
      const { start, end, step } = slotAt(Math.max(first, Math.min(last, selection)))
      const position = open ? Math.max(0, Math.min(totalSteps - windowSteps, rulerPosition - rulerOffset)) : step
      const browsingGap = open && Math.round(position) !== step
      const morning = period === periods[0]
      const panelId = `${id}-${title}`
      const availabilityId = gaps.length ? `${panelId}-availability` : undefined
      return <section key={title} data-open={open} className="time-card rounded-[20px] border border-[#33333314] bg-white">
        <h3>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-disabled={open}
            tabIndex={open ? -1 : 0}
            onClick={() => { if (!open) select(cursorAt(period.initial)) }}
            className={`flex h-[62px] w-full items-center rounded-[20px] px-4 tracking-[-0.18px] min-[360px]:px-[23px] ${open ? "[font-family:'Inter:Semi_Bold',sans-serif] font-semibold" : "cursor-pointer [font-family:'Inter:Medium',sans-serif] font-medium hover:bg-[#fcfaf9]"}`}
          >
            {title}
            <span aria-hidden="true" className={`overflow-hidden transition-[width,opacity] ${open ? 'w-0 opacity-0' : 'w-6 opacity-100'}`}>
              <Mark kind="expand" width={24} height={24} />
            </span>
            <span aria-hidden="true" className={`ml-auto flex shrink-0 items-center transition-opacity duration-200 ${morning ? 'gap-[5px]' : 'gap-1'} ${open ? 'opacity-100' : 'opacity-0'}`}>
              <TimeBadge value={start} morning={morning} />
              <Mark kind="separator" width={7} height={2} />
              <TimeBadge value={end} morning={morning} />
            </span>
          </button>
        </h3>
        <div
          id={panelId}
          className="time-card-body"
          inert={!open}
          onTransitionEnd={(event) => {
            if (open && event.propertyName === 'grid-template-rows') {
              event.currentTarget.closest('section')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
            }
          }}
        >
          <div className="overflow-hidden">
            <div className="flex items-center pt-[14px] pb-[31px]">
              <Chevron direction="left" visible={rulerPosition > 0} onClick={() => nudge(-1)} />
              <div
                ref={open ? ruler : undefined}
                role="slider"
                tabIndex={open ? 0 : -1}
                aria-label={`${title}: Zeitfenster von zwei Stunden wählen`}
                aria-describedby={availabilityId}
                aria-valuemin={0}
                aria-valuemax={rulerEnd}
                aria-valuenow={Math.round(rulerPosition)}
                aria-valuetext={browsingGap
                  ? `${timeAt(Math.round(position), period.firstHour)} nicht verfügbar. Gewählt: ${start}–${end}`
                  : `${start}–${end}`}
                onKeyDown={onKeyDown}
                onPointerDown={beginDrag}
                className={`relative isolate h-12 min-w-0 flex-1 touch-pan-y overflow-hidden rounded-full select-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#333] ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
              >
                <TimeScale position={position} period={period} />
              </div>
              <Chevron direction="right" visible={rulerPosition < rulerEnd} onClick={() => nudge(1)} />
            </div>
            {availabilityId && <span id={availabilityId} className="sr-only">
              {gaps.map(({ from, to }) => `${timeAt(from, period.firstHour)}–${timeAt(to, period.firstHour)} nicht verfügbar`).join(', ')}
            </span>}
          </div>
        </div>
      </section>
    })}
  </div>
}

export default function App() {
  return <DeliveryPlanner Picker={TimePicker} />
}
