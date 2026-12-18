import { motion } from 'framer-motion'
import { Activity, Brain, Clock, Database, FileText, LayoutDashboard, TrendingUp } from 'lucide-react'

export const NAV = [
  { label: 'Overview', items: [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'predict', icon: Brain, label: 'Risk Predict', short: 'Predict' },
    { id: 'trends', icon: TrendingUp, label: 'Trends' },
  ] },
  { label: 'Analysis', items: [
    { id: 'model', icon: Database, label: 'Model Metrics', short: 'Model' },
    { id: 'history', icon: Clock, label: 'History' },
    { id: 'reports', icon: FileText, label: 'Reports' },
  ] },
]

const pill = { type: 'spring', stiffness: 450, damping: 36 }

function NavButton({ item, active, onClick, compact }) {
  const Icon = item.icon
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`relative flex items-center gap-2.5 rounded-lg text-[13px] font-medium transition-colors ${compact ? 'flex-col gap-0.5 px-2 py-1.5 text-[10px]' : 'w-full px-2.5 py-2'} ${active ? 'text-teal-700' : 'text-slate-500 hover:text-slate-800'}`}
    >
      {active && (
        <motion.span
          layoutId={compact ? 'nav-pill-m' : 'nav-pill'}
          transition={pill}
          className="absolute inset-0 rounded-lg bg-teal-50 ring-1 ring-teal-600/10"
        />
      )}
      <Icon size={compact ? 17 : 15} strokeWidth={active ? 2.2 : 1.8} className="relative" />
      <span className="relative">{compact ? item.short ?? item.label : item.label}</span>
    </button>
  )
}

export default function Sidebar({ page, setPage }) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[220px] flex-col border-r border-slate-900/[0.07] bg-white md:flex">
        <div className="flex items-center gap-2.5 border-b border-slate-900/[0.05] px-[18px] py-4">
          <div className="grid h-8 w-8 place-items-center rounded-[9px] bg-gradient-to-br from-teal-600 to-blue-600">
            <Activity size={15} color="white" strokeWidth={2.2} />
          </div>
          <span className="text-[16px] font-semibold tracking-tight">VITALS<span className="text-teal-600">.</span></span>
        </div>
        <nav className="flex-1 px-2.5 pt-2" aria-label="Main">
          {NAV.map(section => (
            <div key={section.label} className="mb-1">
              <div className="px-2 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">{section.label}</div>
              <div className="space-y-0.5">
                {section.items.map(item => (
                  <NavButton key={item.id} item={item} active={page === item.id} onClick={() => setPage(item.id)} />
                ))}
              </div>
            </div>
          ))}
        </nav>
        <p className="mx-4 mb-4 rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-400">
          Educational tool. Not a medical diagnosis.
        </p>
      </aside>

      {/* Mobile bottom bar */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-slate-200 bg-white/95 px-1 pb-[max(env(safe-area-inset-bottom),4px)] pt-1 backdrop-blur md:hidden">
        {NAV.flatMap(s => s.items).map(item => (
          <NavButton key={item.id} compact item={item} active={page === item.id} onClick={() => setPage(item.id)} />
        ))}
      </nav>
    </>
  )
}
