import { useLayoutEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

const glide = { type: 'spring', stiffness: 500, damping: 36 }

/**
 * Segmented control: one indicator pill glides (and stretches) to the tapped option,
 * and each tap gives a small press. Behaves as a radiogroup with arrow-key support.
 * options: [[value, label], ...]
 */
export default function TapPillGlide({ options, value, onChange, label, size = 'md', full = false }) {
  const refs = useRef([])
  const wrap = useRef(null)
  const [box, setBox] = useState(null)
  const idx = options.findIndex(([v]) => v === value)

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[idx]
      setBox(el ? { x: el.offsetLeft, w: el.offsetWidth, h: el.offsetHeight, y: el.offsetTop } : null)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(wrap.current)
    return () => ro.disconnect()
  }, [idx, options.length])

  function onKeyDown(e) {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!dir) return
    e.preventDefault()
    const next = (Math.max(idx, 0) + dir + options.length) % options.length
    onChange(options[next][0])
    refs.current[next]?.focus()
  }

  const pad = size === 'sm' ? 'px-2.5 py-1 text-[12px]' : 'px-3 py-1.5 text-[13px]'

  return (
    <div
      ref={wrap}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={`relative ${full ? 'flex w-full' : 'inline-flex'} gap-0.5 rounded-xl bg-slate-100 p-1`}
    >
      {box && (
        <motion.span
          aria-hidden
          className="absolute left-0 top-0 rounded-lg bg-white shadow-[0_1px_3px_rgba(15,23,42,0.12),0_1px_1px_rgba(15,23,42,0.06)]"
          initial={false}
          animate={{ x: box.x, y: box.y, width: box.w, height: box.h }}
          transition={glide}
        />
      )}
      {options.map(([v, text], i) => {
        const active = v === value
        return (
          <motion.button
            key={String(v)}
            ref={el => (refs.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active || (idx < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange(v)}
            whileTap={{ scale: 0.94 }}
            className={`relative ${full ? 'flex-1' : ''} whitespace-nowrap rounded-lg font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-teal-500/40 ${pad} ${active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {text}
          </motion.button>
        )
      })}
    </div>
  )
}
