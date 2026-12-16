import { useEffect, useMemo, useState } from 'react'
import { ex, REGION_LABEL, type Region } from '../data/catalog'
import { estimateMinutes, restFor, type PlanDay } from '../data/plan'
import { CountUp, Icon, Pick, Ring, Sheet } from '../components/ui'
import {
  activePains,
  blockInfo,
  dateKey,
  dayByCode,
  exerciseHistory,
  exerciseTimings,
  PACE_LABEL,
  paceInsights,
  paceTag,
  plannedExerciseS,
  fmtKg,
  lastTimeText,
  painAdapt,
  roundTo,
  safeSubstitute,
  sessionPRs,
  setsOf,
  suggest,
  type Suggestion,
} from '../lib/coach'
import { beep, fmtClock, fmtHM, keepAwake, unlockAudio, vibrate } from '../lib/device'
import { getRow, nowIso, put, remove, rows, useStore, uuid } from '../lib/store'
import type { Checkin, SessionSummary } from '../lib/types'

type Phase = 'checkin' | 'warmup' | 'exercise' | 'rest' | 'summary'

interface TState {
  sessionId?: string
  dayCode: string
  phase: Phase
  cur: number
  subs: Record<number, string>
  removed: number[]
  setsOverride: Record<number, number>
  restEnd?: number
  restPlanned?: number
  warmupStart?: number
  notes: string[]
  lowCheckin?: boolean
  painReduce: Record<number, boolean>
}

const KEY = 'dg:train-state'
const WORK_S = 40

function loadState(dayCode: string): TState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as TState | null
    if (s && s.dayCode === dayCode && (!s.sessionId || getRow('sessions', s.sessionId))) return s
  } catch {
    /* estado inválido */
  }
  return { dayCode, phase: 'checkin', cur: 0, subs: {}, removed: [], setsOverride: {}, notes: [], painReduce: {} }
}

