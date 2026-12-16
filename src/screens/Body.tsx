import { useState } from 'react'
import type { Nav } from '../App'
import { ex, REGION_LABEL, type Region } from '../data/catalog'
import { Icon, LineChart, Sheet } from '../components/ui'
import { addDays, dateKey, fmtKg, parseDay, weekStart, weeklyWeightAverages } from '../lib/coach'
import { put, remove, rows, useStore, uuid } from '../lib/store'
import type { MeasureKey } from '../lib/types'
import { PainForm } from './Train'

const MEASURES: { k: MeasureKey; label: string; tip: string }[] = [
  { k: 'torax', label: 'Tórax', tip: 'Na linha dos mamilos, braços relaxados, no fim da expiração' },
  { k: 'escapular', label: 'Escapular', tip: 'Ombros: no ponto mais largo dos deltoides' },
  { k: 'braco_contraido_d', label: 'Braço contraído D', tip: 'Bíceps contraído, no ponto mais alto' },
  { k: 'braco_contraido_e', label: 'Braço contraído E', tip: 'Bíceps contraído, no ponto mais alto' },
  { k: 'braco_relaxado_d', label: 'Braço relaxado D', tip: 'Meio do braço, relaxado ao lado do corpo' },
  { k: 'braco_relaxado_e', label: 'Braço relaxado E', tip: 'Meio do braço, relaxado ao lado do corpo' },
  { k: 'antebraco_d', label: 'Antebraço D', tip: 'Parte mais grossa, braço estendido' },
  { k: 'antebraco_e', label: 'Antebraço E', tip: 'Parte mais grossa, braço estendido' },
  { k: 'cintura', label: 'Cintura', tip: 'Na parte mais fina, entre costela e umbigo' },
  { k: 'abdomen', label: 'Abdômen', tip: 'Na linha do umbigo, sem contrair' },
  { k: 'quadril', label: 'Quadril', tip: 'Na parte mais larga do glúteo' },
  { k: 'coxa_d', label: 'Coxa D', tip: 'Logo abaixo do glúteo' },
  { k: 'coxa_e', label: 'Coxa E', tip: 'Logo abaixo do glúteo' },
  { k: 'panturrilha_d', label: 'Panturrilha D', tip: 'Parte mais grossa, em pé' },
  { k: 'panturrilha_e', label: 'Panturrilha E', tip: 'Parte mais grossa, em pé' },
]

// Avaliação da academia enviada em 08/12/2026.
const ASSESSMENT = {
  date: '2026-12-08',
  kg: 71.25,
  values: { torax: 87, braco_contraido_d: 31, braco_contraido_e: 31, braco_relaxado_d: 26, braco_relaxado_e: 27, abdomen: 76, cintura: 72, antebraco_d: 26, antebraco_e: 26, coxa_d: 48, coxa_e: 48, escapular: 107, panturrilha_d: 36, panturrilha_e: 36 } as Partial<Record<MeasureKey, number>>,
}

