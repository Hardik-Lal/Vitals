import { Line } from 'react-chartjs-2'
import { BarChart3, Crosshair, Gauge, Layers, Microscope, Target } from 'lucide-react'
import { grid, pctTick } from '../utils/chartSetup'
import { Card, CardHeader, PageHeader } from '../components/common/Card'
import ConfusionMatrix from '../components/model-metrics/ConfusionMatrix'
import FeatureImportance from '../components/model-metrics/FeatureImportance'
import MetricCard from '../components/model-metrics/MetricCard'
import { SkeletonHandoff, Skeleton } from '../components/interactions/SkeletonHandoff'
import { useModelInfo } from '../hooks/useModelInfo'
import { pct } from '../utils/riskHelpers'

const block = h => <Skeleton className="w-full rounded-xl" style={{ height: h }} />

const xy = pts => pts.map(([x, y]) => ({ x, y }))
const linear = { type: 'linear', min: 0, max: 1, grid, ticks: { callback: pctTick } }

export default function ModelMetricsPage() {
  const { meta, error } = useModelInfo()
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
        {cards.map(c => <MetricCard key={c.label} loading={loading} {...c} />)}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="ROC curve" sub={meta ? `AUC ${m.roc_auc.toFixed(3)} on ${meta.dataset.test_rows.toLocaleString()} held-out patients` : ' '} />
          <div className="p-4">
            <SkeletonHandoff loading={loading} skeleton={block(260)}>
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
            </SkeletonHandoff>
          </div>
        </Card>

        <Card>
          <CardHeader title="Calibration" sub="Does a predicted 70% really mean 70%? Closer to the diagonal is better." />
          <div className="p-4">
            <SkeletonHandoff loading={loading} skeleton={block(260)}>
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
            </SkeletonHandoff>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="What the model relies on" sub={meta?.feature_importance_method ?? 'Average impact of each input on the prediction'} />
          <div className="p-4">
            <SkeletonHandoff loading={loading} skeleton={block(300)}>
              {meta && <FeatureImportance rows={meta.feature_importance} />}
            </SkeletonHandoff>
          </div>
        </Card>

        <Card>
          <CardHeader title="Confusion matrix" sub={meta ? `Held-out test set at threshold ${meta.threshold.toFixed(2)}` : ' '} />
          <div className="p-4">
            <SkeletonHandoff loading={loading} skeleton={block(200)}>
              {meta && <ConfusionMatrix cm={meta.confusion_matrix} />}
            </SkeletonHandoff>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Model comparison" sub="5-fold cross-validation on the training split" />
          <SkeletonHandoff loading={loading} skeleton={<div className="space-y-2 p-4">{[0, 1, 2, 3, 4].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>}>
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
          </SkeletonHandoff>
        </Card>

        <Card>
          <CardHeader title="Training data & risk tiers" />
          <div className="p-4">
            <SkeletonHandoff loading={loading} skeleton={block(200)}>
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
            </SkeletonHandoff>
          </div>
        </Card>
      </div>
    </div>
  )
}
