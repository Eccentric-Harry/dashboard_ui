import { useState } from 'react'
import { ExternalLink, Pencil, Plus } from 'lucide-react'
import { daysBetween, formatFinish, formatKm, longRunGuide, longRunLadder, raceLabel, racePath, raceWall, type RacePath } from '@/lib/year'
import type { Race, YearState } from '@/types/year'
import { countdown, dayMonth, fullDay, plural } from '../year-format'
import { LongRunLadder } from './long-run-ladder'
import { ConnectionButton } from '@/features/connections/connection-button'
import { yearActions } from '@/store/year-store'
import { Bib, Medal } from './race-art'
import { RaceModal } from './race-modal'

function pathLine(race: Race, path: RacePath): string {
  const need = formatKm(path.needed)
  if (path.verdict === 'ready') return `You’ve already run far enough for this one. Keep it easy and turn up rested.`
  if (path.verdict === 'on-path')
    return `Add a little to one run a week and you’ll get there in time. ${need} km is plenty for a ${raceLabel(race.distanceKm)}.`
  return `It’s close: steady training gets your long run to about ${formatKm(path.reach)} km by then. Plan to run and walk it, or pick the shorter distance. The medal’s real either way.`
}

/** Medals hang from the rail, bibs are pinned below, and empty hooks wait for the distances not run yet. */
export function RacesView({ state, today }: { state: YearState; today: string }) {
  const [editing, setEditing] = useState<Race | 'new' | null>(null)
  const wall = raceWall(state.races, today)
  const guide = longRunGuide(state.runs, today)
  const later = wall.upcoming.slice(1)

  return (
    <>
      <div className="yr-grid">
        <article className="yr-card yr-next-race">
          {wall.next ? (
            <>
              <Bib race={wall.next} />
              <div className="yr-next-body">
                <p className="yr-kicker">Next race</p>
                <h2 className="yr-headline">{countdown(daysBetween(today, wall.next.date))}</h2>
                <p className="yr-sub">
                  {wall.next.name}, {fullDay(wall.next.date)}
                  {wall.next.city ? `, ${wall.next.city}` : ''}
                </p>
                <div className="yr-actions">
                  <button type="button" className="yr-soft-btn" onClick={() => setEditing(wall.next)}>
                    <Pencil size={13} /> Edit
                  </button>
                  {wall.next.url && (
                    <a className="yr-soft-btn" href={wall.next.url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink size={13} /> Race page
                    </a>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="yr-next-body">
              <p className="yr-kicker">Next race</p>
              <h2 className="yr-headline">Nothing pinned yet.</h2>
              <p className="yr-sub">Pick a 5K or 10K six to ten weeks out. A date on the wall gets shoes out of the cupboard.</p>
            </div>
          )}
        </article>

        <article className="yr-card">
          <p className="yr-kicker">Your next long run</p>
          <h2 className="yr-headline">
            Up to {formatKm(guide.next)} <small>km</small>
          </h2>
          <p className="yr-sub">
            {guide.longest == null
              ? 'No runs in the last 30 days, so start short and slow. Connect Strava, or add your runs in Workouts, and this will follow them.'
              : `Your longest in the last 30 days is ${formatKm(guide.longest)} km. One run much longer than that is where injuries start, so go up a step at a time.`}
          </p>
          {wall.next && (
            <div className="yr-well">
              <LongRunLadder weeks={longRunLadder(wall.next, state.runs, today)} />
              <p>{pathLine(wall.next, racePath(wall.next, state.runs, today))}</p>
            </div>
          )}
          <div className="yr-actions">
            <ConnectionButton provider="STRAVA" returnTo="/year?view=races" onChanged={() => void yearActions.load()} />
          </div>
        </article>
      </div>

      <article className="yr-card yr-wall">
        <header className="yr-card-head">
          <div>
            <h2 className="yr-headline is-small">
              {wall.finished.length ? `${plural(wall.finished.length, 'medal')}, ${formatKm(wall.raceKm)} km raced` : 'The first medal goes here'}
            </h2>
          </div>
          <button type="button" className="add-pill yr-add" onClick={() => setEditing('new')}>
            <span className="add-pill-ic" aria-hidden="true">
              <Plus size={16} strokeWidth={2.6} />
            </span>
            Add a race
          </button>
        </header>

        {wall.waiting.map((race) => (
          <button key={race.id} type="button" className="yr-waiting" onClick={() => setEditing(race)}>
            How did <b>{race.name}</b> go? Add your time and hang the medal.
          </button>
        ))}

        <div className="yr-rail" aria-hidden="true" />
        <ul className="yr-medals">
          {wall.finished.map((race) => (
            <li key={race.id}>
              <button type="button" className="yr-medal-btn" onClick={() => setEditing(race)} aria-label={`${race.name}, ${raceLabel(race.distanceKm)}, edit`}>
                <Medal km={race.distanceKm} best={wall.bests.has(race.id)} />
                <b>{race.name}</b>
                <span>
                  {race.finishSeconds ? `${formatFinish(race.finishSeconds)}, ` : ''}
                  {dayMonth(race.date)}
                </span>
                {race.memory && <i>{race.memory}</i>}
              </button>
            </li>
          ))}
          {wall.open.map((label) => (
            <li key={label} className="yr-hook">
              <span aria-hidden="true" />
              <b>First {label}</b>
            </li>
          ))}
        </ul>

        {later.length > 0 && (
          <ul className="yr-pinned" aria-label="Races further out">
            {later.map((race) => (
              <li key={race.id}>
                <button type="button" onClick={() => setEditing(race)} aria-label={`${race.name}, ${fullDay(race.date)}, edit`}>
                  <Bib race={race} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </article>

      {editing && (
        <RaceModal key={editing === 'new' ? 'new' : editing.id} race={editing === 'new' ? null : editing} runs={state.runs} today={today} onClose={() => setEditing(null)} />
      )}
    </>
  )
}
