import { useEffect, useState } from 'react'
import { query } from './db'
import './App.css'

type Status = { version: string } | { error: string } | null

function App() {
  const [status, setStatus] = useState<Status>(null)

  useEffect(() => {
    query<{ version: string }>('SELECT version() AS version')
      .then(([row]) => setStatus({ version: row.version }))
      .catch((err: unknown) => setStatus({ error: String(err) }))
  }, [])

  return (
    <main>
      <h1>hoop-miles</h1>
      <p className="tagline">How far basketball teams fly in a season, calculated with SQL.</p>
      <p className="status">
        {status === null && 'Starting the in-browser SQL engine…'}
        {status !== null && 'version' in status && `DuckDB ${status.version} is running in your browser.`}
        {status !== null && 'error' in status && `Could not start DuckDB: ${status.error}`}
      </p>
    </main>
  )
}

export default App
