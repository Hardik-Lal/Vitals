import { Line } from 'react-chartjs-2'
import { motion } from 'framer-motion'
import { BarChart3, Crosshair, Gauge, Layers, Microscope, Target } from 'lucide-react'
import { grid, pctTick } from '../lib/charts'
import { Card, CardHeader, PageHeader } from '../components/ui/Card'
import TiltCard from '../components/ui/TiltCard'
import { Handoff, Skeleton } from '../components/ui/Skeleton'
import { useMetadata } from '../lib/useMetadata'
import { pct } from '../lib/risk'

const block = h => <Skeleton className="w-full rounded-xl" style={{ height: h }} />

function Metric({ icon: Icon, label, value, desc, color, loading }) {
  return (
    <TiltCard className="p-4">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="grid h-8 w-8 place-items-center rounded-[9px]" style={{ background: color }}><Icon size={15} color="white" /></div>
        <div>
          <div className="text-[13px] font-semibold text-slate-900">{label}</div>
          <div className="text-[10px] text-slate-400">{desc}</div>
        </div>
      </div>
      <Handoff loading={loading} skeleton={<><Skeleton className="mb-2.5 h-7 w-24" /><Skeleton className="h-1.5 w-full" /></>}>
        <div className="font-mono text-[26px] font-semibold tracking-tight text-slate-900">{value == null ? '—' : pct(value)}</div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full transition-[width] duration-1000" style={{ width: `${(value ?? 0) * 100}%`, background: color }} />
        </div>
      </Handoff>
    </TiltCard>
  )
}

