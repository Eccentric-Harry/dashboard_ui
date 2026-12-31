export type AjoMood = 'calm' | 'happy' | 'thinking' | 'listening'

/** Ajo, the ajolote (axolotl) who keeps you company through a lesson. */
export function Ajo({ mood = 'calm', className }: { mood?: AjoMood; className?: string }) {
  return (
    <svg viewBox="0 0 140 116" className={`esl-ajo is-${mood} ${className ?? ''}`} aria-hidden="true">
      <g className="esl-ajo-gills" strokeLinecap="round" strokeWidth="9" fill="none">
        <path d="M34 44 C24 40 17 32 14 22" />
        <path d="M29 57 C19 57 10 53 4 46" />
        <path d="M31 70 C22 74 14 75 7 73" />
        <path d="M106 44 C116 40 123 32 126 22" />
        <path d="M111 57 C121 57 130 53 136 46" />
        <path d="M109 70 C118 74 126 75 133 73" />
      </g>
      <path className="esl-ajo-body" d="M46 88 C44 102 50 113 70 113 C90 113 96 102 94 88 Z" />
      <path className="esl-ajo-skin" d="M70 26 C97 26 114 41 114 60 C114 80 95 92 70 92 C45 92 26 80 26 60 C26 41 43 26 70 26 Z" />
      <ellipse className="esl-ajo-blush" cx="41" cy="69" rx="7" ry="4.5" />
      <ellipse className="esl-ajo-blush" cx="99" cy="69" rx="7" ry="4.5" />
      {mood === 'happy' ? (
        <g className="esl-ajo-line" fill="none" strokeWidth="4" strokeLinecap="round">
          <path d="M43 58 C46 52 53 52 56 58" />
          <path d="M84 58 C87 52 94 52 97 58" />
        </g>
      ) : (
        <g className="esl-ajo-eyes">
          <circle cx={mood === 'thinking' ? 52 : 50} cy={mood === 'thinking' ? 53 : 56} r="5" />
          <circle cx={mood === 'thinking' ? 92 : 90} cy={mood === 'thinking' ? 53 : 56} r="5" />
        </g>
      )}
      {mood === 'happy' ? (
        <path className="esl-ajo-mouth" d="M58 67 C61 80 79 80 82 67 Z" />
      ) : mood === 'listening' ? (
        <ellipse className="esl-ajo-mouth" cx="70" cy="72" rx="4.5" ry="5.5" />
      ) : (
        <path className="esl-ajo-line" d={mood === 'thinking' ? 'M64 72 C68 74 73 74 77 71' : 'M60 69 C64 76 76 76 80 69'} fill="none" strokeWidth="4" strokeLinecap="round" />
      )}
    </svg>
  )
}
