import { useEffect, useRef, useState } from 'react'
import type { TeamSummary } from '../types'
import { TeamLogo } from './TeamLogo'

type Props = {
  open: boolean
  teams: TeamSummary[]
  onClose: () => void
  onSwap: (a: string, b: string) => void
}

const CONFERENCES = ['East', 'West']

/** Pop-up for picking two teams from different divisions to trade places. */
export function SwapDialog({ open, teams, onClose, onSwap }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [picks, setPicks] = useState<string[]>([])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      setPicks([])
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const byTeam = new Map(teams.map((t) => [t.team, t]))
  const first = picks[0] ? byTeam.get(picks[0]) : undefined
  const [a, b] = picks.map((p) => byTeam.get(p)!)

  function toggle(team: TeamSummary) {
    if (picks.includes(team.team)) {
      setPicks(picks.filter((p) => p !== team.team))
    } else if (picks.length < 2) {
      setPicks([...picks, team.team])
    } else {
      setPicks([picks[0], team.team])
    }
  }

  const divisions = (conference: string) => [
    ...new Set(teams.filter((t) => t.conference === conference).map((t) => t.division)),
  ].sort()

  return (
    <dialog ref={dialogRef} className="swap-dialog" onClose={onClose} aria-labelledby="swap-title">
      <h2 id="swap-title">Swap two teams</h2>
      <p className="hint">
        Pick two teams from different divisions. Each moves into the other's division and plays its
        schedule from its own home arena.
      </p>

      <div className="conferences">
        {CONFERENCES.map((conference) => (
          <section key={conference} className="conference">
            <h3>{conference}</h3>
            <div className="divisions">
              {divisions(conference).map((division) => (
                <div key={division} className="division">
                  <h4>{division}</h4>
                  {teams
                    .filter((t) => t.conference === conference && t.division === division)
                    .sort((x, y) => x.name.localeCompare(y.name))
                    .map((t) => {
                      const selected = picks.includes(t.team)
                      const sameDivision = !!first && !selected && first.division === t.division
                      return (
                        <button
                          key={t.team}
                          type="button"
                          className={`team-pick${selected ? ' selected' : ''}`}
                          aria-pressed={selected}
                          disabled={sameDivision}
                          title={sameDivision ? `Already in the ${first.division} with the ${first.name}` : t.name}
                          onClick={() => toggle(t)}
                        >
                          <TeamLogo logo={t.logo} logoDark={t.logo_dark} size={28} />
                          <span>{t.short_name}</span>
                        </button>
                      )
                    })}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <p className="swap-preview" aria-live="polite">
        {!a && 'Choose the first team.'}
        {a && !b && `${a.name} selected. Choose a team from another division.`}
        {a && b && (
          <>
            <strong>{a.short_name}</strong> → {b.conference} {b.division} · <strong>{b.short_name}</strong> →{' '}
            {a.conference} {a.division}
          </>
        )}
      </p>

      <div className="dialog-actions">
        <button type="button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="primary" disabled={!a || !b} onClick={() => a && b && onSwap(a.team, b.team)}>
          Swap teams
        </button>
      </div>
    </dialog>
  )
}
