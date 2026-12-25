import { useTranslation } from 'react-i18next'

export interface PaceTarget {
  /** null 表示和自己的最好成绩比 */
  name: string | null
  wpm: number
}

interface Props {
  timeLeft: number
  timeLimit: number
  isActive: boolean
  wpm: number
  accuracy: number | null
  combo: number
  correctCount: number
  target: PaceTarget | null
  practiceCount: number
}

const HOT_COMBO = 10

export function LiveStats({ timeLeft, timeLimit, isActive, wpm, accuracy, combo, correctCount, target, practiceCount }: Props) {
  const { t } = useTranslation()

  const describePace = (): string => {
    if (practiceCount > 0) return t('typing.practicing', { count: practiceCount })
    if (!target) return t(isActive ? 'typing.paceFirstRun' : 'typing.paceNone')
    const name = target.name ?? t('typing.personalBest')
    if (!isActive) return t(target.name ? 'typing.paceChallenge' : 'typing.paceReady', { name, wpm: target.wpm })
    const lead = correctCount - (target.wpm * (timeLimit - timeLeft)) / 60
    const words = Math.round(Math.abs(lead))
    if (words === 0) return t('typing.paceEven', { name })
    return t(lead > 0 ? 'typing.paceAhead' : 'typing.paceBehind', { name, words })
  }

  return (
    <section aria-label={t('typing.liveStats')} className="flex flex-col gap-3 font-plex [@media(max-width:639px)_and_(max-height:740px)]:gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-10 gap-y-2">
        <div className="text-4xl font-medium leading-none tabular-nums text-primary sm:text-6xl">
          {timeLeft}<span className="text-xl">s</span>
        </div>
        <dl className={`flex gap-x-7 text-base text-muted-foreground sm:gap-x-9 ${isActive ? '' : '[@media(max-width:639px)_and_(max-height:600px)]:hidden'}`}>
          <Stat label="WPM" value={String(wpm)} />
          <Stat label={t('results.accuracy')} value={accuracy === null ? '–' : `${accuracy}%`} />
          <Stat label={t('typing.combo')} value={String(combo)} highlight={combo >= HOT_COMBO} />
        </dl>
      </div>
      <div className="h-1 rounded-full bg-border">
        <div
          className={`h-1 rounded-full bg-primary ${isActive ? 'transition-[width] duration-1000 ease-linear motion-reduce:transition-none' : ''}`}
          style={{ width: `${(timeLeft / timeLimit) * 100}%` }}
        />
      </div>
      <p className={`min-h-6 text-sm text-muted-foreground sm:text-base ${isActive ? '' : '[@media(max-width:340px)_and_(max-height:600px)]:hidden'}`}>
        {describePace()}
      </p>
    </section>
  )
}

function Stat({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-sm sm:text-base">{label}</dt>
      <dd className={`min-w-[2ch] text-2xl font-medium tabular-nums ${highlight ? 'text-primary' : 'text-foreground'}`}>{value}</dd>
    </div>
  )
}
