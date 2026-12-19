import { useRef, useState } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'

/**
 * Destructive action guarded by press-and-hold. Works with pointer and with
 * Space/Enter held down. Releasing early springs the fill back.
 */
export default function HoldToConfirm({ onConfirm, duration = 1.4, children, confirmedLabel = 'Done', icon: Icon, disabled }) {
  const fill = useMotionValue(0)
  const width = useTransform(fill, v => `${v * 100}%`)
  const textColor = useTransform(fill, [0, 0.5], ['#be123c', '#ffffff'])
  const anim = useRef(null)
  const [holding, setHolding] = useState(false)
  const [confirmed, setConfirmed] = useState(false)

  function start() {
    if (disabled || confirmed || anim.current) return
    setHolding(true)
    anim.current = animate(fill, 1, {
      duration: duration * (1 - fill.get()),
      ease: 'linear',
      onComplete: () => {
        anim.current = null
        setHolding(false)
        setConfirmed(true)
        navigator.vibrate?.(30)
        onConfirm?.()
        setTimeout(() => { setConfirmed(false); animate(fill, 0, { duration: 0.4 }) }, 1200)
      },
    })
  }

  function cancel() {
    if (!anim.current) return
    anim.current.stop()
    anim.current = null
    setHolding(false)
    animate(fill, 0, { type: 'spring', stiffness: 300, damping: 25 })
  }

  const onKey = down => e => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault()
    if (down && !e.repeat) start()
    if (!down) cancel()
  }

  return (
    <motion.button
      type="button"
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={onKey(true)}
      onKeyUp={onKey(false)}
      onContextMenu={e => e.preventDefault()}
      animate={{ scale: holding ? 0.97 : 1 }}
      aria-label={typeof children === 'string' ? `${children} (press and hold)` : undefined}
      className="relative select-none overflow-hidden rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
      style={{ touchAction: 'none' }}
    >
      <motion.span aria-hidden className="absolute inset-y-0 left-0 bg-rose-500" style={{ width }} />
      <span className="relative inline-flex items-center gap-1.5">
        <motion.span className="inline-flex items-center gap-1.5" style={{ color: textColor }}>
          {Icon && <Icon size={13} />}
          {confirmed ? confirmedLabel : holding ? 'Keep holding…' : children}
        </motion.span>
      </span>
    </motion.button>
  )
}
