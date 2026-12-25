import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { TypingResults } from '@/components/TypingResults'
import { IdeTerminalResults } from '@/components/IdeTerminalResults'
import { IdeCamouflage, pickFakeFile } from '@/components/IdeCamouflage'
import { ShortcutHelp } from '@/components/ShortcutHelp'
import { CommandBar } from '@/components/typing/CommandBar'
import { LiveStats } from '@/components/typing/LiveStats'
import { ScreenKeyboard, type KeyHit } from '@/components/typing/ScreenKeyboard'
import { WordStream, type WordStatus } from '@/components/typing/WordStream'
import { useTheme } from '@/hooks/useTheme'
import { useStoredFlag } from '@/hooks/useStoredFlag'
import { readChallenge, type Rival } from '@/lib/challenge'
import { preloadResultsChart } from '@/lib/loadResultsChart'
import { getPersonalBest, savePersonalBest } from '@/lib/personalBest'
import { computeAccuracy, computeWpm, type KeyStats, type TypingEvent } from '@/lib/resultsUtils'
import {
  APPEND_WORD_COUNT,
  INITIAL_WORD_COUNT,
  TIME_OPTIONS,
  appendGameWords,
  repeatWords,
  toGameWords,
  type GameWord,
  type TypingMode,
} from '@/lib/typingWords'

const TIME_LIMIT_KEY = 'typing-fun-time-limit'
const DEFAULT_TIME_LIMIT = 60

interface GameOptions {
  limit?: number
  mode?: TypingMode
  rival?: Rival | null
  /** 只练这些词；练习局不计入最好成绩，也不能上榜 */
  practice?: GameWord[] | null
}

function readStoredTimeLimit(): number {
  const parsed = parseInt(localStorage.getItem(TIME_LIMIT_KEY) ?? '', 10)
  return (TIME_OPTIONS as readonly number[]).includes(parsed) ? parsed : DEFAULT_TIME_LIMIT
}

