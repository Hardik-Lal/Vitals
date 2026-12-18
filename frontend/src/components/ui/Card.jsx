export function Card({ children, className = '' }) {
  return <section className={`rounded-2xl border border-slate-900/[0.07] bg-white ${className}`}>{children}</section>
}

export function CardHeader({ title, sub, right }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-900/[0.04] px-5 pb-3 pt-4">
      <div className="min-w-0">
        <h2 className="text-[14px] font-semibold text-slate-900">{title}</h2>
        {sub && <p className="mt-0.5 text-[12px] text-slate-400">{sub}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  )
}

export function PageHeader({ title, sub, right }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight text-slate-900">{title}</h1>
        {sub && <p className="mt-1 text-[13px] text-slate-400">{sub}</p>}
      </div>
      {right}
    </div>
  )
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {Icon && <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Icon size={20} /></div>}
      <div className="text-[13px] font-medium text-slate-600">{title}</div>
      {children && <div className="mt-1 max-w-sm text-[12px] text-slate-400">{children}</div>}
    </div>
  )
}
