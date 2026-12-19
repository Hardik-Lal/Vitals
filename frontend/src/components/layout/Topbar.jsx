import { useEffect, useState } from 'react'
import { checkHealth } from '../../services/backendApi'
import { NAV } from './Sidebar'

const titles = Object.fromEntries(NAV.flatMap(s => s.items).map(i => [i.id, i.label]))

export default function Topbar({ page }) {
  const [status, setStatus] = useState('checking') // checking | live | down

  useEffect(() => {
    let alive = true
    const ping = () => checkHealth().then(ok => alive && setStatus(ok ? 'live' : 'down'))
    ping()
    const t = setInterval(ping, 30000)
    return () => { alive = false; clearInterval(t) }
  }, [])

  const s = {
    checking: ['bg-slate-100 text-slate-500', 'bg-slate-400', 'Connecting…'],
    live: ['bg-teal-50 text-teal-700', 'bg-teal-500', 'Backend live'],
    down: ['bg-rose-50 text-rose-700', 'bg-rose-500', 'Backend offline'],
  }[status]

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-900/[0.07] bg-white/90 px-4 backdrop-blur md:px-6">
      <span className="text-[15px] font-semibold text-slate-900">{titles[page] ?? 'Dashboard'}</span>
      <div role="status" className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${s[0]}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${s[1]}`} style={{ animation: status === 'live' ? 'pulse-dot 2s infinite' : undefined }} />
        {s[2]}
      </div>
    </header>
  )
}
