import { lazy, Suspense, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { loadSpeedChart } from '@/lib/loadResultsChart'
import { findPeak, type SpeedPoint, type TypingEvent } from '@/lib/resultsUtils'

const SpeedChart = lazy(() => loadSpeedChart().then((m) => ({ default: m.SpeedChart })))

const CHART_HEIGHT = 210

interface Props {
  curve: SpeedPoint[]
  events: TypingEvent[]
  timeLimit: number
  personalBest: number | null
}

/** 速度曲线，下方一行标出每个错词出现的时刻；左侧 40px 对齐图表纵轴 */
export function SpeedSection({ curve, events, timeLimit, personalBest }: Props) {
  const { t } = useTranslation()
  const peak = useMemo(() => findPeak(curve), [curve])
  const mistakes = events.filter((e) => !e.correct)

  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold text-foreground">
        {peak ? t('results.peak', { second: peak.second, wpm: peak.wpm }) : t('results.chart')}
      </h2>
      <div style={{ minHeight: CHART_HEIGHT }}>
        <ErrorBoundary fallback={<p className="text-sm text-muted-foreground">{t('common.loadFailed')}</p>}>
          <Suspense fallback={null}>
            <SpeedChart curve={curve} events={events} personalBest={personalBest} height={CHART_HEIGHT} />
          </Suspense>
        </ErrorBoundary>
      </div>
      <div className="relative ml-10 h-6">
        {mistakes.length > 0 && (
          <span className="absolute -left-10 top-1 text-xs text-muted-foreground">{t('results.errors')}</span>
        )}
        {mistakes.map((e, i) => (
          <span
            key={i}
            title={`${Math.round(e.elapsed)}s ${e.display}`}
            className="absolute top-1 h-4 w-[3px] rounded-sm bg-destructive"
            style={{ left: `${(e.elapsed / timeLimit) * 100}%` }}
          />
        ))}
      </div>
      <div aria-hidden="true" className="ml-10 flex justify-between font-plex text-xs text-muted-foreground">
        <span>0s</span>
        <span>{timeLimit / 2}s</span>
        <span>{timeLimit}s</span>
      </div>
    </section>
  )
}
