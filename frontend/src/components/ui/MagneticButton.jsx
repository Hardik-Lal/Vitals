import { useRef } from 'react'
import { motion, useReducedMotion, useSpring } from 'framer-motion'

/** CTA that leans toward the pointer when it comes near; the label follows a little further. */
export default function MagneticButton({ children, onClick, strength = 0.35, radius = 70, className = '' }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const cfg = { stiffness: 220, damping: 16, mass: 0.6 }
  const x = useSpring(0, cfg), y = useSpring(0, cfg)
  const lx = useSpring(0, cfg), ly = useSpring(0, cfg)

  function move(e) {
    if (reduce || e.pointerType === 'touch') return
    const r = ref.current.getBoundingClientRect()
    const dx = e.clientX - (r.left + r.width / 2)
    const dy = e.clientY - (r.top + r.height / 2)
    x.set(dx * strength); y.set(dy * strength)
    lx.set(dx * strength * 0.4); ly.set(dy * strength * 0.4)
  }
  function reset() { x.set(0); y.set(0); lx.set(0); ly.set(0) }

  return (
    // The padded wrapper is the magnetic field: the pull starts before the pointer touches the button.
    <div onPointerMove={move} onPointerLeave={reset} style={{ padding: radius / 2, margin: -radius / 2 }}>
      <motion.button
        ref={ref}
        type="button"
        onClick={onClick}
        style={{ x, y }}
        whileTap={{ scale: 0.95 }}
        className={`rounded-full bg-slate-900 px-5 py-2.5 text-[13px] font-semibold text-white shadow-[0_8px_24px_-6px_rgba(15,23,42,0.5)] ${className}`}
      >
        <motion.span style={{ x: lx, y: ly }} className="inline-flex items-center gap-2">
          {children}
        </motion.span>
      </motion.button>
    </div>
  )
}
