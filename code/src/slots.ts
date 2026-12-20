export const stepsPerHour = 4
export const windowSteps = 2 * stepsPerHour
const minutesPerStep = 60 / stepsPerHour

// Quarter-hour boundaries measured from midnight, shared by all trial dates.
function quarterAt(hour: number, minute = 0) {
  return hour * stepsPerHour + minute / minutesPerStep
}

const unavailable = [
  { from: quarterAt(10, 45), to: quarterAt(11, 15) },
  { from: quarterAt(19, 30), to: quarterAt(20, 15) },
]

// The ruler includes every quarter hour. The selection indexes only the
// two-hour windows we can actually confirm.
function makeTimeline() {
  let next = 0
  let nextOffset = 0
  // Leave a full two-hour window on both sides of each unavailable interval.
  return [
    { title: 'Morgens', firstHour: 8, end: quarterAt(13, 15), initialStep: 7 },
    { title: 'Nachmittags', firstHour: 13, end: quarterAt(17), initialStep: 0 },
    { title: 'Abends', firstHour: 17, end: quarterAt(22, 15), initialStep: 0 },
  ].flatMap(({ title, firstHour, end, initialStep }) => {
    const offset = quarterAt(firstHour)
    const totalSteps = end - offset
    const gaps = unavailable
      .filter(({ from, to }) => from < end && to > offset)
      .map(({ from, to }) => ({ from: Math.max(0, from - offset), to: Math.min(totalSteps, to - offset) }))
    const starts = Array.from({ length: totalSteps - windowSteps + 1 }, (_, step) => step)
      .filter(step => !gaps.some(({ from, to }) => step < to && step + windowSteps > from))
    if (!starts.length) return []

    const first = next
    const last = first + starts.length - 1
    const rulerOffset = nextOffset
    nextOffset += totalSteps - windowSteps + 1
    next = last + 1
    const initial = first + Math.max(0, starts.filter(step => step <= initialStep).length - 1)
    return [{ title, firstHour, totalSteps, first, last, initial, starts, gaps, rulerOffset }]
  })
}

export const periods = makeTimeline()
export type Period = typeof periods[number]
export const lastPosition = periods[periods.length - 1].last

export function clampPosition(position: number) {
  return Math.max(0, Math.min(lastPosition, position))
}

export type Cursor = { position: number; selection: number }

const stops = periods.flatMap(({ starts, rulerOffset }) =>
  starts.map(step => rulerOffset + step)
)
export const rulerEnd = stops[lastPosition]

export function cursorAt(selection: number): Cursor {
  return { position: stops[selection], selection }
}

// The ruler stays continuous, but only available windows can be confirmed.
export function cursorAtRuler(rawPosition: number, lastAvailable: number): Cursor {
  const position = Math.max(0, Math.min(rulerEnd, rawPosition))
  const tick = Math.round(position)
  const next = stops.findIndex(stop => stop >= tick)
  if (stops[next] === tick) return { position, selection: next }

  // The two valid starts are equally far away when the gap is centered.
  // At that exact point keep the current side, including when snapping.
  const midpoint = (stops[next - 1] + stops[next]) / 2
  const before = position < midpoint || (position === midpoint && lastAvailable < next)
  return { position, selection: before ? next - 1 : next }
}

export function advanceCursor(cursor: Cursor, delta: number): Cursor {
  return cursorAtRuler(cursor.position + delta, cursor.selection)
}

export function timeAt(step: number, firstHour: number) {
  const minutes = firstHour * 60 + step * minutesPerStep
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

export function slotAt(position: number) {
  const index = Math.round(clampPosition(position))
  const period = periods.find(({ last }) => index <= last)!
  const step = period.starts[index - period.first]
  return {
    period,
    step,
    start: timeAt(step, period.firstHour),
    end: timeAt(step + windowSteps, period.firstHour),
  }
}
