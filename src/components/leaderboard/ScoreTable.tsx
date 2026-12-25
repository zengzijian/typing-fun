import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import type { RankedScore } from '@/lib/leaderboard'
import { formatRelativeTime } from '@/lib/relativeTime'

interface Props {
  rows: RankedScore[]
  fastestWpm: number
  currentUserId: string | null
  onChallenge: (score: RankedScore) => void
  onImprove: () => void
}

const PODIUM = 3

export function ScoreTable({ rows, fastestWpm, currentUserId, onChallenge, onImprove }: Props) {
  const { t, i18n } = useTranslation()
  const cell = 'px-1.5 py-2 first:pl-3 last:pr-3 sm:px-4 sm:first:pl-4 sm:last:pr-4'

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <table className="w-full table-fixed text-base">
        <thead>
          <tr className="border-b border-border text-left text-sm text-muted-foreground [&>th]:py-3 [&>th]:font-medium">
            <th scope="col" className={`${cell} w-12 sm:w-20`}>#</th>
            <th scope="col" className={cell}>{t('leaderboard.player')}</th>
            <th scope="col" className={`${cell} w-12 sm:w-[34%]`}>WPM</th>
            <th scope="col" className={`${cell} hidden w-24 sm:table-cell`}>{t('results.accuracy')}</th>
            <th scope="col" className={`${cell} hidden w-32 md:table-cell`}>{t('leaderboard.date')}</th>
            <th scope="col" className={`${cell} w-[6.75rem] sm:w-36`}><span className="sr-only">{t('leaderboard.action')}</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((score) => {
            const isMe = score.user_id === currentUserId
            const isPodium = score.rank <= PODIUM
            return (
              <tr key={score.id} className={`border-b border-border last:border-0 ${isMe ? 'bg-primary/15' : ''}`}>
                <td className={`${cell} font-plex font-medium tabular-nums ${isPodium ? 'text-2xl text-primary' : 'text-muted-foreground'}`}>
                  {score.rank}
                </td>
                <th scope="row" className={`${cell} text-left font-medium text-foreground`}>
                  <span className="block break-words sm:truncate" title={score.nickname}>
                    {score.nickname}
                    {isMe && <span className="text-primary"> ({t('leaderboard.you')})</span>}
                  </span>
                </th>
                <td className={cell}>
                  <div className="flex items-center gap-3">
                    <span className="w-9 font-plex font-medium tabular-nums text-foreground">{score.wpm}</span>
                    <span aria-hidden="true" className="hidden h-1.5 flex-1 rounded-full bg-border sm:block">
                      <span
                        className={`block h-1.5 rounded-full ${isMe || isPodium ? 'bg-primary' : 'bg-muted-foreground'}`}
                        style={{ width: `${(score.wpm / fastestWpm) * 100}%` }}
                      />
                    </span>
                  </div>
                </td>
                <td className={`${cell} hidden font-plex tabular-nums text-muted-foreground sm:table-cell`}>{score.accuracy}%</td>
                <td
                  className={`${cell} hidden text-sm text-muted-foreground md:table-cell`}
                  title={new Date(score.created_at).toLocaleString(i18n.language)}
                >
                  {formatRelativeTime(score.created_at, i18n.language)}
                </td>
                <td className={`${cell} text-right`}>
                  <Button
                    variant="secondary"
                    className="h-11 px-3 sm:px-4"
                    aria-label={isMe ? undefined : t('leaderboard.challengeLabel', { name: score.nickname, wpm: score.wpm })}
                    onClick={() => (isMe ? onImprove() : onChallenge(score))}
                  >
                    {t(isMe ? 'leaderboard.improve' : 'leaderboard.challenge')}
                  </Button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
