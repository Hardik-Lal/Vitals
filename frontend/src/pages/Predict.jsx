import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ArrowDownRight, ChevronDown, CircleCheck, Eraser, HeartPulse, History, Info, Sparkles, UserRound } from 'lucide-react'
import { Card, CardHeader, Empty, PageHeader } from '../components/ui/Card'
import RiskGauge from '../components/ui/RiskGauge'
import OriginMenu from '../components/ui/OriginMenu'
import PillGroup from '../components/ui/PillGroup'
import ProgressButton from '../components/ui/ProgressButton'
import ToggleSquash from '../components/ui/ToggleSquash'
import { Handoff, Skeleton } from '../components/ui/Skeleton'
import { predictRisk } from '../lib/api'
import { addEntry, latestEntry } from '../lib/history'
import { MMOL, OPTIONS, pct, recommendations, tierOf } from '../lib/risk'

const EMPTY = { age: '', gender: 1, bmi: '', blood_pressure: '', diastolic: '', cholesterol: '', glucose: '',
  smoking_status: 0, physical_activity: 2, alcohol_intake: 0 }

const EXAMPLES = [
  { label: 'Healthy adult', icon: UserRound, values: { age: 34, gender: 0, bmi: 22.4, blood_pressure: 114, diastolic: 74, cholesterol: 172, glucose: 86, smoking_status: 0, physical_activity: 3, alcohol_intake: 0 } },
  { label: 'Borderline', icon: UserRound, values: { age: 52, gender: 1, bmi: 28.1, blood_pressure: 134, diastolic: 86, cholesterol: 218, glucose: 104, smoking_status: 1, physical_activity: 1, alcohol_intake: 1 } },
  { label: 'High risk', icon: UserRound, values: { age: 61, gender: 1, bmi: 33.5, blood_pressure: 162, diastolic: 98, cholesterol: 262, glucose: 138, smoking_status: 2, physical_activity: 0, alcohol_intake: 2 } },
]

// [min, max] in the units the backend expects (mg/dL for labs)
const RANGES = { age: [18, 100], bmi: [12, 70], blood_pressure: [70, 250], diastolic: [40, 150], cholesterol: [80, 500], glucose: [40, 500] }
const REQUIRED = ['age', 'bmi', 'blood_pressure']

const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d

function NumberField({ id, label, unit, value, onChange, error, placeholder, step = 'any', optional }) {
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

function Choice({ label, children }) {
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">{label}</div>
      {children}
    </div>
  )
}

