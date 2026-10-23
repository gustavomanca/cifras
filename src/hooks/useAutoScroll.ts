import { useEffect, useRef, useState } from 'react'

export function useAutoScroll(speed: number) {
  const [playing, setPlaying] = useState(false)
  const frameRef = useRef<number | null>(null)
  const lastTime = useRef<number | null>(null)

  useEffect(() => {
    if (!playing) {
      lastTime.current = null
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
      return
    }
    const tick = (time: number) => {
      const elapsed = lastTime.current === null ? 0 : time - lastTime.current
      lastTime.current = time
      window.scrollBy({ top: (speed * elapsed) / 1000, behavior: 'instant' })
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current) }
  }, [playing, speed])

  return { playing, setPlaying }
}
