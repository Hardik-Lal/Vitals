// One score card (accuracy, AUC, …) on the Model Metrics page.
import VelocityTilt from '../interactions/VelocityTilt'
import { SkeletonHandoff, Skeleton } from '../interactions/SkeletonHandoff'
import { pct } from '../../utils/riskHelpers'

export default function MetricCard({ icon: Icon, label, value, desc, color, loading }) {
  return (
    <VelocityTilt className="p-4">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="grid h-8 w-8 place-items-center rounded-[9px]" style={{ background: color }}><Icon size={15} color="white" /></div>
        <div>
          <div className="text-[13px] font-semibold text-slate-900">{label}</div>
          <div className="text-[10px] text-slate-400">{desc}</div>
        </div>
      </div>
      <SkeletonHandoff loading={loading} skeleton={<><Skeleton className="mb-2.5 h-7 w-24" /><Skeleton className="h-1.5 w-full" /></>}>
        <div className="font-mono text-[26px] font-semibold tracking-tight text-slate-900">{value == null ? '—' : pct(value)}</div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full transition-[width] duration-1000" style={{ width: `${(value ?? 0) * 100}%`, background: color }} />
        </div>
      </SkeletonHandoff>
    </VelocityTilt>
  )
}
