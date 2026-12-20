import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { DeliveryPlanner } from './DeliveryPlanner'
import type { PickerProps } from './DeliveryPlanner'

const stepsPerHour = 4
const windowSteps = 2 * stepsPerHour
const assetPathPrefix = '/assets'

const assets = {
  line: `${assetPathPrefix}/6dda41be21ddaf5e.svg`,
  dot: `${assetPathPrefix}/bed653bb65fe2466.svg`,
  separator: `${assetPathPrefix}/e247141e685dfdd6.svg`,
  left: `${assetPathPrefix}/fcedbcad2aefc8f6.svg`,
  right: `${assetPathPrefix}/e429a0bedef7c2f3.svg`,
}

function timeAt(step: number, firstHour: number) {
  const minutes = firstHour * 60 + step * 15
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

function clamp(step: number, lastStart: number) {
  return Math.max(0, Math.min(lastStart, step))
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

function TimeBadge({ value, endpoint }: { value: string; endpoint: 'start' | 'end' }) {
  const width = endpoint === 'start' ? 'w-[66px] min-[340px]:w-[76px]' : 'w-[68px] min-[340px]:w-[80px]'
  return (
    <span className={`${width} rounded-full bg-[#333] px-1 py-[7px] text-center whitespace-nowrap text-white [font-family:'Inter:Medium',sans-serif] text-[16px] leading-[normal] font-medium tracking-[-0.18px]`}>
      {value}
    </span>
  )
}

function Chevron({ direction, visible }: { direction: 'left' | 'right'; visible: boolean }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none size-6 shrink-0 select-none ${visible ? '' : 'invisible'} ${direction === 'left' ? 'rotate-180' : ''}`}>
      <Mark kind={direction} width={24} height={24} />
    </span>
  )
}

function TimePicker({ title, firstHour, lastHour, initialStep, onChange }: PickerProps) {
  const totalSteps = (lastHour - firstHour) * stepsPerHour
  const lastStart = totalSteps - windowSteps
  const [position, setPosition] = useState(initialStep)
  const [dragging, setDragging] = useState(false)
  const [wheeling, setWheeling] = useState(false)
  const wheelTimer = useRef<number | undefined>(undefined)
  const previousStep = useRef(initialStep)
  const titleId = useId()
  const ruler = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; start: number; stepWidth: number } | null>(null)
  const selectedStep = Math.round(position)
  const start = timeAt(selectedStep, firstHour)
  const end = timeAt(selectedStep + windowSteps, firstHour)

  useEffect(() => {
    if (previousStep.current === selectedStep) return
    previousStep.current = selectedStep
    onChange(selectedStep)
    if (navigator.vibrate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigator.vibrate(7)
    }
  }, [onChange, selectedStep])

  useEffect(() => {
    const element = ruler.current
    if (!element) return
    const onWheel = (event: WheelEvent) => {
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.shiftKey ? event.deltaY : 0
      if (event.ctrlKey || !delta || drag.current) return
      event.preventDefault()
      const width = element.clientWidth
      if (!width) return
      const pixels = delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1)
      setWheeling(true)
      setPosition((current) => clamp(current + pixels * windowSteps / width, lastStart))
      window.clearTimeout(wheelTimer.current)
      wheelTimer.current = window.setTimeout(() => {
        setWheeling(false)
        setPosition(Math.round)
      }, 80)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      element.removeEventListener('wheel', onWheel)
      window.clearTimeout(wheelTimer.current)
    }
  }, [lastStart])

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return
    const stepWidth = event.currentTarget.getBoundingClientRect().width / windowSteps
    if (!stepWidth) return
    // Dragging is not keyboard focus; keep the focus ring for keyboard navigation.
    event.preventDefault()
    window.clearTimeout(wheelTimer.current)
    setWheeling(false)
    drag.current = { id: event.pointerId, x: event.clientX, start: position, stepWidth }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current
    if (active?.id !== event.pointerId) return
    setPosition(clamp(active.start + (active.x - event.clientX) / active.stepWidth, lastStart))
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current
    if (active?.id !== event.pointerId) return
    drag.current = null
    setDragging(false)
    if (event.type === 'pointerup') {
      setPosition(Math.round(clamp(active.start + (active.x - event.clientX) / active.stepWidth, lastStart)))
    } else {
      setPosition(Math.round)
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
      case 'ArrowRight':
      case 'ArrowUp': {
        const delta = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 1
        setPosition((current) => clamp(Math.round(current) + delta, lastStart))
        break
      }
      case 'Home':
        setPosition(0)
        break
      case 'End':
        setPosition(lastStart)
        break
      default:
        return
    }
    event.preventDefault()
  }

  return (
      <section aria-labelledby={titleId} className="flex w-full flex-col gap-8 rounded-[20px] border border-[#33333314] bg-white pt-5 pb-8 shadow-[0_4px_16px_#33333314]">
        <header className="flex h-[25px] items-center justify-between gap-3 px-4 [font-family:'Inter:Semi_Bold',sans-serif] text-[16px] font-semibold tracking-[-0.18px] min-[340px]:px-6">
          <h3 id={titleId}>{title}</h3>
          <div className="flex shrink-0 items-center gap-[5px]">
            <TimeBadge value={start} endpoint="start" />
            <Mark kind="separator" width={7} height={2} />
            <TimeBadge value={end} endpoint="end" />
          </div>
        </header>
        <div className="flex items-center gap-2 px-[7px]">
          <Chevron direction="left" visible={selectedStep > 0} />
          <div
            ref={ruler}
            role="slider"
            tabIndex={0}
            aria-label={`${title}: Zeitfenster von zwei Stunden wählen`}
            aria-valuemin={0}
            aria-valuemax={lastStart}
            aria-valuenow={selectedStep}
            aria-valuetext={`${start}–${end}`}
            onKeyDown={onKeyDown}
            onPointerDown={beginDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            className={`relative isolate h-12 min-w-0 flex-1 touch-pan-y overflow-hidden rounded-full bg-[#f8f5f2]/80 select-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#333] ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          >
            <TimeScale position={position} firstHour={firstHour} totalSteps={totalSteps} moving={dragging || wheeling} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_4px_4px_#f8f5f2,inset_0_2px_8px_#00000012]" />
          </div>
          <Chevron direction="right" visible={selectedStep < lastStart} />
        </div>
      </section>
  )
}

export default function App() {
  return <DeliveryPlanner Picker={TimePicker} />
}
