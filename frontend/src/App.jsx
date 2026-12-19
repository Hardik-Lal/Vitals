import { Suspense, lazy, useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import Sidebar, { NAV } from './components/layout/Sidebar'
import Topbar from './components/layout/Topbar'
import { Skeleton } from './components/interactions/SkeletonHandoff'
import { latestEntry, useHistory } from './services/historyStorage'

// Each page is its own chunk; Chart.js only loads with the pages that draw charts.
const PAGES = {
  dashboard: lazy(() => import('./pages/DashboardPage')),
  predict: lazy(() => import('./pages/RiskPredictPage')),
  trends: lazy(() => import('./pages/TrendsPage')),
  model: lazy(() => import('./pages/ModelMetricsPage')),
  history: lazy(() => import('./pages/HistoryPage')),
  reports: lazy(() => import('./pages/ReportsPage')),
}
const IDS = NAV.flatMap(s => s.items).map(i => i.id)
const fromHash = () => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return IDS.includes(id) ? id : 'dashboard'
}

function PageSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <Skeleton className="h-7 w-56" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  )
}

export default function App() {
  const [page, setPageState] = useState(fromHash)
  const [prefill, setPrefill] = useState(null)
  const [session, setSession] = useState(null) // latest result even if not saved to history
  useHistory() // re-render when history changes so `latest` stays current
  const saved = latestEntry()
  const latest = session && (!saved || session.timestamp >= saved.timestamp) ? session : saved

  useEffect(() => {
    const onHash = () => { setPageState(fromHash()); window.scrollTo({ top: 0 }) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = id => {
    if (id !== page) window.location.hash = `/${id}` // hashchange handler scrolls to top
  }

  const Page = PAGES[page]
  const props = {
    navigate,
    latest,
    prefill,
    clearPrefill: () => setPrefill(null),
    onResult: ({ input, result }) => setSession({ input, result, timestamp: new Date().toISOString() }),
    loadIntoForm: input => { setPrefill({ ...input }); navigate('predict') },
  }

  return (
    <MotionConfig reducedMotion="user">
      <Sidebar page={page} setPage={navigate} />
      <div className="min-h-screen pb-20 md:ml-[220px] md:pb-0">
        <Topbar page={page} />
        <main className="px-4 py-5 md:px-6">
          <Suspense fallback={<PageSkeleton />}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={page}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                <Page {...props} />
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
      </div>
    </MotionConfig>
  )
}
