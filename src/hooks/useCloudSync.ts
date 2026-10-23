import { useCallback, useEffect, useRef, useState } from 'react'
import { syncSongs } from '../db/songRepository'

export function useCloudSync(ownerId?: string) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [lastSynced, setLastSynced] = useState<Date | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const current = useRef<Promise<void> | null>(null)

  const refresh = useCallback(() => {
    if (!ownerId || !navigator.onLine) return Promise.resolve()
    if (current.current) return current.current
    const run = async () => {
      setBusy(true)
      try {
        await syncSongs(ownerId)
        setLastSynced(new Date())
        setError('')
      } catch {
        setError('Não foi possível atualizar o repertório. A cópia deste aparelho foi mantida.')
      } finally { setBusy(false) }
    }
    current.current = run().finally(() => { current.current = null })
    return current.current
  }, [ownerId])

  useEffect(() => {
    if (!ownerId) return
    const reconnect = () => { setOnline(true); void refresh() }
    const disconnect = () => setOnline(false)
    const foreground = () => { if (document.visibilityState === 'visible') void refresh() }
    window.addEventListener('online', reconnect)
    window.addEventListener('offline', disconnect)
    document.addEventListener('visibilitychange', foreground)
    const interval = window.setInterval(foreground, 30_000)
    void refresh()
    return () => {
      window.removeEventListener('online', reconnect)
      window.removeEventListener('offline', disconnect)
      document.removeEventListener('visibilitychange', foreground)
      window.clearInterval(interval)
    }
  }, [ownerId, refresh])

  return { busy, error, online, lastSynced, refresh }
}
