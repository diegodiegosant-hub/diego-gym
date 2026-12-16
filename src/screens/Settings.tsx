import { useState } from 'react'
import { blockInfo, dateKey } from '../lib/coach'
import { startNewBlock } from '../lib/planOps'
import { exportAll, getSyncStatus, pendingCount, setSettings, settings, sync, useStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { Pick } from '../components/ui'

export default function Settings() {
  useStore()
  const st = settings()
  const b = blockInfo()
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')

  return (
    <div className="col gap16">
      <div className="col" style={{ gap: 8 }}>
        <div className="label">Bloco de treino</div>
        <div className="small">Semana {b.week} de {b.weeks}: {b.label}.</div>
        <div className="field">
          <span className="xs mut">Início do bloco</span>
          <input className="input" type="date" value={st.blockStart ?? ''} max={dateKey()} onChange={(e) => setSettings({ blockStart: e.target.value })} />
        </div>
        <span className="xs mut">Semanas por bloco (a última é deload)</span>
        <Pick options={[6, 7, 8]} value={st.blockWeeks ?? 7} onChange={(v) => setSettings({ blockWeeks: v })} />
        <button className="btn ghost" onClick={startNewBlock}>Começar novo bloco nesta semana</button>
      </div>

      <div className="col" style={{ gap: 8 }}>
        <div className="label">Treino</div>
        <div className="row between">
          <span>Som no fim do descanso</span>
          <Pick options={['on', 'off']} labels={{ on: 'Ligado', off: 'Desligado' }} value={st.sound === false ? 'off' : 'on'} onChange={(v) => setSettings({ sound: v === 'on' })} />
        </div>
      </div>

      <div className="col" style={{ gap: 8 }}>
        <div className="label">Dados</div>
        <div className="small mut">
          {pendingCount() ? `${pendingCount()} alteração(ões) aguardando envio.` : 'Tudo salvo na nuvem.'} {getSyncStatus() === 'error' && 'Última sincronização falhou.'}
        </div>
        <div className="row wrap">
          <button className="btn sm ghost" onClick={() => void sync()}>Sincronizar agora</button>
          <button
            className="btn sm ghost"
            onClick={() => {
              const blob = new Blob([exportAll()], { type: 'application/json' })
              const a = document.createElement('a')
              a.href = URL.createObjectURL(blob)
              a.download = `treino-backup-${dateKey()}.json`
              a.click()
            }}
          >
            Baixar backup
          </button>
        </div>
      </div>

      <div className="col" style={{ gap: 8 }}>
        <div className="label">Conta</div>
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault()
            const { error } = await supabase.auth.updateUser({ password: pw })
            setMsg(error ? error.message : 'Senha alterada.')
            setPw('')
          }}
        >
          <input className="input" type="password" placeholder="Nova senha" minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
          <button className="btn sm" disabled={pw.length < 6}>Trocar</button>
        </form>
        {msg && <div className="xs mut">{msg}</div>}
        <button className="btn danger" onClick={() => void supabase.auth.signOut()}>Sair</button>
      </div>
      <div className="xs mut center">As regras do Coach seguem o embasamento científico do projeto. O app não substitui avaliação médica.</div>
    </div>
  )
}
