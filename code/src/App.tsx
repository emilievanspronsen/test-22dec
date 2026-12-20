import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { DeliveryPlanner } from './DeliveryPlanner'
import type { PickerProps } from './DeliveryPlanner'
import { clampPosition, lastPosition, periods, slotAt, stepsPerHour, timeAt, windowSteps } from './slots'

const assetPathPrefix = '/assets'

const assets = {
  line: `${assetPathPrefix}/6dda41be21ddaf5e.svg`,
  dot: `${assetPathPrefix}/bed653bb65fe2466.svg`,
  separator: `${assetPathPrefix}/e247141e685dfdd6.svg`,
  left: `${assetPathPrefix}/fcedbcad2aefc8f6.svg`,
  right: `${assetPathPrefix}/e429a0bedef7c2f3.svg`,
}

function Mark({ kind, width, height }: { kind: keyof typeof assets; width: number; height: number }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    const fallback = { line: '│', dot: '·', separator: '–', left: '›', right: '›' }
    const color = kind === 'left' || kind === 'right' ? 'text-[#c9c6c3]' : 'text-[#5b534e]'
    return <span aria-hidden="true" className={`grid place-items-center leading-none ${color}`} style={{ width, height }}>{fallback[kind]}</span>
  }
  return <img alt="" draggable={false} className="block shrink-0" src={assets[kind]} width={width} height={height} onError={() => setFailed(true)} />
}

function TimeScale({ position, firstHour, totalSteps, moving }: { position: number; firstHour: number; totalSteps: number; moving: boolean }) {
  const ticks = Array.from({ length: totalSteps + 1 }, (_, index) => index)
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-y-0 left-0 will-change-transform ${moving ? '' : 'motion-safe:transition-transform motion-safe:duration-100 ease-out'}`}
      style={{
        width: `${(totalSteps / windowSteps) * 100}%`,
        transform: `translate3d(${(-position / totalSteps) * 100}%,0,0)`,
      }}
    >
      {ticks.map((step) => (
        <span
          key={step}
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${(step / totalSteps) * 100}%` }}
        >
          {step % stepsPerHour === 0 ? (
            <span className="block whitespace-nowrap [font-family:'Inter:Medium',sans-serif] text-[16px] font-medium leading-[17px] tracking-[-0.26px] text-[#5b534e]">
              {timeAt(step, firstHour)}
            </span>
          ) : step % 2 === 0 ? <Mark kind="dot" width={3} height={3} /> : <Mark kind="line" width={1} height={8} />}
        </span>
      ))}
    </div>
  )
}

