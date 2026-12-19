import { useState } from 'react'
import { motion } from 'framer-motion'

const spring = { type: 'spring', stiffness: 600, damping: 32 }

/** Switch whose thumb squashes (stretches wide, flattens) while pressed and as it travels. */
export default function ToggleSquash({ checked, onChange, label, hint }) {
  const [pressed, setPressed] = useState(false)
  const release = () => setPressed(false)

  return (
    <label className="flex cursor-pointer select-none items-center justify-between gap-3">
      <span>
        <span className="block text-[13px] font-medium text-slate-800">{label}</span>
        {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
      </span>
      <motion.button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        onPointerDown={() => setPressed(true)}
        onPointerUp={release}
        onPointerLeave={release}
        animate={{ backgroundColor: checked ? '#0fa88a' : '#cbd5e1' }}
        transition={{ duration: 0.2 }}
        className="relative h-6 w-11 shrink-0 rounded-full p-0.5"
      >
        <motion.span
          className="block h-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)]"
          initial={false}
          animate={{
            width: pressed ? 26 : 20,
            height: pressed ? 17 : 20,
            marginTop: pressed ? 1.5 : 0,
            x: checked ? (pressed ? 14 : 20) : 0,
          }}
          transition={spring}
        />
      </motion.button>
    </label>
  )
}
