import { useEffect } from 'react'
import type { Theme } from '../../models/session'

// The CSS colours the whole page from <body data-theme="...">
export default function useBodyTheme(theme: Theme) {
  useEffect(() => {
    document.body.dataset.theme = theme
  }, [theme])
}
