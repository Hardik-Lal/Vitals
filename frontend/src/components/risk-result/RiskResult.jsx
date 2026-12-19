// The result panel on the Risk Predict page: gauge, risk tier, "what would lower your risk", advice.
import { motion } from 'framer-motion'
import { AlertTriangle, ArrowDownRight, CircleCheck, HeartPulse, Info } from 'lucide-react'
import RiskGauge from '../common/RiskGauge'
import { Skeleton } from '../interactions/SkeletonHandoff'
import { pct, recommendations, tierOf } from '../../utils/riskHelpers'

export function RiskResultSkeleton() {
  return (
    <div className="flex flex-col items-center gap-4 p-6">
      <Skeleton className="h-[120px] w-[230px] rounded-t-full" />
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-3 w-56" />
      <div className="mt-2 w-full space-y-2">
        {[0, 1, 2].map(i => <Skeleton key={i} className="h-9 w-full rounded-lg" />)}
      </div>
    </div>
  )
}

export default function RiskResult({ input, result }) {
  const t = tierOf(result.risk_level)
  const recs = recommendations(input)
  const maxDrop = Math.max(0.01, ...result.factors.map(f => -f.delta))
  const lifestyleOnly = (input.smoking_status === 2 || input.alcohol_intake > 0)

  return (
    <div className="p-5">
      <div className="flex flex-col items-center text-center">
        <RiskGauge value={result.probability} color={t.color} width={230} />
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold" style={{ background: t.soft, color: t.ink }}>
          <HeartPulse size={14} /> {result.risk_level}
        </div>
        <p className="mt-2 max-w-xs text-[12px] leading-relaxed text-slate-500">
          Estimated probability of cardiovascular disease.
          {result.tier_observed_rate != null && <> In testing, <b className="text-slate-700">{pct(result.tier_observed_rate, 0)}</b> of patients in this tier had it.</>}
        </p>
        {result.inputs_used?.diastolic_estimated && (
          <p className="mt-1 text-[11px] text-slate-400">Diastolic BP estimated as {result.inputs_used.diastolic} mmHg.</p>
        )}
      </div>

      {result.factors.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">
            <ArrowDownRight size={13} /> What would lower your risk
          </h3>
          <ul className="space-y-1.5">
            {result.factors.map((f, i) => (
              <motion.li
                key={f.factor}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.05 }}
                className="rounded-lg bg-slate-50 px-3 py-2"
              >
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-slate-700">{f.label}</span>
                  <span className="font-mono font-medium text-teal-700">
                    {f.delta < -0.0005 ? `−${(-f.delta * 100).toFixed(1)} pts` : 'no change'}
                  </span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-200">
                  <motion.div
                    className="h-full rounded-full bg-teal-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${(-f.delta / maxDrop) * 100}%` }}
                    transition={{ delay: 0.25 + i * 0.05, type: 'spring', stiffness: 80, damping: 16 }}
                  />
                </div>
              </motion.li>
            ))}
          </ul>
          {lifestyleOnly && (
            <p className="mt-2 flex gap-1.5 text-[11px] leading-relaxed text-slate-400">
              <Info size={12} className="mt-0.5 shrink-0" />
              Smoking and alcohol were self-reported in the training data and show little independent effect in this model. That is a data limitation, not evidence they are harmless.
            </p>
          )}
        </div>
      )}

      <div className="mt-5 space-y-1.5">
        {recs.map(([kind, text]) => {
          const s = { danger: ['bg-rose-50 text-rose-800', AlertTriangle], warn: ['bg-amber-50 text-amber-800', Info], good: ['bg-teal-50 text-teal-800', CircleCheck] }[kind]
          const Icon = s[1]
          return (
            <div key={text} className={`flex gap-2 rounded-lg px-3 py-2 text-[12px] leading-relaxed ${s[0]}`}>
              <Icon size={14} className="mt-0.5 shrink-0" /> {text}
            </div>
          )
        })}
      </div>
    </div>
  )
}
