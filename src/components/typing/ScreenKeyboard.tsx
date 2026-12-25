import type { MouseEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { KEY_ROWS } from '@/lib/keyboardRows'

export interface KeyHit {
  key: string
  ok: boolean
  /** 递增序号，连按同一个键时用来重放动画 */
  seq: number
}

interface Props {
  nextKey: string
  lastHit: KeyHit | null
  onKey: (key: string) => void
  onRetry: () => void
}

/** 屏幕键盘：桌面上提示下一个键，触屏上就是输入方式（系统键盘在这里弹不出来） */
export function ScreenKeyboard({ nextKey, lastHit, onKey, onRetry }: Props) {
  const { t } = useTranslation()

  const renderKey = (key: string, className: string, onPress: () => void, children: ReactNode) => {
    const isNext = key === nextKey
    const hit = lastHit?.key === key ? lastHit : null
    return (
      <button
        key={key}
        type="button"
        tabIndex={-1}
        // 不抢焦点，物理键盘和屏幕键盘可以混用
        onMouseDown={(e: MouseEvent) => e.preventDefault()}
        onClick={onPress}
        className={`relative h-11 min-w-0 overflow-hidden rounded-md border bg-card [@media(max-width:639px)_and_(max-height:600px)]:h-10 [@media(min-width:640px)_and_(max-height:820px)]:h-9 ${
          isNext ? 'border-primary text-foreground' : 'border-border text-muted-foreground'
        } ${className}`}
      >
        {hit && (
          <span
            key={hit.seq}
            aria-hidden="true"
            className={`key-hit absolute inset-0 ${hit.ok ? 'bg-primary' : 'bg-destructive'}`}
          />
        )}
        <span className="relative">{children}</span>
      </button>
    )
  }

  return (
    <section
      aria-label={t('typing.keyboard')}
      className="flex touch-manipulation select-none flex-col gap-1.5 font-plex text-base"
    >
      {KEY_ROWS.map((row) => (
        <div key={row} className="flex justify-center gap-1 sm:gap-1.5">
          {row.split('').map((key) => renderKey(key, 'basis-[54px]', () => onKey(key), key))}
        </div>
      ))}
      <div className="flex justify-center gap-1 text-sm sm:gap-1.5">
        {renderKey('Backspace', 'basis-[100px]', () => onKey('Backspace'), t('typing.backspace'))}
        {renderKey(' ', 'basis-[320px]', () => onKey(' '), t('typing.space'))}
        {renderKey('retry', 'basis-[100px]', onRetry, t('typing.restart'))}
      </div>
    </section>
  )
}
