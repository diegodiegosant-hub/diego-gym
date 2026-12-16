// Regras do Coach (embasamento científico + arquitetura de 15/12/2026).
// Premissas assumidas até aprovação: +5% (pernas até +10%), −5 a −10% após 2 sessões
// abaixo do piso, estagnação em 3 sessões, regressão = queda ≥5% em 2 sessões,
// bloco de 7 semanas (2 leves, 4 de progressão, 1 de deload).
import { ex, type Exercise, type Focus, type Group, type Region, FOCUS_LABEL, REGION_LABEL } from '../data/catalog'
import { DEFAULT_PLAN, isLegacyPlan, plannedSetsByGroup, type PlanDay, type PlanItem } from '../data/plan'
import { rows, settings } from './store'
import type { Pain, Session, SetLog } from './types'

// ---------------- Datas ----------------

export function dateKey(d: Date | string = new Date()): string {
  const x = typeof d === 'string' ? new Date(d) : d
  const y = x.getFullYear()
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const day = String(x.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDay(k: string): Date {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

/** Segunda-feira da semana de `d`. */
export function weekStart(d: Date = new Date()): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const wd = (x.getDay() + 6) % 7
  return addDays(x, -wd)
}

export function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}

// ---------------- Força ----------------

/** e1RM: Brzycki (2–10 reps); acima de 10, Epley como aproximação. */
export function e1rm(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0
  if (reps === 1) return weight
  if (reps <= 10) return weight / (1.0278 - 0.0278 * reps)
  return weight * (1 + reps / 30)
}

export function roundTo(x: number, inc: number) {
  if (!inc) return Math.round(x)
  return Math.round(Math.round(x / inc) * inc * 100) / 100
}

export function fmtKg(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(n * 10 === Math.round(n * 10) ? 1 : 2).replace('.', ',')
}

// ---------------- Plano ----------------

export function activePlan(): PlanDay[] {
  const plans = rows('plans').filter((p) => p.active)
  if (!plans.length) return DEFAULT_PLAN
  plans.sort((a, b) => b.version - a.version)
  return isLegacyPlan(plans[0].days) ? DEFAULT_PLAN : plans[0].days
}

export function activePlanVersion(): number {
  const plans = rows('plans').filter((p) => p.active)
  return plans.length ? Math.max(...plans.map((p) => p.version)) : 1
}

export function dayByCode(code: string): PlanDay | undefined {
  return activePlan().find((d) => d.code === code)
}

export function dayForWeekday(wd: number): PlanDay | undefined {
  return activePlan().find((d) => d.weekdays.includes(wd))
}

/** Próximo treino a partir de hoje (inclusive). */
export function nextTrainingDay(from = new Date()): { day: PlanDay; date: Date } {
  for (let i = 0; i < 8; i++) {
    const d = addDays(from, i)
    const p = dayForWeekday(d.getDay())
    if (p) return { day: p, date: d }
  }
  return { day: activePlan()[0], date: from }
}

// ---------------- Histórico ----------------

export function finishedSessions(): Session[] {
  return rows('sessions')
    .filter((s) => s.ended_at)
    .sort((a, b) => a.started_at.localeCompare(b.started_at))
}

export function setsOf(sessionId: string): SetLog[] {
  return rows('set_logs')
    .filter((l) => l.session_id === sessionId)
    .sort((a, b) => a.logged_at.localeCompare(b.logged_at))
}

export interface HistEntry {
  session: Session
  sets: SetLog[]
  best: number
  topWeight: number
  date: string
}

export function exerciseHistory(exerciseId: string, beforeSessionId?: string): HistEntry[] {
  const sessions = new Map(finishedSessions().map((s) => [s.id, s]))
  const bySession = new Map<string, SetLog[]>()
  for (const l of rows('set_logs')) {
    if (l.exercise_id !== exerciseId || !sessions.has(l.session_id) || l.session_id === beforeSessionId) continue
    bySession.set(l.session_id, [...(bySession.get(l.session_id) ?? []), l])
  }
  const out: HistEntry[] = []
  for (const [sid, sets] of bySession) {
    const s = sessions.get(sid)!
    sets.sort((a, b) => a.set_index - b.set_index)
    out.push({
      session: s,
      sets,
      best: Math.max(...sets.map((x) => e1rm(x.weight_kg, x.reps))),
      topWeight: Math.max(...sets.map((x) => x.weight_kg)),
      date: s.started_at,
    })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

export function lastTimeText(h: HistEntry | undefined, e: Exercise): string {
  if (!h) return 'Primeira vez neste exercício'
  const when = relDay(h.date)
  if (e.timed) return `${when}: ${h.sets.map((s) => `${s.reps}s`).join(', ')}`
  const ws = [...new Set(h.sets.map((s) => s.weight_kg))]
  const w = ws.length === 1 ? `${fmtKg(ws[0])} kg` : `${fmtKg(Math.max(...ws))} kg`
  return `${when}: ${w} × ${h.sets.map((s) => s.reps).join(', ')}`
}

export function relDay(iso: string) {
  const n = daysBetween(parseDay(dateKey(iso)), parseDay(dateKey()))
  if (n === 0) return 'Hoje'
  if (n === 1) return 'Ontem'
  if (n < 7) return `Há ${n} dias`
  if (n < 14) return 'Semana passada'
  return `Há ${Math.round(n / 7)} semanas`
}

// ---------------- Bloco / periodização ----------------

export interface BlockInfo {
  week: number
  weeks: number
  phase: 'leve' | 'progressao' | 'deload'
  label: string
}

export function blockInfo(today = new Date()): BlockInfo {
  const st = settings()
  const weeks = st.blockWeeks ?? 7
  const first = finishedSessions()[0]
  const start = st.blockStart ? parseDay(st.blockStart) : first ? parseDay(dateKey(first.started_at)) : today
  const w = Math.floor(daysBetween(weekStart(start), weekStart(today)) / 7)
  const week = (((w % weeks) + weeks) % weeks) + 1
  const phase = week <= 2 && w < weeks ? 'leve' : week === weeks ? 'deload' : 'progressao'
  // Após o 1º bloco, as semanas leves viram progressão normal (só o 1º bloco é de adaptação).
  const ph = w >= weeks && week <= 2 ? 'progressao' : phase
  const label =
    ph === 'leve' ? 'Semana leve: 3 reps sobrando' : ph === 'deload' ? 'Deload: metade das séries, −10% de carga' : 'Progressão: 1–2 reps sobrando'
  return { week, weeks, phase: ph, label }
}

// ---------------- Dores ----------------

export interface PainAdapt {
  mode: 'normal' | 'reduce' | 'swap' | 'remove'
  region?: Region
  score?: number
  reason?: string
}

/** Última nota articular por região nos últimos 7 dias. */
export function activePains(today = new Date()): Map<string, Pain> {
  const out = new Map<string, Pain>()
  const limit = dateKey(addDays(today, -7))
  const list = rows('pains')
    .filter((p) => p.kind === 'articular' && p.date >= limit)
    .sort((a, b) => a.date.localeCompare(b.date) || a.updated_at.localeCompare(b.updated_at))
  for (const p of list) out.set(p.region, p)
  for (const [k, p] of out) if (p.score === 0 && !p.alarm) out.delete(k)
  return out
}

/** Dor articular que já dura mais de 7 dias com nota ≥4. */
export function persistentPains(today = new Date()): string[] {
  const out: string[] = []
  const byRegion = new Map<string, Pain[]>()
  for (const p of rows('pains').filter((p) => p.kind === 'articular'))
    byRegion.set(p.region, [...(byRegion.get(p.region) ?? []), p])
  for (const [r, list] of byRegion) {
    list.sort((a, b) => a.date.localeCompare(b.date))
    const last = list[list.length - 1]
    if (last.score < 4 || daysBetween(parseDay(last.date), today) > 2) continue
    let start = last.date
    for (let i = list.length - 1; i >= 0 && list[i].score >= 4; i--) start = list[i].date
    if (daysBetween(parseDay(start), parseDay(last.date)) >= 7) out.push(r)
  }
  return out
}

export function painAdapt(e: Exercise, pains = activePains()): PainAdapt {
  let worst: PainAdapt = { mode: 'normal' }
  const rank = { normal: 0, reduce: 1, swap: 2, remove: 3 }
  for (const r of e.regions) {
    const p = pains.get(r)
    if (!p) continue
    const label = REGION_LABEL[r]
    let a: PainAdapt
    if (p.alarm || p.score >= 7) a = { mode: 'remove', region: r, score: p.score, reason: `${label} com dor ${p.score}/10: exercício fora hoje.` }
    else if (p.score >= 4) a = { mode: 'swap', region: r, score: p.score, reason: `${label} com dor ${p.score}/10: troque por um que não carregue a região.` }
    else a = { mode: 'reduce', region: r, score: p.score, reason: `${label} com dor ${p.score}/10: −10% de carga e reavalie após a 1ª série.` }
    if (rank[a.mode] > rank[worst.mode]) worst = a
  }
  return worst
}

/** Substituto do mesmo músculo que não carrega a região dolorida. */
export function safeSubstitute(e: Exercise, region?: Region): Exercise | undefined {
  for (const id of e.subs) {
    const s = ex(id)
    if (!region || !s.regions.includes(region)) return s
  }
  return undefined
}

// ---------------- Sugestão de carga ----------------

export interface Suggestion {
  weight: number
  sets: number
  repTarget: number
  kind: 'start' | 'up' | 'keep' | 'reps' | 'down' | 'deload' | 'pain'
  reason: string
}

function belowFloor(h: HistEntry, item: PlanItem) {
  const below = h.sets.filter((s) => s.reps < item.repMin).length
  return below >= Math.ceil(h.sets.length / 2)
}

export function suggest(exerciseId: string, item: PlanItem, opts: { sessionId?: string; block?: BlockInfo } = {}): Suggestion {
  const e = ex(exerciseId)
  const hist = exerciseHistory(exerciseId, opts.sessionId)
  const last = hist[hist.length - 1]
  const prev = hist[hist.length - 2]
  const block = opts.block ?? blockInfo()
  let s: Suggestion

  if (!last) {
    const start = item.startKg ?? e.startKg
    s = {
      weight: start,
      sets: item.sets,
      repTarget: item.repMin,
      kind: 'start',
      reason: e.timed ? 'Primeira vez: comece no início da faixa.' : start ? 'Carga de partida combinada. Ajuste na 1ª série se precisar.' : 'Carga de teste: comece leve e ache um peso que deixe 1–2 reps sobrando.',
    }
  } else if (e.timed || e.bodyweight) {
    const best = Math.max(...last.sets.map((x) => x.reps))
    const allTop = last.sets.every((x) => x.reps >= item.repMax)
    s = {
      weight: 0,
      sets: item.sets,
      repTarget: allTop ? item.repMax + 5 : Math.min(item.repMax, best + 5),
      kind: allTop ? 'up' : 'keep',
      reason: allTop ? 'Bateu o topo em todas: +5 s.' : 'Busque +5 s nas séries abaixo do topo.',
    }
  } else {
    const w = Math.max(...last.sets.map((x) => x.weight_kg))
    const enough = last.sets.length >= item.sets
    const allTop = enough && last.sets.every((x) => x.reps >= item.repMax)
    const badTech = last.sets.some((x) => !x.technique_ok)
    const twiceBelow = belowFloor(last, item) && prev && belowFloor(prev, item)

    if (badTech) {
      s = { weight: roundTo(w * 0.925, e.increment), sets: item.sets, repTarget: item.repMin, kind: 'down', reason: 'Técnica marcada como ruim: −7,5% e recomeça a subida.' }
    } else if (twiceBelow) {
      s = { weight: roundTo(w * 0.925, e.increment), sets: item.sets, repTarget: item.repMin, kind: 'down', reason: `Abaixo de ${item.repMin} reps em 2 sessões: −7,5% e recomeça a subida.` }
    } else if (allTop) {
      const lastRir = last.sets[last.sets.length - 1].rir ?? 1
      const pct = e.legCompound && lastRir >= 2 ? 0.1 : 0.05
      let nw = roundTo(w * (1 + pct), e.increment)
      if (nw <= w) {
        const topReps = Math.min(...last.sets.map((x) => x.reps))
        if (e.kind === 'isolado' && topReps < item.repMax + 2) {
          s = { weight: w, sets: item.sets, repTarget: topReps + 1, kind: 'reps', reason: `5% é menos que a menor anilha: +1 rep por série até subir o peso.` }
          return applyBlock(s, e, block)
        }
        nw = roundTo(w + e.increment, e.increment)
      }
      const reps = last.sets.map((x) => x.reps).join(', ')
      s = { weight: nw, sets: item.sets, repTarget: item.repMin, kind: 'up', reason: `Bateu o topo (${reps}) com técnica OK: +${Math.round(((nw - w) / w) * 100)}%.` }
    } else {
      const lows = last.sets.filter((x) => x.reps < item.repMax).length
      s = { weight: w, sets: item.sets, repTarget: item.repMax, kind: 'keep', reason: `Mesma carga. Busque +1 rep nas ${lows} série${lows > 1 ? 's' : ''} abaixo de ${item.repMax}.` }
    }
  }
  return applyBlock(s, e, block)
}

function applyBlock(s: Suggestion, e: Exercise, block: BlockInfo): Suggestion {
  if (block.phase === 'deload' && !e.timed) {
    return { ...s, weight: roundTo(s.weight * 0.9, e.increment), sets: Math.max(1, Math.ceil(s.sets / 2)), kind: 'deload', reason: 'Semana de deload: metade das séries e −10% para recuperar.' }
  }
  return s
}

// ---------------- Status por exercício ----------------

export type Status = 'novo' | 'evoluindo' | 'mantendo' | 'estagnado' | 'regressao'

export const STATUS_LABEL: Record<Status, string> = {
  novo: 'Começando',
  evoluindo: 'Evoluindo',
  mantendo: 'Mantendo',
  estagnado: 'Estagnado',
  regressao: 'Em regressão',
}

export function exerciseStatus(hist: HistEntry[]): Status {
  if (hist.length < 3) return 'novo'
  const b = hist.map((h) => h.best)
  const n = b.length
  const before2 = Math.max(...b.slice(0, n - 2))
  if (b[n - 1] <= before2 * 0.95 && b[n - 2] <= before2 * 0.95) return 'regressao'
  if (n >= 4) {
    const before3 = Math.max(...b.slice(0, n - 3))
    const last3 = Math.max(...b.slice(n - 3))
    if (last3 <= before3 * 1.005) return 'estagnado'
  }
  const ref = b[Math.max(0, n - 4)]
  return b[n - 1] > ref * 1.01 ? 'evoluindo' : 'mantendo'
}

// ---------------- Recordes ----------------

export function sessionPRs(sessionId: string): { exerciseId: string; e1rm: number; prev: number }[] {
  const out: { exerciseId: string; e1rm: number; prev: number }[] = []
  const sets = setsOf(sessionId)
  const exIds = [...new Set(sets.map((s) => s.exercise_id))]
  for (const id of exIds) {
    if (ex(id).timed) continue
    const mine = Math.max(...sets.filter((s) => s.exercise_id === id).map((s) => e1rm(s.weight_kg, s.reps)))
    const session = rows('sessions').find((s) => s.id === sessionId)
    const prior = exerciseHistory(id, sessionId).filter((h) => !session || h.date < session.started_at)
    if (!prior.length) continue
    const prev = Math.max(...prior.map((h) => h.best))
    if (mine > prev * 1.001) out.push({ exerciseId: id, e1rm: mine, prev })
  }
  return out
}

// ---------------- Volume ----------------

export function weeklySets(start = weekStart()): Record<string, number> {
  const end = addDays(start, 7)
  const ids = new Set(
    rows('sessions')
      .filter((s) => {
        const d = new Date(s.started_at)
        return d >= start && d < end
      })
      .map((s) => s.id),
  )
  const out: Record<string, number> = {}
  for (const l of rows('set_logs')) {
    if (!ids.has(l.session_id)) continue
    const e = ex(l.exercise_id)
    out[e.group] = (out[e.group] ?? 0) + 1
    if (e.focus) out[e.focus] = (out[e.focus] ?? 0) + 1
  }
  return out
}

export const PRIORITIES: { key: Focus | Group; label: string }[] = [
  { key: 'peito_superior', label: FOCUS_LABEL.peito_superior },
  { key: 'ombro_lateral', label: FOCUS_LABEL.ombro_lateral },
  { key: 'Tríceps', label: 'Tríceps' },
]

// ---------------- Corpo ----------------

export function weeklyWeightAverages(): { week: string; avg: number; n: number }[] {
  const map = new Map<string, number[]>()
  for (const w of rows('body_weights')) {
    const k = dateKey(weekStart(parseDay(w.date)))
    map.set(k, [...(map.get(k) ?? []), w.kg])
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([week, xs]) => ({ week, avg: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length }))
}

// ---------------- Cartões do Coach ----------------

export type Tone = 'accent' | 'good' | 'warn' | 'alert' | 'info'

export interface CoachCard {
  key: string
  type: string
  title: string
  body: string
  why: string
  tone: Tone
  action?: { label: string; id: string; payload?: unknown }
  priority: number
}

export function coachCards(today = new Date()): CoachCard[] {
  const cards: CoachCard[] = []
  const sessions = finishedSessions()
  const block = blockInfo(today)
  const wk = dateKey(weekStart(today))
  const plan = activePlan()

  // Dores
  const pains = activePains(today)
  for (const [r, p] of pains) {
    if (p.alarm || p.score >= 7)
      cards.push({ key: `dor-${r}-${p.date}`, type: 'Dor', tone: 'alert', priority: 100, title: `${REGION_LABEL[r as Region] ?? r}: procure avaliação`, body: 'Os exercícios que carregam a região ficam fora até a dor baixar. Procure um médico ou fisioterapeuta.', why: `Nota ${p.score}/10${p.alarm ? ' com sinal de alerta' : ''} em ${p.date.split('-').reverse().slice(0, 2).join('/')}.` })
  }
  for (const r of persistentPains(today))
    cards.push({ key: `dor7-${r}-${wk}`, type: 'Dor', tone: 'alert', priority: 95, title: `Dor no ${REGION_LABEL[r as Region] ?? r} há mais de 7 dias`, body: 'Vale uma avaliação profissional antes de voltar a carregar a região.', why: 'Nota 4 ou mais por 7 dias seguidos.' })

  // Recuperação
  const withCheckin = sessions.filter((s) => s.checkin).slice(-2)
  if (withCheckin.length === 2 && withCheckin.every((s) => s.checkin!.sleep + (6 - s.checkin!.soreness) + s.checkin!.energy <= 7))
    cards.push({ key: `recup-${dateKey(withCheckin[1].started_at)}`, type: 'Recuperação', tone: 'warn', priority: 80, title: 'Check-in baixo 2 treinos seguidos', body: 'Hoje, nenhuma série até a falha: deixe 2–3 reps sobrando. Priorize dormir até 22h.', why: 'Sono, dor e disposição somaram 7 ou menos de 15 duas vezes.' })

  // Regressão / estagnação / subir carga
  const allEx = [...new Set(plan.flatMap((d) => d.items.map((i) => i.exerciseId)))]
  const regress: string[] = []
  const stagn: string[] = []
  for (const id of allEx) {
    const st = exerciseStatus(exerciseHistory(id))
    if (st === 'regressao') regress.push(ex(id).name)
    if (st === 'estagnado') stagn.push(ex(id).name)
  }
  const earlyWeeks = sessions.length > 0 && daysBetween(new Date(sessions[0].started_at), today) < 42
  if (regress.length >= 2 && block.phase !== 'deload')
    cards.push({ key: `regr-${wk}`, type: 'Regressão', tone: 'alert', priority: 85, title: `Força caiu em ${regress.length} exercícios`, body: `Sinal de fadiga. Antecipe o deload: metade das séries e −10% por uma semana.`, why: `e1RM caiu 5% ou mais em 2 sessões: ${regress.slice(0, 3).join(', ')}.`, action: { label: 'Começar deload', id: 'deload' } })
  else if (regress.length === 1)
    cards.push({ key: `regr1-${regress[0]}-${wk}`, type: 'Regressão', tone: 'warn', priority: 60, title: `${regress[0]} caiu`, body: 'Revise sono e comida desta semana. Se cair de novo, a carga baixa 7,5%.', why: 'e1RM 5% abaixo do seu melhor em 2 sessões.' })
  if (stagn.length && !earlyWeeks)
    cards.push({ key: `estag-${stagn[0]}-${wk}`, type: 'Estagnação', tone: 'warn', priority: 55, title: `${stagn[0]} parado há 3 treinos`, body: '1º revise sono e comida. 2º troque a variação ou a faixa de reps. 3º antecipe o deload.', why: 'e1RM e reps sem melhorar em 3 sessões.' })

  const next = nextTrainingDay(today)
  const ups = next.day.items
    .map((it) => ({ it, s: suggest(it.exerciseId, it, { block }) }))
    .filter((x) => x.s.kind === 'up')
  if (ups.length) {
    const f = ups[0]
    const last = exerciseHistory(f.it.exerciseId).at(-1)
    const lastW = last ? fmtKg(Math.max(...last.sets.map((x) => x.weight_kg))) : ''
    cards.push({ key: `up-${next.day.code}-${dateKey(next.date)}`, type: 'Subir carga', tone: 'accent', priority: 70, title: ups.length > 1 ? `${ups.length} exercícios sobem de carga` : `${ex(f.it.exerciseId).name}: sobe a carga`, body: `${ex(f.it.exerciseId).name}: ${lastW} kg → ${fmtKg(f.s.weight)} kg${ups.length > 1 ? ` e mais ${ups.length - 1}` : ''}. Já vem preenchido no treino.`, why: f.s.reason })
  }

  // Recorde recente
  const lastS = sessions.at(-1)
  if (lastS && daysBetween(new Date(lastS.started_at), today) <= 2) {
    const prs = sessionPRs(lastS.id)
    if (prs.length)
      cards.push({ key: `pr-${lastS.id}`, type: 'Recorde', tone: 'good', priority: 65, title: prs.length > 1 ? `${prs.length} recordes no último treino` : `Novo recorde: ${ex(prs[0].exerciseId).name}`, body: prs.map((p) => `${ex(p.exerciseId).name}: e1RM ${fmtKg(Math.round(p.e1rm))} kg`).join(' · '), why: 'Força estimada maior que o seu melhor anterior.' })
  }

  // Volume das prioridades (plano)
  const planned = plannedSetsByGroup(plan)
  for (const p of PRIORITIES) {
    const n = planned[p.key] ?? 0
    if (n < 10)
      cards.push({ key: `vol-${p.key}-v${activePlanVersion()}`, type: 'Volume', tone: 'info', priority: 40, title: `${p.label}: ${n} séries por semana`, body: `É prioridade e está abaixo da meta de 10. Proposta: +1 série em cada exercício de ${p.label.toLowerCase()}.`, why: 'Meta de 10–20 séries semanais por músculo.', action: { label: 'Adicionar séries', id: 'addSets', payload: p.key } })
  }

  // Constância
  const thisWeek = sessions.filter((s) => new Date(s.started_at) >= weekStart(today))
  // Treinos planejados até ontem nesta semana × feitos
  const todayD = parseDay(dateKey(today))
  const plannedSoFar: PlanDay[] = []
  for (const d of plan)
    for (const wd of d.weekdays) {
      const date = addDays(weekStart(today), (wd + 6) % 7)
      if (date < todayD && sessions.length > 0 && new Date(sessions[0].started_at) < date) plannedSoFar.push(d)
    }
  const missed = plan.filter((d) => plannedSoFar.filter((x) => x.code === d.code).length > thisWeek.filter((s) => s.day_code === d.code).length)
  if (missed.length && thisWeek.length < plannedSoFar.length)
    cards.push({ key: `falta-${missed[0].code}-${wk}`, type: 'Constância', tone: 'info', priority: 50, title: `Faltou o treino ${missed[0].short} desta semana`, body: dayForWeekday(today.getDay()) ? `Siga o de hoje. Se der, encaixe o ${missed[0].short} no domingo.` : `Hoje é dia livre: dá para fazer o ${missed[0].short} agora.`, why: 'Treino planejado da semana sem registro.', action: dayForWeekday(today.getDay()) ? undefined : { label: 'Treinar agora', id: 'train', payload: missed[0].code } })

  // Corpo e dieta
  const wavg = weeklyWeightAverages()
  if (wavg.length >= 3) {
    const [a, , c] = wavg.slice(-3)
    if (c.avg - a.avg < 0.2)
      cards.push({ key: `peso-${c.week}`, type: 'Corpo e dieta', tone: 'info', priority: 45, title: 'Peso parado há 2 semanas', body: 'Acrescente 1 prato ou 1 shake por dia (~+300–700 kcal).', why: `Média semanal: ${fmtKg(Math.round(a.avg * 10) / 10)} → ${fmtKg(Math.round(c.avg * 10) / 10)} kg.` })
  }
  const ms = rows('measurements').filter((m) => m.values.cintura).sort((a, b) => a.date.localeCompare(b.date))
  if (ms.length >= 2) {
    const d = (ms.at(-1)!.values.cintura ?? 0) - (ms[0].values.cintura ?? 0)
    if (d >= 2)
      cards.push({ key: `cintura-${ms.at(-1)!.date}`, type: 'Corpo e dieta', tone: 'warn', priority: 45, title: `Cintura +${fmtKg(d)} cm`, body: 'Ganho de gordura acima do esperado. Reduza ~200 kcal por dia.', why: `Cintura de ${ms[0].values.cintura} para ${ms.at(-1)!.values.cintura} cm.` })
  }

  // Tempo
  if (lastS?.summary) {
    const min = lastS.summary.durationS / 60
    const restDelta = lastS.summary.sets ? (lastS.summary.restActualS - lastS.summary.restPlannedS) / lastS.summary.sets : 0
    if (min > 70)
      cards.push({ key: `tempo-${lastS.id}`, type: 'Tempo', tone: 'warn', priority: 35, title: `Último treino: ${Math.round(min)} min`, body: 'Passou de 70 min. Use o timer de descanso e troque de aparelho se estiver ocupado.', why: 'Meta: sair antes de 6h15.' })
    else if (restDelta > 30)
      cards.push({ key: `desc-${lastS.id}`, type: 'Tempo', tone: 'info', priority: 30, title: `Descansos ${Math.round(restDelta)} s acima do plano`, body: 'Comece a série quando o anel zerar.', why: 'Média do descanso real × planejado no último treino.' })
  }

  // Bloco
  if (block.phase === 'deload')
    cards.push({ key: `deload-${wk}`, type: 'Bloco', tone: 'info', priority: 75, title: 'Semana de deload', body: 'Metade das séries e −10% de carga. É aqui que o corpo consolida o ganho.', why: `Semana ${block.week} de ${block.weeks} do bloco.` })
  if (block.phase === 'leve' && sessions.length < 8)
    cards.push({ key: `leve-${wk}`, type: 'Bloco', tone: 'info', priority: 20, title: 'Semanas 1–2: aprendendo as cargas', body: 'Deixe 3 reps sobrando. A força sobe rápido agora por adaptação do sistema nervoso.', why: `Semana ${block.week} de ${block.weeks} do bloco.` })

  const dismissed = settings().dismissed ?? {}
  return cards.filter((c) => !dismissed[c.key]).sort((a, b) => b.priority - a.priority)
}