export default function Train({ dayCode, onClose, openExercise }: { dayCode: string; onClose: () => void; openExercise: (id: string) => void }) {
  const v = useStore()
  const day = dayByCode(dayCode) as PlanDay | undefined
  const [st, setSt] = useState<TState>(() => loadState(dayCode))
  const [now, setNow] = useState(Date.now())
  const [sheet, setSheet] = useState<null | 'swap' | 'pain' | 'list' | 'menu'>(null)

  const save = (patch: Partial<TState>) =>
    setSt((s) => {
      const n = { ...s, ...patch }
      localStorage.setItem(KEY, JSON.stringify(n))
      return n
    })

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500)
    void keepAwake(true)
    return () => {
      clearInterval(t)
      void keepAwake(false)
    }
  }, [])

  const session = st.sessionId ? getRow('sessions', st.sessionId) : undefined
  const logs = useMemo(() => (st.sessionId ? setsOf(st.sessionId) : []), [st.sessionId, v]) // eslint-disable-line react-hooks/exhaustive-deps
  const block = useMemo(() => blockInfo(), [])

  const items = useMemo(() => {
    if (!day) return []
    return day.items.map((item, i) => {
      const exId = st.subs[i] ?? item.exerciseId
      let sug: Suggestion = suggest(exId, item, { sessionId: st.sessionId, block })
      if (st.painReduce[i]) sug = { ...sug, weight: roundTo(sug.weight * 0.9, ex(exId).increment), kind: 'pain', reason: 'Dor articular leve: −10% de carga. Reavalie após a 1ª série.' }
      const sets = st.setsOverride[i] ?? sug.sets
      const done = logs.filter((l) => l.exercise_id === exId)
      return { i, item, exId, e: ex(exId), sug, sets, done, removed: st.removed.includes(i), rest: restFor(day, i) }
    })
  }, [day, st.subs, st.removed, st.setsOverride, st.painReduce, st.sessionId, logs, block])

  if (!day) {
    return (
      <div className="gym"><div className="gym-in">
        <div className="h2">Treino não encontrado</div>
        <button className="btn" onClick={onClose}>Voltar</button>
      </div></div>
    )
  }

  const active = items.filter((x) => !x.removed)
  const totalSets = active.reduce((s, x) => s + x.sets, 0)
  const doneSets = active.reduce((s, x) => s + Math.min(x.done.length, x.sets), 0)
  const startedAt = session ? new Date(session.started_at).getTime() : now
  const elapsed = (now - startedAt) / 1000
  const estMin = estimateMinutes(day)
  const expected = 8 * 60 + (totalSets ? doneSets / totalSets : 0) * (estMin - 8) * 60
  const lateMin = st.phase === 'exercise' || st.phase === 'rest' ? (elapsed - expected) / 60 : 0
  const remainingS = Math.max(0, estMin * 60 - expected)
  const finishAt = new Date(now + remainingS * 1000)
  const cur = items[st.cur]
  // Cronômetro do exercício atual: começa no fim do anterior (ou do aquecimento)
  let exStart = session ? new Date(session.started_at).getTime() + (session.warmup_s ?? 0) * 1000 : now
  if (cur) {
    const firstOfCur = logs.find((l) => l.exercise_id === cur.exId)
    const before = logs.filter((l) => l.exercise_id !== cur.exId && (!firstOfCur || l.logged_at < firstOfCur.logged_at))
    if (before.length) exStart = new Date(before.at(-1)!.logged_at).getTime()
  }
  const exElapsed = Math.max(0, (now - exStart) / 1000)
  const exPlanned = cur ? plannedExerciseS(cur.exId, cur.sets, cur.rest, cur.item.repMax) : 0

  function nextIndex(from: number): number {
    for (let k = 1; k <= items.length; k++) {
      const j = (from + k) % items.length
      const x = items[j]
      if (!x.removed && x.done.length < x.sets) return j
    }
    return -1
  }

  // ---------- Check-in ----------
  function startSession(c: Checkin | null, pain?: { region: Region; score: number; alarm: boolean }) {
    unlockAudio()
    const id = uuid()
    put('sessions', { id, day_code: dayCode, started_at: nowIso(), checkin: c, ended_at: null })
    if (pain && (pain.score > 0 || pain.alarm)) put('pains', { id: uuid(), date: dateKey(), region: pain.region, score: pain.score, kind: 'articular', alarm: pain.alarm, session_id: id })
    // Adapta o dia às dores ativas
    const pains = activePains()
    if (pain) pains.set(pain.region, { region: pain.region, score: pain.score, alarm: pain.alarm, kind: 'articular', date: dateKey(), id: '', updated_at: '' })
    const subs: Record<number, string> = {}
    const removed: number[] = []
    const painReduce: Record<number, boolean> = {}
    const notes: string[] = []
    day!.items.forEach((it, i) => {
      const e = ex(it.exerciseId)
      const a = painAdapt(e, pains)
      if (a.mode === 'reduce') painReduce[i] = true
      if (a.mode === 'swap') {
        const s = safeSubstitute(e, a.region)
        if (s) {
          subs[i] = s.id
          notes.push(`${e.name} → ${s.name} (${REGION_LABEL[a.region!]})`)
        } else {
          removed.push(i)
          notes.push(`${e.name} fora hoje (${REGION_LABEL[a.region!]})`)
        }
      }
      if (a.mode === 'remove') {
        removed.push(i)
        notes.push(`${e.name} fora hoje (${REGION_LABEL[a.region!]})`)
      }
      if (a.mode === 'reduce') notes.push(`${e.name}: −10% (${REGION_LABEL[a.region!]})`)
    })
    const low = c ? c.sleep + (6 - c.soreness) + c.energy <= 7 : false
    const first = day!.items.findIndex((_, i) => !removed.includes(i))
    save({ sessionId: id, phase: 'warmup', warmupStart: Date.now(), subs, removed, painReduce, notes, lowCheckin: low, cur: Math.max(0, first) })
  }

  // ---------- Registro de série ----------
  function logSet(weight: number, reps: number, rir: number, ok: boolean) {
    if (!cur || !st.sessionId) return
    const prev = logs.at(-1)
    const restActual = prev ? Math.max(0, Math.round((Date.now() - new Date(prev.logged_at).getTime()) / 1000 - WORK_S)) : null
    put('set_logs', {
      id: uuid(),
      session_id: st.sessionId,
      exercise_id: cur.exId,
      set_index: cur.done.length + 1,
      weight_kg: weight,
      reps,
      rir,
      technique_ok: ok,
      rest_planned_s: prev ? (prev.exercise_id === cur.exId ? cur.rest : 90) : null,
      rest_actual_s: restActual,
      logged_at: nowIso(),
    })
    vibrate(40)
    const doneAfter = cur.done.length + 1
    let nxt = st.cur
    if (doneAfter >= cur.sets) nxt = nextIndex(st.cur)
    if (nxt === -1) return finish()
    const restS = doneAfter >= cur.sets ? Math.max(90, cur.rest) : cur.rest
    save({ phase: 'rest', restEnd: Date.now() + restS * 1000, restPlanned: restS, cur: nxt })
  }

  function finish() {
    if (!st.sessionId || !session) return
    const sets = setsOf(st.sessionId)
    const durationS = Math.round((Date.now() - new Date(session.started_at).getTime()) / 1000)
    const prs = sessionPRs(st.sessionId).map((p) => `${ex(p.exerciseId).name}: e1RM ${fmtKg(Math.round(p.e1rm))} kg`)
    // O que muda no próximo treino (após gravar)
    const next: string[] = []
    const summary: SessionSummary = {
      durationS,
      volumeKg: sets.reduce((s, l) => s + l.weight_kg * l.reps * (ex(l.exercise_id).perDumbbell ? 2 : 1), 0),
      sets: sets.length,
      prs,
      next,
      restPlannedS: sets.reduce((s, l) => s + (l.rest_planned_s ?? 0), 0),
      restActualS: sets.reduce((s, l) => s + (l.rest_planned_s != null ? (l.rest_actual_s ?? 0) : 0), 0),
    }
    put('sessions', { ...session, ended_at: nowIso(), warmup_s: session.warmup_s, summary })
    for (const x of items) {
      if (!x.done.length && !sets.some((l) => l.exercise_id === x.exId)) continue
      const s = suggest(x.exId, x.item)
      const lastW = Math.max(0, ...sets.filter((l) => l.exercise_id === x.exId).map((l) => l.weight_kg))
      if (s.kind === 'up' && !x.e.timed) next.push(`${x.e.name}: ${fmtKg(lastW)} → ${fmtKg(s.weight)} kg`)
      if (s.kind === 'reps') next.push(`${x.e.name}: +1 rep por série`)
      if (s.kind === 'down') next.push(`${x.e.name}: baixa para ${fmtKg(s.weight)} kg`)
    }
    const exercises = exerciseTimings({ ...session, warmup_s: session.warmup_s }, day, sets)
    put('sessions', { ...session, ended_at: nowIso(), summary: { ...summary, next, exercises } })
    beep(3, 1046)
    save({ phase: 'summary' })
  }

  function discard() {
    if (st.sessionId) {
      for (const l of setsOf(st.sessionId)) remove('set_logs', l.id)
      remove('sessions', st.sessionId)
    }
    localStorage.removeItem(KEY)
    onClose()
  }

  function close() {
    if (st.phase === 'summary' || !st.sessionId) localStorage.removeItem(KEY)
    onClose()
  }

  // ---------- Telas ----------
  const header = (
    <div className="col" style={{ gap: 8 }}>
      <div className="row between">
        <button className="icon-btn" onClick={close} aria-label="Minimizar">
          <Icon name="back" size={18} />
        </button>
        <div className="center">
          <div className="label">{day.name}</div>
          {session && st.phase !== 'summary' && (
            <div className="h3 num">
              {fmtClock(elapsed)} <span className="mut small">· término {fmtHM(finishAt)}</span>
            </div>
          )}
        </div>
        <button className="icon-btn" onClick={() => setSheet('menu')} aria-label="Menu">
          <Icon name="plan" size={18} />
        </button>
      </div>
      {session && st.phase !== 'summary' && st.phase !== 'checkin' && (
        <div className="pace" title="Ritmo">
          <i style={{ width: `${(doneSets / Math.max(1, totalSets)) * 100}%`, background: lateMin > 8 ? 'var(--warn)' : undefined }} />
          <b style={{ left: `${Math.min(100, (elapsed / (estMin * 60)) * 100)}%` }} />
        </div>
      )}
    </div>
  )

  return (
    <div className="gym">
      <div className="gym-in">
        {header}
        {st.phase === 'checkin' && <CheckinView onStart={startSession} onCancel={close} day={day} />}
        {st.phase === 'warmup' && (
          <WarmupView
            start={st.warmupStart ?? now}
            now={now}
            first={items.find((x) => !x.removed)}
            onDone={() => {
              if (session) put('sessions', { ...session, warmup_s: Math.round((Date.now() - (st.warmupStart ?? Date.now())) / 1000) })
              save({ phase: 'exercise' })
            }}
            notes={st.notes}
            low={st.lowCheckin}
          />
        )}
        {st.phase === 'rest' && cur && (
          <RestView
            end={st.restEnd ?? now}
            planned={st.restPlanned ?? 90}
            now={now}
            nextLabel={`${cur.e.name} · série ${Math.min(cur.done.length + 1, cur.sets)} de ${cur.sets}`}
            nextLoad={cur.e.timed ? `${cur.sug.repTarget} s` : `${fmtKg(cur.done.at(-1)?.weight_kg ?? cur.sug.weight)} kg`}
            onAdd={() => save({ restEnd: (st.restEnd ?? now) + 30000, restPlanned: (st.restPlanned ?? 90) + 30 })}
            onSkip={() => save({ phase: 'exercise' })}
          />
        )}
        {st.phase === 'exercise' && cur && (
          <ExerciseView
            key={`${cur.i}-${cur.exId}-${cur.done.length}`}
            x={cur}
            low={st.lowCheckin}
            late={lateMin > 8}
            onCut={() => {
              const optional = items.filter((x) => !x.removed && x.item.optional && x.done.length === 0 && x.i !== st.cur)
              if (optional.length) {
                save({ removed: [...st.removed, ...optional.map((x) => x.i)], notes: [...st.notes, ...optional.map((x) => `${x.e.name} saiu por tempo`)] })
                return
              }
              const o = { ...st.setsOverride }
              items.forEach((x) => {
                if (!x.removed && x.e.kind === 'isolado' && x.i >= st.cur && x.sets > 2) o[x.i] = x.sets - 1
              })
              save({ setsOverride: o })
            }}
            cutLabel={items.some((x) => !x.removed && x.item.optional && x.done.length === 0 && x.i !== st.cur) ? `Atrasado mais de 8 min. Tirar ${items.find((x) => x.item.optional)!.e.name.toLowerCase()} hoje?` : 'Atrasado mais de 8 min. Tirar a última série dos isolados que faltam?'}
            onLog={logSet}
            onSwap={() => setSheet('swap')}
            onPain={() => setSheet('pain')}
            onSkip={() => {
              const n = nextIndex(st.cur)
              if (n === -1 || n === st.cur) finish()
              else save({ cur: n })
            }}
            onInfo={() => openExercise(cur.exId)}
            exElapsed={exElapsed}
            exPlanned={exPlanned}
            onFinish={finish}
            isLast={nextIndex(st.cur) === -1 || (nextIndex(st.cur) === st.cur && cur.done.length + 1 >= cur.sets)}
          />
        )}
        {st.phase === 'summary' && session && <SummaryView sessionId={session.id} onClose={close} />}
      </div>

      <Sheet open={sheet === 'swap'} onClose={() => setSheet(null)} title="Trocar exercício">
        {cur && (
          <div className="col">
            <div className="small mut">Mesmo músculo ({cur.e.group}). O histórico fica separado por exercício.</div>
            {[cur.item.exerciseId, ...ex(cur.item.exerciseId).subs].filter((id) => id !== cur.exId).map((id) => {
              const s = ex(id)
              const h = exerciseHistory(id).at(-1)
              return (
                <button key={id} className="card tap row between" style={{ textAlign: 'left' }} onClick={() => { save({ subs: { ...st.subs, [cur.i]: id } }); setSheet(null) }}>
                  <div>
                    <div className="h3">{s.name}{id === cur.item.exerciseId ? ' (original)' : ''}</div>
                    <div className="xs mut">{s.equipment} · {lastTimeText(h, s)}</div>
                  </div>
                  <Icon name="swap" />
                </button>
              )
            })}
          </div>
        )}
      </Sheet>

      <Sheet open={sheet === 'pain'} onClose={() => setSheet(null)} title="Registrar dor">
        {cur && (
          <PainForm
            defaultRegion={cur.e.regions[0]}
            onSave={(p) => {
              put('pains', { id: uuid(), date: dateKey(), region: p.region, score: p.score, kind: p.kind, alarm: p.alarm, session_id: st.sessionId, exercise_id: cur.exId })
              setSheet(null)
              if (p.kind !== 'articular') return
              const a = painAdapt(cur.e, new Map([[p.region, { region: p.region, score: p.score, alarm: p.alarm, kind: 'articular', date: dateKey(), id: '', updated_at: '' }]]))
              if (a.mode === 'reduce') save({ painReduce: { ...st.painReduce, [cur.i]: true }, notes: [...st.notes, a.reason!] })
              if (a.mode === 'swap') {
                const s = safeSubstitute(cur.e, a.region)
                if (s) save({ subs: { ...st.subs, [cur.i]: s.id }, notes: [...st.notes, `${cur.e.name} → ${s.name}`] })
                else save({ removed: [...st.removed, cur.i], cur: Math.max(0, nextIndex(st.cur)) })
              }
              if (a.mode === 'remove') {
                const n = nextIndex(st.cur)
                save({ removed: [...st.removed, cur.i], cur: n === -1 ? st.cur : n, notes: [...st.notes, `${cur.e.name} interrompido: procure avaliação profissional.`] })
              }
            }}
          />
        )}
      </Sheet>

      <Sheet open={sheet === 'menu'} onClose={() => setSheet(null)} title={day.name}>
        <div className="col">
          <div className="list">
            {items.map((x) => (
              <button key={x.i} className="item" style={{ textAlign: 'left', opacity: x.removed ? 0.4 : 1 }} disabled={x.removed || !session || st.phase === 'summary'} onClick={() => { save({ cur: x.i, phase: st.phase === 'rest' ? 'rest' : st.phase === 'warmup' ? 'warmup' : 'exercise' }); setSheet(null) }}>
                <div className={`chip ${x.done.length >= x.sets ? 'good' : x.i === st.cur ? 'accent' : ''}`}>{Math.min(x.done.length, x.sets)}/{x.sets}</div>
                <div className="grow">
                  <div className="h3">{x.e.name}</div>
                  <div className="xs mut">{x.e.group}{x.removed ? ' · fora hoje' : ''}</div>
                </div>
              </button>
            ))}
          </div>
          {session && st.phase !== 'summary' && (
            <>
              <button className="btn primary" onClick={() => { setSheet(null); finish() }}>Finalizar treino agora</button>
              <button className="btn danger" onClick={() => { if (confirmDiscard()) discard() }}>Descartar este treino</button>
            </>
          )}
        </div>
      </Sheet>
    </div>
  )
}

