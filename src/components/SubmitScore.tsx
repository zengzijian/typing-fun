import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { fetchBestScores, placeScore } from '@/lib/leaderboard'
import { getStoredNickname, NICKNAME_MAX_LENGTH, submitScore } from '@/lib/submitScore'
import { Button } from '@/components/ui/button'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/components/Toaster'

interface Props {
  wpm: number
  accuracy: number
  timeLimit: number
  mode: 'chinese' | 'english'
  onClose: () => void
  onSuccess?: () => void
}

export function SubmitScore({ wpm, accuracy, timeLimit, mode, onClose, onSuccess }: Props) {
  const { t } = useTranslation()
  const { toast } = useToast()
  const [nickname, setNickname] = useState(getStoredNickname)
  const [showInput, setShowInput] = useState(() => !getStoredNickname())
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [rank, setRank] = useState<number | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.contains(document.activeElement)) dialog.focus()
  }, [])

  // 弹窗内的按键不能冒泡到 window：打字页会拦截 Tab / Cmd+A，并把 Tab 后的 Enter 当成重开
  const handleDialogKeyDown = (e: KeyboardEvent) => {
    e.stopPropagation()
    if (e.key === 'Escape') onClose()
  }

  const handleSubmit = async () => {
    const trimmed = nickname.trim()
    if (!trimmed) return

    setStatus('submitting')
    try {
      const userId = await submitScore({ nickname: trimmed, wpm, accuracy, timeLimit, mode })
      // 成绩已写入，名次查不到只影响展示，不能报成提交失败
      const board = await fetchBestScores(timeLimit, mode).catch((err) => {
        console.warn('Rank lookup failed', err)
        return null
      })
      setRank(board ? placeScore(board, wpm, userId).rank : null)
      setStatus('success')
      toast(t('leaderboard.submitSuccess'))
      onSuccess?.()
    } catch (err) {
      console.error(err)
      setErrorMsg(t('leaderboard.error'))
      setStatus('error')
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60] p-4" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('leaderboard.submitTitle')}
        tabIndex={-1}
        className="bg-card border border-border rounded-lg p-6 w-full max-w-sm dialog-enter focus:outline-none"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleDialogKeyDown}
      >
        {status === 'success' ? (
          <div className="text-center">
            <div className="text-5xl mb-4">🎉</div>
            <h3 className="text-xl font-bold text-primary mb-2">{t('leaderboard.submitSuccess')}</h3>
            {rank !== null && (
              <p className="text-muted-foreground mb-6">
                {t('leaderboard.rank', { rank })}
              </p>
            )}
            <div className="flex gap-3 justify-center">
              <Link to="/ranking" onClick={onClose}>
                <Button variant="outline" size="sm">{t('leaderboard.view')}</Button>
              </Link>
              <Button size="sm" onClick={onClose}>{t('leaderboard.close')}</Button>
            </div>
          </div>
        ) : (
          <>
            <h3 className="text-lg font-semibold mb-4">{t('leaderboard.submitTitle')}</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm mb-4">
              <span className="text-muted-foreground">WPM</span>
              <span className="font-mono font-semibold text-primary">{wpm}</span>
              <span className="text-muted-foreground">{t('results.accuracy')}</span>
              <span className="font-mono font-semibold">{accuracy}%</span>
              <span className="text-muted-foreground">{t('leaderboard.timeLimit')}</span>
              <span className="font-mono font-semibold">{timeLimit}s</span>
              <span className="text-muted-foreground">{t('leaderboard.modeLabel')}</span>
              <span className="font-mono font-semibold">
                {mode === 'chinese' ? t('typing.modeZh') : t('typing.modeEn')}
              </span>
              <span className="text-muted-foreground">{t('leaderboard.nickname')}</span>
              {showInput ? (
                <span />
              ) : (
                <span className="flex items-center gap-2 font-mono font-semibold">
                  {nickname}
                  <button
                    onClick={() => setShowInput(true)}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    {t('leaderboard.changeNickname')}
                  </button>
                </span>
              )}
            </div>
            {showInput && (
              <div className="mb-4">
                <input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder={t('leaderboard.nicknamePlaceholder')}
                  aria-label={t('leaderboard.nickname')}
                  maxLength={NICKNAME_MAX_LENGTH}
                  autoFocus
                  className="w-full px-3 py-2 rounded-md border border-border bg-background text-foreground text-sm focus:outline-none focus:border-primary transition-colors"
                  onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                />
              </div>
            )}
            {status === 'error' && (
              <p className="text-destructive text-xs mb-3">{errorMsg}</p>
            )}
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" size="sm" onClick={onClose}>{t('leaderboard.cancel')}</Button>
              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={status === 'submitting' || !nickname.trim()}
              >
                {status === 'submitting' ? t('leaderboard.submitting') : t('leaderboard.submit')}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
