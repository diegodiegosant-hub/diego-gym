import { useState } from 'react'
import type { Nav } from '../App'
import { ex, GROUPS } from '../data/catalog'
import { plannedSetsByGroup } from '../data/plan'
import { Empty, Icon, Spark } from '../components/ui'
import { activePlan, addDays, setsOf, dateKey, exerciseHistory, exercisePaceHistory, exerciseStatus, finishedSessions, fmtKg, PRIORITIES, STATUS_LABEL, weekStart, weeklySets } from '../lib/coach'
import { fmtClock } from '../lib/device'
import { remove, rows, useStore } from '../lib/store'
import { STATUS_TONE } from './ExerciseDetail'

type View = 'exercicios' | 'musculos' | 'periodo' | 'tempo'

export default function Progress({ nav }: { nav: Nav }) {
  useStore()
  const [view, setView] = useState<View>('exercicios')
  return (
    <div className="screen">
      <div>
        <div className="label">Evolução</div>
        <div className="h1">Estou melhorando?</div>
      </div>
      <div className="seg">
        {(['exercicios', 'musculos', 'periodo', 'tempo'] as View[]).map((v) => (
          <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
            {{ exercicios: 'Exercícios', musculos: 'Músculos', periodo: 'Histórico', tempo: 'Tempo' }[v]}
          </button>
        ))}
      </div>
      {view === 'exercicios' && <Exercises nav={nav} />}
      {view === 'musculos' && <Muscles />}
      {view === 'periodo' && <Period />}
      {view === 'tempo' && <Time />}
    </div>
  )
}