function confirmDiscard() {
  // Ação destrutiva: pede confirmação nativa do aparelho.
  return window.confirm('Descartar o treino de hoje e apagar as séries registradas?')
}

// ---------------- Check-in ----------------

function CheckinView({ onStart, onCancel, day }: { onStart: (c: Checkin | null, pain?: { region: Region; score: number; alarm: boolean }) => void; onCancel: () => void; day: PlanDay }) {
  const [sleep, setSleep] = useState<number>()
  const [sore, setSore] = useState<number>()
  const [energy, setEnergy] = useState<number>()
  const [hasPain, setHasPain] = useState(false)
  const [region, setRegion] = useState<Region>('ombro')
  const [score, setScore] = useState(2)
  const [alarm, setAlarm] = useState(false)
  const ok = sleep && sore && energy
  return (
    <div className="col gap16" style={{ flex: 1 }}>
      <div>
        <div className="h1">Check-in</div>
        <div className="mut small">10 segundos. Ajusta o treino de hoje ({day.items.length} exercícios).</div>
      </div>
      <div className="col" style={{ gap: 6 }}>
        <div className="label">Como dormiu?</div>
        <Pick options={[1, 2, 3, 4, 5]} value={sleep} onChange={setSleep} />
        <div className="row between xs mut"><span>Mal</span><span>Muito bem</span></div>
      </div>
      <div className="col" style={{ gap: 6 }}>
        <div className="label">Dor muscular (do treino)</div>
        <Pick options={[1, 2, 3, 4, 5]} value={sore} onChange={setSore} />
        <div className="row between xs mut"><span>Nenhuma</span><span>Muita</span></div>
      </div>
      <div className="col" style={{ gap: 6 }}>
        <div className="label">Disposição</div>
        <Pick options={[1, 2, 3, 4, 5]} value={energy} onChange={setEnergy} />
        <div className="row between xs mut"><span>Zerada</span><span>No talo</span></div>
      </div>
      <div className="col" style={{ gap: 6 }}>
        <div className="label">Alguma dor articular hoje?</div>
        <Pick options={['nao', 'sim']} labels={{ nao: 'Não', sim: 'Sim' }} value={hasPain ? 'sim' : 'nao'} onChange={(v) => setHasPain(v === 'sim')} bad={['sim']} />
      </div>
      {hasPain && (
        <div className="card col">
          <div className="body-map">
            {(Object.keys(REGION_LABEL) as Region[]).map((r) => (
              <button key={r} className={region === r ? 'on' : ''} onClick={() => setRegion(r)}>{REGION_LABEL[r]}</button>
            ))}
          </div>
          <div className="row between"><span className="label">Nota</span><b className="h2 num">{score}/10</b></div>
          <input type="range" min={1} max={10} value={score} onChange={(e) => setScore(Number(e.target.value))} style={{ accentColor: 'var(--alert)' }} />
          <label className="row small"><input type="checkbox" checked={alarm} onChange={(e) => setAlarm(e.target.checked)} /> Inchaço, formigamento, perda de força ou estalo com dor forte</label>
        </div>
      )}
      <div style={{ flex: 1 }} />
      <button className="btn primary xl block" disabled={!ok} onClick={() => onStart({ sleep: sleep!, soreness: sore!, energy: energy! }, hasPain ? { region, score, alarm } : undefined)}>
        Começar aquecimento
      </button>
      <div className="row between">
        <button className="btn ghost sm" onClick={onCancel}>Voltar</button>
        <button className="btn ghost sm" onClick={() => onStart(null)}>Pular check-in</button>
      </div>
    </div>
  )
}

