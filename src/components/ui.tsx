import { useEffect, useState, type ReactNode } from 'react'

// ---------------- Ícones (linha 1,5 px) ----------------
const P: Record<string, ReactNode> = {
  today: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  plan: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 9h8M8 13h8M8 17h5" /></>,
  progress: <><path d="M4 19h16" /><path d="M6 15l4-4 3 3 5-6" /><path d="M15 8h3v3" /></>,
  body: <><circle cx="12" cy="5" r="2.2" /><path d="M7 9.5l5 1 5-1M12 10.5V15M12 15l-3 5M12 15l3 5" /></>,
  dumbbell: <><path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12" /></>,
  play: <path d="M8 5l11 7-11 7z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  swap: <><path d="M7 7h12l-3-3M17 17H5l3 3" /></>,
  pain: <><path d="M12 3l9 16H3z" /><path d="M12 10v4M12 17v.5" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5h4" /></>,
  chevron: <path d="M9 6l6 6-6 6" />,
  back: <path d="M15 6l-6 6 6 6" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M9 20h6" /></>,
  bolt: <path d="M13 3L5 14h6l-1 7 8-11h-6z" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.5" /></>,
  skip: <path d="M6 6l8 6-8 6zM17 6v12" />,
  sync: <><path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 12a8 8 0 0 1-14 5.3L4 15" /><path d="M20 4v5h-5M4 20v-5h5" /></>,
  scale: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M9 9a4 4 0 0 1 6 0l-3 3" /></>,
  pill: <><rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-35 12 12)" /><path d="M10 8.5l4 7" /></>,
}

export function Icon({ name, size = 22, stroke = 1.6 }: { name: keyof typeof P | string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {P[name]}
    </svg>
  )
}

// ---------------- Anel ----------------

export function Ring({ value, size = 120, stroke = 10, color = 'var(--accent)', segments = 0, children, pulse }: { value: number; size?: number; stroke?: number; color?: string; segments?: number; children?: ReactNode; pulse?: boolean }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} className={pulse ? 'ring-pulse' : ''}>
        {segments > 0 ? (
          Array.from({ length: segments }).map((_, i) => {
            const gap = 0.035 * c
            const len = c / segments - gap
            const on = i < Math.round(v * segments)
            return <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={on ? color : 'rgba(255,255,255,.09)'} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-i * (c / segments)} style={{ transition: 'stroke .5s', filter: on ? `drop-shadow(0 0 6px ${color})` : undefined }} />
          })
        ) : (
          <>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.09)" strokeWidth={stroke} />
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset 1s linear, stroke .4s' }} />
          </>
        )}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>
    </div>
  )
}

// ---------------- Gráfico de linha ----------------

export interface Pt {
  x: number
  y: number
  mark?: boolean
  label?: string
}

export function LineChart({ series, height = 160, band, color = 'var(--accent)', unit = '', yFmt }: { series: { pts: Pt[]; color?: string; dots?: boolean; dashed?: boolean }[]; height?: number; band?: [number, number]; color?: string; unit?: string; yFmt?: (n: number) => string }) {
  const all = series.flatMap((s) => s.pts)
  if (all.length === 0) return <Empty text="Sem dados ainda" />
  const w = 320
  const pad = { l: 34, r: 8, t: 10, b: 18 }
  let minY = Math.min(...all.map((p) => p.y), ...(band ?? []))
  let maxY = Math.max(...all.map((p) => p.y), ...(band ?? []))
  if (minY === maxY) {
    minY -= 1
    maxY += 1
  }
  const span = maxY - minY
  minY -= span * 0.1
  maxY += span * 0.1
  const minX = Math.min(...all.map((p) => p.x))
  const maxX = Math.max(...all.map((p) => p.x), minX + 1)
  const X = (x: number) => pad.l + ((x - minX) / (maxX - minX)) * (w - pad.l - pad.r)
  const Y = (y: number) => pad.t + (1 - (y - minY) / (maxY - minY)) * (height - pad.t - pad.b)
  const ticks = [minY + (maxY - minY) * 0.15, (minY + maxY) / 2, maxY - (maxY - minY) * 0.15]
  const f = yFmt ?? ((n: number) => String(Math.round(n)))
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" style={{ display: 'block' }}>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={pad.l} x2={w - pad.r} y1={Y(t)} y2={Y(t)} stroke="rgba(255,255,255,.06)" />
          <text x={pad.l - 6} y={Y(t) + 4} textAnchor="end" fontSize="10" fill="var(--mut)">
            {f(t)}
            {unit}
          </text>
        </g>
      ))}
      {band && <rect x={pad.l} width={w - pad.l - pad.r} y={Y(band[1])} height={Math.max(0, Y(band[0]) - Y(band[1]))} fill="rgba(198,244,50,.07)" />}
      {series.map((s, si) => {
        const pts = [...s.pts].sort((a, b) => a.x - b.x)
        const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')
        const c = s.color ?? color
        return (
          <g key={si}>
            {pts.length > 1 && <path d={d} fill="none" stroke={c} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="draw" strokeDasharray={s.dashed ? '4 4' : undefined} style={s.dashed ? { animation: 'none', strokeDashoffset: 0 } : undefined} />}
            {(s.dots ?? true) &&
              pts.map((p, i) => (
                <g key={i}>
                  <circle cx={X(p.x)} cy={Y(p.y)} r={p.mark ? 5 : 3} fill={p.mark ? 'var(--accent)' : 'var(--bg)'} stroke={c} strokeWidth={2} />
                  {p.mark && <text x={X(p.x)} y={Y(p.y) - 9} textAnchor="middle" fontSize="10" fill="var(--accent)">★</text>}
                </g>
              ))}
          </g>
        )
      })}
    </svg>
  )
}

export function Spark({ values, color = 'var(--accent)', w = 72, h = 26 }: { values: number[]; color?: string; w?: number; h?: number }) {
  if (values.length < 2) return <span className="xs mut">—</span>
  const min = Math.min(...values)
  const max = Math.max(...values)
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 3 - ((v - min) / (max - min || 1)) * (h - 6)).toFixed(1)}`).join(' ')
  return (
    <svg width={w} height={h}>
      <path d={d} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Empty({ text }: { text: string }) {
  return <div className="mut small center" style={{ padding: '20px 0' }}>{text}</div>
}

// ---------------- Folha ----------------

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  if (!open) return null
  return (
    <>
      <div className="sheet-bg" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={title}>
        <div className="grab" />
        {title && (
          <div className="row between" style={{ marginBottom: 12 }}>
            <div className="h2">{title}</div>
            <button className="icon-btn" onClick={onClose} aria-label="Fechar">
              <Icon name="x" size={18} />
            </button>
          </div>
        )}
        {children}
      </div>
    </>
  )
}

// ---------------- Número que sobe ----------------

export function CountUp({ to, dur = 900, fmt }: { to: number; dur?: number; fmt?: (n: number) => string }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setV(to)
      return
    }
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur)
      setV(to * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to, dur])
  return <span className="num">{fmt ? fmt(v) : Math.round(v)}</span>
}

export function Pick<T extends string | number>({ options, value, onChange, labels, bad }: { options: T[]; value: T | undefined; onChange: (v: T) => void; labels?: Record<string, string>; bad?: T[] }) {
  return (
    <div className="pick">
      {options.map((o) => (
        <button key={String(o)} className={`${value === o ? 'on' : ''} ${bad?.includes(o) ? 'bad' : ''}`} onClick={() => onChange(o)}>
          {labels?.[String(o)] ?? String(o)}
        </button>
      ))}
    </div>
  )
}
