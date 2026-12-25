import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { ScoreTable } from '@/components/leaderboard/ScoreTable'
import { SpeedDistribution } from '@/components/leaderboard/SpeedDistribution'
import type { Challenge } from '@/lib/challenge'
import { fetchBestScores, fetchLatestBoard, prepareLeaderboardUser, type RankedScore } from '@/lib/leaderboard'
import { TIME_OPTIONS, type TypingMode } from '@/lib/typingWords'

type Period = 'today' | 'week' | 'all'

interface Selection {
  timeLimit: number
  mode: TypingMode
  period: Period
}

type Board = { status: 'loading' } | { status: 'error' } | { status: 'ready'; scores: RankedScore[] }

const DEFAULT_SELECTION: Selection = { timeLimit: 60, mode: 'chinese', period: 'all' }
const TABLE_ROWS = 10
/** 人太少时分布图没有意义 */
const MIN_PLAYERS_FOR_CHART = 5
const WEEK_MS = 7 * 86_400_000

function periodStart(period: Period): Date | undefined {
  if (period === 'all') return undefined
  if (period === 'week') return new Date(Date.now() - WEEK_MS)
  const midnight = new Date()
  midnight.setHours(0, 0, 0, 0)
  return midnight
}

export default function Leaderboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  /** null 表示还在确定默认打开哪个榜 */
  const [selection, setSelection] = useState<Selection | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [board, setBoard] = useState<Board>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setBoard({ status: 'loading' })
      try {
        const id = await prepareLeaderboardUser()
        if (!selection) {
          const latest = await fetchLatestBoard()
          // 选定后会再跑一次本 effect，由那一次去取成绩
          if (!cancelled) setSelection({ ...DEFAULT_SELECTION, ...latest })
          return
        }
        const scores = await fetchBestScores(selection.timeLimit, selection.mode, periodStart(selection.period))
        if (cancelled) return
        setUserId(id)
        setBoard({ status: 'ready', scores })
      } catch (err) {
        console.error(err)
        if (!cancelled) setBoard({ status: 'error' })
      }
    }
    load()
    return () => { cancelled = true }
  }, [selection, reloadKey])

  useEffect(() => {
    const previousTitle = document.title
    document.title = `${t('leaderboard.title')} · Typing Fun`
    return () => { document.title = previousTitle }
  }, [t])

  const active = selection ?? DEFAULT_SELECTION
  const select = (patch: Partial<Selection>) => setSelection({ ...active, ...patch })

  const startChallenge = (score: RankedScore) => {
    const challenge: Challenge = {
      rival: { name: score.nickname, wpm: score.wpm },
      timeLimit: active.timeLimit,
      mode: active.mode,
    }
    navigate('/', { state: { challenge } })
  }

  const scores = board.status === 'ready' ? board.scores : []
  const me = scores.find((s) => s.user_id === userId)
  const isMeOutsideTop = me !== undefined && me.rank > TABLE_ROWS
  const rows = isMeOutsideTop ? [...scores.slice(0, TABLE_ROWS), me] : scores.slice(0, TABLE_ROWS)

  const describeStanding = (): string => {
    if (!me) return t('leaderboard.notRanked')
    if (me.rank === 1) return t('leaderboard.first')
    const target = isMeOutsideTop ? scores[TABLE_ROWS - 1] : scores[me.rank - 2]
    const gap = target.wpm - me.wpm + 1
    return isMeOutsideTop ? t('leaderboard.toTopTen', { gap }) : t('results.toOvertake', { gap, name: target.nickname })
  }

  return (
    <div className="fixed inset-x-0 bottom-0 top-16 overflow-auto bg-background text-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-8 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div>
            <h1 className="text-3xl font-semibold text-foreground">
              {scores.length === 0
                ? t('leaderboard.title')
                : me
                  ? t('leaderboard.standing', { rank: me.rank, total: scores.length })
                  : t('leaderboard.playerCount', { total: scores.length })}
            </h1>
            {scores.length > 0 && <p className="mt-2 text-muted-foreground">{describeStanding()}</p>}
          </div>
          <div className="flex flex-wrap gap-3">
            <Segmented
              label={t('leaderboard.timeLimit')}
              value={active.timeLimit}
              options={TIME_OPTIONS.map((value) => ({ value, label: `${value}s` }))}
              onChange={(timeLimit) => select({ timeLimit })}
            />
            <Segmented
              label={t('leaderboard.modeLabel')}
              value={active.mode}
              options={[
                { value: 'chinese', label: t('typing.modeZh') },
                { value: 'english', label: t('typing.modeEn') },
              ]}
              onChange={(mode) => select({ mode })}
            />
            <Segmented
              label={t('leaderboard.period')}
              value={active.period}
              options={[
                { value: 'today', label: t('leaderboard.today') },
                { value: 'week', label: t('leaderboard.week') },
                { value: 'all', label: t('leaderboard.allTime') },
              ]}
              onChange={(period) => select({ period })}
            />
          </div>
        </header>

        {board.status === 'loading' && (
          <p role="status" className="py-16 text-center text-sm text-muted-foreground">{t('leaderboard.loading')}</p>
        )}
        {board.status === 'error' && (
          <div role="alert" className="flex flex-col items-center gap-4 py-16 text-center">
            <p className="text-sm text-destructive">{t('leaderboard.loadError')}</p>
            <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>{t('common.retry')}</Button>
          </div>
        )}
        {board.status === 'ready' && scores.length === 0 && (
          <div className="flex flex-col items-center gap-5 py-16 text-center">
            <p className="text-muted-foreground">{t('leaderboard.empty')}</p>
            <Button onClick={() => navigate('/')}>{t('leaderboard.play')}</Button>
          </div>
        )}
        {scores.length >= MIN_PLAYERS_FOR_CHART && <SpeedDistribution scores={scores} currentUserId={userId} />}
        {scores.length > 0 && (
          <ScoreTable
            rows={rows}
            fastestWpm={scores[0].wpm}
            currentUserId={userId}
            onChallenge={startChallenge}
            onImprove={() => navigate('/')}
          />
        )}
      </div>
    </div>
  )
}

interface SegmentedProps<T extends string | number> {
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
}

function Segmented<T extends string | number>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex overflow-hidden rounded-md border border-border text-sm">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 px-3 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring sm:px-4 ${
            option.value === value
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