// ---------------- Aquecimento ----------------

function WarmupView({ start, now, first, onDone, notes, low }: { start: number; now: number; first?: { e: ReturnType<typeof ex>; sug: Suggestion }; onDone: () => void; notes: string[]; low?: boolean }) {
  const total = 5 * 60
  const left = total - (now - start) / 1000
  const [beeped, setBeeped] = useState(false)
  useEffect(() => {
    if (left <= 0 && !beeped) {
      beep(2)
      vibrate([200, 100, 200])
      setBeeped(true)
    }
  }, [left, beeped])
  const light = first && !first.e.timed ? roundTo(first.sug.weight * 0.5, first.e.increment) : 0
  return (
    <div className="col gap16" style={{ flex: 1, alignItems: 'stretch' }}>
      {low && <div className="banner warn"><Icon name="info" size={16} /> Check-in baixo: hoje é dia de manter. Nenhuma série até a falha, deixe 2–3 reps sobrando.</div>}
      {notes.length > 0 && (
        <div className="banner alert col" style={{ gap: 2 }}>
          <b>Ajustes por dor</b>
          {notes.map((n) => <span key={n}>{n}</span>)}
        </div>
      )}
      <div className="center col" style={{ alignItems: 'center', gap: 8 }}>
        <div className="label">Aquecimento</div>
        <Ring value={Math.max(0, left) / total} size={220} stroke={14} pulse={left > 0 && left <= 10}>
          <div>
            <div className="big num">{left > 0 ? fmtClock(left) : '0:00'}</div>
            <div className="mut small">bike leve</div>
          </div>
        </Ring>
      </div>
      {first && (
        <div className="card">
          <div className="label">Depois da bike</div>
          <div className="h3">2 séries leves de {first.e.name}</div>
          {!first.e.timed && <div className="small mut num">{fmtKg(light)} kg × 10–12 (cerca de 50% da carga de trabalho)</div>}
        </div>
      )}
      <div style={{ flex: 1 }} />
      <button className="btn primary xl block" onClick={onDone}>
        {left > 0 ? 'Pular para o 1º exercício' : 'Ir para o 1º exercício'}
      </button>
    </div>
  )
}

