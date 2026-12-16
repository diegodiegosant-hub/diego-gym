import type { PlanDay } from '../data/plan'
import { ex } from '../data/catalog'
import { activePlan, activePlanVersion, addDays, dateKey, weekStart } from './coach'
import { nowIso, put, rows, setSettings, settings, uuid } from './store'

export function savePlanVersion(days: PlanDay[], note: string) {
  for (const p of rows('plans').filter((p) => p.active)) put('plans', { ...p, active: false })
  put('plans', { id: uuid(), version: activePlanVersion() + 1, active: true, note, days, created_at: nowIso() })
}

export function restorePlan(id: string) {
  const p = rows('plans').find((x) => x.id === id)
  if (!p) return
  savePlanVersion(p.days, `Volta da versão ${p.version}`)
}

/** +1 série em cada exercício do grupo/foco (respeita teto de 20 séries). */
export function addSetsFor(key: string) {
  const days = structuredClone(activePlan())
  for (const d of days)
    for (const it of d.items) {
      const e = ex(it.exerciseId)
      if (e.focus === key || e.group === key) it.sets = Math.min(it.sets + 1, 6)
    }
  savePlanVersion(days, `+1 série em ${key.replace('_', ' ')}`)
}

export function swapInPlan(dayCode: string, index: number, newId: string) {
  const days = structuredClone(activePlan())
  const d = days.find((x) => x.code === dayCode)
  if (!d) return
  const old = d.items[index].exerciseId
  d.items[index].exerciseId = newId
  savePlanVersion(days, `${ex(old).name} → ${ex(newId).name}`)
}

export function startDeloadNow() {
  const weeks = settings().blockWeeks ?? 7
  setSettings({ blockStart: dateKey(addDays(weekStart(), -(weeks - 1) * 7)) })
}

export function startNewBlock() {
  setSettings({ blockStart: dateKey(weekStart()) })
}

export function dismissCard(key: string) {
  setSettings({ dismissed: { ...(settings().dismissed ?? {}), [key]: dateKey() } })
}
