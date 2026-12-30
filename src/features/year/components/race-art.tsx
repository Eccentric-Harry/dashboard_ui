// The wall's objects: a paper bib for a race ahead, a medal on a ribbon for one finished.
// Colours are literals on purpose — a medal is the same medal in dark mode.
import type { Race } from '@/types/year'
import { raceClass, raceLabel, type RaceClass } from '@/lib/year'
import { dayMonth } from '../year-format'

const RIBBON: Record<RaceClass, { main: string; deep: string }> = {
  '5K': { main: '#93c2a4', deep: '#6fa384' },
  '10K': { main: '#ecb98c', deep: '#cf9360' },
  Half: { main: '#a5b0ea', deep: '#7f89d6' },
  Marathon: { main: '#d996a4', deep: '#b9707f' },
  Other: { main: '#9fc3d6', deep: '#749fb6' },
}

const short = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

export function Medal({ km, best = false }: { km: number; best?: boolean }) {
  const { main, deep } = RIBBON[raceClass(km)]
  const label = raceLabel(km)
  return (
    <svg className="yr-medal" viewBox="0 0 96 150" aria-hidden="true">
      <path d="M22 0h20l14 74H42z" fill={main} />
      <path d="M74 0H54L40 74h14z" fill={deep} />
      <rect x="40" y="68" width="16" height="10" rx="3" fill="#c9ab66" />
      <circle cx="48" cy="108" r="36" fill="#d9bd7a" />
      <circle cx="48" cy="108" r="36" fill="none" stroke="#b99a55" strokeWidth="2" />
      <circle cx="48" cy="108" r="28" fill="#ecd59c" stroke="#c9ab66" strokeWidth="1.5" />
      <text x="48" y={best ? 109 : 114} textAnchor="middle" fontSize={label.length > 5 ? 11 : 17} fontWeight="800" fill="#5c4a1f">
        {label}
      </text>
      {best && (
        <text x="48" y="122" textAnchor="middle" fontSize="8.5" fontWeight="800" letterSpacing="1" fill="#8a6d2b">
          BEST
        </text>
      )}
    </svg>
  )
}

export function Bib({ race }: { race: Pick<Race, 'name' | 'date' | 'distanceKm' | 'bib'> }) {
  const { main, deep } = RIBBON[raceClass(race.distanceKm)]
  const number = race.bib ?? raceLabel(race.distanceKm).toUpperCase()
  return (
    <svg className="yr-bib" viewBox="0 0 220 160" aria-hidden="true">
      <rect x="1" y="1" width="218" height="158" rx="10" fill="#fdfcf7" stroke="#dcd9cc" />
      <path d="M1 11a10 10 0 0 1 10-10h198a10 10 0 0 1 10 10v27H1z" fill={main} />
      <path d="M1 126h218v23a10 10 0 0 1-10 10H11a10 10 0 0 1-10-10z" fill={main} opacity="0.35" />
      <text x="110" y="25" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2a2a24">
        {short(race.name, 24)}
      </text>
      <text x="110" y="100" textAnchor="middle" fontSize={number.length > 6 ? 36 : 54} fontWeight="850" letterSpacing="-1" fill="#1d1f1b">
        {number}
      </text>
      <text x="25" y="147" fontSize="12.5" fontWeight="700" fill="#4a4a40">
        {raceLabel(race.distanceKm)}
      </text>
      <text x="195" y="147" textAnchor="end" fontSize="12.5" fontWeight="700" fill="#4a4a40">
        {dayMonth(race.date)}
      </text>
      {[
        [12, 12],
        [208, 12],
        [12, 148],
        [208, 148],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.2" fill="#e8e6dc" stroke={deep} />
      ))}
    </svg>
  )
}