// ---------------- Descanso ----------------

function RestView({ end, planned, now, nextLabel, nextLoad, onAdd, onSkip }: { end: number; planned: number; now: number; nextLabel: string; nextLoad: string; onAdd: () => void; onSkip: () => void }) {
  const left = (end - now) / 1000
  const [warned, setWarned] = useState<'none' | '10' | 'end'>('none')
  useEffect(() => {
    if (left <= 10 && left > 0 && warned === 'none') {
      beep(1, 660)
      vibrate(120)
      setWarned('10')
    }
    if (left <= 0 && warned !== 'end') {
      beep(2, 988)
      vibrate([200, 100, 200])
      setWarned('end')
    }
  }, [left, warned])
  return (
    <div className="col gap16" style={{ flex: 1 }}>
      <div className="center col" style={{ alignItems: 'center', gap: 8, marginTop: 12 }}>
        <div className="label">{left > 0 ? 'Descanso' : 'Bora'}</div>
        <Ring value={Math.max(0, left) / planned} size={240} stroke={16} pulse={left > 0 && left <= 10} color={left <= 0 ? 'var(--good)' : undefined}>
          <div>
            <div className="big num">{left > 0 ? fmtClock(left) : `+${fmtClock(-left)}`}</div>
            <div className="mut small">{left > 0 ? `de ${fmtClock(planned)}` : 'passou do descanso'}</div>
          </div>
        </Ring>
      </div>
      <div className="card">
        <div className="label">Próxima</div>
        <div className="h3">{nextLabel}</div>
        <div className="small mut num">{nextLoad}</div>
      </div>
      <div style={{ flex: 1 }} />
      <div className="row">
        <button className="btn grow" onClick={onAdd}>+30 s</button>
        <button className="btn primary grow xl" onClick={onSkip}>
          {left > 0 ? <><Icon name="skip" size={18} /> Pular</> : 'Próxima série'}
        </button>
      </div>
    </div>
  )
}

