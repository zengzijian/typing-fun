import { useCallback, useState } from 'react'

/** 存在 localStorage 里的开关，刷新后保留 */
export function useStoredFlag(key: string, defaultValue: boolean): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(() => {
    const stored = localStorage.getItem(key)
    return stored === null ? defaultValue : stored === 'true'
  })

  const update = useCallback((next: boolean) => {
    localStorage.setItem(key, String(next))
    setValue(next)
  }, [key])

  return [value, update]
}
