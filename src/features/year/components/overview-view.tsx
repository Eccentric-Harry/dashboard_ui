import { useState, type CSSProperties } from 'react'
import { ArrowRight, Check, Pencil, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import type { AppPath } from '@/app/routes'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { daysBetween, openFollowUps, pillarEvidence, raceWall, seasonOf, spanishDay } from '@/lib/year'
import { yearService } from '@/services/year-service'
import { yearActions } from '@/store/year-store'
import type { PillarKey, YearMoment, YearState } from '@/types/year'
import { oneThing } from '../one-thing'
import { focusOf, PILLARS, SEASON_MONTHS, SPANISH_DECK, SUGGESTED_SEASONS } from '../year-content'
import { countdown, dayMonth, plural } from '../year-format'
import type { YearView } from '../year-overview-dashboard'
import { EvidenceModal } from './evidence-modal'
import { PlanModal } from './plan-modal'
import { Bib } from './race-art'

interface OverviewViewProps {
  state: YearState
  today: string
  onNavigate: (pathname: AppPath, search?: string) => void
  openView: (view: YearView) => void
}

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export function OverviewView({ state, today, onNavigate, openView }: OverviewViewProps) {
  const [planning, setPlanning] = useState(false)
  const [adding, setAdding] = useState<PillarKey | null>(null)

  const quarter = seasonOf(today, state.year)
  const seasons = SUGGESTED_SEASONS.map((s) => state.plan?.seasons.find((x) => x.quarter === s.quarter) ?? s)
  const season = seasons[quarter - 1]
  const lead = focusOf(season.lead)
  const thing = oneThing(season.lead, state, today)
  const ahead = Number(today.slice(0, 4)) < state.year
  const handover = state.program && daysBetween(today, state.program.endDate)

  return (
    <>
      <div className="yr-grid is-lead">
        <article className="yr-card yr-season">
          <header className="yr-card-head">
            <p className="yr-kicker">
              {SEASON_MONTHS[quarter - 1]}
              {ahead && `, starts in ${plural(daysBetween(today, `${state.year}-01-01`), 'day')}`}
            </p>
            {state.plan && (
              <button type="button" className="yr-icon-btn" aria-label="Edit your year" onClick={() => setPlanning(true)}>
                <Pencil size={14} />
              </button>
            )}
          </header>
          <h2 className="yr-headline">{lead.headline}</h2>
          <p className="yr-sub">
            {lead.why}
            {season.keep.length > 0 && ` ${season.keep.map((k) => focusOf(k).name).join(' and ')} just ${season.keep.length > 1 ? 'stay' : 'stays'} warm.`}
          </p>

          <div className="yr-well yr-thing">
            <div>
              <p className="yr-kicker">Today’s one thing</p>
              <p className="yr-thing-text">{thing.text}</p>
              <p className="yr-thing-small">Hard day? {thing.small}</p>
            </div>
            <button type="button" className="yr-soft-btn" onClick={() => ('view' in thing.to ? openView(thing.to.view) : onNavigate(thing.to.path))}>
              {thing.action} <ArrowRight size={13} />
            </button>
          </div>

          <ol className="yr-seasons" aria-label="The year’s seasons">
            {seasons.map((s) => {
              const f = focusOf(s.lead)
              return (
                <li key={s.quarter} className={cn(s.quarter === quarter && 'is-now')} aria-current={s.quarter === quarter ? 'step' : undefined}>
                  <f.icon size={15} strokeWidth={2.1} aria-hidden="true" />
                  <b>{f.name}</b>
                  <span>{SEASON_MONTHS[s.quarter - 1]}</span>
                </li>
              )
            })}
          </ol>

          {!state.plan && (
            <div className="yr-actions">
              <button type="button" className="yr-soft-btn is-accent" onClick={() => setPlanning(true)}>
                Make it mine
              </button>
              <span className="yr-hint">This is a suggestion until you do.</span>
            </div>
          )}
          {handover != null && handover >= 0 && handover <= 14 && state.program && (
            <p className="yr-hint">The Lighthouse finishes on {dayMonth(state.program.endDate)}. This carries on from there.</p>
          )}
        </article>

        <article className="yr-card yr-becoming">
          <header className="yr-card-head">
            <div>
              <h2 className="yr-headline is-small">Who you’re becoming</h2>
              <p className="yr-sub">Filled in from what you already log.</p>
            </div>
            <button type="button" className="yr-soft-btn" onClick={() => setAdding('people')}>
              <Plus size={13} /> Add evidence
            </button>
          </header>
          <ul className="yr-pillars">
            {PILLARS.map((p) => {
              const e = pillarEvidence(state, p.key, today)
              return (
                <li key={p.key} style={{ '--hue': p.hue } as CSSProperties}>
                  <span className="yr-pillar-icon" aria-hidden="true">
                    <p.icon size={16} strokeWidth={2.1} />
                  </span>
                  <div className="yr-pillar-text">
                    <b>{state.plan?.statements[p.key] ?? p.statement}</b>
                    <span title={p.source}>
                      {p.name} · {e.last28 === 0 ? 'nothing here yet' : `${plural(e.last28, 'day')} in 4 weeks`}
                    </span>
                  </div>
                  <div className="yr-days" role="img" aria-label={`${plural(e.thisWeek, 'day')} this week`}>
                    {e.week.map((d, i) => (
                      <span key={d.date} className={cn(d.on && 'is-on', d.ahead && 'is-ahead', d.date === today && 'is-today')}>
                        <i>{d.on && <Check size={9} strokeWidth={3.5} />}</i>
                        {DAY_LETTERS[i]}
                      </span>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        </article>
      </div>

      <div className="yr-grid is-thirds">
        <RaceGlance state={state} today={today} onOpen={() => openView('races')} />
        <AskNextGlance moments={state.moments} onOpen={() => openView('hello')} />
        <SpanishGlance state={state} today={today} onOpen={() => openView('spanish')} />
      </div>

      {planning && <PlanModal plan={state.plan} year={state.year} onClose={() => setPlanning(false)} />}
      {adding && <EvidenceModal pillar={adding} today={today} onClose={() => setAdding(null)} />}
    </>
  )
}

function RaceGlance({ state, today, onOpen }: { state: YearState; today: string; onOpen: () => void }) {
  const { next, finished } = raceWall(state.races, today)
  return (
    <article className="yr-card yr-glance has-bib">
      <div>
        <p className="yr-kicker">Race wall</p>
        <h3 className="yr-glance-title">{next ? countdown(daysBetween(today, next.date)) : 'Pin a race'}</h3>
        <p className="yr-sub">{next ? `to ${next.name}` : finished.length ? `${plural(finished.length, 'medal')} up already` : 'A 5K or 10K in the next couple of months'}</p>
        <button type="button" className="yr-soft-btn" onClick={onOpen}>
          See the wall <ArrowRight size={13} />
        </button>
      </div>
      {next && <Bib race={next} />}
    </article>
  )
}

function AskNextGlance({ moments, onOpen }: { moments: YearMoment[]; onOpen: () => void }) {
  const [first] = openFollowUps(moments)
  const asked = async (id: string) => {
    const res = await yearService.markFollowedUp(id)
    if (res.error || !res.data) toast.error(getErrorMessage(res.error, 'Could not save that'))
    else yearActions.applyMoment(res.data)
  }
  return (
    <article className="yr-card yr-glance">
      <p className="yr-kicker">Ask next time</p>
      <h3 className="yr-glance-title">{first ? first.followUp : 'Start one small conversation'}</h3>
      <p className="yr-sub">{first ? `${first.person ?? 'Someone you met'}, ${dayMonth(first.date)}` : 'What you learn about people shows up here.'}</p>
      <div className="yr-actions">
        {first && (
          <button type="button" className="yr-soft-btn" onClick={() => void asked(first.id)}>
            <Check size={13} /> Asked
          </button>
        )}
        <button type="button" className="yr-soft-btn" onClick={onOpen}>
          Hello <ArrowRight size={13} />
        </button>
      </div>
    </article>
  )
}

function SpanishGlance({ state, today, onOpen }: { state: YearState; today: string; onOpen: () => void }) {
  const day = spanishDay(state.kit, SPANISH_DECK, today)
  return (
    <article className="yr-card yr-glance">
      <p className="yr-kicker">Spanish</p>
      <h3 className="yr-glance-title" lang={day.queue[0] ? 'es' : undefined}>
        {day.queue[0]?.es ?? 'Done for today'}
      </h3>
      <p className="yr-sub">{day.queue.length ? `${plural(day.queue.length, 'phrase')} to say out loud today` : `${plural(day.known, 'phrase')} sticking so far`}</p>
      <button type="button" className="yr-soft-btn" onClick={onOpen}>
        Practise <ArrowRight size={13} />
      </button>
    </article>
  )
}
