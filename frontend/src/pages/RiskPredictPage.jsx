import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Eraser, HeartPulse, History, Sparkles, UserRound } from 'lucide-react'
import { Card, CardHeader, Empty, PageHeader } from '../components/common/Card'
import { Choice, NumberField } from '../components/risk-form/FormFields'
import RiskResult, { RiskResultSkeleton } from '../components/risk-result/RiskResult'
import OriginAwareMenu from '../components/interactions/OriginAwareMenu'
import TapPillGlide from '../components/interactions/TapPillGlide'
import ButtonToProgress from '../components/interactions/ButtonToProgress'
import ToggleSquash from '../components/interactions/ToggleSquash'
import { SkeletonHandoff } from '../components/interactions/SkeletonHandoff'
import { predictRisk } from '../services/backendApi'
import { addEntry, latestEntry } from '../services/historyStorage'
import { MMOL, OPTIONS } from '../utils/riskHelpers'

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

export default function RiskPredictPage({ prefill, clearPrefill, onResult }) {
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
          <OriginAwareMenu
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
                <TapPillGlide full label="Sex" options={OPTIONS.gender} value={form.gender} onChange={set('gender')} />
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
                <TapPillGlide full label="Smoking" options={OPTIONS.smoking_status} value={form.smoking_status} onChange={set('smoking_status')} />
              </Choice>
              <Choice label="Physical activity">
                <div className="overflow-x-auto"><TapPillGlide full label="Physical activity" options={OPTIONS.physical_activity} value={form.physical_activity} onChange={set('physical_activity')} /></div>
              </Choice>
              <Choice label="Alcohol">
                <TapPillGlide full label="Alcohol" options={OPTIONS.alcohol_intake} value={form.alcohol_intake} onChange={set('alcohol_intake')} />
              </Choice>
            </div>

            <div className="space-y-3 rounded-xl bg-slate-50 p-3.5">
              <ToggleSquash checked={mmol} onChange={toggleUnits} label="Lab values in mmol/L" hint="Converts cholesterol and glucose" />
              <ToggleSquash checked={save} onChange={setSave} label="Save to history" hint="Stored only in this browser" />
            </div>

            <ButtonToProgress onClick={analyze} loadingLabel={waking ? 'Waking up the server…' : 'Analyzing…'} className="w-full py-3 text-[13px]">Analyze health risk</ButtonToProgress>
            {waking && <p role="status" className="text-center text-[11px] text-slate-400">The free server sleeps when idle, so the first request can take up to a minute.</p>}
            {apiError && <p role="alert" className="text-center text-[12px] text-rose-600">{apiError}</p>}
          </form>
        </Card>

        <Card className="lg:sticky lg:top-[72px]">
          <CardHeader title="Result" sub={outcome ? outcome.at.toLocaleString() : 'Fill in the form and analyze'} />
          <SkeletonHandoff loading={loading} skeleton={<RiskResultSkeleton />}>
            {outcome
              ? <RiskResult key={outcome.at.getTime()} input={outcome.input} result={outcome.result} />
              : <Empty icon={HeartPulse} title="No assessment yet">Age, BMI and systolic blood pressure are required. Lab values improve accuracy.</Empty>}
          </SkeletonHandoff>
        </Card>
      </div>

      <p className="mt-4 text-center text-[11px] text-slate-400">
        For educational and research purposes only. This is not medical advice; consult a qualified clinician for diagnosis.
      </p>
    </div>
  )
}
