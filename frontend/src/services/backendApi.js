const BASE = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:5001').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, fields = null, transient = false) {
    super(message)
    this.fields = fields
    this.transient = transient
  }
}

const IS_LOCAL = /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE)
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function request(path, options) {
  let res
  try {
    res = await fetch(`${BASE}${path}`, options)
  } catch {
    throw new ApiError(`Can't reach the backend at ${BASE}. Is it running?`, null, true)
  }
  const body = await res.json().catch(() => ({}))
  // 502/503/504 come from the host while a sleeping free-tier server boots.
  if (!res.ok) throw new ApiError(body.error || `Request failed (${res.status})`, body.fields, res.status >= 502)
  return body
}

/**
 * Free hosting (Render) puts the API to sleep after inactivity; the first request can take
 * ~30–60 s while it wakes. Retry transient failures for up to ~75 s, telling the caller.
 */
async function withWake(fn, onWaking) {
  const delays = IS_LOCAL ? [800] : [2000, 3000, 5000, 8000, 12000, 15000, 15000, 15000]
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (e) {
      if (!e.transient || i >= delays.length) throw e
      onWaking?.(i + 1)
      await sleep(delays[i])
    }
  }
}

export async function predictRisk(payload, { onWaking } = {}) {
  const result = await withWake(() => request('/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }), onWaking)
  return result
}

let modelInfoPromise = null
export function getModelInfo() {
  modelInfoPromise ??= withWake(() => request('/metadata')).catch(err => {
    modelInfoPromise = null
    throw err
  })
  return modelInfoPromise
}

export async function checkHealth() {
  try {
    await request('/health')
    return true
  } catch {
    return false
  }
}
