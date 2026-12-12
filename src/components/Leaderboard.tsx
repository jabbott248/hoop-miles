import { fmt, fmtChange } from '../format'
import type { TeamSummary } from '../types'
import { TeamLogo } from './TeamLogo'

type Props = {
  rows: TeamSummary[]
  selected: string | null
  showChange: boolean
  onSelect: (team: string) => void
}

/** All 30 teams ranked by miles flown. */
export function Leaderboard({ rows, selected, showChange, onSelect }: Props) {
  return (
    <div className="table-wrap">
      <table className="leaderboard">
        <thead>
          <tr>
            <th className="num">#</th>
            <th>Team</th>
            <th>Division</th>
            <th className="num">Miles</th>
            {showChange && <th className="num">vs real season</th>}
            <th className="num">Flights</th>
            <th className="num">Longest flight</th>
            <th className="num" title="Games on consecutive nights">
              Back-to-backs
            </th>
            <th className="num" title="Back-to-backs with a flight between the two games">
              …with a flight
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.team}
              className={[r.team === selected && 'selected', r.is_swapped && 'swapped'].filter(Boolean).join(' ')}
              onClick={() => onSelect(r.team)}
            >
              <td className="num">{r.rank}</td>
              <td>
                <button type="button" className="team-link" onClick={() => onSelect(r.team)}>
                  <TeamLogo logo={r.logo} logoDark={r.logo_dark} />
                  {r.name}
                </button>
              </td>
              <td>
                {r.conference} · {r.division}
                {r.is_swapped && <span className="badge">moved</span>}
              </td>
              <td className="num strong">{fmt(r.miles)}</td>
              {showChange && (
                <td className={`num change${r.miles_change > 0 ? ' up' : r.miles_change < 0 ? ' down' : ''}`}>
                  {fmtChange(r.miles_change)}
                </td>
              )}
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
