import { useState, useLayoutEffect } from 'react'
import { themes, sharedThemes, defaultThemeId, type Theme } from '@/data/themes'

const STORAGE_KEY = 'typing-fun-theme'

function applyTheme(theme: Theme) {
  const root = document.documentElement
  Object.entries(theme.vars).forEach(([key, value]) => {
    root.style.setProperty(`--${key}`, value)
  })
}

function readStoredThemeId(): string {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored && sharedThemes.some((t) => t.id === stored) ? stored : defaultThemeId
}

function applyThemeById(themeId: string) {
  applyTheme(themes.find((t) => t.id === themeId) ?? sharedThemes[0])
}

/** 启动时调用，保证直接打开任意路由都用上已选主题 */
export function applyStoredTheme() {
  applyThemeById(readStoredThemeId())
}

export function useTheme() {
  const [themeId, setThemeId] = useState<string>(readStoredThemeId)

  useLayoutEffect(() => {
    applyThemeById(themeId)
    localStorage.setItem(STORAGE_KEY, themeId)
  }, [themeId])

  return { themeId, setThemeId, themes: sharedThemes }
}
