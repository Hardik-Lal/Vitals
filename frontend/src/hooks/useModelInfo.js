import { useEffect, useState } from 'react'
import { getModelInfo } from '../services/backendApi'

export function useModelInfo() {
  const [state, setState] = useState({ meta: null, error: null })
  useEffect(() => {
    let alive = true
    getModelInfo().then(meta => alive && setState({ meta, error: null }))
      .catch(error => alive && setState({ meta: null, error: error.message }))
    return () => { alive = false }
  }, [])
  return state
}
