import { useEffect, useRef } from 'react'

// Full-HD scene: https://github.com/StrackVibes/Offline-LoFi-Girl/blob/master/resources/Videos/Loop.mp4
function StudyBackground({ paused }: { paused: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !window.matchMedia) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    function syncPlayback() {
      if (!video) return
      if (paused || motion.matches) video.pause()
      else void video.play().catch(() => {})
    }
    syncPlayback()
    motion.addEventListener('change', syncPlayback)
    return () => {
      motion.removeEventListener('change', syncPlayback)
      video.pause()
    }
  }, [paused])

  return (
    <div className="study-background">
      <video
        ref={videoRef}
        src="/images/studying.mp4"
        poster="/images/studying-still.jpg"
        muted
        loop
        playsInline
        tabIndex={-1}
        disablePictureInPicture
      />
    </div>
  )
}

export default StudyBackground
