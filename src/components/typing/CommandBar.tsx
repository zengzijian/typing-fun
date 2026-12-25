import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ThemeSelector } from '@/components/ThemeSelector'
import type { Theme } from '@/data/themes'
import { TIME_OPTIONS, type TypingMode } from '@/lib/typingWords'

interface Props {
  mode: TypingMode
  timeLimit: number
  themeId: string
  themes: Theme[]
  isFocusMode: boolean
  showKeyboard: boolean
  dimmed: boolean
  onModeChange: (mode: TypingMode) => void
  onTimeChange: (seconds: number) => void
  onThemeChange: (id: string) => void
  onFocusToggle: () => void
  onKeyboardToggle: () => void
}

/** 本局设置：写成一条命令，参数值就是按钮 */
export function CommandBar(props: Props) {
  const { t } = useTranslation()
  const modes = [
    { value: 'chinese', label: t('typing.modeZh') },
    { value: 'english', label: t('typing.modeEn') },
  ] as const

  return (
    <section
      aria-label={t('typing.settings')}
      className={`font-plex text-base transition-opacity duration-300 ${
        props.dimmed ? 'opacity-35 [@media(max-width:639px)_and_(max-height:740px)]:hidden' : ''
      }`}
    >
      <h1 className="sr-only text-muted-foreground sm:not-sr-only [@media(max-height:820px)]:sr-only">
        # {t('typing.slogan')}
      </h1>
      <div className="flex flex-wrap items-center gap-x-5">
        <span className="hidden font-medium text-foreground sm:inline">
          <span className="text-primary">❯</span> typing
        </span>
        <Argument flag="--mode">
          {modes.map(({ value, label }) => (
            <Option key={value} active={props.mode === value} onSelect={() => props.onModeChange(value)}>
              {label}
            </Option>
          ))}
        </Argument>
        <Argument flag="--time">
          {TIME_OPTIONS.map((seconds) => (
            <Option key={seconds} active={props.timeLimit === seconds} onSelect={() => props.onTimeChange(seconds)}>
              {seconds}
            </Option>
          ))}
        </Argument>
        <Argument flag="--theme">
          <ThemeSelector themeId={props.themeId} themes={props.themes} onThemeChange={props.onThemeChange} />
        </Argument>
        <Argument flag="--focus" className="hidden md:flex">
          <Option
            active={props.isFocusMode}
            title={props.isFocusMode ? t('typing.focusExit') : t('typing.focusEnter')}
            onSelect={props.onFocusToggle}
          >
            {props.isFocusMode ? 'on' : 'off'}
          </Option>
        </Argument>
        <Argument flag="--keyboard" className="hidden md:flex [@media(pointer:coarse)]:hidden">
          <Option active={props.showKeyboard} title={t('typing.keyboardToggle')} onSelect={props.onKeyboardToggle}>
            {props.showKeyboard ? 'on' : 'off'}
          </Option>
        </Argument>
      </div>
    </section>
  )
}

function Argument({ flag, className = 'flex', children }: { flag: string; className?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={flag.slice(2)} className={`${className} items-center gap-1`}>
      <span aria-hidden="true" className="hidden text-muted-foreground sm:inline">{flag}</span>
      {children}
    </div>
  )
}

function Option({ active, title, onSelect, children }: { active: boolean; title?: string; onSelect: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      title={title}
      aria-label={title}
      // 点完就交还焦点，否则接下来打的空格会再次触发这个按钮
      onClick={(e) => { e.currentTarget.blur(); onSelect() }}
      className={`min-h-11 rounded px-1.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
        active
          ? 'font-medium text-primary underline decoration-dashed decoration-1 underline-offset-8'
          : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      {children}
    </button>
  )
}
