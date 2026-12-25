import { useTranslation } from 'react-i18next'
import { KEY_ROWS } from '@/lib/keyboardRows'
import { listWeakKeys, type KeyStats } from '@/lib/resultsUtils'

/** 错得最少的键也要一眼看得出和没错的不同，所以底色从这个比例起步 */
const MIN_HEAT = 30
const HEAT_RANGE = 55
/** 底色深到这个程度后，文字要换成背景色才看得清 */
const INVERT_TEXT_HEAT = 60

export function KeyHeatmap({ stats }: { stats: KeyStats }) {
  const { t } = useTranslation()
  const weakKeys = listWeakKeys(stats)
  const mostErrors = weakKeys.length > 0 ? stats[weakKeys[0]].errors : 0
  const title =
    weakKeys.length === 0
      ? t('results.noWeakKeys')
      : t('results.weakKeys', { keys: weakKeys.slice(0, 2).map((k) => k.toUpperCase()).join(' / ') })

  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">{t('results.heatmapHint')}</p>
      <div className="flex flex-col gap-1.5 font-plex">
        {KEY_ROWS.map((row) => (
          <div key={row} className="flex justify-center gap-1 sm:gap-1.5">
            {row.split('').map((key) => {
              const { presses, errors } = stats[key] ?? { presses: 0, errors: 0 }
              const heat = errors > 0 ? MIN_HEAT + (HEAT_RANGE * errors) / mostErrors : 0
              return (
                <span
                  key={key}
                  title={t('results.keyDetail', { key: key.toUpperCase(), presses, errors })}
                  className={`relative flex h-11 min-w-0 basis-11 items-center justify-center rounded-md ${
                    heat >= INVERT_TEXT_HEAT ? 'text-background' : heat > 0 ? 'text-foreground' : 'text-muted-foreground'
                  }`}
                  style={{ background: `color-mix(in srgb, hsl(var(--destructive)) ${heat}%, hsl(var(--card)))` }}
                >
                  {key}
                  {errors > 0 && <span className="absolute right-1 top-0.5 text-[11px] font-medium leading-none">{errors}</span>}
                </span>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}
