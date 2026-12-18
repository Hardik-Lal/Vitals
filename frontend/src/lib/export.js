export function downloadCSV(rows) {
  const cols = ['timestamp', 'age', 'gender', 'bmi', 'blood_pressure', 'diastolic', 'cholesterol', 'glucose',
    'smoking_status', 'physical_activity', 'alcohol_intake', 'probability', 'risk_level']
  const lines = [cols.join(',')].concat(rows.map(h =>
    cols.map(c => c === 'timestamp' ? h.timestamp : c in h.result ? h.result[c] : h.input[c] ?? '').join(',')))
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: 'vitals-history.csv' }).click()
  URL.revokeObjectURL(url)
}
