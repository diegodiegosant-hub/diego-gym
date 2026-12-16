import { ex, type Group } from './catalog'

export interface PlanItem {
  exerciseId: string
  sets: number
  repMin: number
  repMax: number
  /** descanso em segundos; se vazio, usa a regra 150 s (1º do grupo) / 75 s */
  restS?: number
  /** carga de partida combinada (sobrepõe a do catálogo); 0 = carga de teste */
  startKg?: number
  /** primeiro a sair se faltar tempo */
  optional?: boolean
  note?: string
}

export interface PlanDay {
  code: string
  name: string
  short: string
  /** posição na rotação contínua (A → B → C → A …) */
  order: number
  items: PlanItem[]
}

const I = (exerciseId: string, sets: number, repMin: number, repMax: number, restS: number, extra: Partial<PlanItem> = {}): PlanItem => ({
  exerciseId,
  sets,
  repMin,
  repMax,
  restS,
  ...extra,
})

export const PLAN_NOTE = 'ABC em rotação: 5 treinos + 2 de descanso (16/12/2026)'

/** Ciclo: 5 treinos (em qualquer dia) e depois 2 dias de descanso; a rotação A→B→C continua. */
export const CYCLE_TRAIN = 5
export const CYCLE_REST = 2

// Treino ABC aprovado em 16/12/2026, em rotação contínua: 5 treinos e 2 dias de descanso. Cargas = partida; "teste" = descobrir na 1ª sessão.
export const DEFAULT_PLAN: PlanDay[] = [
  {
    code: 'A',
    name: 'A · Costas, Bíceps e Abdômen',
    short: 'A',
    order: 0,
    items: [
      I('puxador_aberto', 4, 8, 12, 120, { startKg: 35 }),
      I('remada_baixa_tri', 4, 8, 12, 120, { startKg: 45 }),
      I('remada_uni_halter', 3, 10, 12, 90, { startKg: 20 }),
      I('puxador_supinado', 3, 8, 10, 90, { startKg: 30 }),
      I('rosca_scott', 3, 10, 12, 60, { startKg: 20 }),
      I('rosca_alternada', 3, 10, 12, 60, { startKg: 7 }),
      I('rosca_martelo', 3, 10, 12, 60, { startKg: 6 }),
      I('prancha', 3, 30, 45, 45, { note: 'segundos' }),
    ],
  },
  {
    code: 'B',
    name: 'B · Ombro e Perna',
    short: 'B',
    order: 1,
    items: [
      I('elev_lat_halter', 4, 12, 15, 60, { startKg: 7 }),
      I('desenv_halter', 3, 8, 12, 90, { startKg: 8 }),
      I('crucifixo_inverso', 3, 15, 15, 60, { startKg: 0, note: 'no peck deck, leve' }),
      I('hack', 4, 6, 10, 150, { startKg: 20 }),
      I('leg_press', 3, 10, 12, 120, { startKg: 40 }),
      I('stiff_halter', 3, 8, 10, 120, { startKg: 0 }),
      I('mesa_flexora', 3, 10, 12, 90, { startKg: 35 }),
      I('extensora', 3, 12, 15, 60, { startKg: 40, optional: true }),
      I('pant_pe', 4, 10, 15, 60),
    ],
  },
  {
    code: 'C',
    name: 'C · Peito, Tríceps e Abdômen',
    short: 'C',
    order: 2,
    items: [
      I('supino_incl_halter', 4, 6, 10, 150, { startKg: 0 }),
      I('supino_incl_art', 3, 8, 10, 120, { startKg: 10 }),
      I('supino_reto_art', 3, 8, 10, 120, { startKg: 23 }),
      I('peck_deck', 3, 12, 15, 60, { startKg: 35 }),
      I('triceps_frances_corda', 3, 10, 12, 60, { startKg: 0 }),
      I('testa_w', 3, 10, 12, 60, { startKg: 10 }),
      I('pulley_corda', 3, 10, 15, 60, { startKg: 10 }),
      I('abd_polia', 3, 12, 12, 60),
    ],
  },
]

/** Plano salvo antes da rotação (sem `order`) precisa ser trocado. */
export function isLegacyPlan(days: PlanDay[]): boolean {
  return days.some((d) => typeof d.order !== 'number')
}

export function sessionsPerWeek(): number {
  return CYCLE_TRAIN
}

export const WEEKDAY = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const WEEKDAY_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

/** Descanso planejado de cada item: 2–3 min no 1º exercício de cada grupo, 60–90 s nos demais. */
export function restFor(day: PlanDay, index: number): number {
  const item = day.items[index]
  if (item.restS) return item.restS
  const g = ex(item.exerciseId).group
  const firstOfGroup = day.items.findIndex((it) => ex(it.exerciseId).group === g) === index
  return firstOfGroup ? 150 : 75
}

export function groupsOf(day: PlanDay): Group[] {
  const out: Group[] = []
  for (const it of day.items) {
    const g = ex(it.exerciseId).group
    if (!out.includes(g)) out.push(g)
  }
  return out
}

export function totalSets(day: PlanDay): number {
  return day.items.reduce((s, it) => s + it.sets, 0)
}

/** Estimativa em minutos: ~40 s por série + descanso planejado + 8 min de aquecimento. */
export function estimateMinutes(day: PlanDay): number {
  let s = 8 * 60
  day.items.forEach((it, i) => {
    const work = ex(it.exerciseId).timed ? it.repMax + 15 : 40
    s += it.sets * work + (it.sets - 1) * restFor(day, i) + 60 // 60 s de troca de aparelho
  })
  return Math.round(s / 60)
}

export function plannedSetsByGroup(plan: PlanDay[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const d of plan)
    for (const it of d.items) {
      const e = ex(it.exerciseId)
      const n = (it.sets * CYCLE_TRAIN) / plan.length
      out[e.group] = (out[e.group] ?? 0) + n
      if (e.focus) out[e.focus] = (out[e.focus] ?? 0) + n
    }
  for (const k in out) out[k] = Math.round(out[k])
  return out
}
