export function calcGameTime(elapsedSeconds, watchStart, now = Date.now()) {
  return Math.round(elapsedSeconds + (watchStart !== null ? (now - watchStart) / 1000 : 0))
}
