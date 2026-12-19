// "What the model relies on": SHAP importance bars with a ± whisker per input.
import { motion } from 'framer-motion'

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
export default function FeatureImportance({ rows }) {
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
