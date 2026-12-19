import { useState } from 'react'
import { Line } from 'react-chartjs-2'
import { ArrowDown, ArrowUp, BarChart3, LineChart, TrendingUp } from 'lucide-react'
import { grid, pctTick } from '../utils/chartSetup'
import { Card, CardHeader, Empty, PageHeader } from '../components/common/Card'
import TapPillGlide from '../components/interactions/TapPillGlide'
import VelocityTilt from '../components/interactions/VelocityTilt'
import ToggleSquash from '../components/interactions/ToggleSquash'
import { useHistory } from '../services/historyStorage'
import { pct, tierOf } from '../utils/riskHelpers'

const RANGES = [[7, '7 days'], [30, '30 days'], [0, 'All']]

// Draws the Low/Moderate/High tier bands behind the line.
const bandsPlugin = {
  id: 'tierBands',
  beforeDraw(chart, _, opts) {
    if (!opts.show) return
    const { ctx, chartArea: a, scales: { y } } = chart
    ;[[0, 0.35, 'rgba(15,168,138,0.06)'], [0.35, 0.65, 'rgba(217,119,6,0.06)'], [0.65, 1, 'rgba(225,29,72,0.06)']]
      .forEach(([lo, hi, c]) => {
        ctx.fillStyle = c
        ctx.fillRect(a.left, y.getPixelForValue(hi), a.right - a.left, y.getPixelForValue(lo) - y.getPixelForValue(hi))
      })
  },
}

function Stat({ icon: Icon, label, value, tint }) {
  return (
    <VelocityTilt className="flex items-center gap-3 p-4">
      <div className="grid h-9 w-9 place-items-center rounded-[10px]" style={{ background: tint }}><Icon size={16} color="white" /></div>
      <div>
        <div className="font-mono text-[19px] font-semibold text-slate-900">{value}</div>
        <div className="text-[11px] text-slate-400">{label}</div>
      </div>
    </VelocityTilt>
  )
}

export default function TrendsPage() {
  const history = useHistory()
  const [range, setRange] = useState(0)
  const [bands, setBands] = useState(true)
  const [smooth, setSmooth] = useState(true)

  const cutoff = range ? Date.now() - range * 864e5 : 0
  const rows = history.filter(h => new Date(h.timestamp).getTime() >= cutoff)
  const probs = rows.map(h => h.result.probability)
  const fmt = v => (probs.length ? pct(v) : '—')
  const change = probs.length > 1 ? probs.at(-1) - probs[0] : null

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageHeader
        title="Prediction Trends"
        sub="How your estimated risk changes across assessments"
        right={<TapPillGlide size="sm" label="Time range" options={RANGES} value={range} onChange={setRange} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={BarChart3} label="Assessments" value={rows.length} tint="linear-gradient(135deg,#0fa88a,#14b8a6)" />
        <Stat icon={TrendingUp} label="Average risk" value={fmt(probs.reduce((a, b) => a + b, 0) / (probs.length || 1))} tint="linear-gradient(135deg,#2563eb,#3b82f6)" />
        <Stat icon={ArrowUp} label="Highest" value={fmt(Math.max(...probs))} tint="linear-gradient(135deg,#e11d48,#f43f5e)" />
        <Stat icon={change > 0 ? ArrowUp : ArrowDown} label="Change, first → last" value={change == null ? '—' : `${change > 0 ? '+' : ''}${(change * 100).toFixed(1)} pts`}
          tint={change > 0 ? 'linear-gradient(135deg,#d97706,#f59e0b)' : 'linear-gradient(135deg,#059669,#10b981)'} />
      </div>

      <Card>
        <CardHeader
          title="Risk over time"
          sub={rows.length ? `${rows.length} point${rows.length === 1 ? '' : 's'}` : undefined}
          right={
            <div className="flex w-64 flex-col gap-2">
              <ToggleSquash checked={bands} onChange={setBands} label="Show risk tiers" />
              <ToggleSquash checked={smooth} onChange={setSmooth} label="Smooth line" />
            </div>
          }
        />
        <div className="h-[340px] p-4">
          {rows.length ? (
            <Line
              plugins={[bandsPlugin]}
              data={{
                labels: rows.map(h => new Date(h.timestamp).toLocaleString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })),
                datasets: [{
                  data: probs, borderColor: '#0f172a', borderWidth: 2, tension: smooth ? 0.35 : 0, cubicInterpolationMode: 'monotone',
                  pointBackgroundColor: rows.map(h => tierOf(h.result.risk_level).color), pointBorderColor: '#fff', pointRadius: 5, pointHoverRadius: 7,
                }],
              }}
              options={{
                maintainAspectRatio: false,
                animation: { duration: 400 },
                plugins: { legend: { display: false }, tierBands: { show: bands }, tooltip: { callbacks: { label: c => ` ${pct(c.raw)} · ${rows[c.dataIndex].result.risk_level}` } } },
                scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } }, y: { min: 0, max: 1, grid, ticks: { callback: pctTick } } },
              }}
            />
          ) : <Empty icon={LineChart} title="No assessments in this range" />}
        </div>
      </Card>
    </div>
  )
}
