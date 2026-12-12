import { useEffect, useState } from 'react'
import { query } from '../db'
import { fmt, formatDate } from '../format'
import teamFlightsSql from '../sql/team_flights.sql?raw'
import type { Flight } from '../types'
import { SqlPanel } from './SqlPanel'

type Props = {
  team: string
  name: string
  /** Changes whenever the league changes, so the flights are re-queried. */
  version: number
}

/** Every flight one team takes in the season, in order. */
export function TeamFlights({ team, name, version }: Props) {
  const [flights, setFlights] = useState<Flight[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    query<Flight>(teamFlightsSql, team)
      .then((rows) => !cancelled && setFlights(rows))
      .catch((err: unknown) => !cancelled && setError(String(err)))
    return () => {
      cancelled = true
    }
  }, [team, version])

  if (error) return <p className="status">Could not load flights: {error}</p>
  if (!flights) return <p className="status">Loading {name} flights…</p>

  return (
    <section>
      <h2>{name}: every flight of the season</h2>
      <div className="table-wrap">
        <table className="flights">
          <thead>
            <tr>
              <th>Date</th>
              <th>From</th>
              <th>To</th>
              <th>Next game</th>
              <th className="num">Miles</th>
              <th className="num">Season total</th>
            </tr>
          </thead>
          <tbody>
            {flights.map((f) => (
              <tr key={`${f.flight_date}-${f.destination}`}>
                <td>{formatDate(f.flight_date)}</td>
                <td title={f.origin_city}>{f.origin}</td>
                <td title={f.destination_city}>{f.destination}</td>
                <td>{f.next_game}</td>
                <td className="num">{fmt(f.miles)}</td>
                <td className="num">{fmt(f.season_miles)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SqlPanel title="View the SQL for this table" sql={teamFlightsSql} />
    </section>
  )
}
