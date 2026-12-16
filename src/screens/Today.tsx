import { useState } from 'react'
import type { Nav } from '../App'
import { CoachList } from '../components/Coach'
import { Icon, Ring, Sheet } from '../components/ui'
import { activePlan, blockInfo, coachCards, dateKey, finishedSessions, nextTrainingDay, weekStart } from '../lib/coach'
import { fmtHM } from '../lib/device'
import { estimateMinutes, groupsOf, sessionsPerWeek, totalSets, WEEKDAY_LONG } from '../data/plan'
import { put, rows, useStore, uuid } from '../lib/store'
import Settings from './Settings'

export default function Today({ nav, email }: { nav: Nav; email: string }) {
  useStore()
  const [showAll, setShowAll] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const now = new Date()
  const h = now.getHours()
  const greet = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  const plan = activePlan()
  const next = nextTrainingDay(now)
  const isToday = dateKey(next.date) === dateKey(now)
  const todayKey = dateKey(now)
  const sessions = finishedSessions()
  const doneToday = sessions.find((s) => dateKey(s.started_at) === todayKey)
  const ws = weekStart(now)
  const weekDone = new Set(sessions.filter((s) => new Date(s.started_at) >= ws).map((s) => dateKey(s.started_at))).size
  const perWeek = sessionsPerWeek(plan)
  const block = blockInfo(now)
  const cards = coachCards(now)
  const est = estimateMinutes(next.day)
  const finish = new Date(now.getTime() + est * 60000)

  const creatina = rows('habits').find((x) => x.date === todayKey && x.kind === 'creatina')
  const weighDay = [1, 3, 5].includes(now.getDay())
  const weighedToday = rows('body_weights').find((x) => x.date === todayKey)
  const [kg, setKg] = useState('')

  return (
    <div className="screen">
      <div className="row between">
        <div>
          <div className="label">{now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <div className="h1">{greet}{email ? `, ${email.split('@')[0].split(/[._-]/)[0].replace(/^./, (c) => c.toUpperCase())}` : ''}</div>
        </div>
        <button className="icon-btn" onClick={() => setShowSettings(true)} aria-label="Configurações">
          <Icon name="settings" size={20} />
        </button>
      </div>

      {doneToday && isToday ? (
        <div className="card hero col">
          <div className="row between">
            <span className="chip good"><Icon name="check" size={14} /> Treino feito</span>
            <span className="label">{next.day.name}</span>
          </div>
          <div className="h2">Mandou bem. Agora é comer e dormir.</div>
          {doneToday.summary && (
            <div className="row gap16 small mut">
              <span className="num">{Math.round(doneToday.summary.durationS / 60)} min</span>
              <span className="num">{Math.round(doneToday.summary.volumeKg).toLocaleString('pt-BR')} kg</span>
              <span className="num">{doneToday.summary.sets} séries</span>
            </div>
          )}
          {doneToday.summary?.next?.length ? <div className="small">{doneToday.summary.next.slice(0, 2).join(' · ')}</div> : null}
        </div>
      ) : (
        <button className="card hero tap col" style={{ textAlign: 'left' }} onClick={() => nav.train(next.day.code)}>
          <div className="row between">
            <span className="label">{isToday ? 'Treino de hoje' : `Próximo: ${WEEKDAY_LONG[next.date.getDay()]}`}</span>
            <span className="chip accent">{block.phase === 'deload' ? 'Deload' : block.phase === 'leve' ? 'Semana leve' : `Semana ${block.week}`}</span>
          </div>
          <div className="h1">{next.day.name}</div>
          <div className="chips">
            {groupsOf(next.day).map((g) => (
              <span key={g} className="chip">{g}</span>
            ))}
          </div>
          <div className="row between" style={{ marginTop: 4 }}>
            <div className="small mut num">
              {next.day.items.length} exercícios · {totalSets(next.day)} séries · ~{est} min
              {isToday && <><br />Começando agora, término às {fmtHM(finish)}</>}
            </div>
            <span className="btn primary">
              <Icon name="play" size={16} /> Começar
            </span>
          </div>
        </button>
      )}

      <div className="card row gap16">
        <Ring value={weekDone / perWeek} size={92} stroke={9} segments={perWeek}>
          <div>
            <div className="h2 num">{weekDone}/{perWeek}</div>
            <div className="xs mut">semana</div>
          </div>
        </Ring>
        <div className="col grow" style={{ gap: 6 }}>
          <div className="h3">{weekDone >= perWeek ? 'Semana completa' : `${perWeek - weekDone} treino${perWeek - weekDone > 1 ? 's' : ''} para fechar a semana`}</div>
          <div className="small mut">Bloco: semana {block.week} de {block.weeks}. {block.label}.</div>
        </div>
      </div>

      {cards.length > 0 && (
        <div className="col">
          <div className="row between">
            <div className="label">Coach</div>
            {cards.length > 3 && (
              <button className="small" style={{ color: 'var(--accent)' }} onClick={() => setShowAll(true)}>
                Ver todos ({cards.length})
              </button>
            )}
          </div>
          <CoachList cards={cards.slice(0, 3)} nav={nav} />
        </div>
      )}

      <div className="col">
        <div className="label">Lembretes</div>
        <div className="card list" style={{ padding: '4px 16px' }}>
          <div className="item">
            <Icon name="pill" />
            <div className="grow">
              <div className="h3">Creatina 3–5 g</div>
              <div className="xs mut">Todo dia, qualquer horário</div>
            </div>
            <button
              className={`btn sm ${creatina?.done ? 'primary' : 'ghost'}`}
              onClick={() => put('habits', { id: creatina?.id ?? uuid(), date: todayKey, kind: 'creatina', done: !creatina?.done })}
            >
              {creatina?.done ? <><Icon name="check" size={14} /> Tomei</> : 'Marcar'}
            </button>
          </div>
          {weighDay && (
            <div className="item">
              <Icon name="scale" />
              <div className="grow">
                <div className="h3">Pesagem em jejum</div>
                <div className="xs mut">{weighedToday ? `Hoje: ${String(weighedToday.kg).replace('.', ',')} kg` : 'Seg, qua e sex, ao acordar'}</div>
              </div>
              {!weighedToday && (
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const v = parseFloat(kg.replace(',', '.'))
                    if (v > 30 && v < 250) put('body_weights', { id: uuid(), date: todayKey, kg: v })
                    setKg('')
                  }}
                >
                  <input className="input num" style={{ width: 84, minHeight: 36 }} inputMode="decimal" placeholder="kg" value={kg} onChange={(e) => setKg(e.target.value)} />
                  <button className="btn sm primary">OK</button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      <Sheet open={showAll} onClose={() => setShowAll(false)} title="Coach">
        <CoachList cards={cards} nav={nav} />
      </Sheet>
      <Sheet open={showSettings} onClose={() => setShowSettings(false)} title="Configurações">
        <Settings />
      </Sheet>
    </div>
  )
}