function Typing() {
  const location = useLocation()
  const [challenge] = useState(() => readChallenge(location.state))
  const [mode, setMode] = useState<TypingMode>(challenge?.mode ?? 'chinese')
  const [timeLimit, setTimeLimit] = useState<number>(() => challenge?.timeLimit ?? readStoredTimeLimit())
  const [rival, setRival] = useState<Rival | null>(challenge?.rival ?? null)
  const [practice, setPractice] = useState<GameWord[] | null>(null)
  const [words, setWords] = useState<GameWord[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [currentInput, setCurrentInput] = useState('')
  const [statuses, setStatuses] = useState<WordStatus[]>([])
  const [completedInputs, setCompletedInputs] = useState<string[]>([])
  const [isCamouflage, setIsCamouflage] = useStoredFlag('typing-fun-camouflage', false)
  const [isFocusMode, setIsFocusMode] = useStoredFlag('typing-fun-focus', false)
  const [showKeyboard, setShowKeyboard] = useStoredFlag('typing-fun-keyboard', true)
  const [gameKey, setGameKey] = useState(0)
  const [activeFile, setActiveFile] = useState(pickFakeFile)
  const [timeLeft, setTimeLeft] = useState(timeLimit)
  const [isActive, setIsActive] = useState(false)
  const [isComplete, setIsComplete] = useState(false)
  const [correctCount, setCorrectCount] = useState(0)
  const [combo, setCombo] = useState(0)
  const [lastHit, setLastHit] = useState<KeyHit | null>(null)
  /** 开局时的最好成绩；结算要和它比，所以整局不变 */
  const [personalBest, setPersonalBest] = useState<number | null>(null)
  const { themeId, setThemeId, themes } = useTheme()
  const wpm = computeWpm(correctCount, timeLimit - timeLeft)

  const typingEventsRef = useRef<TypingEvent[]>([])
  const keyStatsRef = useRef<KeyStats>({})
  const startedAtRef = useRef(0)
  const tabActiveRef = useRef(false)

  const initGame = (options: GameOptions = {}) => {
    const next = { limit: timeLimit, mode, rival, practice, ...options }
    setGameKey((k) => k + 1)
    setWords(next.practice ? repeatWords(next.practice, INITIAL_WORD_COUNT) : toGameWords(next.mode))
    setStatuses(new Array(INITIAL_WORD_COUNT).fill('pending'))
    setCompletedInputs([])
    setActiveFile(pickFakeFile())
    setCurrentIndex(0)
    setCurrentInput('')
    setMode(next.mode)
    setRival(next.rival)
    setPractice(next.practice)
    setTimeLimit(next.limit)
    setTimeLeft(next.limit)
    setPersonalBest(getPersonalBest(next.limit, next.mode))
    setIsActive(false)
    setIsComplete(false)
    setCorrectCount(0)
    setCombo(0)
    setLastHit(null)
    typingEventsRef.current = []
    keyStatsRef.current = {}
  }

  /** 结算后重来回到正常局；练习中途重来则继续练 */
  const retry = () => initGame(isComplete ? { practice: null } : {})

  const handleModeChange = (nextMode: TypingMode) => initGame({ mode: nextMode, rival: null, practice: null })

  const handleTimeChange = (limit: number) => {
    localStorage.setItem(TIME_LIMIT_KEY, String(limit))
    initGame({ limit, rival: null, practice: null })
  }

  useEffect(() => {
    initGame()
  }, [])

  useEffect(() => {
    if (!isActive || isComplete) return

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setIsComplete(true)
          setIsActive(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [isActive, isComplete])

  useEffect(() => {
    if (isActive) preloadResultsChart()
  }, [isActive])

  useEffect(() => {
    if (isComplete && !practice) savePersonalBest(timeLimit, mode, computeWpm(correctCount, timeLimit))
  }, [isComplete, practice, timeLimit, mode, correctCount])

  useEffect(() => {
    document.documentElement.toggleAttribute('data-typing', isActive)
    return () => document.documentElement.removeAttribute('data-typing')
  }, [isActive])

  const submitWord = () => {
    if (currentInput.trim() === '') return

    const currentWord = words[currentIndex]
    const isCorrect = currentInput === currentWord.target
    const elapsed = Math.min((performance.now() - startedAtRef.current) / 1000, timeLimit - 0.01)
    typingEventsRef.current = [
      ...typingEventsRef.current,
      { elapsed, correct: isCorrect, display: currentWord.display, target: currentWord.target, typed: currentInput },
    ]

    setCompletedInputs((prev) => {
      const next = [...prev]
      next[currentIndex] = currentInput
      return next
    })
    setStatuses((prev) => prev.map((s, i) => (i === currentIndex ? (isCorrect ? 'correct' : 'error') : s)))
    setCombo((prev) => (isCorrect ? prev + 1 : 0))
    if (isCorrect) setCorrectCount((prev) => prev + 1)

    const nextIndex = currentIndex + 1
    if (nextIndex >= words.length - 30) {
      const newWords = practice ? repeatWords(practice, APPEND_WORD_COUNT) : appendGameWords(mode)
      setWords((prevWords) => [...prevWords, ...newWords])
      setStatuses((prevStatuses) => [...prevStatuses, ...new Array(APPEND_WORD_COUNT).fill('pending')])
    }
    setCurrentIndex(nextIndex)
    setCurrentInput('')
  }

  const eraseChar = () => {
    const canReopenPrevious = currentInput.length === 0 && currentIndex > 0 && statuses[currentIndex - 1] === 'error'
    if (!canReopenPrevious) {
      setCurrentInput((prev) => prev.slice(0, -1))
      return
    }
    const prevIndex = currentIndex - 1
    setCurrentIndex(prevIndex)
    setCurrentInput(completedInputs[prevIndex] ?? '')
    setStatuses((prev) => prev.map((s, i) => (i === prevIndex ? 'pending' : s)))
    setCompletedInputs((prev) => prev.map((v, i) => (i === prevIndex ? '' : v)))
  }

  const typeChar = (char: string) => {
    if (!isActive) {
      startedAtRef.current = performance.now()
      setIsActive(true)
    }
    const expected = words[currentIndex]?.target[currentInput.length]
    const ok = char === expected
    if (expected) {
      const { presses, errors } = keyStatsRef.current[expected] ?? { presses: 0, errors: 0 }
      keyStatsRef.current = {
        ...keyStatsRef.current,
        [expected]: { presses: presses + 1, errors: errors + (ok ? 0 : 1) },
      }
    }
    setLastHit((prev) => ({ key: char, ok, seq: (prev?.seq ?? 0) + 1 }))
    setCurrentInput((prev) => prev + char)
  }

  /** 物理键盘和屏幕键盘共用的输入入口 */
  const inputKey = (key: string) => {
    if (isComplete) return
    if (key === ' ') submitWord()
    else if (key === 'Backspace') eraseChar()
    else typeChar(key)
  }

  // 每次渲染都重新绑定，闭包里拿到的始终是最新一局的状态
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault()
        tabActiveRef.current = true
        return
      }

      if (e.key === 'a' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        return
      }

      if (e.key === 'Enter' && tabActiveRef.current) {
        tabActiveRef.current = false
        retry()
        return
      }

      if (e.key === 'F1' || ((e.ctrlKey || e.metaKey) && e.key === '\\')) {
        e.preventDefault()
        setIsCamouflage(!isCamouflage)
        return
      }

      // Cmd/Ctrl/Alt 组合键是浏览器或系统快捷键，不算打字
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (isComplete) return

      if (e.key === 'F2') {
        e.preventDefault()
        setIsFocusMode(!isFocusMode)
        return
      }

      tabActiveRef.current = false

      const isSubmit = e.key === ' ' || e.key === 'Enter'
      if (!isSubmit && e.key !== 'Backspace' && e.key.length !== 1) return
      // 焦点停在按钮上时，空格和回车会触发按钮
      e.preventDefault()
      inputKey(isSubmit ? ' ' : e.key)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  useEffect(() => {
    document.title = isCamouflage ? `${activeFile} — Visual Studio Code` : 'Typing Fun'
    return () => { document.title = 'Typing Fun' }
  }, [isCamouflage, activeFile])

  const wordStream = (
    <WordStream
      key={gameKey}
      words={words}
      statuses={statuses}
      completedInputs={completedInputs}
      currentIndex={currentIndex}
      currentInput={currentInput}
      mode={mode}
      isCamouflage={isCamouflage}
      isFocusMode={isFocusMode}
    />
  )

  const results = {
    events: typingEventsRef.current,
    timeLimit,
    wpm,
    correctCount,
    totalCount: currentIndex,
    mode,
    isPractice: practice !== null,
    onRetry: retry,
  }

  if (isCamouflage) {
    return (
      <div className="fixed inset-0 bg-background text-foreground z-[60]">
        <IdeCamouflage
          timeLeft={timeLeft}
          wpm={wpm}
          activeFile={isComplete ? 'output.log' : activeFile}
          themeId={themeId}
          onThemeChange={setThemeId}
          onExit={() => setIsCamouflage(false)}
          typingMode={mode}
          onTypingModeToggle={() => handleModeChange(mode === 'chinese' ? 'english' : 'chinese')}
          timeLimit={timeLimit}
          onTimeLimitChange={handleTimeChange}
          timeOptions={TIME_OPTIONS}
          isFocusMode={isFocusMode}
          onFocusToggle={() => setIsFocusMode(!isFocusMode)}
          isTerminal={isComplete}
        >
          {isComplete ? <IdeTerminalResults {...results} /> : wordStream}
        </IdeCamouflage>
      </div>
    )
  }

  if (isComplete) {
    return (
      <div className="fixed inset-x-0 bottom-0 top-16 overflow-y-auto bg-background text-foreground">
        <TypingResults
          {...results}
          keyStats={keyStatsRef.current}
          personalBest={personalBest}
          rival={rival}
          onPractice={(practiceWords) => initGame({ practice: practiceWords, rival: null })}
        />
      </div>
    )
  }

  const nextKey = words[currentIndex]?.target[currentInput.length] ?? ' '
  const paceTarget = rival ?? (personalBest === null ? null : { name: null, wpm: personalBest })

  return (
    <div className="fixed inset-x-0 bottom-0 top-16 overflow-y-auto bg-background text-foreground select-none">
      <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col gap-4 px-5 pb-4 pt-3 [@media(pointer:coarse)]:pb-0 [@media(max-width:639px)_and_(max-height:740px)]:gap-2 [@media(max-width:639px)_and_(max-height:740px)]:pt-1 sm:gap-6 sm:px-6 sm:py-6 [@media(min-width:640px)_and_(max-height:820px)]:gap-3 [@media(min-width:640px)_and_(max-height:820px)]:py-3">
        <CommandBar
          mode={mode}
          timeLimit={timeLimit}
          themeId={themeId}
          themes={themes}
          isFocusMode={isFocusMode}
          showKeyboard={showKeyboard}
          dimmed={isActive}
          onModeChange={handleModeChange}
          onTimeChange={handleTimeChange}
          onThemeChange={setThemeId}
          onFocusToggle={() => setIsFocusMode(!isFocusMode)}
          onKeyboardToggle={() => setShowKeyboard(!showKeyboard)}
        />
        <LiveStats
          timeLeft={timeLeft}
          timeLimit={timeLimit}
          isActive={isActive}
          wpm={wpm}
          accuracy={currentIndex > 0 ? computeAccuracy(correctCount, currentIndex) : null}
          combo={combo}
          correctCount={correctCount}
          target={paceTarget}
          practiceCount={practice?.length ?? 0}
        />
        {wordStream}
        {/* 触屏上这是唯一的输入方式，屏幕再矮也得贴底露全 */}
        <div
          className={`mt-auto [@media(pointer:coarse)]:sticky [@media(pointer:coarse)]:bottom-0 [@media(pointer:coarse)]:z-20 [@media(pointer:coarse)]:bg-background [@media(pointer:coarse)]:py-2 ${
            showKeyboard ? '' : 'hidden [@media(pointer:coarse)]:block'
          }`}
        >
          <ScreenKeyboard nextKey={nextKey} lastHit={lastHit} onKey={inputKey} onRetry={retry} />
        </div>
      </div>
      <ShortcutHelp />
    </div>
  )
}

export default Typing
