import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Search, X } from 'lucide-react'

/** Icon button that expands into a search field. Press "/" anywhere to open it. */
export default function SearchExpand({ value, onChange, placeholder = 'Search…', width = 260 }) {
  const [open, setOpen] = useState(Boolean(value))
  const input = useRef(null)

  useEffect(() => {
    const onKey = e => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        e.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => { if (open) input.current?.focus() }, [open])

  return (
    <motion.div
      initial={false}
      animate={{ width: open ? width : 36 }}
      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
      className={`relative flex h-9 items-center overflow-hidden rounded-full border transition-colors ${open ? 'border-teal-500/50 bg-white shadow-[0_0_0_3px_rgba(15,168,138,0.12)]' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
    >
      <button
        type="button"
        aria-label="Search"
        title="Search (press /)"
        onClick={() => setOpen(true)}
        className="grid h-9 w-9 shrink-0 place-items-center text-slate-500"
      >
        <Search size={15} />
      </button>
      <input
        ref={input}
        value={value}
        tabIndex={open ? 0 : -1}
        onChange={e => onChange(e.target.value)}
        onBlur={() => { if (!value) setOpen(false) }}
        onKeyDown={e => { if (e.key === 'Escape') { onChange(''); setOpen(false); e.currentTarget.blur() } }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent pr-2 focus-visible:outline-none text-[13px] text-slate-800 outline-none placeholder:text-slate-400"
      />
      <AnimatePresence>
        {open && value && (
          <motion.button
            type="button"
            aria-label="Clear search"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            onMouseDown={e => e.preventDefault()}
            onClick={() => { onChange(''); input.current?.focus() }}
            className="mr-2 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-200 text-slate-600"
          >
            <X size={11} />
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
