import { useRef } from 'react'
import { motion, useReducedMotion, useSpring } from 'framer-motion'

const MAX = 8 // degrees

/**
 * Card that tilts with the *velocity* of the pointer moving across it, like it is
 * being dragged through air, then settles back flat when the pointer stops.
 */
export default function VelocityTilt({ children, className = '', as = 'div', ...rest }) {
  const reduce = useReducedMotion()
  const rx = useSpring(0, { stiffness: 180, damping: 14 })
  const ry = useSpring(0, { stiffness: 180, damping: 14 })
  const last = useRef(null)
  const idle = useRef(null)

  function move(e) {
    if (reduce || e.pointerType === 'touch') return
    const now = performance.now()
    if (last.current) {
      const dt = Math.max(now - last.current.t, 8)
      const vx = (e.clientX - last.current.x) / dt // px per ms
      const vy = (e.clientY - last.current.y) / dt
      ry.set(Math.max(-MAX, Math.min(MAX, vx * 6)))
      rx.set(Math.max(-MAX, Math.min(MAX, -vy * 6)))
    }
    last.current = { x: e.clientX, y: e.clientY, t: now }
    clearTimeout(idle.current)
    idle.current = setTimeout(() => { rx.set(0); ry.set(0) }, 60)
  }

  function leave() {
    last.current = null
    rx.set(0); ry.set(0)
  }

  const Comp = motion[as]
  return (
    <div style={{ perspective: 800 }} className="h-full">
      <Comp
        onPointerMove={move}
        onPointerLeave={leave}
        style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
        whileHover={reduce ? undefined : { y: -2, boxShadow: '0 12px 28px -12px rgba(15,23,42,0.22)' }}
        className={`h-full rounded-2xl border border-slate-900/[0.07] bg-white ${className}`}
        {...rest}
      >
        {children}
      </Comp>
    </div>
  )
}
