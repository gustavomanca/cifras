import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) return
    let active = true
    let sessionEvent = false
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      sessionEvent = true
      setUser(session?.user ?? null)
      setError('')
      setLoading(false)
    })
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active || sessionEvent) return
      setUser(data.session?.user ?? null)
      setLoading(false)
      if (sessionError) setError('Não foi possível recuperar sua sessão. Entre novamente.')
    }).catch(() => {
      if (active && !sessionEvent) {
        setLoading(false)
        setError('Não foi possível recuperar sua sessão. Confira a conexão e entre novamente.')
      }
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [])

  return { user, loading, error }
}
