/** Collapsible panel that shows the SQL behind a table. */
export function SqlPanel({ title, sql }: { title: string; sql: string }) {
  return (
    <details className="sql">
      <summary>{title}</summary>
      <pre>
        <code>{sql.trim()}</code>
      </pre>
    </details>
  )
}
