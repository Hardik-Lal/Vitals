// Labelled inputs used by the Risk Predict form.

export function NumberField({ id, label, unit, value, onChange, error, placeholder, step = 'any', optional }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">
        <span>{label}</span>
        {optional && <span className="font-normal normal-case tracking-normal text-slate-300">optional</span>}
      </label>
      <div className={`flex items-center rounded-lg border bg-slate-50 transition focus-within:bg-teal-50/40 focus-within:ring-2 ${error ? 'border-rose-300 ring-rose-500/15' : 'border-slate-900/10 focus-within:border-teal-500/60 focus-within:ring-teal-500/15'}`}>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          value={value}
          placeholder={placeholder}
          onChange={e => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-err` : undefined}
          className="w-full min-w-0 bg-transparent px-3 py-2 text-[13px] text-slate-900 outline-none placeholder:text-slate-300"
        />
        {unit && <span className="pr-3 text-[11px] text-slate-400">{unit}</span>}
      </div>
      {error && <p id={`${id}-err`} className="mt-1 text-[11px] text-rose-600">{error}</p>}
    </div>
  )
}

export function Choice({ label, children }) {
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">{label}</div>
      {children}
    </div>
  )
}
