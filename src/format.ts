export const fmt = (n: number) => n.toLocaleString('en-US')

/** "+1,234" / "-567" / "0" */
export const fmtChange = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n))

/** "2025-12-09" -> "Dec 9" */
export function formatDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
