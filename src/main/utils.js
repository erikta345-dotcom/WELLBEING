export function sanitizeName(name) {
  return (name ?? '').replace(/[^\w\s-]/g, '').replace(/\s+/g, '_').trim().slice(0, 80) || 'video'
}

export function localNow() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString().replace('T', ' ').slice(0, 19)
}

export function buildParticipantPayload({ customerId, centroId, videoId, subusuarioId, gameTime, setId }) {
  return {
    customer_id:   customerId,
    centro_id:     centroId,
    video_id:      videoId,
    subusuario_id: subusuarioId ?? 0,
    gameTime:      Math.round(gameTime),
    set_id:        setId,
  }
}

export function buildSessionPayload({ customerId, centroId, subusuarioId, deviceId, startedAt }) {
  return {
    customer_id:   customerId,
    centro_id:     centroId,
    subusuario_id: subusuarioId ?? 0,
    serial:        deviceId,
    started_at:    startedAt,
  }
}

export async function sendParticipantStats(fetchFn, params) {
  return fetchFn('/api/v2/participants/record', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(buildParticipantPayload(params)),
  })
}

export async function sendSessionStats(fetchFn, params) {
  return fetchFn('/api/v2/sessions/record', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(buildSessionPayload(params)),
  })
}
