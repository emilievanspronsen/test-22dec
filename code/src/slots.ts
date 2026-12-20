export const stepsPerHour = 4
export const windowSteps = 2 * stepsPerHour

// Quarter-hour boundaries measured from midnight, shared by all trial dates.
const unavailable = [{ from: 10 * stepsPerHour + 1, to: 11 * stepsPerHour }]

// The ruler includes every quarter hour. The selection indexes only the
// two-hour windows we can actually confirm.
function makeTimeline() {
  let next = 0
  let nextOffset = 0
  return [
    { title: 'Morgens', firstHour: 8, lastHour: 13, initialStep: 7 },
    { title: 'Nachmittags', firstHour: 13, lastHour: 17, initialStep: 0 },
    { title: 'Abend', firstHour: 18, lastHour: 22, initialStep: 0 },
  ].flatMap(({ title, firstHour, lastHour, initialStep }) => {
    const totalSteps = (lastHour - firstHour) * stepsPerHour
    const offset = firstHour * stepsPerHour
    const gaps = unavailable
      .filter(({ from, to }) => from < offset + totalSteps && to > offset)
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

export type Cursor = { position: number; selection: number; stopDirection?: number }

const stops = periods.flatMap(({ starts, rulerOffset }) =>
  starts.map(step => rulerOffset + step)
)
export const rulerEnd = stops[lastPosition]

export function cursorAt(selection: number): Cursor {
  return { position: stops[selection], selection }
}

// A visible quarter-hour determines both badges. Only a window overlapping
// an unavailable interval needs to remember the previous selection.
export function cursorAtRuler(position: number, lastAvailable: number): Cursor {
  const selection = stops.indexOf(Math.round(position))
  return { position, selection: selection === -1 ? lastAvailable : selection }
}

export function advanceCursor(cursor: Cursor, delta: number): Cursor {
  const direction = Math.sign(delta)
  if (!direction || cursor.stopDirection === direction) return cursor
  const position = Math.max(0, Math.min(rulerEnd, cursor.position + delta))
  const tick = Math.round(position)
  let selection = cursor.selection

  // Hold the last valid badges through the gap, even if the user pauses or
  // reverses inside it. Don't let momentum skip the first slot on the far side.
  while (true) {
    const next = selection + direction
    if (next < 0 || next > lastPosition || (stops[next] - tick) * direction > 0) break
    if (Math.abs(stops[next] - stops[selection]) > 1) {
      return { ...cursorAt(next), stopDirection: direction }
    }
    selection = next
  }
  return cursorAtRuler(position, selection)
}

export function timeAt(step: number, firstHour: number) {
  const minutes = firstHour * 60 + step * 15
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