export default function Body({ nav: _nav }: { nav: Nav }) {
  useStore()
  const [sheet, setSheet] = useState<null | 'peso' | 'medidas' | 'dor'>(null)
  const weights = rows('body_weights').sort((a, b) => a.date.localeCompare(b.date))
  const wavg = weeklyWeightAverages()
  const ms = rows('measurements').sort((a, b) => a.date.localeCompare(b.date))
  const pains = rows('pains').sort((a, b) => b.date.localeCompare(a.date) || b.updated_at.localeCompare(a.updated_at))
  const last = weights.at(-1)
  const lastAvg = wavg.at(-1)
  const fourAgo = wavg.find((w) => w.week >= dateKey(addDays(weekStart(), -28)))
  const rate = lastAvg && fourAgo && lastAvg.week !== fourAgo.week ? ((lastAvg.avg - fourAgo.avg) / Math.max(1, (parseDay(lastAvg.week).getTime() - parseDay(fourAgo.week).getTime()) / (30 * 86400000))) : null
  const hasAssessment = ms.some((m) => m.date === ASSESSMENT.date)

  return (
    <div className="screen">
      <div>
        <div className="label">Corpo</div>
        <div className="h1">Meu corpo está mudando?</div>
      </div>

      <div className="card col">
        <div className="row between">
          <div>
            <div className="label">Peso</div>
            <div className="row" style={{ alignItems: 'baseline', gap: 6 }}>
              <span className="big num" style={{ fontSize: 44 }}>{last ? fmtKg(last.kg) : '—'}</span>
              <span className="mut">kg</span>
            </div>
          </div>
          <button className="btn primary sm" onClick={() => setSheet('peso')}><Icon name="plus" size={14} /> Pesar</button>
        </div>
        <div className="small mut">
          {lastAvg ? `Média da semana: ${fmtKg(Math.round(lastAvg.avg * 10) / 10)} kg (${lastAvg.n} pesagem${lastAvg.n > 1 ? 's' : ''}). ` : 'Pese 3x por semana em jejum (seg, qua, sex). '}
          {rate != null && <span style={{ color: rate >= 1.5 && rate <= 2.2 ? 'var(--good)' : 'var(--warn)' }}>Ritmo: {rate >= 0 ? '+' : ''}{fmtKg(Math.round(rate * 10) / 10)} kg/mês (meta +1,5 a 2).</span>}
        </div>
        {weights.length > 0 && (
          <LineChart
            series={[
              { pts: weights.map((w) => ({ x: parseDay(w.date).getTime(), y: w.kg })), color: 'var(--mut)' },
              { pts: wavg.map((w) => ({ x: parseDay(w.week).getTime() + 3 * 86400000, y: w.avg })), dots: false },
            ]}
            yFmt={(n) => n.toFixed(1).replace('.', ',')}
          />
        )}
      </div>

      <div className="card col">
        <div className="row between">
          <div className="label">Medidas (cm)</div>
          <button className="btn sm" onClick={() => setSheet('medidas')}><Icon name="plus" size={14} /> Medir</button>
        </div>
        {!hasAssessment && (
          <button className="banner info" style={{ textAlign: 'left' }} onClick={() => {
            put('measurements', { id: uuid(), date: ASSESSMENT.date, values: ASSESSMENT.values })
            if (!rows('body_weights').some((w) => w.date === ASSESSMENT.date)) put('body_weights', { id: uuid(), date: ASSESSMENT.date, kg: ASSESSMENT.kg })
          }}>
            <Icon name="plus" size={16} /> Importar a avaliação da academia de 08/12 (71,25 kg, tórax 87, braço 31…)
          </button>
        )}
        {ms.length === 0 ? (
          <div className="small mut">Sem medidas ainda.</div>
        ) : (
          <div className="list">
            {MEASURES.map(({ k, label }) => {
              const withK = ms.filter((m) => m.values[k] != null)
              if (!withK.length) return null
              const cur = withK.at(-1)!.values[k]!
              const prev = withK.length > 1 ? withK.at(-2)!.values[k]! : null
              const d = prev != null ? cur - prev : null
              const good = k === 'cintura' || k === 'abdomen' ? (d ?? 0) <= 0 : (d ?? 0) >= 0
              return (
                <div key={k} className="item small">
                  <span className="grow">{label}</span>
                  <b className="num">{fmtKg(cur)}</b>
                  <span className="num xs" style={{ width: 56, textAlign: 'right', color: d == null || d === 0 ? 'var(--mut)' : good ? 'var(--good)' : 'var(--warn)' }}>
                    {d == null ? '—' : d === 0 ? '=' : `${d > 0 ? '↑' : '↓'} ${fmtKg(Math.abs(Math.round(d * 10) / 10))}`}
                  </span>
                </div>
              )
            })}
          </div>
        )}
        <div className="xs mut">Última: {ms.at(-1)?.date.split('-').reverse().join('/') ?? '—'}. Meça sempre nos mesmos pontos, de manhã. Fotos de evolução chegam na fase 2.</div>
      </div>

      <div className="card col">
        <div className="row between">
          <div className="label">Dores</div>
          <button className="btn sm" onClick={() => setSheet('dor')} style={{ color: 'var(--alert)' }}><Icon name="pain" size={14} /> Registrar</button>
        </div>
        {pains.length === 0 ? (
          <div className="small mut">Nenhuma dor registrada.</div>
        ) : (
          <div className="list">
            {pains.slice(0, 12).map((p) => (
              <div key={p.id} className="item small">
                <span className={`chip ${p.alarm || p.score >= 7 ? 'alert' : p.score >= 4 ? 'warn' : ''}`} style={{ width: 48, justifyContent: 'center' }}>{p.score}/10</span>
                <div className="grow">
                  <div>{REGION_LABEL[p.region as Region] ?? p.region} · {p.kind === 'articular' ? 'articular' : 'muscular'}</div>
                  <div className="xs mut">{p.date.split('-').reverse().join('/')}{p.exercise_id ? ` · em ${ex(p.exercise_id).name}` : ''}</div>
                </div>
                <button className="mut" onClick={() => remove('pains', p.id)} aria-label="Apagar"><Icon name="x" size={16} /></button>
              </div>
            ))}
          </div>
        )}
        <div className="xs mut">O app adapta o treino em volta da dor, mas não diagnostica. Dor articular forte ou que dura mais de 7 dias: procure médico ou fisioterapeuta.</div>
      </div>

      <Sheet open={sheet === 'peso'} onClose={() => setSheet(null)} title="Pesagem">
        <WeightForm onDone={() => setSheet(null)} />
      </Sheet>
      <Sheet open={sheet === 'medidas'} onClose={() => setSheet(null)} title="Medidas">
        <MeasureForm onDone={() => setSheet(null)} last={ms.at(-1)?.values ?? {}} />
      </Sheet>
      <Sheet open={sheet === 'dor'} onClose={() => setSheet(null)} title="Registrar dor">
        <PainForm onSave={(p) => { put('pains', { id: uuid(), date: dateKey(), region: p.region, score: p.score, kind: p.kind, alarm: p.alarm }); setSheet(null) }} />
      </Sheet>
    </div>
  )
}

