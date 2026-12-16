import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Icon } from '../components/ui'

export default function Auth() {
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      if (mode === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pass })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password: pass, options: { emailRedirectTo: window.location.origin } })
        if (error) throw error
        if (!data.session) setMsg({ t: 'ok', m: 'Conta criada. Abra o e-mail de confirmação e depois entre aqui.' })
      }
    } catch (err) {
      const m = (err as Error).message
      setMsg({ t: 'err', m: m.includes('Invalid login') ? 'E-mail ou senha incorretos.' : m.includes('confirm') ? 'Confirme o e-mail antes de entrar.' : m })
    } finally {
      setBusy(false)
    }
  }

  async function reset() {
    if (!email) return setMsg({ t: 'err', m: 'Digite seu e-mail primeiro.' })
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
    setMsg(error ? { t: 'err', m: error.message } : { t: 'ok', m: 'Enviamos um link para redefinir a senha.' })
  }

  return (
    <div className="app">
      <div className="screen" style={{ minHeight: '100dvh', justifyContent: 'center', paddingBottom: 40 }}>
        <div className="card hero col gap16" style={{ padding: 24 }}>
          <div className="row" style={{ color: 'var(--accent)' }}>
            <Icon name="dumbbell" size={32} stroke={2} />
          </div>
          <div>
            <div className="h1">Treino às 5h.</div>
            <div className="h1 mut">O app pensa, você levanta.</div>
          </div>
          <form className="col" onSubmit={submit}>
            <div className="field">
              <label className="label" htmlFor="em">E-mail</label>
              <input id="em" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label className="label" htmlFor="pw">Senha</label>
              <input id="pw" className="input" type="password" autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'} minLength={6} value={pass} onChange={(e) => setPass(e.target.value)} required />
            </div>
            {msg && <div className={`banner ${msg.t === 'ok' ? 'accent' : 'alert'}`}>{msg.m}</div>}
            <button className="btn primary block xl" disabled={busy}>
              {busy ? '…' : mode === 'entrar' ? 'Entrar' : 'Criar conta'}
            </button>
          </form>
          <div className="row between small">
            <button className="mut" onClick={() => setMode(mode === 'entrar' ? 'criar' : 'entrar')}>
              {mode === 'entrar' ? 'Criar conta' : 'Já tenho conta'}
            </button>
            {mode === 'entrar' && (
              <button className="mut" onClick={reset}>
                Esqueci a senha
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