// ---------------- Exercício ----------------

interface XItem {
  i: number
  exId: string
  e: ReturnType<typeof ex>
  sug: Suggestion
  sets: number
  done: { weight_kg: number; reps: number; rir?: number | null; technique_ok: boolean }[]
  item: { repMin: number; repMax: number; note?: string; optional?: boolean }
}

function ExerciseView({ x, low, late, cutLabel, exElapsed, exPlanned, onCut, onLog, onSwap, onPain, onSkip, onInfo, onFinish, isLast }: { x: XItem; low?: boolean; late: boolean; cutLabel: string; exElapsed: number; exPlanned: number; onCut: () => void; onLog: (w: number, r: number, rir: number, ok: boolean) => void; onSwap: () => void; onPain: () => void; onSkip: () => void; onInfo: () => void; onFinish: () => void; isLast: boolean }) {
  const prevSet = x.done.at(-1)
  const [w, setW] = useState(prevSet?.weight_kg ?? x.sug.weight)
  const [reps, setReps] = useState(prevSet ? prevSet.reps : x.sug.repTarget)
  const [rir, setRir] = useState<number>(low ? 3 : prevSet?.rir ?? 2)
  const [ok, setOk] = useState(true)
  const hist = exerciseHistory(x.exId).at(-1)
  const setNo = x.done.length + 1
  const done = x.done.length >= x.sets
  const inc = x.e.increment || 1
  const timed = x.e.timed
  const tone = x.sug.kind === 'up' ? 'accent' : x.sug.kind === 'down' || x.sug.kind === 'pain' ? 'warn' : x.sug.kind === 'deload' ? 'info' : ''

  return (
    <div className="col" style={{ flex: 1, gap: 14 }}>
      {late && (
        <div className="banner warn row between">
          <span>{cutLabel}</span>
          <button className="btn sm" onClick={onCut}>Ajustar</button>
        </div>
      )}
      <div className="col" style={{ gap: 6 }}>
        <div className="row between">
          <div className="row" style={{ gap: 6 }}>
            <span className="chip">{x.e.group}</span>
            <span className={`chip num ${exElapsed > exPlanned + 90 ? 'warn' : ''}`} title="Tempo neste exercício × previsto">
              <Icon name="clock" size={12} /> {fmtClock(exElapsed)} / {fmtClock(exPlanned)}
            </span>
          </div>
          <div className="dots">
            {Array.from({ length: x.sets }).map((_, k) => (
              <i key={k} className={k < x.done.length ? 'done' : k === x.done.length ? 'cur' : ''} />
            ))}
          </div>
        </div>
        <button className="h1" style={{ textAlign: 'left' }} onClick={onInfo}>{x.e.name}</button>
        <div className="small mut">{x.e.equipment}{x.e.cue ? ` · ${x.e.cue}` : ''}</div>
      </div>

      <div className="card elev col" style={{ gap: 6 }}>
        <div className="row between">
          <span className="label">Série {Math.min(setNo, x.sets)} de {x.sets} · {x.item.repMin}{x.item.repMax !== x.item.repMin ? `–${x.item.repMax}` : ''} {timed ? 's' : 'reps'}{x.item.note && !timed ? ` · ${x.item.note}` : ''}</span>
          {tone && <span className={`chip ${tone}`}>{x.sug.kind === 'up' ? 'Subiu' : x.sug.kind === 'deload' ? 'Deload' : x.sug.kind === 'pain' ? 'Dor' : 'Baixou'}</span>}
        </div>
        <div className="small">{x.sug.reason}</div>
        <div className="xs mut">{lastTimeText(hist, x.e)}</div>
      </div>

      {done ? (
        <div className="card center col">
          <div className="h2">Exercício concluído</div>
          <button className="btn primary" onClick={onSkip}>Próximo exercício</button>
        </div>
      ) : (
        <>
          {!timed && !x.e.bodyweight && (
            <div className="stepper">
              <button onClick={() => setW((v) => Math.max(0, roundTo(v - inc, inc)))} aria-label="Menos carga">−</button>
              <div className="v">
                <b className="num">{fmtKg(w)}</b>
                <span className="xs mut">kg{x.e.perDumbbell ? ' cada halter' : x.e.perSide ? ' por lado' : ''}{!x.sug.weight && !x.done.length ? ' · carga de teste' : ''}</span>
              </div>
              <button onClick={() => setW((v) => roundTo(v + inc, inc))} aria-label="Mais carga">+</button>
            </div>
          )}
          <div className="stepper">
            <button onClick={() => setReps((v) => Math.max(0, v - (timed ? 5 : 1)))} aria-label="Menos">−</button>
            <div className="v">
              <b className="num">{reps}</b>
              <span className="xs mut">{timed ? 'segundos' : 'reps'}{x.e.unilateral ? ' por lado' : ''}</span>
            </div>
            <button onClick={() => setReps((v) => v + (timed ? 5 : 1))} aria-label="Mais">+</button>
          </div>
          {!timed && (
            <div className="col" style={{ gap: 6 }}>
              <span className="label">Reps sobrando</span>
              <Pick options={[0, 1, 2, 3]} labels={{ 3: '3+' }} value={rir} onChange={setRir} />
            </div>
          )}
          <div className="col" style={{ gap: 6 }}>
            <span className="label">Técnica</span>
            <Pick options={['ok', 'ruim']} labels={{ ok: 'OK', ruim: 'Ruim' }} value={ok ? 'ok' : 'ruim'} onChange={(v) => setOk(v === 'ok')} bad={['ruim']} />
          </div>
        </>
      )}

      <div style={{ flex: 1 }} />
      {!done && (
        <button className="btn primary xl block" onClick={() => onLog(timed || x.e.bodyweight ? 0 : w, reps, timed ? 0 : rir, ok)}>
          <Icon name="check" size={20} stroke={2.4} /> Registrar série{isLast && setNo >= x.sets ? ' e finalizar' : ''}
        </button>
      )}
      <div className="row">
        <button className="btn grow sm" onClick={onSwap}><Icon name="swap" size={16} /> Trocar</button>
        <button className="btn grow sm" onClick={onPain} style={{ color: 'var(--alert)' }}><Icon name="pain" size={16} /> Dor</button>
        <button className="btn grow sm" onClick={isLast && done ? onFinish : onSkip}>{isLast && done ? 'Finalizar' : 'Pular'}</button>
      </div>
    </div>
  )
}

