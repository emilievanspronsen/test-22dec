export const stepsPerHour = 4
export const windowSteps = 2 * stepsPerHour

// Only valid two-hour windows occupy a stop on the shared ruler. Adjacent
// stops can therefore belong to different cards, even across a delivery gap.
function makeTimeline() {
  let next = 0
  return [
    { title: 'Morgens', firstHour: 8, lastHour: 13, initialStep: 7 },
    { title: 'Nachmittags', firstHour: 13, lastHour: 17, initialStep: 0 },
    { title: 'Abend', firstHour: 18, lastHour: 22, initialStep: 0 },
  ].map(({ title, firstHour, lastHour, initialStep }) => {
    const totalSteps = (lastHour - firstHour) * stepsPerHour
    const first = next
    const last = first + totalSteps - windowSteps
    next = last + 1
    return { title, firstHour, totalSteps, first, last, initial: first + initialStep }
  })
}

export const periods = makeTimeline()
export const lastPosition = periods[periods.length - 1].last

export function clampPosition(position: number) {
  return Math.max(0, Math.min(lastPosition, position))
}

export function timeAt(step: number, firstHour: number) {
  const minutes = firstHour * 60 + step * 15
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

export function slotAt(position: number) {
  const index = Math.round(clampPosition(position))
  const period = periods.find(({ last }) => index <= last)!
  const step = index - period.first
  return {
    period,
    start: timeAt(step, period.firstHour),
    end: timeAt(step + windowSteps, period.firstHour),
  }
}
