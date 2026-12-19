import { useMemo } from 'react'
import { Doughnut, Line } from 'react-chartjs-2'
import { Activity, ArrowRight, BarChart3, HeartPulse, LineChart, Target, Users } from 'lucide-react'
import { grid, pctTick } from '../utils/chartSetup'
import { Card, CardHeader, Empty } from '../components/common/Card'
import RiskGauge from '../components/common/RiskGauge'
import MagneticButton from '../components/interactions/MagneticButton'
import VelocityTilt from '../components/interactions/VelocityTilt'
import { SkeletonHandoff, Skeleton } from '../components/interactions/SkeletonHandoff'
import { useModelInfo } from '../hooks/useModelInfo'
import { useHistory } from '../services/historyStorage'
import { TIER, pct, tierOf } from '../utils/riskHelpers'

function Stat({ icon: Icon, tint, label, value, note, loading }) {
  return (
    <VelocityTilt className="p-4">
      <div className="mb-3 grid h-9 w-9 place-items-center rounded-[10px]" style={{ background: tint }}>
        <Icon size={16} color="white" />
      </div>
      <SkeletonHandoff loading={loading} skeleton={<><Skeleton className="mb-2 h-6 w-20" /><Skeleton className="h-3 w-28" /></>}>
        <div className="font-mono text-[24px] font-semibold leading-none tracking-tight text-slate-900">{value}</div>
        <div className="mt-1.5 text-[12px] text-slate-400">{label}{note && <span className="text-slate-300"> · {note}</span>}</div>
      </SkeletonHandoff>
    </VelocityTilt>
  )
}

export default function DashboardPage({ latest, navigate }) {
  const history = useHistory()
  const { meta, error } = useModelInfo()
  const loading = !meta && !error

  const dist = useMemo(() => {
    const c = { 'Low Risk': 0, 'Moderate Risk': 0, 'High Risk': 0 }
    history.forEach(h => { if (h.result.risk_level in c) c[h.result.risk_level]++ })
    return c
  }, [history])

  const recent = history.slice(-20)
  const avg = history.length ? history.reduce((a, h) => a + h.result.probability, 0) / history.length : null
  const t = latest && tierOf(latest.result.risk_level)

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 px-6 py-5 text-white">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight">Know your heart risk in a minute.</h1>
          <p className="mt-1 text-[13px] text-white/60">
            A calibrated model trained on {meta ? meta.dataset.rows_clean.toLocaleString() : '68,000+'} real patient records.
          </p>
        </div>
        <MagneticButton onClick={() => navigate('predict')} className="!bg-white !text-slate-900">
          New assessment <ArrowRight size={15} />
        </MagneticButton>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-[12px] text-rose-700">Couldn't load model metrics: {error}</p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat loading={loading} icon={Target} tint="linear-gradient(135deg,#0fa88a,#14b8a6)" label="Test accuracy" note="held-out" value={meta ? pct(meta.metrics.accuracy) : '—'} />
        <Stat loading={loading} icon={BarChart3} tint="linear-gradient(135deg,#2563eb,#3b82f6)" label="ROC-AUC" value={meta ? meta.metrics.roc_auc.toFixed(3) : '—'} />
        <Stat icon={Users} tint="linear-gradient(135deg,#7c3aed,#8b5cf6)" label="Your assessments" value={history.length} />
        <Stat icon={Activity} tint="linear-gradient(135deg,#d97706,#f59e0b)" label="Your average risk" value={avg == null ? '—' : pct(avg)} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Card>
          <CardHeader title="Latest assessment" sub={latest ? new Date(latest.timestamp ?? Date.now()).toLocaleString() : undefined} />
          {latest ? (
            <div className="flex flex-col items-center p-5">
              <RiskGauge value={latest.result.probability} color={t.color} width={200} />
              <div className="mt-2 text-[13px] font-semibold" style={{ color: t.ink }}>{latest.result.risk_level}</div>
              <button type="button" onClick={() => navigate('reports')} className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-teal-700 hover:underline">
                View report <ArrowRight size={12} />
              </button>
            </div>
          ) : (
            <Empty icon={HeartPulse} title="No assessments yet">Run your first assessment to see it here.</Empty>
          )}
        </Card>

        <Card>
          <CardHeader title="Risk trend" sub={history.length ? `Last ${recent.length} assessments` : 'Your assessments over time'} />
          <div className="h-[260px] p-4">
            {history.length ? (
              <Line
                data={{
                  labels: recent.map(h => new Date(h.timestamp).toLocaleDateString('en', { month: 'short', day: 'numeric' })),
                  datasets: [{
                    data: recent.map(h => h.result.probability),
                    borderColor: '#0fa88a', backgroundColor: 'rgba(15,168,138,0.08)', fill: true, tension: 0.35, cubicInterpolationMode: 'monotone',
                    pointBackgroundColor: recent.map(h => tierOf(h.result.risk_level).color), pointBorderColor: '#fff',
                    pointRadius: 4, pointHoverRadius: 6, borderWidth: 2,
                  }],
                }}
                options={{
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${pct(c.raw)} risk` } } },
                  scales: { x: { grid: { display: false } }, y: { min: 0, max: 1, grid, ticks: { callback: pctTick } } },
                }}
              />
            ) : <Empty icon={LineChart} title="Nothing to chart yet" />}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Risk distribution" sub="Across all your saved assessments" />
        <div className="flex flex-wrap items-center gap-6 p-5">
          <div className="h-[150px] w-[150px]">
            <Doughnut
              data={{
                labels: Object.keys(dist),
                datasets: [{ data: history.length ? Object.values(dist) : [1], backgroundColor: history.length ? Object.keys(dist).map(k => TIER[k].color) : ['#e2e8f0'], borderWidth: 0 }],
              }}
              options={{ cutout: '72%', plugins: { legend: { display: false }, tooltip: { enabled: history.length > 0 } } }}
            />
          </div>
          <ul className="flex-1 space-y-2">
            {Object.entries(dist).map(([k, n]) => (
              <li key={k} className="flex items-center gap-2 text-[13px]">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: TIER[k].color }} />
                <span className="flex-1 text-slate-600">{k}</span>
                <span className="font-mono text-slate-900">{n}</span>
                <span className="w-12 text-right font-mono text-slate-400">{history.length ? pct(n / history.length, 0) : '—'}</span>
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </div>
  )
}
