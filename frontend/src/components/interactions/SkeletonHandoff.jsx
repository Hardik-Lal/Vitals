import { AnimatePresence, motion } from 'framer-motion'

export function Skeleton({ className = '', style }) {
  return <div aria-hidden className={`skeleton rounded-md ${className}`} style={style} />
}

/**
 * Skeleton → content handoff. Both layers share one grid cell so the content
 * takes over the skeleton's footprint without a layout jump: the skeleton
 * dissolves upward while the real content sharpens in from a soft blur.
 */
export function SkeletonHandoff({ loading, skeleton, children, className = '' }) {
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] ${className}`} aria-busy={loading}>
      <AnimatePresence initial={false}>
        {loading ? (
          <motion.div
            key="skeleton"
            style={{ gridArea: '1 / 1' }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.25 } }}
          >
            {skeleton}
          </motion.div>
        ) : (
          <motion.div
            key="content"
            style={{ gridArea: '1 / 1' }}
            initial={{ opacity: 0, filter: 'blur(6px)', y: 4 }}
            animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
