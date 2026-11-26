import { useEffect, useState } from 'react'

// Pseudocode:
//   give back a ref for an element, and whether it has scrolled into view
//   -> once it has, stay true (so an entrance animation only plays once)
//   -> browsers without IntersectionObserver count as in view straight away
//
// The ref is a state setter, so the effect re-runs when the element
// first appears (e.g. after data loads)
export default function useInView<T extends Element>() {
  const [element, setElement] = useState<T | null>(null)
  const [isInView, setIsInView] = useState(false)

  useEffect(() => {
    if (!element || isInView) return
    if (typeof IntersectionObserver === 'undefined') {
      setIsInView(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsInView(true)
      },
      { threshold: 0.3 },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [element, isInView])

  return [setElement, isInView] as const
}
