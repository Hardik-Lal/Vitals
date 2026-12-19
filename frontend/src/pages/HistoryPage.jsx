import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ClipboardList, FileDown, MoreHorizontal, RotateCcw, SearchX, Trash2 } from 'lucide-react'
import { Card, Empty, PageHeader } from '../components/common/Card'
import HoldToConfirm from '../components/interactions/HoldToConfirm'
import OriginAwareMenu from '../components/interactions/OriginAwareMenu'
import TapPillGlide from '../components/interactions/TapPillGlide'
import SearchExpand from '../components/interactions/SearchExpand'
import { clearHistory, deleteEntry, useHistory } from '../services/historyStorage'
import { labelOf, pct, tierOf } from '../utils/riskHelpers'
import { downloadCSV } from '../utils/downloadCsv'

const FILTERS = [['all', 'All'], ['Low Risk', 'Low'], ['Moderate Risk', 'Moderate'], ['High Risk', 'High']]

function matches(h, q) {
  if (!q) return true
  const d = new Date(h.timestamp)
  const hay = [
    d.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' }),
    h.result.risk_level, `age ${h.input.age}`, `bmi ${h.input.bmi}`, `bp ${h.input.blood_pressure}`,
    labelOf('smoking_status', h.input.smoking_status), labelOf('physical_activity', h.input.physical_activity),
  ].join(' ').toLowerCase()
  return q.toLowerCase().split(/\s+/).every(term => hay.includes(term))
}

export default function HistoryPage({ loadIntoForm }) {
  const history = useHistory()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')

  const rows = useMemo(() => [...history].reverse().filter(h =>
    (filter === 'all' || h.result.risk_level === filter) && matches(h, q)), [history, q, filter])

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="History"
        sub={`${history.length} saved assessment${history.length === 1 ? '' : 's'}, stored in this browser`}
        right={
          <div className="flex items-center gap-2">
            <button type="button" disabled={!history.length} onClick={() => downloadCSV(history)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40">
              <FileDown size={13} /> CSV
            </button>
            <HoldToConfirm icon={Trash2} disabled={!history.length} onConfirm={clearHistory} confirmedLabel="Cleared">
              Hold to clear all
            </HoldToConfirm>
          </div>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/[0.05] px-4 py-3">
          <TapPillGlide size="sm" label="Filter by risk" options={FILTERS} value={filter} onChange={setFilter} />
          <SearchExpand value={q} onChange={setQ} placeholder="Search date, age, risk…" />
        </div>

        {!history.length ? (
          <Empty icon={ClipboardList} title="No saved assessments">Assessments you run with "Save to history" on will appear here.</Empty>
        ) : !rows.length ? (
          <Empty icon={SearchX} title="No matches">Try a different search or filter.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="text-left text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">
                  {['Date', 'Age', 'Sex', 'BMI', 'BP', 'Chol', 'Glucose', 'Lifestyle', 'Risk', ''].map(h => (
                    <th key={h} className="whitespace-nowrap px-3 py-2.5 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {rows.map(h => {
                    const t = tierOf(h.result.risk_level)
                    const d = new Date(h.timestamp)
                    return (
                      <motion.tr
                        key={h.id}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, x: -16 }}
                        className="border-t border-slate-900/[0.04] text-slate-700 hover:bg-slate-50/70"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <div>{d.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                          <div className="text-[10px] text-slate-400">{d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</div>
                        </td>
                        <td className="px-3">{h.input.age}</td>
                        <td className="px-3">{h.input.gender === 1 ? 'M' : 'F'}</td>
                        <td className="px-3">{h.input.bmi}</td>
                        <td className="whitespace-nowrap px-3">{h.input.blood_pressure}{h.input.diastolic ? `/${h.input.diastolic}` : ''}</td>
                        <td className="px-3">{h.input.cholesterol ?? '—'}</td>
                        <td className="px-3">{h.input.glucose ?? '—'}</td>
                        <td className="whitespace-nowrap px-3 text-slate-500">
                          {labelOf('smoking_status', h.input.smoking_status)} · {labelOf('physical_activity', h.input.physical_activity)}
                        </td>
                        <td className="whitespace-nowrap px-3">
                          <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-semibold" style={{ background: t.soft, color: t.ink }}>
                            <span className="font-mono">{pct(h.result.probability)}</span> {t.short}
                          </span>
                        </td>
                        <td className="px-2 text-right">
                          <OriginAwareMenu
                            label="Assessment actions"
                            width={190}
                            items={[
                              { label: 'Load into form', icon: RotateCcw, onSelect: () => loadIntoForm(h.input) },
                              { label: 'Delete', icon: Trash2, danger: true, onSelect: () => deleteEntry(h.id) },
                            ]}
                            trigger={p => (
                              <button {...p} type="button" className="grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                                <MoreHorizontal size={15} />
                              </button>
                            )}
                          />
                        </td>
                      </motion.tr>
                    )
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
