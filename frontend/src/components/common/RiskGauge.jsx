import { useEffect } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'

const R = 80, CX = 100, CY = 96, STROKE = 14
// Angle runs from 180° (left, 0%) to 0° (right, 100%) across the top half.
const point = (v, r = R) => {
  const a = Math.PI * (1 - v)
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)]
}
const arc = (from, to, r = R) => {
  const [x1, y1] = point(from, r), [x2, y2] = point(to, r)
  return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`
}

const BANDS = [[0, 0.35, '#0fa88a'], [0.35, 0.65, '#d97706'], [0.65, 1, '#e11d48']]

/** Semicircular gauge: faint tier bands, a filled arc up to the value, and a marker that springs into place. */
export default function RiskGauge({ value = 0, color = '#0fa88a', width = 220, caption = 'risk' }) {
  const reduce = useReducedMotion()
  const v = useMotionValue(0)
  const label = useTransform(v, n => `${(n * 100).toFixed(1)}%`)
  const path = useTransform(v, n => arc(0, Math.max(n, 0.001)))
  const mx = useTransform(v, n => point(n)[0])
  const my = useTransform(v, n => point(n)[1])

  useEffect(() => {
    const c = animate(v, value, reduce ? { duration: 0 } : { type: 'spring', stiffness: 60, damping: 16 })
    return c.stop
  }, [value, reduce, v])

  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 1000) / 10}
      aria-label={`Estimated ${caption}`}
      className="relative"
      style={{ width }}
    >
      <svg viewBox="0 0 200 112" width={width}>
        {BANDS.map(([a, b, c]) => (
          <path key={a} d={arc(a + 0.004, b - 0.004)} stroke={c} strokeOpacity="0.14" strokeWidth={STROKE} fill="none" />
        ))}
        <motion.path d={path} stroke={color} strokeWidth={STROKE} strokeLinecap="round" fill="none" />
        {[0.35, 0.65].map(t => {
          const [x1, y1] = point(t, R + STROKE / 2 + 2), [x2, y2] = point(t, R + STROKE / 2 + 7)
          return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#94a3b8" strokeWidth="1.5" />
        })}
        <motion.circle cx={mx} cy={my} r="9" fill="white" stroke={color} strokeWidth="3.5"
          style={{ filter: 'drop-shadow(0 1px 2px rgba(15,23,42,0.25))' }} />
        <text x={CX - R} y={CY + 15} textAnchor="middle" fontSize="9" fill="#94a3b8">0%</text>
        <text x={CX + R} y={CY + 15} textAnchor="middle" fontSize="9" fill="#94a3b8">100%</text>
      </svg>
      <div className="pointer-events-none absolute inset-x-0 text-center" style={{ top: width * 0.25 }}>
        <motion.div className="font-mono font-semibold tracking-tight text-slate-900" style={{ fontSize: width * 0.14 }}>
          {label}
        </motion.div>
        <div className="text-[11px] uppercase tracking-[0.08em] text-slate-400">{caption}</div>
      </div>
    </div>
  )
}
