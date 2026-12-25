import { useMemo } from 'react'
import { RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { KeyHeatmap } from '@/components/results/KeyHeatmap'
import { PlacementPanel } from '@/components/results/PlacementPanel'
import { SpeedSection } from '@/components/results/SpeedSection'
import { WrongWords } from '@/components/results/WrongWords'
import { useCountUp } from '@/hooks/useCountUp'
import type { Rival } from '@/lib/challenge'
import {
  computeAccuracy,
  computeConsistency,
  computeMaxCombo,
  computeSpeedCurve,
  listWrongWords,
  type KeyStats,
  type TypingEvent,
} from '@/lib/resultsUtils'
import type { GameWord, TypingMode } from '@/lib/typingWords'

type Props = {
  events: TypingEvent[]
  keyStats: KeyStats
  timeLimit: number
  wpm: number
  correctCount: number
  totalCount: number
  mode: TypingMode
  /** 开局时的最好成绩 */
  personalBest: number | null
  rival: Rival | null
  isPractice: boolean
  onRetry: () => void
  onPractice: (words: GameWord[]) => void
}

export function TypingResults(props: Props) {
  const { events, keyStats, timeLimit, wpm, correctCount, totalCount, mode, personalBest, rival, isPractice, onRetry, onPractice } = props
  const { t } = useTranslation()
  const shownWpm = useCountUp(wpm)
  const curve = useMemo(() => computeSpeedCurve(events, timeLimit), [events, timeLimit])
  const wrongWords = useMemo(() => listWrongWords(events), [events])
  const accuracy = computeAccuracy(correctCount, totalCount)

  const describeResult = (): string => {
    if (isPractice) return t('results.practiceDone')
    if (rival) {
      const gap = wpm - rival.wpm
      if (gap === 0) return t('results.rivalTied', { name: rival.name })
      return t(gap > 0 ? 'results.rivalWon' : 'results.rivalLost', { name: rival.name, gap: Math.abs(gap) })
    }
    if (wpm === 0) return t('results.nothingTyped')
    if (personalBest === null) return t('results.firstRecord')
    const delta = wpm - personalBest
    if (delta === 0) return t('results.bestTied')
    return delta > 0 ? t('results.newBest', { gap: delta }) : t('results.belowBest', { best: personalBest, gap: -delta })
  }

  const facts = [
    { label: t('results.accuracy'), value: `${accuracy}%` },
    { label: t('results.consistency'), value: `${computeConsistency(curve)}%` },
    { label: t('results.maxCombo'), value: computeMaxCombo(events) },
    { label: t('results.correct'), value: correctCount },
  ]

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 pb-14 pt-6 sm:px-6">
      <section className="result-item flex flex-wrap items-end justify-between gap-x-14 gap-y-8">
        <div>
          <h1 className="flex items-end gap-4 font-plex">
            <span className="text-[clamp(6.5rem,14vw,11rem)] font-medium leading-[0.85] tracking-tighter tabular-nums text-primary">
              {shownWpm}
            </span>
            <span className="text-2xl font-normal text-muted-foreground">WPM</span>
          </h1>
          <p className="mt-6 text-xl text-foreground">{describeResult()}</p>
        </div>
        <div className="flex flex-col gap-6">
          <dl className="flex flex-wrap gap-x-5 gap-y-4 sm:gap-x-8">
            {facts.map(({ label, value }) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-plex text-2xl font-medium tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={onRetry} className="h-12 text-base">
              <RotateCw />
              {t('results.retry')}
            </Button>
            {wrongWords.length > 0 && (
              <Button
                size="lg"
                variant="secondary"
                className="h-12 px-5 text-base"
                onClick={() => onPractice(wrongWords.map(({ display, target }) => ({ display, target })))}
              >
                {t('results.practiceWrong', { count: wrongWords.length })}
              </Button>
            )}
          </div>
        </div>
      </section>

      {events.length > 0 && (
        <>
          <div className="result-item" style={{ animationDelay: '80ms' }}>
            <SpeedSection curve={curve} events={events} timeLimit={timeLimit} personalBest={personalBest} />
          </div>
          <div className="result-item grid gap-x-14 gap-y-10 lg:grid-cols-2" style={{ animationDelay: '160ms' }}>
            <KeyHeatmap stats={keyStats} />
            <WrongWords words={wrongWords} />
          </div>
        </>
      )}

      {!isPractice && correctCount > 0 && (
        <section className="result-item border-t border-border pt-8" style={{ animationDelay: '240ms' }}>
          <PlacementPanel wpm={wpm} accuracy={accuracy} timeLimit={timeLimit} mode={mode} />
        </section>
      )}
    </div>
  )
}