function Confusion({ cm }) {
  const total = cm.tn + cm.fp + cm.fn + cm.tp
  const cell = (label, v, good) => (
    <div className={`rounded-xl border p-3 text-center ${good ? 'border-teal-200 bg-teal-50 text-teal-700' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
      <div className="font-mono text-[22px] font-semibold">{v.toLocaleString()}</div>
      <div className="mt-0.5 text-[10px] text-slate-500">{label} · {pct(v / total)}</div>
    </div>
  )
  return (
    <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">
      <span /><span className="text-center">Predicted no</span><span className="text-center">Predicted yes</span>
      <span className="pr-1">Actual no</span>{cell('True negative', cm.tn, true)}{cell('False positive', cm.fp, false)}
      <span className="pr-1">Actual yes</span>{cell('False negative', cm.fn, false)}{cell('True positive', cm.tp, true)}
    </div>
  )
}

const DIRECTION = {
  'raises risk': 'bg-rose-50 text-rose-700',
  'lowers risk': 'bg-teal-50 text-teal-700',
  'little effect': 'bg-slate-100 text-slate-500',
}

function directionText(row) {
  if (row.group === 'Sex') return row.direction === 'lowers risk' ? 'lower for men' : row.direction === 'raises risk' ? 'higher for men' : 'little effect'
  if (row.group === 'Physical activity' && row.direction === 'lowers risk') return 'active lowers risk'
  return row.direction
}

/** Horizontal bars with a whisker for the spread across the 5 cross-validation models. */
function Importance({ rows }) {
  const max = Math.max(...rows.map(r => r.importance + r.std))
  return (
    <div>
      <ul className="space-y-2.5">
        {rows.map((r, i) => (
          <li key={r.group} className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-center gap-3 text-[12px]">
            <span className="truncate text-slate-600">{r.group}</span>
            <div className="relative h-3 rounded-full bg-slate-100">
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full bg-teal-500"
                initial={{ width: 0 }}
                animate={{ width: `${(r.importance / max) * 100}%` }}
                transition={{ delay: i * 0.04, type: 'spring', stiffness: 90, damping: 18 }}
              />
              {r.std > 0 && (
                <span
                  aria-hidden
                  className="absolute top-1/2 h-2 -translate-y-1/2 border-x-2 border-slate-700/60"
                  style={{ left: `${((r.importance - r.std) / max) * 100}%`, width: `${((2 * r.std) / max) * 100}%` }}
                />
              )}
            </div>
            <span className="flex items-center gap-2">
              <span className="w-[112px] whitespace-nowrap text-right font-mono text-slate-700">{r.importance.toFixed(3)}<span className="text-slate-400"> ±{r.std.toFixed(3)}</span></span>
              <span className={`hidden w-[104px] rounded-md px-1.5 py-0.5 text-center text-[10px] font-medium sm:inline-block ${DIRECTION[r.direction]}`}>{directionText(r)}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
        Values are the average size of each input's push on the model's score (log-odds), from exact TreeSHAP on 4,000 test patients.
        Blood pressure combines systolic, diastolic and pulse pressure, which are strongly correlated. Whiskers show the
        spread across the 5 cross-validation models; narrow whiskers mean the ranking is stable.
      </p>
    </div>
  )
}

const xy = pts => pts.map(([x, y]) => ({ x, y }))
const linear = { type: 'linear', min: 0, max: 1, grid, ticks: { callback: pctTick } }

export default function ModelMetrics() {
  const { meta, error } = useMetadata()
  const loading = !meta && !error
  const m = meta?.metrics ?? {}

  const cards = [
    { label: 'Accuracy', value: m.accuracy, desc: 'Correct predictions', color: 'linear-gradient(135deg,#0fa88a,#14b8a6)', icon: Target },
    { label: 'ROC-AUC', value: m.roc_auc, desc: 'Ranking quality', color: 'linear-gradient(135deg,#2563eb,#3b82f6)', icon: BarChart3 },
    { label: 'Precision', value: m.precision, desc: 'Flagged who are positive', color: 'linear-gradient(135deg,#d97706,#f59e0b)', icon: Microscope },
    { label: 'Recall', value: m.recall, desc: 'Positives caught', color: 'linear-gradient(135deg,#e11d48,#f43f5e)', icon: Crosshair },
    { label: 'Specificity', value: m.specificity, desc: 'Negatives cleared', color: 'linear-gradient(135deg,#7c3aed,#8b5cf6)', icon: Layers },
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageHeader
        title="Model Performance"
        sub={meta ? `${meta.model_type} · threshold ${meta.threshold.toFixed(2)} · trained ${new Date(meta.trained_at).toLocaleDateString()}` : 'Loading model details…'}
      />
      {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-[12px] text-rose-700">Couldn't load model metadata: {error}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {cards.map(c => <Metric key={c.label} loading={loading} {...c} />)}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="ROC curve" sub={meta ? `AUC ${m.roc_auc.toFixed(3)} on ${meta.dataset.test_rows.toLocaleString()} held-out patients` : ' '} />
          <div className="p-4">
            <Handoff loading={loading} skeleton={block(260)}>
              <div className="h-[260px]">
                {meta && <Line
                  data={{ datasets: [
                    { label: 'Model', data: xy(meta.roc_curve), borderColor: '#2563eb', backgroundColor: 'rgba(37,99,235,0.08)', fill: true, pointRadius: 0, borderWidth: 2.5 },
                    { label: 'Random', data: [{ x: 0, y: 0 }, { x: 1, y: 1 }], borderColor: 'rgba(15,23,42,0.2)', borderDash: [5, 5], pointRadius: 0, borderWidth: 1 },
                  ] }}
                  options={{ maintainAspectRatio: false, parsing: false,
                    plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } },
                    scales: { x: { ...linear, title: { display: true, text: 'False positive rate' } }, y: { ...linear, title: { display: true, text: 'True positive rate' } } } }}
                />}
              </div>
            </Handoff>
          </div>
        </Card>

        <Card>
          <CardHeader title="Calibration" sub="Does a predicted 70% really mean 70%? Closer to the diagonal is better." />
          <div className="p-4">
            <Handoff loading={loading} skeleton={block(260)}>
              <div className="h-[260px]">
                {meta && <Line
                  data={{ datasets: [
                    { label: 'Model', data: xy(meta.calibration_curve), borderColor: '#0fa88a', pointBackgroundColor: '#0fa88a', pointRadius: 4, borderWidth: 2 },
                    { label: 'Perfect', data: [{ x: 0, y: 0 }, { x: 1, y: 1 }], borderColor: 'rgba(15,23,42,0.2)', borderDash: [5, 5], pointRadius: 0, borderWidth: 1 },
                  ] }}
                  options={{ maintainAspectRatio: false, parsing: false,
                    plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } },
                    scales: { x: { ...linear, title: { display: true, text: 'Predicted risk' } }, y: { ...linear, title: { display: true, text: 'Observed rate' } } } }}
                />}
              </div>
            </Handoff>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="What the model relies on" sub={meta?.feature_importance_method ?? 'Average impact of each input on the prediction'} />
          <div className="p-4">
            <Handoff loading={loading} skeleton={block(300)}>
              {meta && <Importance rows={meta.feature_importance} />}
            </Handoff>
          </div>
        </Card>

        <Card>
          <CardHeader title="Confusion matrix" sub={meta ? `Held-out test set at threshold ${meta.threshold.toFixed(2)}` : ' '} />
          <div className="p-4">
            <Handoff loading={loading} skeleton={block(200)}>
              {meta && <Confusion cm={meta.confusion_matrix} />}
            </Handoff>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Model comparison" sub="5-fold cross-validation on the training split" />
          <Handoff loading={loading} skeleton={<div className="space-y-2 p-4">{[0, 1, 2, 3, 4].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>}>
            {meta && (
              <div className="overflow-x-auto">
                <table className="w-full text-[12px]">
                  <thead><tr className="text-left text-[10px] uppercase tracking-[0.06em] text-slate-400">
                    <th className="px-4 py-2.5 font-semibold">Model</th><th className="px-3 font-semibold">AUC</th><th className="px-3 font-semibold">Accuracy</th><th className="px-3 font-semibold">Brier ↓</th>
                  </tr></thead>
                  <tbody>
                    {meta.model_comparison.map(r => {
                      const chosen = meta.model_type.startsWith(r.model)
                      return (
                        <tr key={r.model} className={`border-t border-slate-900/[0.04] ${chosen ? 'bg-teal-50/60 font-medium text-teal-900' : 'text-slate-700'}`}>
                          <td className="px-4 py-2">{r.model}{chosen && <span className="ml-2 rounded bg-teal-600 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-white">selected</span>}</td>
                          <td className="px-3 font-mono">{r.cv_roc_auc.toFixed(4)}</td>
                          <td className="px-3 font-mono">{pct(r.cv_accuracy)}</td>
                          <td className="px-3 font-mono">{r.cv_brier.toFixed(4)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Handoff>
        </Card>

        <Card>
          <CardHeader title="Training data & risk tiers" />
          <div className="p-4">
            <Handoff loading={loading} skeleton={block(200)}>
              {meta && (
                <div className="space-y-3 text-[12px] text-slate-600">
                  <p>
                    <b className="text-slate-800">{meta.dataset.name}</b>: {meta.dataset.rows_clean.toLocaleString()} patients after removing {meta.dataset.rows_removed.toLocaleString()} implausible or duplicate records. {pct(meta.dataset.prevalence, 0)} have cardiovascular disease.
                  </p>
                  <ul className="space-y-1.5">
                    {meta.risk_tiers.map(t => (
                      <li key={t.name} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                        <span><b className="text-slate-800">{t.name}</b> <span className="text-slate-400">{pct(t.min, 0)}–{pct(t.max, 0)}</span></span>
                        <span className="text-slate-500">{pct(t.observed_disease_rate, 0)} actually had CVD</span>
                      </li>
                    ))}
                  </ul>
                  <p className="flex gap-1.5 text-[11px] leading-relaxed text-slate-400">
                    <Gauge size={12} className="mt-0.5 shrink-0" />
                    Monotonic constraints guarantee risk never goes down when blood pressure, cholesterol, glucose, BMI, age, smoking or alcohol go up.
                  </p>
                </div>
              )}
            </Handoff>
          </div>
        </Card>
      </div>
    </div>
  )
}
