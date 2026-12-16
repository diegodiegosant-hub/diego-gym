import type { PlanDay } from '../data/plan'
import type { Region } from '../data/catalog'

interface Base {
  id: string
  user_id?: string
  updated_at: string
  deleted?: boolean
}

export interface Checkin {
  sleep: number
  soreness: number
  energy: number
}

export interface ExerciseTiming {
  id: string
  sets: number
  actualS: number
  plannedS: number
  restActualS: number
  restPlannedS: number
}

export interface SessionSummary {
  exercises?: ExerciseTiming[]
  durationS: number
  volumeKg: number
  sets: number
  prs: string[]
  next: string[]
  restPlannedS: number
  restActualS: number
}

export interface Session extends Base {
  day_code: string
  started_at: string
  ended_at?: string | null
  warmup_s?: number | null
  checkin?: Checkin | null
  summary?: SessionSummary | null
}

export interface SetLog extends Base {
  session_id: string
  exercise_id: string
  set_index: number
  weight_kg: number
  reps: number
  rir?: number | null
  technique_ok: boolean
  rest_planned_s?: number | null
  rest_actual_s?: number | null
  logged_at: string
}

export interface BodyWeight extends Base {
  date: string
  kg: number
}

export type MeasureKey =
  | 'torax'
  | 'braco_contraido_d'
  | 'braco_contraido_e'
  | 'braco_relaxado_d'
  | 'braco_relaxado_e'
  | 'antebraco_d'
  | 'antebraco_e'
  | 'cintura'
  | 'abdomen'
  | 'quadril'
  | 'escapular'
  | 'coxa_d'
  | 'coxa_e'
  | 'panturrilha_d'
  | 'panturrilha_e'

export interface Measurement extends Base {
  date: string
  values: Partial<Record<MeasureKey, number>>
}

export interface Pain extends Base {
  date: string
  region: Region | string
  score: number
  kind: 'muscular' | 'articular'
  alarm: boolean
  session_id?: string | null
  exercise_id?: string | null
  note?: string | null
}

export interface Habit extends Base {
  date: string
  kind: 'creatina' | 'pesagem'
  done: boolean
}

export interface Plan extends Base {
  version: number
  active: boolean
  note?: string | null
  days: PlanDay[]
  created_at: string
}

export interface SettingsData {
  /** início do bloco atual (AAAA-MM-DD) */
  blockStart?: string
  blockWeeks?: number
  sound?: boolean
  trainingTime?: string
  leaveBy?: string
  /** exercícios em pausa por dor: id -> data */
  paused?: Record<string, string>
  /** cartões do coach dispensados: chave -> data */
  dismissed?: Record<string, string>
}

export interface Settings {
  user_id?: string
  data: SettingsData
  updated_at: string
}

export interface Tables {
  plans: Plan
  sessions: Session
  set_logs: SetLog
  body_weights: BodyWeight
  measurements: Measurement
  pains: Pain
  habits: Habit
}

export type TableName = keyof Tables