// ---------------- Dor ----------------

export function PainForm({ defaultRegion, onSave }: { defaultRegion?: Region; onSave: (p: { region: Region; score: number; kind: 'muscular' | 'articular'; alarm: boolean }) => void }) {
  const [region, setRegion] = useState<Region>(defaultRegion ?? 'ombro')
  const [score, setScore] = useState(3)
  const [kind, setKind] = useState<'muscular' | 'articular'>('articular')
  const [alarm, setAlarm] = useState(false)
  return (
    <div className="col">
      <div className="body-map">
        {(Object.keys(REGION_LABEL) as Region[]).map((r) => (
          <button key={r} className={region === r ? 'on' : ''} onClick={() => setRegion(r)}>{REGION_LABEL[r]}</button>
        ))}
      </div>
      <span className="label">Tipo</span>
      <Pick options={['muscular', 'articular']} labels={{ muscular: 'Muscular (tardia)', articular: 'Articular / pontada' }} value={kind} onChange={setKind} />
      <div className="row between"><span className="label">Nota</span><b className="h2 num">{score}/10</b></div>
      <input type="range" min={0} max={10} value={score} onChange={(e) => setScore(Number(e.target.value))} style={{ accentColor: 'var(--alert)' }} />
      <label className="row small"><input type="checkbox" checked={alarm} onChange={(e) => setAlarm(e.target.checked)} /> Inchaço, formigamento, perda de força ou estalo com dor forte</label>
      <div className="xs mut">
        {kind === 'muscular'
          ? 'Dor tardia é normal, diminui com as sessões e não mede a qualidade do treino.'
          : alarm || score >= 7
            ? 'Exercício sai do treino. Procure médico ou fisioterapeuta antes de voltar.'
            : score >= 4
              ? 'O app troca por um exercício do mesmo músculo que não carrega a região.'
              : 'Mantém o exercício com −10% de carga.'}
      </div>
      <button className="btn primary block" onClick={() => onSave({ region, score, kind, alarm })}>Salvar</button>
    </div>
  )
}

