// Armazenamento local-first: tudo é gravado no aparelho na hora (funciona sem sinal
// na academia) e sincronizado com o Supabase quando houver conexão.
import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import type { Settings, SettingsData, TableName, Tables } from './types'

const TABLES: TableName[] = ['plans', 'sessions', 'set_logs', 'body_weights', 'measurements', 'pains', 'habits']

type Data = { [K in TableName]: Record<string, Tables[K]> }

interface Persisted {
  data: Data
  settings: Settings
  pending: string[]
  lastPull?: string
}

const empty = (): Persisted => ({
  data: Object.fromEntries(TABLES.map((t) => [t, {}])) as unknown as Data,
  settings: { data: {}, updated_at: new Date(0).toISOString() },
  pending: [],
})

let userId: string | null = null
let state: Persisted = empty()
let version = 0
let syncing = false
let syncStatus: 'idle' | 'syncing' | 'offline' | 'error' = 'idle'
const listeners = new Set<() => void>()

const keyFor = (uid: string) => `dg:v1:${uid}`

function emit() {
  version++
  listeners.forEach((l) => l())
}

function persist() {
  if (!userId) return
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(state))
  } catch {
    /* armazenamento cheio: segue em memória */
  }
}

export function uuid(): string {
  return crypto.randomUUID()
}

export function nowIso() {
  return new Date().toISOString()
}

export function loadUser(uid: string) {
  userId = uid
  const raw = localStorage.getItem(keyFor(uid))
  state = raw ? { ...empty(), ...JSON.parse(raw) } : empty()
  for (const t of TABLES) state.data[t] ??= {} as never
  emit()
}

export function clearUser() {
  userId = null
  state = empty()
  emit()
}

export function rows<K extends TableName>(t: K): Tables[K][] {
  return Object.values(state.data[t]).filter((r) => !r.deleted)
}

export function getRow<K extends TableName>(t: K, id: string): Tables[K] | undefined {
  const r = state.data[t][id]
  return r && !r.deleted ? r : undefined
}

export function put<K extends TableName>(t: K, row: Omit<Tables[K], 'updated_at' | 'user_id'> & { updated_at?: string }) {
  const full = { ...row, user_id: userId ?? undefined, updated_at: nowIso() } as Tables[K]
  ;(state.data[t] as Record<string, Tables[K]>)[full.id] = full
  const k = `${t}:${full.id}`
  if (!state.pending.includes(k)) state.pending.push(k)
  persist()
  emit()
  scheduleSync()
  return full
}

export function remove<K extends TableName>(t: K, id: string) {
  const r = state.data[t][id]
  if (!r) return
  put(t, { ...r, deleted: true } as never)
}

export function settings(): SettingsData {
  return state.settings.data
}

export function setSettings(patch: Partial<SettingsData>) {
  state.settings = { data: { ...state.settings.data, ...patch }, updated_at: nowIso() }
  if (!state.pending.includes('settings')) state.pending.push('settings')
  persist()
  emit()
  scheduleSync()
}

export function pendingCount() {
  return state.pending.length
}

export function getSyncStatus() {
  return syncStatus
}

// ---------------- Sincronização ----------------

let timer: ReturnType<typeof setTimeout> | undefined
function scheduleSync(delay = 800) {
  clearTimeout(timer)
  timer = setTimeout(() => void sync(), delay)
}

/** Ordem importa: sessões antes das séries (chave estrangeira). */
const PUSH_ORDER: (TableName | 'settings')[] = ['settings', 'plans', 'sessions', 'set_logs', 'body_weights', 'measurements', 'pains', 'habits']

async function push() {
  if (!userId || state.pending.length === 0) return
  const byTable = new Map<string, string[]>()
  for (const k of state.pending) {
    const [t, id] = k.split(':')
    byTable.set(t, [...(byTable.get(t) ?? []), id ?? ''])
  }
  for (const t of PUSH_ORDER) {
    const ids = byTable.get(t)
    if (!ids) continue
    if (t === 'settings') {
      const { error } = await supabase
        .from('settings')
        .upsert({ user_id: userId, data: state.settings.data, updated_at: state.settings.updated_at })
      if (error) throw error
      state.pending = state.pending.filter((k) => k !== 'settings')
    } else {
      const payload = ids
        .map((id) => state.data[t][id])
        .filter(Boolean)
        .map((r) => ({ ...r, user_id: userId }))
      for (let i = 0; i < payload.length; i += 200) {
        const { error } = await supabase.from(t).upsert(payload.slice(i, i + 200))
        if (error) throw error
      }
      const done = new Set(ids.map((id) => `${t}:${id}`))
      state.pending = state.pending.filter((k) => !done.has(k))
    }
    persist()
  }
}

async function pull() {
  if (!userId) return
  const since = state.lastPull
  const started = nowIso()
  for (const t of TABLES) {
    let from = 0
    for (;;) {
      let q = supabase.from(t).select('*').order('updated_at').range(from, from + 999)
      if (since) q = q.gt('updated_at', since)
      const { data, error } = await q
      if (error) throw error
      for (const r of data ?? []) {
        if (state.pending.includes(`${t}:${r.id}`)) continue
        const local = state.data[t][r.id]
        if (!local || local.updated_at <= r.updated_at) {
          const row = { ...r }
          if ('weight_kg' in row) row.weight_kg = Number(row.weight_kg)
          if ('kg' in row) row.kg = Number(row.kg)
          ;(state.data[t] as Record<string, unknown>)[r.id] = row
        }
      }
      if (!data || data.length < 1000) break
      from += 1000
    }
  }
  if (!state.pending.includes('settings')) {
    const { data } = await supabase.from('settings').select('*').maybeSingle()
    if (data && data.updated_at >= state.settings.updated_at) state.settings = { data: data.data ?? {}, updated_at: data.updated_at }
  }
  state.lastPull = started
  persist()
}

export async function sync() {
  if (!userId || syncing) return
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    syncStatus = 'offline'
    emit()
    return
  }
  syncing = true
  syncStatus = 'syncing'
  emit()
  try {
    await push()
    await pull()
    syncStatus = 'idle'
  } catch (e) {
    console.warn('sync', e)
    syncStatus = navigator.onLine ? 'error' : 'offline'
  } finally {
    syncing = false
    emit()
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => scheduleSync(100))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') scheduleSync(100)
  })
}

// ---------------- React ----------------

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Re-renderiza o componente quando qualquer dado muda. */
export function useStore() {
  return useSyncExternalStore(subscribe, () => version)
}

export function exportAll() {
  return JSON.stringify({ exportedAt: nowIso(), ...state }, null, 2)
}
