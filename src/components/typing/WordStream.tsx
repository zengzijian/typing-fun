import { useLayoutEffect, useRef } from 'react'
import { diffWord } from '@/lib/resultsUtils'
import type { GameWord, TypingMode } from '@/lib/typingWords'

export type WordStatus = 'pending' | 'correct' | 'error'

interface Props {
  words: GameWord[]
  statuses: WordStatus[]
  completedInputs: string[]
  currentIndex: number
  currentInput: string
  mode: TypingMode
  isCamouflage: boolean
  isFocusMode: boolean
}

/** 可视高度 = 行数 × 行高；行高 = 词高 + 行距，且上内边距等于行距，所以能整除 */
function heightClass(isCamouflage: boolean, mode: TypingMode): string {
  if (isCamouflage) return mode === 'chinese' ? 'h-[12rem]' : 'h-[7rem]'
  return mode === 'chinese' ? 'h-[12rem] sm:h-[18rem]' : 'h-[7.5rem] sm:h-[11.25rem]'
}

/** 词流：渲染词、逐字母对错和光标，并保持当前行在视野里。换局时由父组件换 key 重置 */
export function WordStream({ words, statuses, completedInputs, currentIndex, currentInput, mode, isCamouflage, isFocusMode }: Props) {
  const currentWordRef = useRef<HTMLDivElement>(null)
  const cursorMarkerRef = useRef<HTMLSpanElement>(null)
  const cursorDivRef = useRef<HTMLDivElement>(null)
  const wordsContainerRef = useRef<HTMLDivElement>(null)
  const wordsScrollRef = useRef<HTMLDivElement>(null)
  const prevCursorTopRef = useRef<number | null>(null)
  const focusTopOverlayRef = useRef<HTMLDivElement>(null)
  const focusBottomOverlayRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const marker = cursorMarkerRef.current
    const cursorEl = cursorDivRef.current
    const container = wordsContainerRef.current
    if (!marker || !cursorEl || !container) return

    const markerRect = marker.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()

    const newLeft = markerRect.left - containerRect.left
    const newTop = markerRect.top - containerRect.top

    const prevTop = prevCursorTopRef.current
    const isSameLine = prevTop !== null && Math.abs(newTop - prevTop) < 4
    prevCursorTopRef.current = newTop

    cursorEl.style.transition = isSameLine ? 'left 120ms ease' : 'none'
    cursorEl.style.left = newLeft + 'px'
    cursorEl.style.top = newTop + 'px'
    if (markerRect.height > 0) {
      cursorEl.style.height = markerRect.height + 'px'
    }

    if (wordsScrollRef.current && currentWordRef.current) {
      const wordEl = currentWordRef.current
      const gap = isCamouflage ? 8 : 24 // gap-2 : gap-6
      const rowHeight = wordEl.offsetHeight + gap
      const paddingTop = parseFloat(getComputedStyle(container).paddingTop)
      // paddingTop always equals gap (pt-6==gap-6 for normal; pt-2==gap-2 for camouflage),
      // so max(0, offsetTop - paddingTop - rowHeight) naturally yields 0 for rows 1-2 and
      // scrolls exactly one rowHeight per row after that, keeping row(N-2) just off-screen.
      // 窄屏只显示两行时，留给下一行而不是上一行
      const rowsAbove = wordsScrollRef.current.clientHeight >= rowHeight * 3 ? 1 : 0
      const targetScrollTop = Math.max(0, wordEl.offsetTop - paddingTop - rowHeight * rowsAbove)
      wordsScrollRef.current.scrollTop = targetScrollTop

      if (isFocusMode) {
        const scrollContainer = wordsScrollRef.current
        const wordRect = wordEl.getBoundingClientRect()
        const containerRect = scrollContainer.getBoundingClientRect()
        const rowVisualTop = wordRect.top - containerRect.top
        if (focusTopOverlayRef.current) {
          focusTopOverlayRef.current.style.height = `${Math.max(0, rowVisualTop)}px`
        }
        if (focusBottomOverlayRef.current) {
          focusBottomOverlayRef.current.style.top = `${rowVisualTop + wordRect.height}px`
        }
      }
    }
  }, [words, currentInput, currentIndex, isCamouflage, isFocusMode])

  const currentWord = words[currentIndex]
  const expectedTarget = currentWord?.target || ''

  // 待打的词最亮、打过的退后；摸鱼模式要像编辑器正文，单独一套
  const clr = isCamouflage
    ? {
        pendingCn:   'text-foreground/70',
        doneCn:      'text-foreground/30',
        errorCn:     'text-destructive/80',
        pendingPy:   'text-foreground/70',
        donePy:      'text-primary/60',
        untypedChar: 'text-foreground/60',
        doneCorrect: 'text-primary/60',
        doneError:   'text-destructive/80',
      }
    : {
        pendingCn:   'text-foreground/90',
        doneCn:      'text-muted-foreground/60',
        errorCn:     'text-destructive',
        pendingPy:   'text-muted-foreground',
        donePy:      'text-primary/60',
        untypedChar: 'text-muted-foreground',
        doneCorrect: 'text-primary/60',
        doneError:   'text-destructive underline decoration-2 underline-offset-4',
      }

  return (
    <div className="relative w-full">
      <div ref={wordsScrollRef} className={`overflow-hidden ${heightClass(isCamouflage, mode)}`}>
        <div
          ref={wordsContainerRef}
          className={`relative flex flex-wrap pb-6 ${isCamouflage ? 'gap-2 px-6 pt-2' : 'gap-6 px-1 pt-6'}`}
        >
          <div
            ref={cursorDivRef}
            className={`absolute pointer-events-none bg-primary ${isCamouflage ? 'w-[2px]' : 'w-[3px] rounded-full'}`}
            style={{ left: 0, top: 0 }}
            aria-hidden="true"
          />
          {words.map((word, index) => {
            const status = statuses[index]
            const isCurrent = index === currentIndex
            const isPending = status === 'pending' && !isCurrent
            const isCorrect = status === 'correct'

            const focusAheadDiff = isFocusMode ? index - currentIndex : 0
            const focusOpacity =
              focusAheadDiff <= 0 ? undefined
              : focusAheadDiff === 1 ? 0.55
              : focusAheadDiff === 2 ? 0.28
              : focusAheadDiff === 3 ? 0.1
              : 0

            return (
              <div
                key={`${word.display}-${index}`}
                ref={isCurrent ? currentWordRef : null}
                className="flex flex-col items-center gap-1 transition-opacity duration-150"
                style={focusOpacity !== undefined ? { opacity: focusOpacity } : undefined}
              >
                {mode === 'chinese' && (
                  <div
                    className={`${isCamouflage ? 'text-xs' : 'text-2xl'} ${isCurrent && !isCamouflage ? 'font-semibold' : ''} ${
                      isPending
                        ? clr.pendingCn
                        : isCurrent
                        ? 'text-foreground'
                        : isCorrect
                        ? clr.doneCn
                        : clr.errorCn
                    }`}
                  >
                    {word.display}
                  </div>
                )}
                <div
                  className={`${isCamouflage ? 'font-mono text-sm tracking-normal' : 'font-plex text-3xl'} ${
                    isPending
                      ? clr.pendingPy
                      : isCurrent
                      ? ''
                      : isCorrect
                      ? clr.donePy
                      : ''
                  }`}
                >
                  {isCurrent ? (
                    <span className="inline-flex relative">
                      {expectedTarget.split('').map((expectedChar, i) => {
                        const inputChar = currentInput[i]
                        const isTyped = i < currentInput.length
                        const isCharCorrect = isTyped && inputChar === expectedChar
                        const isCharError = isTyped && inputChar !== expectedChar
                        const isCursor = i === currentInput.length

                        return (
                          <span key={i} className="relative inline-block">
                            {isCursor && (
                              <span
                                ref={cursorMarkerRef}
                                className="absolute w-0 top-0 bottom-0 pointer-events-none"
                                style={{ left: '-2px' }}
                                aria-hidden="true"
                              />
                            )}
                            <span
                              className={
                                isCharError
                                  ? 'text-destructive'
                                  : isCharCorrect
                                  ? 'text-primary'
                                  : clr.untypedChar
                              }
                            >
                              {expectedChar}
                            </span>
                          </span>
                        )
                      })}
                      {currentInput.length > expectedTarget.length &&
                        currentInput.slice(expectedTarget.length).split('').map((overflowChar, i) => {
                          const isLast = i === currentInput.length - expectedTarget.length - 1
                          return (
                            <span key={`ov-${i}`} className="relative inline-block text-destructive">
                              {overflowChar}
                              {isLast && (
                                <span
                                  ref={cursorMarkerRef}
                                  className="absolute top-0 bottom-0 w-0 pointer-events-none"
                                  style={{ right: '-2px' }}
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                          )
                        })}
                      {currentInput.length === expectedTarget.length && (
                        <span
                          ref={cursorMarkerRef}
                          className="absolute right-0 top-0 bottom-0 w-0 pointer-events-none"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  ) : !isCurrent && status === 'error' ? (
                    <span className="inline-flex">
                      {diffWord(word.target, completedInputs[index] ?? '').map(({ char, ok }, i) => (
                        <span key={i} className={ok ? clr.doneCorrect : clr.doneError}>{char}</span>
                      ))}
                    </span>
                  ) : mode === 'chinese' ? (
                    word.target
                  ) : (
                    word.display
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      {isFocusMode && (
        <>
          <div ref={focusTopOverlayRef} className="absolute inset-x-0 top-0 pointer-events-none z-10" style={{ height: 0, background: 'linear-gradient(to bottom, hsl(var(--background)) 40%, transparent)' }} />
          <div ref={focusBottomOverlayRef} className="absolute inset-x-0 bottom-0 pointer-events-none z-10" style={{ top: '100%', background: 'linear-gradient(to top, hsl(var(--background)) 40%, transparent)' }} />
        </>
      )}
    </div>
  )
}
