// Pseudocode:
//   whenever the theme changes
//   -> set <body data-theme="..."> so the CSS recolours the page

import { useEffect } from 'react'
import type { Theme } from '../../models/session'

// The CSS colours the whole page from <body data-theme="...">
export default function useBodyTheme(theme: Theme) {
  useEffect(() => {
    document.body.dataset.theme = theme
  }, [theme])
}
