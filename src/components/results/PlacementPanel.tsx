import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { fetchBestScores, placeScore, prepareLeaderboardUser, type RankedScore } from '@/lib/leaderboard'
import { getStoredNickname, NICKNAME_MAX_LENGTH, submitScore } from '@/lib/submitScore'
import type { TypingMode } from '@/lib/typingWords'

interface Props {
  wpm: number
  accuracy: number
  timeLimit: number
  mode: TypingMode
}

type Board = { status: 'loading' } | { status: 'error' } | { status: 'ready'; scores: RankedScore[]; userId: string | null }

/** 这局成绩放进榜单排第几，以及直接在页面里上榜 */
export function PlacementPanel({ wpm, accuracy, timeLimit, mode }: Props) {
  const { t } = useTranslation()
  const [board, setBoard] = useState<Board>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [nickname, setNickname] = useState(getStoredNickname)
  const [submission, setSubmission] = useState<'idle' | 'submitting' | 'done' | 'error'>('idle')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const userId = await prepareLeaderboardUser()
        const scores = await fetchBestScores(timeLimit, mode)
        if (!cancelled) setBoard({ status: 'ready', scores, userId })
      } catch (err) {
        console.error(err)
        if (!cancelled) setBoard({ status: 'error' })
      }
    }
    load()
    return () => { cancelled = true }
  }, [timeLimit, mode, reloadKey])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = nickname.trim()
    if (!trimmed || submission === 'submitting') return
    setSubmission('submitting')
    try {
      await submitScore({ nickname: trimmed, wpm, accuracy, timeLimit, mode })
      setSubmission('done')
    } catch (err) {
      console.error(err)
      setSubmission('error')
    }
  }

  if (board.status === 'loading') {
    return <p role="status" className="py-6 text-sm text-muted-foreground">{t('leaderboard.loading')}</p>
  }
  if (board.status === 'error') {
    return (
      <div role="alert" className="flex items-center gap-4 py-4">
        <p className="text-sm text-destructive">{t('leaderboard.loadError')}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => { setBoard({ status: 'loading' }); setReloadKey((k) => k + 1) }}
        >
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  const placement = placeScore(board.scores, wpm, board.userId)
  const isDone = submission === 'done'
  // 榜单每人只留最好成绩：没超过就不用再交，名次也按榜上那条显示
  const kept = !isDone && placement.mine && placement.mine.wpm >= wpm ? placement.mine : null
  const rank = kept?.rank ?? placement.rank
  const ahead = kept ? board.scores[kept.rank - 2] : placement.ahead
  const behind = kept ? board.scores[kept.rank] : placement.behind

  return (
    <div className="grid items-center gap-x-14 gap-y-6 md:grid-cols-2">
      <div>
        <h2 className="text-2xl font-semibold text-foreground">
          {t(kept ? 'results.boardRank' : isDone ? 'results.placed' : 'results.wouldPlace', { rank })}
        </h2>
        <p className="mb-5 mt-2 text-muted-foreground">
          {kept
            ? t('results.boardBestKept', { wpm: kept.wpm })
            : ahead
              ? t('results.toOvertake', { gap: ahead.wpm - wpm + 1, name: ahead.nickname })
              : t('results.nobodyFaster')}
        </p>
        {isDone && (
          <Link to="/ranking" className="text-primary underline-offset-4 hover:underline">{t('leaderboard.view')}</Link>
        )}
        {!isDone && !kept && (
          // 打字页在 window 上拦截 Tab / Cmd+A，表单里的按键不能冒泡上去
          <form onSubmit={handleSubmit} onKeyDown={(e) => e.stopPropagation()} className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-3 text-sm">
              {t('leaderboard.nickname')}
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder={t('leaderboard.nicknamePlaceholder')}
                maxLength={NICKNAME_MAX_LENGTH}
                className="h-11 w-44 rounded-md border border-border bg-card px-3 text-base text-foreground focus:border-primary focus:outline-none"
              />
            </label>
            <Button type="submit" variant="secondary" className="h-11 px-5" disabled={submission === 'submitting' || !nickname.trim()}>
              {submission === 'submitting' ? t('leaderboard.submitting') : t('leaderboard.submit')}
            </Button>
            {submission === 'error' && <p role="alert" className="w-full text-sm text-destructive">{t('leaderboard.error')}</p>}
          </form>
        )}
      </div>
      <ol className="font-plex">
        {ahead && <PlacementRow rank={rank - 1} name={ahead.nickname} wpm={ahead.wpm} />}
        <PlacementRow rank={rank} name={isDone ? nickname.trim() : t('leaderboard.you')} wpm={kept?.wpm ?? wpm} isMe />
        {behind && <PlacementRow rank={rank + 1} name={behind.nickname} wpm={behind.wpm} />}
      </ol>
    </div>
  )
}

function PlacementRow({ rank, name, wpm, isMe = false }: { rank: number; name: string; wpm: number; isMe?: boolean }) {
  return (
    <li className={`flex gap-4 rounded-md px-4 py-3 ${isMe ? 'bg-primary font-medium text-primary-foreground' : 'text-muted-foreground'}`}>
      <span className="w-10 shrink-0">#{rank}</span>
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <span className="shrink-0 tabular-nums">{wpm} WPM</span>
    </li>
  )
}
