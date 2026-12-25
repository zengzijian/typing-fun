import { useState, useEffect } from 'react'
import { fetchTopScores, prepareLeaderboardUser, type Score } from '@/lib/leaderboard'
import { useTranslation } from 'react-i18next'

interface Props {
  timeLimit: number
  mode: 'chinese' | 'english'
  refreshKey?: number
}

const RANK_ICON = (i: number) => (i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1))

export function MiniLeaderboard({ timeLimit, mode, refreshKey }: Props) {
  const { t } = useTranslation()
  const [scores, setScores] = useState<Score[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      setHasError(false)
      try {
        const userId = await prepareLeaderboardUser()
        const topScores = await fetchTopScores(timeLimit, mode)
        if (cancelled) return
        setCurrentUserId(userId)
        setScores(topScores)
      } catch (err) {
        if (cancelled) return
        console.error(err)
        setHasError(true)
      }
      setLoading(false)
    }

    load()
    return () => { cancelled = true }
  }, [timeLimit, mode, refreshKey])

  if (loading) {
    return <p className="text-muted-foreground text-xs py-4 text-center">{t('leaderboard.loading')}</p>
  }
  if (hasError) {
    return <p role="alert" className="text-destructive text-xs py-4 text-center">{t('leaderboard.loadError')}</p>
  }
  if (scores.length === 0) {
    return <p className="text-muted-foreground text-xs py-4 text-center">{t('leaderboard.empty')}</p>
  }

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-card border-b border-border text-muted-foreground uppercase tracking-wide">
            <th className="px-3 py-2 text-left w-8">#</th>
            <th className="px-3 py-2 text-left">{t('leaderboard.player')}</th>
            <th className="px-3 py-2 text-right">WPM</th>
            <th className="px-3 py-2 text-right">{t('results.accuracy')}</th>
            <th className="px-3 py-2 text-right">{t('leaderboard.date')}</th>
          </tr>
        </thead>
        <tbody>
          {scores.map((score, i) => {
            const isMe = score.user_id === currentUserId
            return (
              <tr
                key={score.id}
                className={`border-b border-border/50 last:border-0 ${isMe ? 'bg-primary/5' : ''}`}
              >
                <td className="px-3 py-2 font-mono text-muted-foreground">{RANK_ICON(i)}</td>
                <td className="px-3 py-2 font-medium truncate max-w-[120px]">
                  {score.nickname}
                  {isMe && <span className="ml-1.5 text-primary/60">(you)</span>}
                </td>
                <td className="px-3 py-2 text-right font-mono font-semibold text-primary">{score.wpm}</td>
                <td className="px-3 py-2 text-right font-mono text-muted-foreground">{score.accuracy}%</td>
                <td className="px-3 py-2 text-right font-mono text-muted-foreground">{new Date(score.created_at).toLocaleString()}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
