import { useTranslation } from 'react-i18next'
import { diffWord, type TypingEvent } from '@/lib/resultsUtils'

const MAX_VISIBLE = 9

export function WrongWords({ words }: { words: TypingEvent[] }) {
  const { t } = useTranslation()
  const hidden = words.length - MAX_VISIBLE

  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground">{t('results.wrongWords')}</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">
        {words.length > 0 ? t('results.wrongWordsHint') : t('results.noWrongWords')}
      </p>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
        {words.slice(0, MAX_VISIBLE).map((word) => (
          <li key={word.target} className="min-w-0">
            {word.display !== word.target && <div className="text-sm text-muted-foreground">{word.display}</div>}
            <div className="break-all font-plex text-lg">
              {diffWord(word.target, word.typed).map(({ char, ok }, i) => (
                <span
                  key={i}
                  className={ok ? 'text-foreground' : 'text-destructive underline decoration-2 underline-offset-4'}
                >
                  {char}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="mt-4 text-sm text-muted-foreground">{t('results.moreWrongWords', { count: hidden })}</p>}
    </section>
  )
}
