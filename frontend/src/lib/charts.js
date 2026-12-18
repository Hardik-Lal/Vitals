// Register only the Chart.js pieces we use (smaller bundle than `registerables`).
import {
  Chart, LineController, LineElement, PointElement, BarController, BarElement, DoughnutController,
  ArcElement, ScatterController, LinearScale, CategoryScale, Filler, Tooltip, Legend,
} from 'chart.js'

Chart.register(LineController, LineElement, PointElement, BarController, BarElement, DoughnutController,
  ArcElement, ScatterController, LinearScale, CategoryScale, Filler, Tooltip, Legend)

Chart.defaults.font.family = 'DM Sans, system-ui, sans-serif'
Chart.defaults.font.size = 11
Chart.defaults.color = 'rgba(15,23,42,0.45)'
Chart.defaults.plugins.tooltip.backgroundColor = '#0f172a'
Chart.defaults.plugins.tooltip.padding = 10
Chart.defaults.plugins.tooltip.cornerRadius = 8

export const pctTick = v => `${Math.round(v * 100)}%`
export const grid = { color: 'rgba(15,23,42,0.05)' }
