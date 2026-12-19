import { motion } from 'framer-motion'
import { ChevronDown, Download, Droplets, FileJson, FileText, Heart, Printer, Scale, Wind } from 'lucide-react'
import { Card, CardHeader, Empty, PageHeader } from '../components/common/Card'
import RiskGauge from '../components/common/RiskGauge'
import OriginAwareMenu from '../components/interactions/OriginAwareMenu'
import { downloadCSV } from '../utils/downloadCsv'
import { useHistory } from '../services/historyStorage'
import { labelOf, pct, recommendations, tierOf } from '../utils/riskHelpers'

const STATUS = {
  normal: ['bg-teal-50 border-teal-200', 'bg-teal-600', 'Normal'],
  low: ['bg-amber-50 border-amber-200', 'bg-amber-500', 'Low'],
  warn: ['bg-amber-50 border-amber-200', 'bg-amber-500', 'Elevated'],
  danger: ['bg-rose-50 border-rose-200', 'bg-rose-600', 'High'],
  missing: ['bg-slate-50 border-slate-200', 'bg-slate-400', 'Not given'],
}

function status(v, rules) {
  if (v == null || v === '') return 'missing'
  for (const [test, s] of rules) if (test(v)) return s
  return 'normal'
}

function Row({ icon: Icon, label, value, unit, normal, state, i }) {
  const [box, chip, text] = STATUS[state]
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.05 }}
      className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 ${box}`}
    >
      <div className={`grid h-9 w-9 place-items-center rounded-lg ${chip}`}><Icon size={17} color="white" /></div>
      <div className="flex-1">
        <div className="text-[13px] font-semibold text-slate-900">{label}</div>
        <div className="text-[11px] text-slate-500">Normal: {normal}</div>
      </div>
      <div className="text-right">
        <div className="font-mono text-[17px] font-semibold text-slate-900">{value ?? '—'}</div>
        <div className="text-[10px] text-slate-400">{unit}</div>
      </div>
      <span className={`w-16 rounded-md py-0.5 text-center text-[10px] font-semibold text-white ${chip}`}>{text}</span>
    </motion.div>
  )
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  URL.revokeObjectURL(url)
}

function previousOf(history, latest) {
  const earlier = history.filter(h => h.timestamp < (latest.timestamp ?? new Date().toISOString()))
  return earlier.at(-1) ?? null
}

function Change({ prev, now }) {
  if (!prev) return null
  const d = now - prev.result.probability
  const flat = Math.abs(d) < 0.005
  const cls = flat ? 'bg-slate-100 text-slate-600' : d > 0 ? 'bg-rose-50 text-rose-700' : 'bg-teal-50 text-teal-700'
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${cls}`}>
      {flat ? 'No change' : `${d > 0 ? '▲ +' : '▼ −'}${Math.abs(d * 100).toFixed(1)} pts`} since {new Date(prev.timestamp).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
    </span>
  )
}

export default function ReportsPage({ latest }) {
  const history = useHistory()
  if (!latest) {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader title="Health Report" sub="Your latest assessment against clinical reference ranges" />
        <Card><Empty icon={FileText} title="No assessment yet">Run an assessment on the Risk Predict page to generate a report.</Empty></Card>
      </div>
    )
  }

  const { input: d, result: r } = latest
  const t = tierOf(r.risk_level)
  const bp = d.diastolic ? `${d.blood_pressure}/${d.diastolic}` : d.blood_pressure
  const rows = [
    { icon: Scale, label: 'BMI', value: d.bmi, unit: 'kg/m²', normal: '18.5–24.9',
      state: status(d.bmi, [[v => v < 18.5, 'low'], [v => v >= 30, 'danger'], [v => v >= 25, 'warn']]) },
    { icon: Heart, label: 'Blood pressure', value: bp, unit: 'mmHg', normal: '< 120/80',
      state: status(d.blood_pressure, [[v => v >= 140 || d.diastolic >= 90, 'danger'], [v => v > 120 || d.diastolic > 80, 'warn']]) },
    { icon: Droplets, label: 'Total cholesterol', value: d.cholesterol, unit: 'mg/dL', normal: '< 200',
      state: status(d.cholesterol, [[v => v >= 240, 'danger'], [v => v >= 200, 'warn']]) },
    { icon: Wind, label: 'Fasting glucose', value: d.glucose, unit: 'mg/dL', normal: '70–99',
      state: status(d.glucose, [[v => v >= 126, 'danger'], [v => v >= 100, 'warn'], [v => v < 70, 'low']]) },
  ]

  const exportItems = [
    { label: 'Print / save as PDF', icon: Printer, onSelect: () => window.print() },
    { label: 'Download JSON', icon: FileJson, onSelect: () => download('vitals-report.json', JSON.stringify(latest, null, 2), 'application/json') },
    { label: 'Download CSV', icon: Download, onSelect: () => downloadCSV([{ timestamp: latest.timestamp ?? new Date().toISOString(), ...latest }]) },
  ]

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader
        title="Health Report"
        sub={`Assessment from ${new Date(latest.timestamp ?? Date.now()).toLocaleString()}`}
        right={
          <OriginAwareMenu
            label="Export report"
            items={exportItems}
            trigger={p => (
              <button {...p} type="button" className="no-print inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-slate-800">
                <Download size={13} /> Export <ChevronDown size={13} />
              </button>
            )}
          />
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-6 p-5">
          <RiskGauge value={r.probability} color={t.color} width={190} />
          <div className="min-w-[220px] flex-1">
            <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-400">Cardiovascular risk</div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="text-[26px] font-semibold tracking-tight" style={{ color: t.ink }}>{r.risk_level}</span>
              <Change prev={previousOf(history, latest)} now={r.probability} />
            </div>
            <p className="mt-1 text-[13px] text-slate-500">
              Estimated probability {pct(r.probability)}.
              {r.tier_observed_rate != null && <> {pct(r.tier_observed_rate, 0)} of test patients in this tier had cardiovascular disease.</>}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
              {[`Age ${d.age}`, d.gender === 1 ? 'Male' : 'Female', `Smoking: ${labelOf('smoking_status', d.smoking_status)}`,
                `Activity: ${labelOf('physical_activity', d.physical_activity)}`, `Alcohol: ${labelOf('alcohol_intake', d.alcohol_intake)}`].map(x => (
                <span key={x} className="rounded-md bg-slate-100 px-2 py-1 text-slate-600">{x}</span>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Indicators vs reference ranges" />
        <div className="space-y-2 p-4">
          {rows.map((row, i) => <Row key={row.label} i={i} {...row} />)}
        </div>
      </Card>

      <Card>
        <CardHeader title="Recommendations" />
        <ul className="list-disc space-y-1.5 py-4 pl-9 pr-5 text-[13px] leading-relaxed text-slate-600">
          {recommendations(d).map(([, text]) => <li key={text}>{text}</li>)}
        </ul>
      </Card>

      <p className="text-center text-[11px] text-slate-400">Educational tool, not a medical diagnosis. Share these results with a qualified clinician.</p>
    </div>
  )
}
