import { Music } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export function Login({ sessionError }: { sessionError: string }) {
  const [registering, setRegistering] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setError(''); setMessage('')
    try {
      const credentials = { email: email.trim(), password }
      const result = registering
        ? await supabase.auth.signUp({ ...credentials, options: { emailRedirectTo: window.location.origin } })
        : await supabase.auth.signInWithPassword(credentials)
      if (result.error) {
        const messages: Record<string, string> = {
          invalid_credentials: 'E-mail ou senha incorretos.',
          email_not_confirmed: 'Confirme seu e-mail antes de entrar.',
          user_already_exists: 'Este e-mail já tem uma conta. Use a opção Entrar.',
          weak_password: 'Escolha uma senha mais forte.',
          over_request_rate_limit: 'Muitas tentativas. Aguarde um pouco e tente novamente.',
          over_email_send_rate_limit: 'Aguarde alguns minutos antes de solicitar outro e-mail.',
        }
        throw new Error(messages[result.error.code ?? ''] ?? 'Não foi possível entrar. Confira os dados e sua conexão.')
      }
      if (registering && !result.data.session) setMessage('Confira seu e-mail para confirmar a conta. Depois, entre com sua senha.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível entrar. Tente novamente.')
    } finally { setBusy(false) }
  }

  return <main className="flex min-h-screen items-center justify-center bg-stage-950 px-4 py-10 text-zinc-100">
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-zinc-800 bg-stage-900 p-6 sm:p-8">
      <div className="mb-6 flex items-center gap-2 font-display font-bold tracking-wide text-amber-300"><Music /> CIFRA PALCO</div>
      <h1 className="font-display text-2xl font-bold">{registering ? 'Crie sua conta' : 'Entre no seu repertório'}</h1>
      <p className="mb-6 mt-2 text-sm text-zinc-400">Suas músicas no computador, tablet e celular.</p>
      <label className="mb-4 block text-sm">E-mail<input className="mt-1.5" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label className="mb-5 block text-sm">Senha<input className="mt-1.5" type="password" minLength={registering ? 8 : undefined} autoComplete={registering ? 'new-password' : 'current-password'} required value={password} onChange={(event) => setPassword(event.target.value)} />{registering && <span className="mt-1 block text-xs text-zinc-500">Use pelo menos 8 caracteres.</span>}</label>
      {(error || sessionError) && <p role="alert" className="mb-4 text-sm text-rose-300">{error || sessionError}</p>}
      {message && <p role="status" className="mb-4 text-sm text-emerald-300">{message}</p>}
      <button disabled={busy} className="button-primary w-full">{busy ? 'Aguarde…' : registering ? 'Criar conta' : 'Entrar'}</button>
      <button type="button" disabled={busy} className="mt-4 w-full text-sm text-zinc-400 hover:text-amber-300" onClick={() => { setRegistering(!registering); setError(''); setMessage('') }}>{registering ? 'Já tenho conta. Entrar' : 'Criar uma conta'}</button>
    </form>
  </main>
}
