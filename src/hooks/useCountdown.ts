import { useEffect, useState } from 'react'

const INITIAL_SECONDS = 8 * 60 + 42
const LOOP_SECONDS = 10 * 60

export function useCountdown() {
  const [seconds, setSeconds] = useState(INITIAL_SECONDS)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSeconds((current) => (current <= 1 ? LOOP_SECONDS : current - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60

  return {
    label: `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`,
    progress: Math.max(8, Math.min(92, 100 - (seconds / LOOP_SECONDS) * 100)),
  }
}
