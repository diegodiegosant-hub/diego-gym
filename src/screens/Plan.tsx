import { useState } from 'react'
import type { Nav } from '../App'
import { BLOCKED_NAMES, ex } from '../data/catalog'
import { CYCLE_REST, CYCLE_TRAIN, estimateMinutes, groupsOf, restFor, totalSets } from '../data/plan'
import { Icon, Sheet } from '../components/ui'
import { activePlan, activePlanVersion, cycleInfo, dateKey, fmtKg, nextTrainingDay, suggest } from '../lib/coach'
import { restorePlan, swapInPlan } from '../lib/planOps'
import { rows, useStore } from '../lib/store'

export default function PlanScreen({ nav }: { nav: Nav }) {
  useStore()
  const plan = activePlan()
  const cyc = cycleInfo()
  const [code, setCode] = useState(() => nextTrainingDay().day.code)
  const [swap, setSwap] = useState<{ index: number } | null>(null)
  const [versions, setVersions] = useState(false)
  const day = plan.find((d) => d.code === code) ?? plan[0]
  const groups = groupsOf(day)

  return (
    <div className="screen">
      <div className="row between">
        <div>
          <div className="label">Plano · versão {activePlanVersion()}</div>
          <div className="h1">ABC em rotação</div>
          <div className="small mut">{CYCLE_TRAIN} treinos seguidos e {CYCLE_REST} dias de descanso, em qualquer dia da semana.</div>
        </div>
        <button className="btn sm ghost" onClick={() => setVersions(true)}>Versões</button>
      </div>

      <div className="row" style={{ gap: 6 }}>
        {[...plan].sort((a, b) => a.order - b.order).map((d) => {
          const on = d.code === code
          return (
            <button key={d.code} onClick={() => setCode(d.code)} className="grow card" style={{ padding: '10px 0', textAlign: 'center', borderColor: on ? 'var(--accent)' : undefined, background: on ? 'rgba(198,244,50,.08)' : undefined }}>
              <div className="h2" style={{ color: on ? 'var(--accent)' : undefined }}>{d.short}</div>
              <div className="xs mut">{groupsOf(d).slice(0, 2).join(' · ')}</div>
            </button>
          )
        })}
      </div>

      <div className="card col" style={{ gap: 8 }}>
        <div className="label">Ciclo atual</div>
        <div className="row" style={{ gap: 6 }}>
          {cyc.slots.map((x, i) => (
            <div key={i} className="grow center" style={{ padding: '6px 0', borderRadius: 10, background: x.done ? 'rgba(198,244,50,.14)' : 'var(--surface-2)', color: x.done ? 'var(--accent)' : undefined, fontWeight: 700 }}>
              {x.done ? '✓ ' : ''}{x.code}
            </div>
          ))}
          {Array.from({ length: CYCLE_REST }).map((_, i) => (
            <div key={`r${i}`} className="grow center xs mut" style={{ padding: '8px 0', borderRadius: 10, border: '1px dashed var(--line-2)' }}>folga</div>
          ))}
        </div>
      </div>

      <div className="card hero col" style={{ gap: 8 }}>
        <div className="row between">
          <div>
            <div className="label">Treino {day.short}</div>
            <div className="h2">{day.name}</div>
          </div>
          <button className="btn primary sm" onClick={() => nav.train(day.code)}><Icon name="play" size={14} /> Treinar</button>
        </div>
        <div className="small mut num">{day.items.length} exercícios · {totalSets(day)} séries · ~{estimateMinutes(day)} min</div>
      </div>

      {groups.map((g) => (
        <div key={g} className="col" style={{ gap: 8 }}>
          <div className="label">{g}</div>
          <div className="card list" style={{ padding: '0 16px' }}>
            {day.items.map((it, i) => ({ it, i })).filter(({ it }) => ex(it.exerciseId).group === g).map(({ it, i }) => {
              const e = ex(it.exerciseId)
              const s = suggest(it.exerciseId, it)
              return (
                <div key={i} className="item">
                  <button className="grow" style={{ textAlign: 'left' }} onClick={() => nav.openExercise(e.id)}>
                    <div className="h3">{e.name}</div>
                    <div className="xs mut">{e.equipment}</div>
                    <div className="small num" style={{ marginTop: 2 }}>
                      {it.sets}×{it.repMin}{it.repMax !== it.repMin ? `–${it.repMax}` : ''}{e.timed ? ' s' : ''}{it.note && !e.timed ? ` ${it.note}` : ''}
                      <span className="mut"> · descanso {restFor(day, i) >= 120 ? `${String(Math.round(restFor(day, i) / 6) / 10).replace(".", ",")} min` : `${restFor(day, i)} s`}</span>
                      {!e.timed && <span style={{ color: s.kind === 'up' ? 'var(--accent)' : undefined }}> · {s.weight ? `${fmtKg(s.weight)} kg${e.perSide ? '/lado' : ''}` : 'carga de teste'}</span>}
                      {it.optional && <span className="chip warn" style={{ marginLeft: 6, padding: '1px 7px' }}>sai 1º se faltar tempo</span>}
                    </div>
                  </button>
                  <button className="icon-btn" onClick={() => setSwap({ index: i })} aria-label="Trocar exercício"><Icon name="swap" size={18} /></button>
                </div>
              )
            })}
          </div>
        </div>
      ))}

      <div className="xs mut">Fora do plano por sua decisão: {BLOCKED_NAMES.join(' e ')}. O app nunca os sugere como substitutos.</div>

      <Sheet open={!!swap} onClose={() => setSwap(null)} title="Trocar no plano">
        {swap && (() => {
          const cur = ex(day.items[swap.index].exerciseId)
          return (
            <div className="col">
              <div className="small mut">Troca definitiva de {cur.name}. Cria uma nova versão do plano (dá para voltar).</div>
              {cur.subs.map((id) => (
                <button key={id} className="card tap row between" style={{ textAlign: 'left' }} onClick={() => { swapInPlan(day.code, swap.index, id); setSwap(null) }}>
                  <div><div className="h3">{ex(id).name}</div><div className="xs mut">{ex(id).equipment}</div></div>
                  <Icon name="chevron" />
                </button>
              ))}
            </div>
          )
        })()}
      </Sheet>

      <Sheet open={versions} onClose={() => setVersions(false)} title="Versões do plano">
        <div className="list">
          {rows('plans').sort((a, b) => b.version - a.version).map((p) => (
            <div key={p.id} className="item">
              <div className={`chip ${p.active ? 'accent' : ''}`}>v{p.version}</div>
              <div className="grow">
                <div className="small">{p.note ?? 'Sem descrição'}</div>
                <div className="xs mut">{dateKey(p.created_at).split('-').reverse().join('/')}</div>
              </div>
              {!p.active && <button className="btn sm ghost" onClick={() => { restorePlan(p.id); setVersions(false) }}>Voltar</button>}
            </div>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