function Exercises({ nav }: { nav: Nav }) {
  const plan = activePlan()
  const ids = [...new Set([...plan.flatMap((d) => d.items.map((i) => i.exerciseId)), ...rows('set_logs').map((l) => l.exercise_id)])]
  const sessions = finishedSessions()
  const first = sessions[0]
  const weeksIn = first ? Math.floor((Date.now() - new Date(first.started_at).getTime()) / (7 * 86400000)) : 0
  return (
    <div className="col">
      {weeksIn < 6 && sessions.length > 0 && (
        <div className="banner info"><Icon name="info" size={16} /> Semanas 1–6: a força sobe rápido por adaptação do sistema nervoso. Ainda não indica músculo novo.</div>
      )}
      <div className="card list" style={{ padding: '0 16px' }}>
        {ids.map((id) => {
          const e = ex(id)
          const h = exerciseHistory(id)
          const st = exerciseStatus(h)
          const best = h.length ? Math.max(...h.map((x) => x.best)) : 0
          return (
            <button key={id} className="item" style={{ textAlign: 'left' }} onClick={() => nav.openExercise(id)}>
              <div className="grow">
                <div className="h3">{e.name}</div>
                <div className="row" style={{ gap: 6, marginTop: 4 }}>
                  <span className={`chip ${STATUS_TONE[st]}`} style={{ transition: 'all .4s' }}>{STATUS_LABEL[st]}</span>
                  <span className="xs mut">{e.group}</span>
                </div>
              </div>
              <Spark values={h.map((x) => (e.timed ? Math.max(...x.sets.map((s) => s.reps)) : x.best))} color={st === 'regressao' ? 'var(--alert)' : st === 'estagnado' ? 'var(--warn)' : undefined} />
              <div className="small num" style={{ width: 52, textAlign: 'right' }}>{best ? `${fmtKg(Math.round(best))}` : '—'}<div className="xs mut">e1RM</div></div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Muscles() {
  const [offset, setOffset] = useState(0)
  const start = addDays(weekStart(), -7 * offset)
  const done = weeklySets(start)
  const planned = plannedSetsByGroup(activePlan())
  const max = 24
  const Row = ({ k, label, prio }: { k: string; label: string; prio?: boolean }) => {
    const n = done[k] ?? 0
    const p = planned[k] ?? 0
    const color = n >= 10 && n <= 20 ? 'var(--good)' : n > 20 ? 'var(--warn)' : 'var(--accent)'
    return (
      <div className="col" style={{ gap: 4 }}>
        <div className="row between small">
          <span style={{ fontWeight: prio ? 700 : 500 }}>{label}{prio && <span className="chip accent" style={{ marginLeft: 6, padding: '1px 7px' }}>prioridade</span>}</span>
          <span className="num mut">{n} <span className="xs">/ plano {p}</span></span>
        </div>
        <div className="bar">
          <div className="band" style={{ left: `${(10 / max) * 100}%`, width: `${(10 / max) * 100}%` }} />
          <i style={{ width: `${Math.min(100, (n / max) * 100)}%`, background: color }} />
        </div>
      </div>
    )
  }
  return (
    <div className="col">
      <div className="row between">
        <button className="icon-btn" onClick={() => setOffset(offset + 1)}><Icon name="back" size={18} /></button>
        <div className="center">
          <div className="h3">{offset === 0 ? 'Esta semana' : offset === 1 ? 'Semana passada' : `Há ${offset} semanas`}</div>
          <div className="xs mut">{dateKey(start).slice(5).split('-').reverse().join('/')} a {dateKey(addDays(start, 6)).slice(5).split('-').reverse().join('/')}</div>
        </div>
        <button className="icon-btn" disabled={offset === 0} style={{ opacity: offset ? 1 : 0.3 }} onClick={() => setOffset(Math.max(0, offset - 1))}><Icon name="chevron" size={18} /></button>
      </div>
      <div className="card col">
        <div className="label">Prioridades</div>
        {PRIORITIES.map((p) => <Row key={p.key} k={p.key} label={p.label} prio />)}
      </div>
      <div className="card col">
        <div className="label">Séries na semana × meta 10–20</div>
        {GROUPS.filter((g) => g !== 'Abdômen').map((g) => <Row key={g} k={g} label={g} />)}
      </div>
      <div className="xs mut">Faixa clara = meta de 10 a 20 séries semanais por músculo.</div>
    </div>
  )
}

function Period() {
  const [offset, setOffset] = useState(0)
  const now = new Date()
  const m = new Date(now.getFullYear(), now.getMonth() - offset, 1)
  const prevM = new Date(m.getFullYear(), m.getMonth() - 1, 1)
  const sessions = finishedSessions()
  const stats = (d: Date) => {
    const ss = sessions.filter((s) => {
      const x = new Date(s.started_at)
      return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth()
    })
    const vol = ss.reduce((a, s) => a + (s.summary?.volumeKg ?? 0), 0)
    const sets = ss.reduce((a, s) => a + (s.summary?.sets ?? 0), 0)
    const dur = ss.length ? ss.reduce((a, s) => a + (s.summary?.durationS ?? 0), 0) / ss.length : 0
    return { n: ss.length, vol, sets, dur, ss }
  }
  const cur = stats(m)
  const prev = stats(prevM)
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()
  const lead = (m.getDay() + 6) % 7
  const volByDay = new Map<number, number>()
  for (const s of cur.ss) volByDay.set(new Date(s.started_at).getDate(), (volByDay.get(new Date(s.started_at).getDate()) ?? 0) + (s.summary?.volumeKg ?? 1))
  const maxV = Math.max(1, ...volByDay.values())
  const delta = (a: number, b: number) => (b ? `${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)}%` : '—')
  return (
    <div className="col">
      <div className="row between">
        <button className="icon-btn" onClick={() => setOffset(offset + 1)}><Icon name="back" size={18} /></button>
        <div className="h3" style={{ textTransform: 'capitalize' }}>{m.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</div>
        <button className="icon-btn" style={{ opacity: offset ? 1 : 0.3 }} onClick={() => setOffset(Math.max(0, offset - 1))}><Icon name="chevron" size={18} /></button>
      </div>
      <div className="card col">
        <div className="heat">
          {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => <div key={`h${i}`} style={{ background: 'none', aspectRatio: 'auto' }}>{d}</div>)}
          {Array.from({ length: lead }).map((_, i) => <div key={`e${i}`} style={{ background: 'none' }} />)}
          {Array.from({ length: days }).map((_, i) => {
            const v = volByDay.get(i + 1)
            return (
              <div key={i} style={{ animationDelay: `${i * 12}ms`, background: v ? `rgba(198,244,50,${0.25 + 0.75 * (v / maxV)})` : undefined, color: v ? 'var(--accent-ink)' : undefined, fontWeight: v ? 700 : 400 }}>
                {i + 1}
              </div>
            )
          })}
        </div>
      </div>
      <div className="card col">
        <div className="label">Treinos do mês</div>
        {cur.ss.length === 0 && <div className="small mut">Nenhum treino neste mês.</div>}
        <div className="list">
          {[...cur.ss].reverse().map((s) => {
            const d = activePlan().find((p) => p.code === s.day_code)
            return (
              <div key={s.id} className="item small">
                <span className="chip accent" style={{ padding: '2px 9px' }}>{d?.short ?? s.day_code}</span>
                <div className="grow">
                  <div>{new Date(s.started_at).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</div>
                  <div className="xs mut num">{s.summary ? `${Math.round(s.summary.durationS / 60)} min · ${s.summary.sets} séries` : 'Marcado como feito (sem séries)'}</div>
                </div>
                <button
                  className="icon-btn"
                  style={{ width: 36, height: 36, color: 'var(--alert)' }}
                  aria-label="Excluir treino"
                  onClick={() => {
                    if (!window.confirm(`Excluir o treino ${d?.short ?? s.day_code} de ${dateKey(s.started_at).split('-').reverse().join('/')} e as séries registradas nele?`)) return
                    for (const l of setsOf(s.id)) remove('set_logs', l.id)
                    remove('sessions', s.id)
                  }}
                >
                  <Icon name="x" size={16} />
                </button>
              </div>
            )
          })}
        </div>
      </div>
      <div className="card">
        <div className="label" style={{ marginBottom: 8 }}>Comparação com o mês anterior</div>
        <div className="list">
          {[
            ['Treinos', String(cur.n), delta(cur.n, prev.n)],
            ['Volume', `${Math.round(cur.vol).toLocaleString('pt-BR')} kg`, delta(cur.vol, prev.vol)],
            ['Séries', String(cur.sets), delta(cur.sets, prev.sets)],
            ['Duração média', cur.dur ? `${Math.round(cur.dur / 60)} min` : '—', delta(cur.dur, prev.dur)],
          ].map(([l, v, d]) => (
            <div key={l} className="item">
              <span className="grow">{l}</span>
              <b className="num">{v}</b>
              <span className={`chip ${d.startsWith('+') ? 'good' : d.startsWith('-') ? 'warn' : ''}`} style={{ width: 58, justifyContent: 'center' }}>{d}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Time() {
  const ss = finishedSessions().filter((s) => s.summary).slice(-10)
  if (!ss.length) return <Empty text="Termine um treino para ver o tempo na academia." />
  const maxD = Math.max(...ss.map((s) => s.summary!.durationS), 75 * 60)
  const H = 150
  const avg = ss.reduce((a, s) => a + s.summary!.durationS, 0) / ss.length
  const parts = (s: (typeof ss)[number]) => {
    const d = s.summary!.durationS
    const warm = Math.min(d, s.warmup_s ?? 0)
    const work = Math.min(d - warm, s.summary!.sets * 40)
    const rest = Math.min(d - warm - work, s.summary!.restActualS)
    return [warm, work, rest, Math.max(0, d - warm - work - rest)]
  }
  const colors = ['var(--info)', 'var(--accent)', 'var(--good)', 'var(--surface-2)']
  return (
    <div className="col">
      <div className="card col">
        <div className="row between">
          <span className="label">Últimos treinos</span>
          <span className="small num">média {Math.round(avg / 60)} min</span>
        </div>
        <svg viewBox={`0 0 320 ${H + 20}`} width="100%">
          <line x1="0" x2="320" y1={H - (70 * 60 / maxD) * H} y2={H - (70 * 60 / maxD) * H} stroke="var(--warn)" strokeDasharray="4 4" opacity=".6" />
          <text x="318" y={H - (70 * 60 / maxD) * H - 4} textAnchor="end" fontSize="10" fill="var(--warn)">70 min</text>
          {ss.map((s, i) => {
            const bw = 320 / ss.length
            let y = H
            return (
              <g key={s.id} style={{ animation: `pop .5s ease ${i * 40}ms both` }}>
                {parts(s).map((p, k) => {
                  const h = (p / maxD) * H
                  y -= h
                  return <rect key={k} x={i * bw + bw * 0.2} width={bw * 0.6} y={y} height={h} rx={2} fill={colors[k]} />
                })}
                <text x={i * bw + bw / 2} y={H + 14} textAnchor="middle" fontSize="9" fill="var(--mut)">{dateKey(s.started_at).slice(8)}/{dateKey(s.started_at).slice(5, 7)}</text>
              </g>
            )
          })}
        </svg>
        <div className="row wrap xs mut" style={{ gap: 12 }}>
          {['Aquecimento', 'Séries', 'Descanso', 'Ocioso'].map((l, k) => <span key={l} className="row" style={{ gap: 4 }}><i style={{ width: 8, height: 8, borderRadius: 2, background: colors[k], display: 'inline-block', border: '1px solid var(--line-2)' }} />{l}</span>)}
        </div>
      </div>
      {exercisePaceHistory().length > 0 && (
        <div className="card col">
          <div className="label">Tempo médio por exercício (últimos 6)</div>
          <div className="list">
            {exercisePaceHistory().sort((a, b) => b.actualS - b.plannedS - (a.actualS - a.plannedS)).map((x) => {
              const d = x.actualS - x.plannedS
              return (
                <div key={x.id} className="item small">
                  <span className="grow">{ex(x.id).name}</span>
                  <span className="num">{fmtClock(x.actualS)}</span>
                  <span className="num xs mut">/ {fmtClock(x.plannedS)}</span>
                  <span className={`chip ${d > 90 ? 'warn' : d < -60 ? 'info' : 'good'}`} style={{ width: 64, justifyContent: 'center' }}>{d > 0 ? '+' : '−'}{fmtClock(Math.abs(d))}</span>
                </div>
              )
            })}
          </div>
          <div className="xs mut">Laranja: demorando mais que o previsto. Azul: rápido demais (descanso curto).</div>
        </div>
      )}
      <div className="card list" style={{ padding: '0 16px' }}>
        {[...ss].reverse().map((s) => (
          <div key={s.id} className="item small">
            <span className="grow">{dateKey(s.started_at).split('-').reverse().join('/')} · {activePlan().find((d) => d.code === s.day_code)?.name ?? s.day_code}</span>
            <span className="num">{fmtClock(s.summary!.durationS)}</span>
            <span className="xs mut num">descanso {Math.round(s.summary!.restActualS / 60)}/{Math.round(s.summary!.restPlannedS / 60)} min</span>
          </div>
        ))}
      </div>
    </div>
  )
}
