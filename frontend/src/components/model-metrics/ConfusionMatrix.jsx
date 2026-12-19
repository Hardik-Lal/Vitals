// 2×2 grid of correct / wrong predictions on the held-out test set.
import { pct } from '../../utils/riskHelpers'

export default function ConfusionMatrix({ cm }) {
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