// ---------------- Resumo ----------------

function SummaryView({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
  useStore()
  const s = rows('sessions').find((x) => x.id === sessionId)
  const sum = s?.summary
  const sets = setsOf(sessionId)
  const byGroup: Record<string, number> = {}
  for (const l of sets) byGroup[ex(l.exercise_id).group] = (byGroup[ex(l.exercise_id).group] ?? 0) + 1
  if (!sum) return null
  return (
    <div className="col gap16" style={{ flex: 1 }}>
      <div className="card hero col center" style={{ alignItems: 'center' }}>
        <div className="label">Treino concluído</div>
        <div className="h1">Mandou bem.</div>
        <div className="row gap24" style={{ marginTop: 8 }}>
          <div><div className="h1"><CountUp to={Math.round(sum.durationS / 60)} /></div><div className="xs mut">min</div></div>
          <div><div className="h1"><CountUp to={Math.round(sum.volumeKg)} fmt={(n) => Math.round(n).toLocaleString('pt-BR')} /></div><div className="xs mut">kg de volume</div></div>
          <div><div className="h1"><CountUp to={sum.sets} /></div><div className="xs mut">séries</div></div>
        </div>
      </div>
      {sum.prs.length > 0 && (
        <div className="card col" style={{ borderColor: 'rgba(198,244,50,.3)' }}>
          <div className="row"><span className="chip accent"><Icon name="trophy" size={14} /> {sum.prs.length} recorde{sum.prs.length > 1 ? 's' : ''}</span></div>
          {sum.prs.map((p) => <div key={p} className="small">{p}</div>)}
        </div>
      )}
      <div className="card col">
        <div className="label">Séries por músculo</div>
        <div className="chips">{Object.entries(byGroup).map(([g, n]) => <span key={g} className="chip">{g} · {n}</span>)}</div>
      </div>
      {sum.next.length > 0 && (
        <div className="card col">
          <div className="label">No próximo treino</div>
          {sum.next.map((n) => <div key={n} className="small row"><Icon name="bolt" size={14} /> {n}</div>)}
        </div>
      )}
      {sum.exercises && sum.exercises.length > 0 && (
        <div className="card col">
          <div className="label">Ritmo por exercício</div>
          {paceInsights(sum.exercises).map((t) => <div key={t} className="small row" style={{ alignItems: 'flex-start' }}><Icon name="info" size={14} /> {t}</div>)}
          <div className="list">
            {sum.exercises.map((t) => {
              const tag = paceTag(t)
              const max = Math.max(t.actualS, t.plannedS, 1)
              return (
                <div key={t.id} className="item col" style={{ alignItems: 'stretch', gap: 4 }}>
                  <div className="row between small">
                    <span className="grow">{ex(t.id).name}</span>
                    <span className="num">{fmtClock(t.actualS)} <span className="mut xs">/ {fmtClock(t.plannedS)}</span></span>
                    <span className={`chip ${tag === 'demorou' ? 'warn' : tag === 'rapido' ? 'info' : 'good'}`} style={{ padding: '1px 8px' }}>{PACE_LABEL[tag]}</span>
                  </div>
                  <div className="bar" style={{ height: 6 }}>
                    <div className="band" style={{ left: 0, width: `${(t.plannedS / max) * 100}%`, borderLeft: 0 }} />
                    <i style={{ width: `${(t.actualS / max) * 100}%`, background: tag === 'demorou' ? 'var(--warn)' : tag === 'rapido' ? 'var(--info)' : 'var(--good)' }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
      {sum.restPlannedS > 0 && (
        <div className="small mut center">Descanso real {fmtClock(sum.restActualS)} × planejado {fmtClock(sum.restPlannedS)}</div>
      )}
      <div style={{ flex: 1 }} />
      <button className="btn primary xl block" onClick={onClose}>Concluir</button>
    </div>
  )
}
