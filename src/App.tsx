import { useEffect, useState } from 'react'
import { FlightMap } from './components/FlightMap'
import { Leaderboard } from './components/Leaderboard'
import { SqlPanel } from './components/SqlPanel'
import { SwapDialog } from './components/SwapDialog'
import { TeamFlights } from './components/TeamFlights'
import { TeamLogo } from './components/TeamLogo'
import { query } from './db'
import { fmt, fmtChange, fmtPctChange } from './format'
import resetSql from './sql/reset.sql?raw'
import schemaSql from './sql/schema.sql?raw'
import swapSql from './sql/swap.sql?raw'
import teamSummarySql from './sql/team_summary.sql?raw'
import type { Swap, TeamSummary } from './types'
import './App.css'

function App() {
  const [summary, setSummary] = useState<TeamSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [swaps, setSwaps] = useState<Swap[]>([])
  const [swapOpen, setSwapOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  // Bumped after every swap or reset so each table re-runs its query.
  const [version, setVersion] = useState(0)

  useEffect(() => {
    query<TeamSummary>(teamSummarySql)
      .then(setSummary)
      .catch((err: unknown) => setError(String(err)))
  }, [version])

  async function changeLeague(sql: string, params: string[], nextSwaps: Swap[]) {
    setBusy(true)
    try {
      await query(sql, ...params)
      setSwaps(nextSwaps)
      setVersion((v) => v + 1)
    } catch (err) {
      setError(String(err))
    } finally {
      setBusy(false)
    }
  }

  function handleSwap(a: string, b: string) {
    setSwapOpen(false)
    void changeLeague(swapSql, [a, b], [...swaps, { a, b }])
  }

  function handleReset() {
    void changeLeague(resetSql, [], [])
  }

  const byTeam = new Map(summary?.map((r) => [r.team, r]))
  const selectedTeam = selected ? byTeam.get(selected) : undefined
  const totalMiles = summary?.reduce((sum, r) => sum + r.miles, 0) ?? 0
  const totalChange = summary?.reduce((sum, r) => sum + r.miles_change, 0) ?? 0

  return (
    <main>
      <header>
        <h1>hoop-miles</h1>
        <p className="tagline">
          How far every NBA team flew in the 2025-26 regular season, calculated with SQL running in your
          browser. Swap teams between divisions to see how their travel would change.
        </p>
      </header>

      {error && <p className="status">Something went wrong: {error}</p>}
      {!summary && !error && <p className="status">Loading the season into DuckDB…</p>}

      {summary && (
        <>
          <div className="toolbar">
            <button type="button" className="primary" onClick={() => setSwapOpen(true)} disabled={busy}>
              Swap divisions
            </button>
            {swaps.length > 0 && (
              <>
                <ul className="swap-list" aria-label="Swaps made">
                  {swaps.map((s, i) => {
                    const a = byTeam.get(s.a)!
                    const b = byTeam.get(s.b)!
                    return (
                      <li key={i} className="swap-chip">
                        <TeamLogo logo={a.logo} logoDark={a.logo_dark} size={20} />
                        {a.short_name}
                        <span aria-label="swapped with">⇄</span>
                        <TeamLogo logo={b.logo} logoDark={b.logo_dark} size={20} />
                        {b.short_name}
                      </li>
                    )
                  })}
                </ul>
                <button type="button" onClick={handleReset} disabled={busy}>
                  Reset to real season
                </button>
              </>
            )}
          </div>

          <p className="headline">
            <strong>{fmt(totalMiles)}</strong> miles flown across the league
            {swaps.length > 0 && (
              <>
                {' '}
                (<strong>{fmtChange(totalChange)}</strong> miles,{' '}
                <strong>{fmtPctChange(totalChange, totalMiles - totalChange)}</strong> vs the real season)
              </>
            )}
            . Click a team to see its flights.
          </p>

          <div className="map-heading">
            <h2>{selectedTeam ? `${selectedTeam.name} flights` : 'Every flight in the league'}</h2>
            {selectedTeam && (
              <button type="button" className="link-button" onClick={() => setSelected(null)}>
                Show all teams
              </button>
            )}
          </div>
          <FlightMap team={selectedTeam?.team ?? null} teamName={selectedTeam?.name} version={version} />

          <Leaderboard rows={summary} selected={selected} showChange={swaps.length > 0} onSelect={setSelected} />
          <SqlPanel title="View the SQL for this table" sql={teamSummarySql} />
          <SqlPanel title="View the tables and views it builds on" sql={schemaSql} />
          <SqlPanel title="View the SQL that swaps two teams" sql={swapSql} />

          {selectedTeam && (
            <TeamFlights key={selectedTeam.team} team={selectedTeam.team} name={selectedTeam.name} version={version} />
          )}

          <SwapDialog open={swapOpen} teams={summary} onClose={() => setSwapOpen(false)} onSwap={handleSwap} />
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
          A swapped team takes over the other team's place in the real schedule (same dates, opponents, and
          home/away games), played from its own home arena. Games at neutral sites stay where they were played.
        </p>
        <p>
          <strong>Europe trip:</strong> the Orlando Magic and Memphis Grizzlies played each other in Berlin
          (Jan 15) and London (Jan 18). The trip adds about 8,400 miles to each team's season, which is most of
          why they rank first and second. In a mock season, whichever team takes over the Magic's or Grizzlies'
          place in the schedule makes the trip instead.
        </p>
        <p>
          Game data and team logos: ESPN. Airport locations: OurAirports. Team names and logos are trademarks
          of the NBA and its teams; this is an independent fan project, not affiliated with the NBA. Source
          code on <a href="https://github.com/jabbott248/hoop-miles">GitHub</a>.
        </p>
      </footer>
    </main>
  )
}

export default App
