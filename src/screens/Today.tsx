import { useState } from 'react'
import type { Nav } from '../App'
import { CoachList } from '../components/Coach'
import { Icon, Ring, Sheet } from '../components/ui'
import { activePlan, addDays, blockInfo, coachCards, cycleInfo, dateKey, finishedSessions, nextTrainingDay } from '../lib/coach'
import { fmtHM } from '../lib/device'
import { CYCLE_REST, estimateMinutes, groupsOf, totalSets, WEEKDAY_LONG } from '../data/plan'
import { put, rows, useStore, uuid } from '../lib/store'
import Settings from './Settings'

export default function Today({ nav, email }: { nav: Nav; email: string }) {
  useStore()
  const [showAll, setShowAll] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const now = new Date()
  const h = now.getHours()
  const greet = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  const next = nextTrainingDay(now)
  const isToday = dateKey(next.date) === dateKey(now) || next.doneToday
  const cyc = cycleInfo(now)
  const plan = [...activePlan()].sort((a, b) => a.order - b.order)
  const [pickCode, setPickCode] = useState<string | null>(null)
  const pick = plan.find((d) => d.code === (pickCode ?? next.day.code)) ?? next.day
  const [showLog, setShowLog] = useState(false)
  const todayKey = dateKey(now)
  const sessions = finishedSessions()
  const doneToday = sessions.find((s) => dateKey(s.started_at) === todayKey)
  const block = blockInfo(now)
  const cards = coachCards(now)
  const est = estimateMinutes(pick)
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
        <div className="card hero col">
          <div className="row between">
            <span className="label">{isToday ? 'Treino de hoje' : cyc.resting ? `Descanso ${cyc.restDay} de ${CYCLE_REST} · volta ${WEEKDAY_LONG[next.date.getDay()].toLowerCase()}` : `Próximo: ${WEEKDAY_LONG[next.date.getDay()]}`}</span>
            <span className="chip accent">{block.phase === 'deload' ? 'Deload' : block.phase === 'leve' ? 'Semana leve' : `Semana ${block.week}`}</span>
          </div>
          <div className="row" style={{ gap: 6 }}>
            {plan.map((d) => (
              <button key={d.code} className={`chip ${d.code === pick.code ? 'accent' : ''}`} style={{ padding: '6px 14px', fontSize: 14 }} onClick={() => setPickCode(d.code)}>
                {d.short}{d.code === next.day.code ? ' · na vez' : ''}
              </button>
            ))}
          </div>
          <div className="h1">{pick.name}</div>
          <div className="chips">
            {groupsOf(pick).map((g) => (
              <span key={g} className="chip">{g}</span>
            ))}
          </div>
          <div className="row between" style={{ marginTop: 4 }}>
            <div className="small mut num">
              {pick.items.length} exercícios · {totalSets(pick)} séries · ~{est} min
              <br />Começando agora, término às {fmtHM(finish)}
            </div>
            <button className="btn primary" onClick={() => nav.train(pick.code)}>
              <Icon name="play" size={16} /> Começar
            </button>
          </div>
          <button className="xs mut" style={{ textAlign: 'left' }} onClick={() => setShowLog(true)}>
            Já treinou sem o app? Marcar treino como feito
          </button>
        </div>
      )}

      <div className="card row gap16">
        <Ring value={cyc.done / cyc.total} size={92} stroke={9} segments={cyc.total} color={cyc.resting ? 'var(--good)' : undefined}>
          <div>
            <div className="h2 num">{cyc.done}/{cyc.total}</div>
            <div className="xs mut">ciclo</div>
          </div>
        </Ring>
        <div className="col grow" style={{ gap: 6 }}>
          <div className="h3">
            {cyc.resting
              ? `Ciclo fechado. Descanso ${cyc.restDay} de ${CYCLE_REST}.`
              : cyc.done >= cyc.total
                ? 'Ciclo fechado. Agora 2 dias de descanso.'
                : `${cyc.total - cyc.done} treino${cyc.total - cyc.done > 1 ? 's' : ''} para fechar o ciclo`}
          </div>
          <div className="row" style={{ gap: 4 }}>
            {cyc.slots.map((x, i) => (
              <span key={i} className={`chip ${x.done ? 'accent' : ''}`} style={{ padding: '2px 8px' }}>{x.code}</span>
            ))}
            <span className="chip" style={{ padding: '2px 8px', opacity: 0.6 }}>💤 {CYCLE_REST}</span>
          </div>
          <div className="xs mut">Bloco: semana {block.week} de {block.weeks}. {block.label}.</div>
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
      <Sheet open={showLog} onClose={() => setShowLog(false)} title="Marcar treino feito">
        <LogDone plan={plan} defaultCode={next.day.code} onDone={() => { setShowLog(false); setPickCode(null) }} />
      </Sheet>
      <Sheet open={showSettings} onClose={() => setShowSettings(false)} title="Configurações">
        <Settings />
      </Sheet>
    </div>
  )
}

function LogDone({ plan, defaultCode, onDone }: { plan: { code: string; short: string; name: string }[]; defaultCode: string; onDone: () => void }) {
  const [code, setCode] = useState(defaultCode)
  const [date, setDate] = useState(dateKey())
  return (
    <div className="col">
      <div className="small mut">Conta no ciclo e na rotação, sem séries registradas. A carga sugerida continua a do último treino feito no app.</div>
      <span className="label">Qual treino</span>
      <div className="col" style={{ gap: 6 }}>
        {plan.map((d) => (
          <button key={d.code} className="card tap" style={{ textAlign: 'left', borderColor: code === d.code ? 'var(--accent)' : undefined }} onClick={() => setCode(d.code)}>
            <span className="h3" style={{ color: code === d.code ? 'var(--accent)' : undefined }}>{d.name}</span>
          </button>
        ))}
      </div>
      <div className="field">
        <span className="label">Dia</span>
        <input className="input" type="date" value={date} max={dateKey()} min={dateKey(addDays(new Date(), -14))} onChange={(e) => setDate(e.target.value)} />
      </div>
      <button
        className="btn primary block"
        onClick={() => {
          const [y, m, d] = date.split('-').map(Number)
          const at = new Date(y, m - 1, d, 5, 0, 0)
          if (date === dateKey()) at.setTime(Math.min(Date.now(), at.getTime() + 3600000))
          const iso = at.toISOString()
          put('sessions', { id: uuid(), day_code: code, started_at: iso, ended_at: iso, checkin: null, summary: null, warmup_s: null })
          onDone()
        }}
      >
        Marcar como feito
      </button>
    </div>
  )
}
