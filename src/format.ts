export const fmt = (n: number) => n.toLocaleString('en-US')

/** "+1,234" / "-567" / "0" */
export const fmtChange = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n))

/** Percent change from `base`: "+1.2%" / "-0.4%" / "0.0%" */
export function fmtPctChange(change: number, base: number) {
  const pct = base === 0 ? 0 : (change / base) * 100
  const text = Math.abs(pct).toFixed(1)
  return text === '0.0' ? '0.0%' : `${pct > 0 ? '+' : '-'}${text}%`
}

/** "2025-12-09" -> "Dec 9" */
export function formatDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
