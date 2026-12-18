export const TIER = {
  'Low Risk':      { color: '#0fa88a', soft: '#e6f7f4', ink: '#065f46', short: 'Low' },
  'Moderate Risk': { color: '#d97706', soft: '#fffbeb', ink: '#92400e', short: 'Moderate' },
  'High Risk':     { color: '#e11d48', soft: '#fff1f2', ink: '#9f1239', short: 'High' },
}
export const tierOf = level => TIER[level] ?? TIER['Low Risk']
export const pct = (p, digits = 1) => `${(p * 100).toFixed(digits)}%`

export const MMOL = { cholesterol: 38.67, glucose: 18.016 }

export const OPTIONS = {
  gender: [[1, 'Male'], [0, 'Female']],
  smoking_status: [[0, 'Never'], [1, 'Former'], [2, 'Current']],
  physical_activity: [[0, 'Sedentary'], [1, 'Low'], [2, 'Moderate'], [3, 'Active'], [4, 'Very active']],
  alcohol_intake: [[0, 'None'], [1, 'Moderate'], [2, 'High']],
}
export const labelOf = (field, value) => OPTIONS[field]?.find(([v]) => v === value)?.[1] ?? '—'

export function recommendations(input) {
  const out = []
  if (input.blood_pressure >= 140 || input.diastolic >= 90)
    out.push(['danger', 'Your blood pressure is in the hypertension range. This is the strongest driver of cardiovascular risk — please get it checked by a clinician.'])
  else if (input.blood_pressure > 120)
    out.push(['warn', 'Blood pressure is above 120 mmHg. Less salt, regular exercise and limiting alcohol all help bring it down.'])
  if (input.cholesterol >= 240) out.push(['danger', 'Total cholesterol is high (≥ 240 mg/dL). Discuss a lipid panel with your doctor.'])
  else if (input.cholesterol >= 200) out.push(['warn', 'Cholesterol is borderline high. Fibre, fewer saturated fats and activity can lower it.'])
  if (input.glucose >= 126) out.push(['danger', 'Fasting glucose is in the diabetes range (≥ 126 mg/dL). A confirmatory HbA1c test is recommended.'])
  else if (input.glucose >= 100) out.push(['warn', 'Fasting glucose suggests prediabetes (100–125 mg/dL).'])
  if (input.bmi >= 30) out.push(['warn', 'BMI is in the obesity range. Even 5–10% weight loss meaningfully lowers risk.'])
  if (input.smoking_status === 2) out.push(['danger', 'Quitting smoking is one of the most effective things you can do for your heart, whatever this score says.'])
  if (input.physical_activity <= 1) out.push(['warn', 'Aim for at least 150 minutes of moderate activity per week.'])
  if (input.alcohol_intake === 2) out.push(['warn', 'High alcohol intake raises blood pressure. Consider cutting back.'])
  if (!out.length) out.push(['good', 'Your indicators look healthy. Keep up regular check-ups and an active lifestyle.'])
  return out
}