function ResultSkeleton() {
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

function ResultView({ input, result }) {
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

export default function Predict({ prefill, clearPrefill, onResult }) {
  const [form, setForm] = useState(EMPTY)
  const [mmol, setMmol] = useState(false)
  const [save, setSave] = useState(true)
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [outcome, setOutcome] = useState(null) // { input, result }
  const [waking, setWaking] = useState(false)
  const [bmiCalc, setBmiCalc] = useState(false)
  const [hw, setHw] = useState({ height: '', weight: '' })

  const fill = values => {
    setErrors({})
    setForm(f => ({ ...f, ...Object.fromEntries(Object.entries(values).map(([k, v]) => {
      if (mmol && MMOL[k] && v !== '' && v != null) return [k, round(v / MMOL[k], 1)]
      return [k, v ?? '']
    })) }))
  }

  useEffect(() => { if (prefill) { fill(prefill); clearPrefill?.() } }, [prefill]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = key => v => { setForm(f => ({ ...f, [key]: v })); setErrors(e => ({ ...e, [key]: undefined })) }

  function toggleUnits(on) {
    setMmol(on)
    setForm(f => {
      const next = { ...f }
      for (const k of ['cholesterol', 'glucose']) {
        if (f[k] === '') continue
        next[k] = on ? round(f[k] / MMOL[k], 1) : Math.round(f[k] * MMOL[k])
      }
      return next
    })
  }

  const examples = useMemo(() => {
    const last = latestEntry()
    return [
      ...EXAMPLES.map(e => ({ ...e, onSelect: () => fill(e.values) })),
      ...(last ? [{ label: 'Last assessment', icon: History, onSelect: () => fill(last.input) }] : []),
      { label: 'Clear form', icon: Eraser, onSelect: () => { setForm(EMPTY); setErrors({}) } },
    ]
  }, [mmol]) // eslint-disable-line react-hooks/exhaustive-deps

  function buildPayload() {
    const errs = {}
    const out = {}
    for (const [k, v] of Object.entries(form)) {
      if (typeof v === 'number' && !RANGES[k]) { out[k] = v; continue }
      if (v === '' || v == null) {
        if (REQUIRED.includes(k)) errs[k] = 'Required'
        else out[k] = null
        continue
      }
      let n = Number(v)
      if (mmol && MMOL[k]) n = Math.round(n * MMOL[k])
      const [lo, hi] = RANGES[k]
      if (!Number.isFinite(n) || n < lo || n > hi) {
        errs[k] = mmol && MMOL[k] ? `Between ${round(lo / MMOL[k], 1)} and ${round(hi / MMOL[k], 1)}` : `Between ${lo} and ${hi}`
      }
      out[k] = n
    }
    if (!errs.diastolic && out.diastolic != null && out.blood_pressure && out.diastolic >= out.blood_pressure) {
      errs.diastolic = 'Must be below systolic'
    }
    return [out, errs]
  }

  async function analyze() {
    const [payload, errs] = buildPayload()
    setErrors(errs)
    setApiError(null)
    if (Object.keys(errs).length) return false
    setLoading(true)
    try {
      const result = await predictRisk(payload, { onWaking: () => setWaking(true) })
      const input = payload // keep blanks as null so reports don't present defaults as measurements
      setOutcome({ input, result, at: new Date() })
      if (save) addEntry(input, result)
      onResult?.({ input, result })
      return true
    } catch (e) {
      setApiError(e.message)
      if (e.fields) setErrors(e.fields)
      return false
    } finally {
      setLoading(false)
      setWaking(false)
    }
  }

  const labUnit = mmol ? 'mmol/L' : 'mg/dL'

  function setHW(key) {
    return v => {
      const next = { ...hw, [key]: v }
      setHw(next)
      const h = Number(next.height) / 100, w = Number(next.weight)
      if (h >= 1.2 && h <= 2.3 && w >= 30 && w <= 300) set('bmi')(round(w / (h * h), 1))
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="AI Risk Assessment"
        sub="Estimates cardiovascular disease risk from vitals and lifestyle"
        right={
          <OriginMenu
            label="Load example patient"
            items={examples}
            trigger={props => (
              <button {...props} type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12px] font-medium text-slate-600 hover:bg-slate-50">
                <Sparkles size={13} /> Load example <ChevronDown size={13} />
              </button>
            )}
          />
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Patient information" sub="Physiological & lifestyle indicators" />
          <form className="space-y-5 px-5 py-4" onSubmit={e => e.preventDefault()} noValidate>
            <div className="grid grid-cols-2 gap-3">
              <NumberField id="f-age" label="Age" unit="yrs" value={form.age} onChange={set('age')} error={errors.age} placeholder="45" step="1" />
              <Choice label="Sex">
                <PillGroup full label="Sex" options={OPTIONS.gender} value={form.gender} onChange={set('gender')} />
              </Choice>
              <NumberField id="f-bmi" label="BMI" unit="kg/m²" value={form.bmi} onChange={set('bmi')} error={errors.bmi} placeholder="24.5" />
              <div className="flex items-end pb-1.5">
                <div className="w-full"><ToggleSquash checked={bmiCalc} onChange={setBmiCalc} label="Calculate BMI" hint="From height & weight" /></div>
              </div>
              <AnimatePresence initial={false}>
                {bmiCalc && (
                  <motion.div
                    key="hw"
                    className="col-span-2 grid grid-cols-2 gap-3 overflow-hidden"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 36, opacity: { duration: 0.15 } }}
                  >
                    <NumberField id="f-height" label="Height" unit="cm" value={hw.height} onChange={setHW('height')} placeholder="170" step="1" />
                    <NumberField id="f-weight" label="Weight" unit="kg" value={hw.weight} onChange={setHW('weight')} placeholder="70" />
                  </motion.div>
                )}
              </AnimatePresence>
              <NumberField id="f-sys" label="Systolic BP" unit="mmHg" value={form.blood_pressure} onChange={set('blood_pressure')} error={errors.blood_pressure} placeholder="120" step="1" />
              <NumberField id="f-dia" label="Diastolic BP" unit="mmHg" value={form.diastolic} onChange={set('diastolic')} error={errors.diastolic} placeholder="80" step="1" optional />
              <NumberField id="f-chol" label="Total cholesterol" unit={labUnit} value={form.cholesterol} onChange={set('cholesterol')} error={errors.cholesterol} placeholder={mmol ? '4.7' : '180'} optional />
              <NumberField id="f-gluc" label="Fasting glucose" unit={labUnit} value={form.glucose} onChange={set('glucose')} error={errors.glucose} placeholder={mmol ? '5.0' : '90'} optional />
            </div>

            <div className="space-y-3">
              <Choice label="Smoking">
                <PillGroup full label="Smoking" options={OPTIONS.smoking_status} value={form.smoking_status} onChange={set('smoking_status')} />
              </Choice>
              <Choice label="Physical activity">
                <div className="overflow-x-auto"><PillGroup full label="Physical activity" options={OPTIONS.physical_activity} value={form.physical_activity} onChange={set('physical_activity')} /></div>
              </Choice>
              <Choice label="Alcohol">
                <PillGroup full label="Alcohol" options={OPTIONS.alcohol_intake} value={form.alcohol_intake} onChange={set('alcohol_intake')} />
              </Choice>
            </div>

            <div className="space-y-3 rounded-xl bg-slate-50 p-3.5">
              <ToggleSquash checked={mmol} onChange={toggleUnits} label="Lab values in mmol/L" hint="Converts cholesterol and glucose" />
              <ToggleSquash checked={save} onChange={setSave} label="Save to history" hint="Stored only in this browser" />
            </div>

            <ProgressButton onClick={analyze} loadingLabel={waking ? 'Waking up the server…' : 'Analyzing…'} className="w-full py-3 text-[13px]">Analyze health risk</ProgressButton>
            {waking && <p role="status" className="text-center text-[11px] text-slate-400">The free server sleeps when idle, so the first request can take up to a minute.</p>}
            {apiError && <p role="alert" className="text-center text-[12px] text-rose-600">{apiError}</p>}
          </form>
        </Card>

        <Card className="lg:sticky lg:top-[72px]">
          <CardHeader title="Result" sub={outcome ? outcome.at.toLocaleString() : 'Fill in the form and analyze'} />
          <Handoff loading={loading} skeleton={<ResultSkeleton />}>
            {outcome
              ? <ResultView key={outcome.at.getTime()} input={outcome.input} result={outcome.result} />
              : <Empty icon={HeartPulse} title="No assessment yet">Age, BMI and systolic blood pressure are required. Lab values improve accuracy.</Empty>}
          </Handoff>
        </Card>
      </div>

      <p className="mt-4 text-center text-[11px] text-slate-400">
        For educational and research purposes only. This is not medical advice; consult a qualified clinician for diagnosis.
      </p>
    </div>
  )
}
