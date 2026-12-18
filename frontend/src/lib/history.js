import { useSyncExternalStore } from 'react'

const KEY = 'vitals_history'
const MAX = 100
const EVENT = 'vitals-history-change'
let cache = null

function read() {
  if (cache) return cache
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]')
    cache = Array.isArray(parsed) ? parsed.filter(h => h?.input && typeof h?.result?.probability === 'number') : []
  } catch {
    cache = []
  }
  return cache
}

function write(list) {
  cache = list.slice(-MAX)
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* storage full or disabled */ }
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(cb) {
  const onStorage = e => { if (e.key === KEY) { cache = null; cb() } }
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', onStorage)
  }
}

export const useHistory = () => useSyncExternalStore(subscribe, read)
export const latestEntry = () => read().at(-1) ?? null

export function addEntry(input, result) {
  const { probability, risk_level, classification, risk_color, factors, tier_observed_rate } = result
  const entry = {
    id: Date.now(),
    timestamp: new Date().toISOString(),
    input,
    result: { probability, risk_level, classification, risk_color, factors, tier_observed_rate },
  }
  write([...read(), entry])
  return entry
}

export const deleteEntry = id => write(read().filter(h => h.id !== id))
export const clearHistory = () => write([])
