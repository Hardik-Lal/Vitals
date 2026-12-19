import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'

const W = 220

/**
 * Dropdown that grows out of its trigger. It flips above/left when space runs out,
 * and sets transform-origin to the corner touching the trigger so the scale-in
 * always appears to come from the button that opened it.
 *
 * items: [{ label, icon, onSelect, danger, hint }]
 */
export default function OriginAwareMenu({ trigger, items, label = 'Menu', width = W }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const btn = useRef(null)
  const menu = useRef(null)

  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const r = btn.current.getBoundingClientRect()
      const estH = items.length * 38 + 12
      const below = r.bottom + estH + 8 < window.innerHeight
      const alignRight = r.left + width > window.innerWidth - 8
      setPos({
        top: below ? r.bottom + 6 : r.top - estH - 6,
        left: alignRight ? r.right - width : r.left,
        origin: `${below ? 'top' : 'bottom'} ${alignRight ? 'right' : 'left'}`,
      })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, items.length, width])

  useEffect(() => {
    if (!open) return
    const onDown = e => {
      if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  useEffect(() => {
    if (open && pos) menu.current?.querySelector('[role=menuitem]')?.focus()
  }, [open, pos])

  function onKeyDown(e) {
    const els = [...menu.current.querySelectorAll('[role=menuitem]')]
    const i = els.indexOf(document.activeElement)
    if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus() }
    if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus() }
    if (e.key === 'Escape' || e.key === 'Tab') { setOpen(false); btn.current?.focus() }
  }

  return (
    <>
      {trigger({
        ref: btn,
        onClick: () => setOpen(o => !o),
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-label': label,
      })}
      {createPortal(
        <AnimatePresence>
          {open && pos && (
            <motion.div
              ref={menu}
              role="menu"
              aria-label={label}
              onKeyDown={onKeyDown}
              initial={{ opacity: 0, scale: 0.85, filter: 'blur(3px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 0.9, filter: 'blur(2px)', transition: { duration: 0.12 } }}
              transition={{ type: 'spring', stiffness: 500, damping: 32, filter: { duration: 0.15 }, opacity: { duration: 0.15 } }}
              style={{ position: 'fixed', top: pos.top, left: pos.left, width, transformOrigin: pos.origin, zIndex: 1000 }}
              className="rounded-xl border border-slate-200/80 bg-white/95 p-1.5 shadow-[0_12px_40px_-8px_rgba(15,23,42,0.25)] backdrop-blur"
            >
              {items.map((it, i) => (
                <motion.button
                  key={it.label}
                  role="menuitem"
                  type="button"
                  initial={{ opacity: 0, y: pos.origin.startsWith('top') ? -4 : 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.02 * i }}
                  onClick={() => { setOpen(false); it.onSelect?.() }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] outline-none transition-colors focus-visible:bg-slate-100 hover:bg-slate-100 ${it.danger ? 'text-rose-600' : 'text-slate-700'}`}
                >
                  {it.icon && <it.icon size={14} className="shrink-0 opacity-70" />}
                  <span className="flex-1">{it.label}</span>
                  {it.hint && <span className="text-[11px] text-slate-400">{it.hint}</span>}
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}
