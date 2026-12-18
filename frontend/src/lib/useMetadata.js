import { useEffect, useState } from 'react'
import { getMetadata } from './api'

export function useMetadata() {
  const [state, setState] = useState({ meta: null, error: null })
  useEffect(() => {
    let alive = true
    getMetadata().then(meta => alive && setState({ meta, error: null }))
      .catch(error => alive && setState({ meta: null, error: error.message }))
    return () => { alive = false }
  }, [])
  return state
}
