import { useEffect, useState } from 'react'
import type { Session as AuthSession } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './lib/supabase'
import { clearUser, getSyncStatus, loadUser, nowIso, pendingCount, put, rows, sync, useStore, uuid } from './lib/store'
import { DEFAULT_PLAN, isLegacyPlan, PLAN_NOTE } from './data/plan'
import { savePlanVersion } from './lib/planOps'
import { Icon } from './components/ui'
import Auth from './screens/Auth'
import Today from './screens/Today'
import PlanScreen from './screens/Plan'
import Progress from './screens/Progress'
import Body from './screens/Body'
import Train from './screens/Train'
import ExerciseDetail from './screens/ExerciseDetail'
import { nextTrainingDay } from './lib/coach'

export type Tab = 'hoje' | 'plano' | 'evolucao' | 'corpo'

export interface Nav {
  tab: Tab
  go: (t: Tab) => void
  train: (dayCode?: string) => void
  openExercise: (id: string) => void
}

const ACTIVE_KEY = 'dg:active-session'

export default function App() {
  const [auth, setAuth] = useState<AuthSession | null | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<Tab>('hoje')
  const [training, setTraining] = useState<string | null>(() => localStorage.getItem(ACTIVE_KEY))
  const [detail, setDetail] = useState<string | null>(null)
  useStore()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setAuth(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setAuth(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!auth?.user) {
      if (auth === null) clearUser()
      setReady(false)
      return
    }
    loadUser(auth.user.id)
    setReady(true)
    void sync().then(() => {
      const plans = rows('plans')
      if (plans.length === 0 && navigator.onLine) {
        put('plans', { id: uuid(), version: 1, active: true, note: PLAN_NOTE, days: DEFAULT_PLAN, created_at: nowIso() })
      } else if (plans.length && plans.filter((p) => p.active).every((p) => isLegacyPlan(p.days))) {
        savePlanVersion(DEFAULT_PLAN, PLAN_NOTE)
      }
    })
  }, [auth?.user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!supabaseConfigured)
    return (
      <div className="screen">
        <div className="h1">Configuração faltando</div>
        <p className="mut">Defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY nas variáveis de ambiente.</p>
      </div>
    )
  if (auth === undefined) return <div className="screen" />
  if (!auth) return <Auth />
  if (!ready) return <div className="screen" />

  const nav: Nav = {
    tab,
    go: (t) => {
      setTab(t)
      window.scrollTo({ top: 0 })
    },
    train: (code) => {
      const c = code ?? nextTrainingDay().day.code
      localStorage.setItem(ACTIVE_KEY, c)
      setTraining(c)
    },
    openExercise: (id) => setDetail(id),
  }

  const st = getSyncStatus()
  const pend = pendingCount()

  return (
    <div className="app">
      {(st !== 'idle' || pend > 0) && (
        <div className={`sync chip ${st === 'error' ? 'alert' : st === 'offline' ? 'warn' : ''}`}>
          <Icon name="sync" size={12} /> {st === 'offline' ? `Sem sinal · ${pend} a enviar` : st === 'error' ? 'Erro ao sincronizar' : st === 'syncing' ? 'Sincronizando' : `${pend} a enviar`}
        </div>
      )}
      {tab === 'hoje' && <Today nav={nav} email={auth.user.email ?? ''} />}
      {tab === 'plano' && <PlanScreen nav={nav} />}
      {tab === 'evolucao' && <Progress nav={nav} />}
      {tab === 'corpo' && <Body nav={nav} />}

      <nav className="nav">
        <div className="nav-in">
          <NavBtn on={tab === 'hoje'} icon="today" label="Hoje" onClick={() => nav.go('hoje')} />
          <NavBtn on={tab === 'plano'} icon="plan" label="Plano" onClick={() => nav.go('plano')} />
          <button className="nav-go" onClick={() => nav.train()} aria-label="Treinar">
            <div className="col" style={{ gap: 0, alignItems: 'center' }}>
              <Icon name="dumbbell" size={26} stroke={2} />
              TREINAR
            </div>
          </button>
          <NavBtn on={tab === 'evolucao'} icon="progress" label="Evolução" onClick={() => nav.go('evolucao')} />
          <NavBtn on={tab === 'corpo'} icon="body" label="Corpo" onClick={() => nav.go('corpo')} />
        </div>
      </nav>

      {training && (
        <Train
          dayCode={training}
          onClose={() => {
            localStorage.removeItem(ACTIVE_KEY)
            setTraining(null)
          }}
          openExercise={nav.openExercise}
        />
      )}
      {detail && <ExerciseDetail id={detail} onClose={() => setDetail(null)} />}
    </div>
  )
}

function NavBtn({ on, icon, label, onClick }: { on: boolean; icon: string; label: string; onClick: () => void }) {
  return (
    <button className={`nav-btn ${on ? 'on' : ''}`} onClick={onClick}>
      <Icon name={icon} />
      {label}
    </button>
  )
}