function TimeBadge({ value }: { value: string }) {
  return (
    <span className="w-[54px] rounded-full bg-[#333] py-[7px] text-center text-sm leading-[normal] font-medium tracking-[-0.18px] whitespace-nowrap text-white [font-family:'Inter:Medium',sans-serif] min-[360px]:w-16 min-[360px]:text-base min-[400px]:w-[76px]">
      {value}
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
  const drag = useRef<{ id: number; x: number; position: number; stepWidth: number } | null>(null)
  const wheel = useRef<{ position: number; timer: number } | null>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const active = value === null ? null : slotAt(value).period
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

  function finishWheel() {
    window.clearTimeout(wheel.current?.timer)
    wheel.current = null
    setPreview(null)
  }

  useEffect(() => () => window.clearTimeout(wheel.current?.timer), [])

  useEffect(() => {
    const element = stack.current
    if (!element || value === null) return
    const onWheel = (event: WheelEvent) => {
      const slider = ruler.current
      if (!slider || event.ctrlKey || drag.current) return
      // Keep momentum on the stack when the new ruler slides away from the pointer.
      if (!wheel.current && !slider.contains(event.target as Node)) return
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      const width = slider.clientWidth
      if (!delta || !width) return
      event.preventDefault()
      const pixels = delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1)
      const next = clampPosition((wheel.current?.position ?? value) + pixels * windowSteps / width)
      window.clearTimeout(wheel.current?.timer)
      wheel.current = { position: next, timer: window.setTimeout(finishWheel, 150) }
      setPreview(next)
      onChange(Math.round(next))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [value, onChange])

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (value === null || !event.isPrimary || event.button !== 0 || drag.current) return
    const stepWidth = event.currentTarget.getBoundingClientRect().width / windowSteps
    if (!stepWidth) return
    event.preventDefault()
    drag.current = { id: event.pointerId, x: event.clientX, position: preview ?? value, stepWidth }
    finishWheel()
    // The stack stays mounted and interactive while the originating card collapses.
    stack.current?.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current
    if (gesture?.id !== event.pointerId) return
    gesture.position = clampPosition(gesture.position + (gesture.x - event.clientX) / gesture.stepWidth)
    gesture.x = event.clientX
    setPreview(gesture.position)
    onChange(Math.round(gesture.position))
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return
    if (event.type === 'pointerup') moveDrag(event)
    drag.current = null
    setDragging(false)
    setPreview(null)
  }

  function select(position: number) {
    if (drag.current) return
    finishWheel()
    onChange(clampPosition(position))
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!active || value === null) return
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
      case 'ArrowRight':
      case 'ArrowUp': {
        const delta = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 1
        select(value + delta)
        break
      }
      case 'Home':
        select(active.first)
        break
      case 'End':
        select(active.last)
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
      const { title, first, last, firstHour, totalSteps } = period
      const open = active === period
      const position = Math.max(first, Math.min(last, preview ?? value ?? first))
      const { start, end } = slotAt(position)
      const panelId = `${id}-${title}`
      return <section key={title} data-open={open} className="time-card rounded-[20px] border border-[#33333314] bg-white">
        <h3>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-disabled={open}
            tabIndex={open ? -1 : 0}
            onClick={() => { if (!open) select(period.initial) }}
            className={`flex h-[62px] w-full items-center rounded-[20px] px-4 tracking-[-0.18px] min-[400px]:px-[23px] ${open ? "[font-family:'Inter:Semi_Bold',sans-serif] font-semibold" : "cursor-pointer [font-family:'Inter:Medium',sans-serif] font-medium hover:bg-[#fcfaf9]"}`}
          >
            {title}
            <span aria-hidden="true" className={`overflow-hidden transition-[width,opacity] ${open ? 'w-0 opacity-0' : 'w-6 opacity-100'}`}>
              <Mark kind="right" width={24} height={24} />
            </span>
            <span aria-hidden="true" className={`ml-auto flex shrink-0 items-center gap-1 transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0'}`}>
              <TimeBadge value={start} />
              <Mark kind="separator" width={7} height={2} />
              <TimeBadge value={end} />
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
            <div className="flex items-center pt-4 pb-8">
              <Chevron direction="left" visible={position > 0} onClick={() => select(Math.round(position) - 1)} />
              <div
                ref={open ? ruler : undefined}
                role="slider"
                tabIndex={open ? 0 : -1}
                aria-label={`${title}: Zeitfenster von zwei Stunden wählen`}
                aria-valuemin={0}
                aria-valuemax={lastPosition}
                aria-valuenow={Math.round(position)}
                aria-valuetext={`${start}–${end}`}
                onKeyDown={onKeyDown}
                onPointerDown={beginDrag}
                className={`relative isolate h-12 min-w-0 flex-1 touch-pan-y overflow-hidden rounded-full bg-[#f8f5f2]/80 select-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#333] ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
              >
                <TimeScale position={position - first} firstHour={firstHour} totalSteps={totalSteps} moving={dragging || preview !== null} />
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_4px_4px_#f8f5f2,inset_0_2px_8px_#00000012]" />
              </div>
              <Chevron direction="right" visible={position < lastPosition} onClick={() => select(Math.round(position) + 1)} />
            </div>
          </div>
        </div>
      </section>
    })}
  </div>
}

export default function App() {
  return <DeliveryPlanner Picker={TimePicker} />
}
