export const stepsPerHour = 4
const minutesPerStep = 60 / stepsPerHour

// Quarter-hour boundaries measured from midnight, shared by all trial dates.
function quarterAt(hour: number, minute = 0) {
  return hour * stepsPerHour + minute / minutesPerStep
}

const unavailable = [
  { from: quarterAt(10, 45), to: quarterAt(11, 15) },
  { from: quarterAt(19, 30), to: quarterAt(20, 15) },
]

// The ruler includes every quarter hour. Only windows of the chosen length
// that fit around unavailable intervals can be confirmed.
function makePeriods(windowSteps: number) {
  let next = 0
  let nextOffset = 0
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
    return [{ title, firstHour, totalSteps, first, last, initial, starts, gaps, rulerOffset, windowSteps }]
  })
}

export type Period = ReturnType<typeof makePeriods>[number]
export type Cursor = { position: number; selection: number }

export function timeAt(step: number, firstHour: number) {
  const minutes = firstHour * 60 + step * minutesPerStep
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

function makeTimeline(hours: 1 | 2) {
  const windowSteps = hours * stepsPerHour
  const periods = makePeriods(windowSteps)
  const slots = periods.flatMap(period => period.starts.map(step => ({
    period,
    step,
    position: period.rulerOffset + step,
    start: timeAt(step, period.firstHour),
    end: timeAt(step + windowSteps, period.firstHour),
  })))
  const rulerEnd = slots[slots.length - 1].position

  function slotAt(selection: number) {
    return slots[selection]
  }

  function cursorAt(selection: number): Cursor {
    return { position: slotAt(selection).position, selection }
  }

  function cursorAtRuler(rawPosition: number, lastAvailable: number): Cursor {
    const position = Math.max(0, Math.min(rulerEnd, rawPosition))
    const tick = Math.round(position)
    const next = slots.findIndex(slot => slot.position >= tick)
    if (slots[next].position === tick) return { position, selection: next }

    // Keep the current side of a gap when both starts are equally close.
    const midpoint = (slots[next - 1].position + slots[next].position) / 2
    const before = position < midpoint || (position === midpoint && lastAvailable < next)
    return { position, selection: before ? next - 1 : next }
  }

  function advanceCursor(cursor: Cursor, delta: number): Cursor {
    return cursorAtRuler(cursor.position + delta, cursor.selection)
  }

  // Indexes change with duration, so match by start time within the same period.
  function nearestStart(current: ReturnType<typeof slotAt>) {
    const period = periods.find(p => p.firstHour === current.period.firstHour)!
    const nearest = period.starts.reduce((best, step) =>
      Math.abs(step - current.step) < Math.abs(best - current.step) ? step : best
    )
    return period.first + period.starts.indexOf(nearest)
  }

  return { hours, windowSteps, periods, rulerEnd, slotAt, cursorAt, cursorAtRuler, advanceCursor, nearestStart }
}

export const standard = makeTimeline(2)
export const hourly = makeTimeline(1)
export type Timeline = typeof standard
