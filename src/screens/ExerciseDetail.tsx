import { ex, REGION_LABEL } from '../data/catalog'
import { Icon, LineChart, Sheet } from '../components/ui'
import { dateKey, exerciseHistory, exerciseStatus, fmtKg, STATUS_LABEL, type Status } from '../lib/coach'
import { useStore } from '../lib/store'

export const STATUS_TONE: Record<Status, string> = { novo: 'info', evoluindo: 'good', mantendo: '', estagnado: 'warn', regressao: 'alert' }

export default function ExerciseDetail({ id, onClose }: { id: string; onClose: () => void }) {
  useStore()
  const e = ex(id)
  const hist = exerciseHistory(id)
  const st = exerciseStatus(hist)
  let best = 0
  const pts = hist.map((h, i) => {
    const mark = i > 0 && h.best > best
    best = Math.max(best, h.best)
    return { x: new Date(h.date).getTime(), y: e.timed ? Math.max(...h.sets.map((s) => s.reps)) : h.best, mark }
  })
  const topW = hist.map((h) => ({ x: new Date(h.date).getTime(), y: h.topWeight }))
  return (
    <Sheet open onClose={onClose} title={e.name}>
      <div className="col gap16">
        <div className="chips">
          <span className="chip">{e.group}</span>
          <span className="chip">{e.kind === 'composto' ? 'Multiarticular' : 'Isolado'}</span>
          <span className={`chip ${STATUS_TONE[st]}`}>{STATUS_LABEL[st]}</span>
        </div>
        <div className="small mut">{e.equipment}{e.cue ? `. ${e.cue}` : ''}</div>
        {e.regions.length > 0 && <div className="xs mut">Carrega: {e.regions.map((r) => REGION_LABEL[r]).join(', ')}</div>}

        <div className="card col">
          <div className="row between">
            <span className="label">{e.timed ? 'Melhor tempo (s)' : 'Força estimada (e1RM)'}</span>
            {!e.timed && best > 0 && <span className="chip accent"><Icon name="trophy" size={12} /> {fmtKg(Math.round(best))} kg</span>}
          </div>
          <LineChart series={[{ pts }, ...(e.timed ? [] : [{ pts: topW, color: 'var(--mut)', dots: false, dashed: true }])]} yFmt={(n) => String(Math.round(n))} />
          {!e.timed && <div className="xs mut">Linha cheia: e1RM (Brzycki). Tracejada: maior carga. ★ = recorde.</div>}
        </div>

        <div className="col" style={{ gap: 8 }}>
          <div className="label">Histórico</div>
          {hist.length === 0 && <div className="small mut">Ainda sem registros.</div>}
          <div className="list">
            {[...hist].reverse().slice(0, 12).map((h) => (
              <div key={h.session.id} className="item">
                <div className="xs mut num" style={{ width: 44 }}>{dateKey(h.date).slice(5).split('-').reverse().join('/')}</div>
                <div className="grow small num">
                  {e.timed ? h.sets.map((s) => `${s.reps}s`).join(' · ') : h.sets.map((s) => `${fmtKg(s.weight_kg)}×${s.reps}`).join(' · ')}
                </div>
                {!e.timed && <div className="xs mut num">{fmtKg(Math.round(h.best))}</div>}
              </div>
            ))}
          </div>
        </div>
        {e.subs.length > 0 && <div className="xs mut">Substitutos: {e.subs.map((s) => ex(s).name).join(', ')}</div>}
      </div>
    </Sheet>
  )
}
