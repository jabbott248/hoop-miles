import { useEffect, useState } from 'react'
import { query } from './db'
import schemaSql from './sql/schema.sql?raw'
import teamSummarySql from './sql/team_summary.sql?raw'
import teamFlightsSql from './sql/team_flights.sql?raw'
import './App.css'

type TeamSummary = {
  rank: number
  team: string
  name: string
  conference: string
  division: string
  miles: number
  flights: number
  longest_flight: number
  back_to_backs: number
  back_to_backs_with_flight: number
}

type Flight = {
  flight_date: string
  origin: string
  origin_city: string
  destination: string
  destination_city: string
  miles: number
  season_miles: number
  next_game: string
}

const fmt = (n: number) => n.toLocaleString('en-US')

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function SqlPanel({ title, sql }: { title: string; sql: string }) {
  return (
    <details className="sql">
      <summary>{title}</summary>
      <pre>
        <code>{sql.trim()}</code>
      </pre>
    </details>
  )
}

function Leaderboard({
  rows,
  selected,
  onSelect,
}: {
  rows: TeamSummary[]
  selected: string | null
  onSelect: (team: string) => void
}) {
  return (
    <div className="table-wrap">
      <table className="leaderboard">
        <thead>
          <tr>
            <th className="num">#</th>
            <th>Team</th>
            <th>Division</th>
            <th className="num">Miles</th>
            <th className="num">Flights</th>
            <th className="num">Longest flight</th>
            <th className="num" title="Games on consecutive nights">Back-to-backs</th>
            <th className="num" title="Back-to-backs with a flight between the two games">…with a flight</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.team}
              className={r.team === selected ? 'selected' : undefined}
              onClick={() => onSelect(r.team)}
            >
              <td className="num">{r.rank}</td>
              <td>
                <button type="button" className="team-link" onClick={() => onSelect(r.team)}>
                  {r.name}
                </button>
              </td>
              <td>
                {r.conference} · {r.division}
              </td>
              <td className="num strong">{fmt(r.miles)}</td>
              <td className="num">{r.flights}</td>
              <td className="num">{fmt(r.longest_flight)} mi</td>
              <td className="num">{r.back_to_backs}</td>
              <td className="num">{r.back_to_backs_with_flight}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TeamFlights({ team, name }: { team: string; name: string }) {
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
  }, [team])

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

function App() {
  const [summary, setSummary] = useState<TeamSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    query<TeamSummary>(teamSummarySql)
      .then(setSummary)
      .catch((err: unknown) => setError(String(err)))
  }, [])

  const selectedTeam = summary?.find((r) => r.team === selected)
  const totalMiles = summary?.reduce((sum, r) => sum + r.miles, 0) ?? 0

  return (
    <main>
      <header>
        <h1>hoop-miles</h1>
        <p className="tagline">
          How far every NBA team flew in the 2025-26 regular season, calculated with SQL running in your
          browser.
        </p>
      </header>

      {error && <p className="status">Something went wrong: {error}</p>}
      {!summary && !error && <p className="status">Loading the season into DuckDB…</p>}

      {summary && (
        <>
          <p className="headline">
            <strong>{fmt(totalMiles)}</strong> miles flown across the league. Click a team to see each flight.
          </p>
          <Leaderboard rows={summary} selected={selected} onSelect={setSelected} />
          <SqlPanel title="View the SQL for this table" sql={teamSummarySql} />
          <SqlPanel title="View the tables and views it builds on" sql={schemaSql} />
          {selectedTeam && <TeamFlights key={selectedTeam.team} team={selectedTeam.team} name={selectedTeam.name} />}
        </>
      )}

      <footer>
        <p>
          Flights are modeled from the schedule: each team starts and ends the season at home and flies
          straight from one game city to the next, airport to airport. Cities that share an airport (New York
          and Brooklyn, the two Los Angeles arenas) count as a bus ride. Includes the NBA Cup games in Las
          Vegas and the international games in Mexico City, Berlin, and London.
        </p>
        <p>
          Game data: ESPN. Airport locations: OurAirports. Source code on{' '}
          <a href="https://github.com/jabbott248/hoop-miles">GitHub</a>.
        </p>
      </footer>
    </main>
  )
}

export default App
