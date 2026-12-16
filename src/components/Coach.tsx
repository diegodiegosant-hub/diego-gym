import type { Nav } from '../App'
import type { CoachCard } from '../lib/coach'
import { addSetsFor, dismissCard, startDeloadNow } from '../lib/planOps'
import { Icon } from './ui'

const ICON: Record<string, string> = {
  'Subir carga': 'bolt',
  Recorde: 'trophy',
  Dor: 'pain',
  Tempo: 'clock',
  Ritmo: 'clock',
  'Corpo e dieta': 'scale',
}

export function CoachList({ cards, nav }: { cards: CoachCard[]; nav: Nav }) {
  if (!cards.length) return <div className="card small mut">Nada pendente. Siga o plano.</div>
  return (
    <div className="col" style={{ gap: 10 }}>
      {cards.map((c) => (
        <div key={c.key} className={`card coach ${c.tone} col`} style={{ gap: 6 }}>
          <div className="row between">
            <span className={`chip ${c.tone}`}>
              <Icon name={ICON[c.type] ?? 'info'} size={12} /> {c.type}
            </span>
            <button className="mut xs" onClick={() => dismissCard(c.key)} aria-label="Dispensar">
              <Icon name="x" size={16} />
            </button>
          </div>
          <div className="h3">{c.title}</div>
          <div className="small">{c.body}</div>
          <div className="xs mut">Por quê: {c.why}</div>
          {c.action && (
            <div className="row" style={{ marginTop: 4 }}>
              <button
                className="btn sm primary"
                onClick={() => {
                  if (c.action!.id === 'deload') startDeloadNow()
                  if (c.action!.id === 'addSets') addSetsFor(String(c.action!.payload))
                  if (c.action!.id === 'train') nav.train(String(c.action!.payload))
                  if (c.action!.id !== 'train') dismissCard(c.key)
                }}
              >
                {c.action.label}
              </button>
              <button className="btn sm ghost" onClick={() => dismissCard(c.key)}>
                Agora não
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
