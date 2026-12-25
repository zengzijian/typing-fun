import { lazy, Suspense, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { loadResultsChart } from '@/lib/loadResultsChart'
import { ErrorBoundary } from './ErrorBoundary'

const ResultsChart = lazy(() => loadResultsChart().then((m) => ({ default: m.ResultsChart })))

export function LazyResultsChart(props: ComponentProps<typeof ResultsChart> & { height: number }) {
  const { t } = useTranslation()
  return (
    <div style={{ minHeight: props.height }}>
      <ErrorBoundary fallback={<p className="text-xs text-muted-foreground">{t('common.loadFailed')}</p>}>
        <Suspense fallback={null}>
          <ResultsChart {...props} />
        </Suspense>
      </ErrorBoundary>
    </div>
  )
}