function WeightForm({ onDone }: { onDone: () => void }) {
  const [date, setDate] = useState(dateKey())
  const [kg, setKg] = useState('')
  return (
    <form className="col" onSubmit={(e) => {
      e.preventDefault()
      const v = parseFloat(kg.replace(',', '.'))
      if (!(v > 30 && v < 250)) return
      const ex = rows('body_weights').find((w) => w.date === date)
      put('body_weights', { id: ex?.id ?? uuid(), date, kg: v })
      onDone()
    }}>
      <div className="field"><span className="label">Data</span><input className="input" type="date" value={date} max={dateKey()} onChange={(e) => setDate(e.target.value)} /></div>
      <div className="field"><span className="label">Peso em jejum (kg)</span><input className="input num" inputMode="decimal" autoFocus value={kg} onChange={(e) => setKg(e.target.value)} placeholder="71,3" /></div>
      <button className="btn primary block">Salvar</button>
    </form>
  )
}

function MeasureForm({ onDone, last }: { onDone: () => void; last: Partial<Record<MeasureKey, number>> }) {
  const [date, setDate] = useState(dateKey())
  const [vals, setVals] = useState<Record<string, string>>({})
  return (
    <form className="col" onSubmit={(e) => {
      e.preventDefault()
      const values: Partial<Record<MeasureKey, number>> = {}
      for (const [k, v] of Object.entries(vals)) {
        const n = parseFloat(v.replace(',', '.'))
        if (n > 0) values[k as MeasureKey] = n
      }
      if (Object.keys(values).length) put('measurements', { id: uuid(), date, values })
      onDone()
    }}>
      <div className="field"><span className="label">Data</span><input className="input" type="date" value={date} max={dateKey()} onChange={(e) => setDate(e.target.value)} /></div>
      {MEASURES.map(({ k, label, tip }) => (
        <div key={k} className="row">
          <div className="grow">
            <div className="small">{label}</div>
            <div className="xs mut">{tip}</div>
          </div>
          <input className="input num" style={{ width: 90 }} inputMode="decimal" placeholder={last[k] != null ? String(last[k]).replace('.', ',') : 'cm'} value={vals[k] ?? ''} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} />
        </div>
      ))}
      <button className="btn primary block">Salvar medidas</button>
    </form>
  )
}
