import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RankedScore } from '@/lib/leaderboard'

interface Props {
  scores: RankedScore[]
  currentUserId: string | null
}

const BIN_WIDTH = 5
const MAX_BINS = 24
/** 一列超过这么多点就放不下，整张图改画柱子 */
const MAX_DOTS_PER_BIN = 9
const LABEL_EVERY = 4
const PODIUM = 3

/** 每个人一个点，按 WPM 排在横轴上；人多时退化成柱状图 */
export function SpeedDistribution({ scores, currentUserId }: Props) {
  const { t } = useTranslation()
  const [hovered, setHovered] = useState<string | null>(null)

  const bins = useMemo(() => {
    const speeds = scores.map((s) => s.wpm)
    const lowest = Math.min(...speeds)
    const highest = Math.max(...speeds)
    const width = Math.max(BIN_WIDTH, Math.ceil((highest - lowest + 1) / MAX_BINS / BIN_WIDTH) * BIN_WIDTH)
    // 两端各留一格，点不贴边
    const start = Math.max(0, Math.floor(lowest / width) - 1) * width
    const count = Math.floor((highest - start) / width) + 2
    return Array.from({ length: count }, (_, i) => {
      const from = start + i * width
      return { from, to: from + width - 1, members: scores.filter((s) => s.wpm >= from && s.wpm < from + width) }
    })
  }, [scores])

  const tallest = Math.max(...bins.map((b) => b.members.length))
  const isDense = tallest > MAX_DOTS_PER_BIN
  const describe = (s: RankedScore) => `#${s.rank} ${s.nickname} · ${s.wpm} WPM`

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="text-lg font-semibold text-foreground">{t('leaderboard.distribution')}</h2>
        <p className="text-sm text-muted-foreground">
          {hovered ?? t(isDense ? 'leaderboard.barHint' : 'leaderboard.dotHint')}
        </p>
      </div>
      <div className={`flex items-end gap-0.5 border-b border-border ${isDense ? 'h-36' : 'min-h-16'}`} onMouseLeave={() => setHovered(null)}>
        {bins.map((bin) => {
          const hasMe = bin.members.some((s) => s.user_id === currentUserId)
          if (isDense) {
            return (
              <div
                key={bin.from}
                className="flex h-full flex-1 items-end"
                onMouseEnter={() => setHovered(t('leaderboard.binDetail', { from: bin.from, to: bin.to, count: bin.members.length }))}
              >
                <div
                  className={`w-full rounded-t ${hasMe ? 'bg-primary' : 'bg-muted-foreground/50'}`}
                  style={{ height: `${(bin.members.length / tallest) * 100}%` }}
                />
              </div>
            )
          }
          return (
            <div key={bin.from} className="flex flex-1 flex-col-reverse items-center gap-1 pb-1.5">
              {bin.members.map((s) => (
                <span
                  key={s.id}
                  title={describe(s)}
                  onMouseEnter={() => setHovered(describe(s))}
                  className={`shrink-0 rounded-full ${
                    s.user_id === currentUserId
                      ? 'order-first h-4 w-4 bg-foreground ring-2 ring-primary ring-offset-2 ring-offset-background'
                      : `h-2.5 w-2.5 ${s.rank <= PODIUM ? 'bg-primary' : 'bg-muted-foreground/60'}`
                  }`}
                />
              ))}
            </div>
          )
        })}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex gap-0.5 font-plex text-xs text-muted-foreground">
        {bins.map((bin, i) => (
          <span key={bin.from} className="flex-1 overflow-visible whitespace-nowrap text-center">
            {i % LABEL_EVERY === 0 ? bin.from : ''}
          </span>
        ))}
      </div>
    </section>
  )
}
