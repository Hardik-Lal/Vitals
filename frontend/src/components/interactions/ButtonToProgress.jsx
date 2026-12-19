import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { Check, X } from 'lucide-react'

/**
 * Button → progress bar. While `onClick` (async) runs, the button's fill becomes a
 * progress bar that eases toward 90%; on success it completes and shows a check.
 */
export default function ButtonToProgress({ onClick, children, loadingLabel = 'Analyzing…', doneLabel = 'Done', className = '', ...rest }) {
  const [state, setState] = useState('idle') // idle | loading | done | error
  const progress = useMotionValue(0)
  const width = useTransform(progress, v => `${v * 100}%`)
  const anim = useRef(null)
  const timer = useRef(null)

  useEffect(() => () => { anim.current?.stop(); clearTimeout(timer.current) }, [])

  async function run(e) {
    if (state === 'loading') return
    clearTimeout(timer.current)
    setState('loading')
    progress.set(0)
    anim.current = animate(progress, 0.9, { duration: 2.2, ease: [0.1, 0.7, 0.3, 1] })
    let ok = true
    try {
      ok = (await onClick?.(e)) !== false
    } catch {
      ok = false
    }
    anim.current?.stop()
    await animate(progress, 1, { duration: 0.25, ease: 'easeOut' })
    setState(ok ? 'done' : 'error')
    timer.current = setTimeout(() => {
      setState('idle')
      animate(progress, 0, { duration: 0.3 })
    }, ok ? 1400 : 1800)
  }

  const bg = state === 'error' ? '#e11d48' : '#0fa88a'
  const label = { idle: children, loading: loadingLabel, done: doneLabel, error: 'Try again' }[state]

  return (
    <motion.button
      type="button"
      onClick={run}
      aria-busy={state === 'loading'}
      whileTap={state === 'idle' ? { scale: 0.98 } : undefined}
      className={`relative overflow-hidden rounded-xl font-semibold text-white ${className}`}
      style={{ background: state === 'idle' ? 'linear-gradient(135deg,#0fa88a,#0b8a72)' : '#0b3b33' }}
      {...rest}
    >
      <motion.span aria-hidden className="absolute inset-y-0 left-0" style={{ width, background: bg }} />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={state}
          className="relative inline-flex items-center justify-center gap-2"
          initial={{ y: 14, opacity: 0, filter: 'blur(4px)' }}
          animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
          exit={{ y: -14, opacity: 0, filter: 'blur(4px)' }}
          transition={{ type: 'spring', stiffness: 400, damping: 30, filter: { duration: 0.2 }, opacity: { duration: 0.2 } }}
        >
          {state === 'done' && <Check size={16} strokeWidth={3} />}
          {state === 'error' && <X size={16} strokeWidth={3} />}
          {label}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  )
}

