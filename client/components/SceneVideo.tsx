// Loop the muted theme footage when motion is allowed.
// The matching photo stays behind the video as a fallback.

import { useEffect, useRef, useState } from 'react'
import '../styles/scene-motion.css'

interface Props {
  theme: 'forest' | 'ocean' | 'dusk'
}

function SceneVideo({ theme }: Props) {
  const [canPlay, setCanPlay] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const motion = window.matchMedia?.(
      '(prefers-reduced-motion: no-preference)',
    )
    if (!motion) return

    const syncMotion = () => setCanPlay(motion.matches)
    syncMotion()
    motion.addEventListener('change', syncMotion)
    return () => motion.removeEventListener('change', syncMotion)
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    // Safari may skip attribute-only autoplay for a decorative backdrop.
    video.defaultMuted = true
    void video.play().catch(() => {})
  }, [canPlay])

  return canPlay ? (
    <video
      ref={videoRef}
      className="scene-video"
      src={`/images/flowstate-${theme}.mp4`}
      poster={`/images/flowstate-${theme}.webp`}
      muted
      loop
      playsInline
      tabIndex={-1}
      disablePictureInPicture
    />
  ) : null
}

export default SceneVideo
